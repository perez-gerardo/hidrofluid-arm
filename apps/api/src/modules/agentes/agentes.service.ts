import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { EstadoAccion, EstadoCotizacion, EtapaComercial, EstadoOT, Prisma, TipoAccion, TipoActividad } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { ActividadesService } from '@/modules/actividades/actividades.service';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';

export type AgenteId = 'calificacion' | 'seguimiento' | 'reactivacion' | 'meta';

/** Lo que guarda cada propuesta en `payload`: qué se hará y cómo se muestra al asesor */
export interface PayloadPropuesta {
  agente: AgenteId;
  /// Identifica la situación detectada, para no proponer dos veces lo mismo
  clave: string;
  titulo: string;
  contexto: string;
  evidencia: string;
  clienteNombre?: string;
  actividad?: { tipo: TipoActividad; titulo: string; horasDesdeAhora: number };
  campanaId?: string;
}

interface PropuestaNueva {
  tipo: TipoAccion;
  clienteId?: string;
  payload: PayloadPropuesta;
  razonamiento: string;
  confianza: number;
}

/** Motor actual: reglas de negocio. Cuando se conecte Claude, cambia `modelo` y el razonamiento, no el flujo. */
const MODELO = 'reglas-v1';
const DIAS_SEGUIMIENTO = 3;
const DIAS_REACTIVACION = 180;
const DIAS_ENTRE_PROPUESTAS = 7;
const PUNTAJE_CALIFICADO = 40;
const GASTO_MINIMO_SIN_LEADS = 50;
const CPL_MAXIMO = 30;
const MAX_POR_REGLA = 10;
const DIA_MS = 86_400_000;

const limitar = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`;

@Injectable()
export class AgentesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly actividades: ActividadesService,
  ) {}

  /** Corre todas las reglas y guarda las propuestas nuevas. Es idempotente: no repite lo ya propuesto. */
  async ejecutar(ahora = new Date()): Promise<{ nuevas: number }> {
    const candidatas = (
      await Promise.all([this.seguimiento(ahora), this.calificacion(), this.reactivacion(ahora), this.meta(ahora)])
    ).flat();
    if (candidatas.length === 0) return { nuevas: 0 };

    const desde = new Date(ahora.getTime() - DIAS_ENTRE_PROPUESTAS * DIA_MS);
    const previas = await this.prisma.accionAgente.findMany({
      where: { OR: [{ estado: EstadoAccion.PROPUESTA }, { createdAt: { gte: desde } }] },
      select: { payload: true },
    });
    const yaVistas = new Set(previas.map((p) => (p.payload as unknown as PayloadPropuesta).clave));

    const nuevas = candidatas.filter((c) => !yaVistas.has(c.payload.clave));
    if (nuevas.length > 0) {
      await this.prisma.accionAgente.createMany({
        data: nuevas.map((n) => ({
          tipo: n.tipo,
          clienteId: n.clienteId ?? null,
          payload: n.payload as unknown as Prisma.InputJsonValue,
          razonamiento: n.razonamiento,
          confianza: n.confianza,
          modelo: MODELO,
        })),
      });
    }
    return { nuevas: nuevas.length };
  }

  /** Bandeja de decisiones, la más reciente primero */
  async pendientes() {
    const filas = await this.prisma.accionAgente.findMany({
      where: { estado: EstadoAccion.PROPUESTA },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return filas.map((f) => this.aVista(f));
  }

  /** Cifras del panel y actividad reciente de los agentes y del asesor */
  async resumen(ahora = new Date()) {
    const inicioDia = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const [todas, recientes] = await Promise.all([
      this.prisma.accionAgente.findMany({ select: { estado: true, createdAt: true, revisadoAt: true, payload: true } }),
      this.prisma.accionAgente.findMany({
        where: { estado: { not: EstadoAccion.PROPUESTA } },
        orderBy: { revisadoAt: 'desc' },
        take: 8,
        include: { revisadoPor: { select: { nombre: true } } },
      }),
    ]);

    const decididas = todas.filter((a) => a.estado !== EstadoAccion.PROPUESTA);
    const aprobadas = decididas.filter((a) => a.estado === EstadoAccion.EJECUTADA || a.estado === EstadoAccion.APROBADA);
    const porAgente: Record<string, { propuestas: number; aprobadas: number; hoy: number }> = {};
    for (const a of todas) {
      const id = (a.payload as unknown as PayloadPropuesta).agente;
      const fila = (porAgente[id] ??= { propuestas: 0, aprobadas: 0, hoy: 0 });
      fila.propuestas += 1;
      if (a.estado === EstadoAccion.EJECUTADA || a.estado === EstadoAccion.APROBADA) fila.aprobadas += 1;
      if (a.createdAt >= inicioDia) fila.hoy += 1;
    }

    return {
      pendientes: todas.length - decididas.length,
      propuestasHoy: todas.filter((a) => a.createdAt >= inicioDia).length,
      aprobadasHoy: aprobadas.filter((a) => a.revisadoAt && a.revisadoAt >= inicioDia).length,
      tasaAprobacion: decididas.length ? Math.round((aprobadas.length / decididas.length) * 100) : null,
      porAgente,
      actividad: recientes.map((r) => ({
        id: r.id,
        estado: r.estado,
        agente: (r.payload as unknown as PayloadPropuesta).agente,
        titulo: (r.payload as unknown as PayloadPropuesta).titulo,
        revisor: r.revisadoPor?.nombre ?? null,
        fecha: r.revisadoAt ?? r.updatedAt,
        error: r.error,
      })),
    };
  }

  async aprobar(id: string, usuario: UsuarioAutenticado) {
    const accion = await this.tomar(id, usuario, EstadoAccion.APROBADA);
    const payload = accion.payload as unknown as PayloadPropuesta;
    try {
      await this.ejecutarAccion(accion.tipo, accion.clienteId, payload, usuario);
      await this.prisma.accionAgente.update({ where: { id }, data: { estado: EstadoAccion.EJECUTADA, ejecutadoAt: new Date() } });
      return { id, estado: EstadoAccion.EJECUTADA };
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : 'Error desconocido';
      await this.prisma.accionAgente.update({ where: { id }, data: { estado: EstadoAccion.FALLIDA, error: mensaje.slice(0, 500) } });
      throw new ConflictException(`No se pudo ejecutar la acción: ${mensaje}`);
    }
  }

  async rechazar(id: string, usuario: UsuarioAutenticado) {
    await this.tomar(id, usuario, EstadoAccion.RECHAZADA);
    return { id, estado: EstadoAccion.RECHAZADA };
  }

  // ─── Ejecución de lo aprobado ───────────────────────────────────────────

  private async ejecutarAccion(tipo: TipoAccion, clienteId: string | null, p: PayloadPropuesta, usuario: UsuarioAutenticado) {
    if (tipo === TipoAccion.AGENDAR && p.actividad && clienteId) {
      const inicio = new Date(Date.now() + p.actividad.horasDesdeAhora * 3_600_000);
      await this.actividades.crear({ tipo: p.actividad.tipo, titulo: p.actividad.titulo, clienteId, inicio: inicio.toISOString() }, usuario);
      return;
    }
    if (tipo === TipoAccion.PAUSAR_ANUNCIO && p.campanaId) {
      const pausada = await this.prisma.campana.updateMany({
        where: { id: p.campanaId, estado: 'ACTIVA' },
        data: { estado: 'PAUSADA' },
      });
      if (pausada.count === 0) throw new Error('La campaña ya no está activa.');
      return;
    }
    throw new Error('Este tipo de acción aún no se puede ejecutar.');
  }

  /** Reclama la propuesta de forma atómica: dos clics seguidos no la ejecutan dos veces */
  private async tomar(id: string, usuario: UsuarioAutenticado, estado: EstadoAccion) {
    const existe = await this.prisma.accionAgente.findUnique({ where: { id } });
    if (!existe) throw new NotFoundException('Propuesta no encontrada');
    const r = await this.prisma.accionAgente.updateMany({
      where: { id, estado: EstadoAccion.PROPUESTA },
      data: { estado, revisadoPorId: usuario.id, revisadoAt: new Date() },
    });
    if (r.count === 0) throw new ConflictException('Esta propuesta ya fue atendida.');
    return existe;
  }

  private aVista(f: { id: string; tipo: TipoAccion; clienteId: string | null; payload: Prisma.JsonValue; razonamiento: string; confianza: number; createdAt: Date; modelo: string | null }) {
    const p = f.payload as unknown as PayloadPropuesta;
    return {
      id: f.id,
      tipo: f.tipo,
      agente: p.agente,
      titulo: p.titulo,
      contexto: p.contexto,
      evidencia: p.evidencia,
      razonamiento: f.razonamiento,
      confianza: f.confianza,
      clienteId: f.clienteId,
      modelo: f.modelo,
      creadaAt: f.createdAt,
    };
  }

  // ─── Reglas de cada agente ──────────────────────────────────────────────

  /** Cotizaciones enviadas que llevan días sin respuesta */
  private async seguimiento(ahora: Date): Promise<PropuestaNueva[]> {
    const limite = new Date(ahora.getTime() - DIAS_SEGUIMIENTO * DIA_MS);
    const cotizaciones = await this.prisma.cotizacion.findMany({
      where: { estado: EstadoCotizacion.ENVIADA, updatedAt: { lte: limite }, validaHasta: { gte: ahora } },
      orderBy: { updatedAt: 'asc' },
      take: MAX_POR_REGLA,
      include: { cliente: { select: { id: true, nombre: true, activo: true } } },
    });
    return cotizaciones
      .filter((c) => c.cliente.activo)
      .map((c) => {
        const dias = Math.floor((ahora.getTime() - c.updatedAt.getTime()) / DIA_MS);
        const total = `${c.moneda === 'USD' ? 'US$' : 'S/'} ${Number(c.total).toLocaleString('es-PE', { maximumFractionDigits: 0 })}`;
        return {
          tipo: TipoAccion.AGENDAR,
          clienteId: c.cliente.id,
          confianza: limitar(55 + dias * 5, 55, 90),
          razonamiento: `La cotización ${c.numero} lleva ${dias} días enviada sin respuesta y sigue vigente hasta el ${c.validaHasta.toLocaleDateString('es-PE')}.`,
          payload: {
            agente: 'seguimiento' as const,
            clave: `seguimiento:${c.id}`,
            titulo: `Hacer seguimiento a ${c.cliente.nombre} por la cotización ${c.numero} (${total})`,
            contexto: `${dias} días sin respuesta · vigente hasta el ${c.validaHasta.toLocaleDateString('es-PE')}`,
            evidencia: `Cotización ${c.numero}, estado ENVIADA`,
            clienteNombre: c.cliente.nombre,
            actividad: { tipo: TipoActividad.SEGUIMIENTO, titulo: `Seguimiento de la cotización ${c.numero}`, horasDesdeAhora: 1 },
          },
        };
      });
  }

  /** Prospectos bien calificados por el GeoScraper que nadie ha contactado todavía */
  private async calificacion(): Promise<PropuestaNueva[]> {
    const prospectos = await this.prisma.cliente.findMany({
      where: { activo: true, etapa: EtapaComercial.PROSPECTO, puntaje: { gte: PUNTAJE_CALIFICADO }, actividades: { none: {} } },
      orderBy: { puntaje: 'desc' },
      take: MAX_POR_REGLA,
      select: { id: true, nombre: true, puntaje: true, rubro: true, distrito: true, telefono: true },
    });
    return prospectos.map((c) => ({
      tipo: TipoAccion.AGENDAR,
      clienteId: c.id,
      confianza: limitar(c.puntaje + 30, 50, 95),
      razonamiento: `Puntaje ${c.puntaje}/100 por rubro y cercanía${c.telefono ? ', con teléfono para llamar' : ''}. Aún no tiene ninguna actividad agendada.`,
      payload: {
        agente: 'calificacion' as const,
        clave: `calificacion:${c.id}`,
        titulo: `Llamar a ${c.nombre} (prospecto calificado, ${c.puntaje}/100)`,
        contexto: [c.rubro, c.distrito].filter(Boolean).join(' · ') || 'Prospecto del GeoScraper',
        evidencia: 'Puntaje de calificación del GeoScraper',
        clienteNombre: c.nombre,
        actividad: { tipo: TipoActividad.LLAMADA, titulo: `Primera llamada a ${c.nombre}`, horasDesdeAhora: 2 },
      },
    }));
  }

  /** Clientes cuyo último servicio terminó hace más de 6 meses */
  private async reactivacion(ahora: Date): Promise<PropuestaNueva[]> {
    const limite = new Date(ahora.getTime() - DIAS_REACTIVACION * DIA_MS);
    const clientes = await this.prisma.cliente.findMany({
      where: {
        activo: true,
        etapa: EtapaComercial.CLIENTE,
        ordenes: { some: { estado: EstadoOT.COMPLETADA }, none: { OR: [{ fechaFin: { gt: limite } }, { estado: { in: [EstadoOT.PENDIENTE, EstadoOT.EN_PROCESO] } }] } },
        actividades: { none: { estado: 'PENDIENTE' } },
      },
      take: MAX_POR_REGLA,
      select: { id: true, nombre: true, ordenes: { where: { estado: EstadoOT.COMPLETADA }, orderBy: { fechaFin: 'desc' }, take: 1, select: { numero: true, fechaFin: true } } },
    });
    return clientes.flatMap((c) => {
      const ultima = c.ordenes[0];
      if (!ultima?.fechaFin) return [];
      const meses = Math.floor((ahora.getTime() - ultima.fechaFin.getTime()) / (30 * DIA_MS));
      return [{
        tipo: TipoAccion.AGENDAR,
        clienteId: c.id,
        confianza: limitar(60 + (meses - 6) * 4, 60, 88),
        razonamiento: `Su último servicio (${ultima.numero}) terminó hace ${meses} meses; el mantenimiento preventivo se recomienda cada 6.`,
        payload: {
          agente: 'reactivacion' as const,
          clave: `reactivacion:${c.id}`,
          titulo: `Ofrecer mantenimiento preventivo a ${c.nombre}`,
          contexto: `Último servicio ${ultima.numero} hace ${meses} meses`,
          evidencia: `Orden de trabajo ${ultima.numero} completada`,
          clienteNombre: c.nombre,
          actividad: { tipo: TipoActividad.LLAMADA, titulo: `Ofrecer mantenimiento preventivo a ${c.nombre}`, horasDesdeAhora: 24 },
        },
      }];
    });
  }

  /** Campañas activas que gastan sin traer leads o con un costo por lead demasiado alto */
  private async meta(ahora: Date): Promise<PropuestaNueva[]> {
    const desde = new Date(Date.UTC(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 6));
    const campanas = await this.prisma.campana.findMany({ where: { estado: 'ACTIVA' } });
    if (campanas.length === 0) return [];
    const sumas = await this.prisma.metricaDiaria.groupBy({
      by: ['campanaId'],
      where: { nivel: 'CAMPANA', fecha: { gte: desde } },
      _sum: { gasto: true, leads: true },
    });
    const porId = new Map(sumas.map((s) => [s.campanaId, { gasto: Number(s._sum.gasto ?? 0), leads: s._sum.leads ?? 0 }]));
    return campanas.flatMap((c) => {
      const m = porId.get(c.id);
      if (!m || m.gasto < GASTO_MINIMO_SIN_LEADS) return [];
      const cpl = m.leads > 0 ? m.gasto / m.leads : null;
      if (cpl !== null && cpl <= CPL_MAXIMO) return [];
      const motivo = cpl === null ? `gastó ${soles(m.gasto)} en 7 días sin traer ningún lead` : `su costo por lead es ${soles(cpl)} (el máximo aceptable es ${soles(CPL_MAXIMO)})`;
      return [{
        tipo: TipoAccion.PAUSAR_ANUNCIO,
        confianza: cpl === null ? 82 : 70,
        razonamiento: `Gastó ${soles(m.gasto)} en los últimos 7 días y ${motivo}.`,
        payload: {
          agente: 'meta' as const,
          clave: `meta:${c.id}`,
          titulo: `Pausar la campaña "${c.nombre}"`,
          contexto: `Últimos 7 días: ${soles(m.gasto)} gastados · ${m.leads} leads`,
          evidencia: 'Métricas diarias registradas de la campaña',
          campanaId: c.id,
        },
      }];
    });
  }
}
