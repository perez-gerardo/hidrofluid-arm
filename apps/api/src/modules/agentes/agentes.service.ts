import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  AutorMensaje,
  DireccionMensaje,
  EstadoAccion,
  EstadoCotizacion,
  EstadoOT,
  EtapaComercial,
  OrigenContacto,
  Prisma,
  TipoAccion,
  TipoActividad,
} from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { ActividadesService } from '@/modules/actividades/actividades.service';
import { CampanasService } from '@/modules/campanas/campanas.service';
import { ClaudeService } from '@/modules/ai/claude.service';
import { WhatsappCloudService } from '@/modules/whatsapp/whatsapp-cloud.service';
import { WhatsappService } from '@/modules/whatsapp/whatsapp.service';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';

export type AgenteId = 'calificacion' | 'seguimiento' | 'reactivacion' | 'meta' | 'atencion';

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
  /** RESPONDER_WHATSAPP: conversación a la que se responde y borrador sugerido (de Claude, si está conectado) */
  conversacionId?: string;
  borrador?: string | null;
}

interface PropuestaNueva {
  tipo: TipoAccion;
  clienteId?: string;
  payload: PayloadPropuesta;
  razonamiento: string;
  confianza: number;
  /** Si lo redactó Claude: modelo y tokens gastados */
  ia?: { modelo: string; tokensEntrada: number; tokensSalida: number };
}

/** Motor actual: reglas de negocio. Cuando se conecte Claude, cambia `modelo` y el razonamiento, no el flujo. */
const MODELO = 'reglas-v1';
const DIAS_SEGUIMIENTO = 3;
const DIAS_REACTIVACION = 180;
const DIAS_ENTRE_PROPUESTAS = 7;
const PUNTAJE_CALIFICADO = 40;
const GASTO_MINIMO_SIN_LEADS = 50;
const CPL_MAXIMO = 30;
/** Propuestas nuevas que deja cada agente por revisión (la bandeja no debe inundarse) */
const MAX_POR_REGLA = 10;
/**
 * Candidatos que se leen de la BD por regla. Es mayor que MAX_POR_REGLA a propósito: lo ya propuesto se descarta
 * después, y si solo se leyeran 10, los más antiguos (ya propuestos) taparían para siempre a los más nuevos.
 */
const LIMITE_CONSULTA = 50;
const DIA_MS = 86_400_000;

const limitar = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const soles = (n: number) => `S/ ${n.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`;

const MINUTOS_SIN_RESPONDER = 15;
const DIAS_MAXIMOS_SIN_RESPONDER = 7;
const SISTEMA_BORRADOR = `Eres el asistente de atención de HIDROFLUID SERVICE S.A.C. (Lima): mantenimiento y reparación de equipos hidráulicos (gatas, prensas, bombas, transpaletas), hidrolavadoras y pistolas de impacto, calibración de torquímetros, y fabricación y venta de equipos para taller.
Redacta UNA respuesta de WhatsApp en español peruano, cordial y de máximo 3 frases. No inventes precios ni plazos: ofrece coordinar una visita o diagnóstico y pide distrito y modelo del equipo si faltan.
Devuelve solo el texto del mensaje.`;

// Cómo llegó un lead entrante, para el razonamiento y el título de la propuesta
const VIA_ENTRADA: Partial<Record<OrigenContacto, string>> = {
  [OrigenContacto.META_LEAD]: 'un formulario de Meta',
  [OrigenContacto.WHATSAPP]: 'WhatsApp',
  [OrigenContacto.WEB]: 'el formulario de la página web',
};
const CANAL_CORTO: Partial<Record<OrigenContacto, string>> = {
  [OrigenContacto.META_LEAD]: 'Meta',
  [OrigenContacto.WHATSAPP]: 'WhatsApp',
  [OrigenContacto.WEB]: 'la web',
};

@Injectable()
export class AgentesService {
  private readonly logger = new Logger(AgentesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly actividades: ActividadesService,
    private readonly campanas: CampanasService,
    private readonly claude: ClaudeService,
    private readonly whatsapp: WhatsappService,
    private readonly nube: WhatsappCloudService,
  ) {}

  private ejecucion: Promise<{ nuevas: number }> | null = null;

  /**
   * Corre todas las reglas y guarda las propuestas nuevas. Es idempotente: no repite lo ya propuesto.
   * Dos llamadas simultáneas (dos pestañas, o el doble efecto de React en desarrollo) comparten la misma
   * ejecución; si no, ambas verían "nada propuesto" y duplicarían las propuestas.
   */
  ejecutar(ahora = new Date()): Promise<{ nuevas: number }> {
    if (!this.ejecucion) {
      this.ejecucion = this.ejecutarReglas(ahora).finally(() => {
        this.ejecucion = null;
      });
    }
    return this.ejecucion;
  }

  private async ejecutarReglas(ahora: Date): Promise<{ nuevas: number }> {
    const desde = new Date(ahora.getTime() - DIAS_ENTRE_PROPUESTAS * DIA_MS);
    const previas = await this.prisma.accionAgente.findMany({
      where: { OR: [{ estado: EstadoAccion.PROPUESTA }, { createdAt: { gte: desde } }] },
      select: { payload: true },
    });
    const yaVistas = new Set(previas.map((p) => (p.payload as unknown as PayloadPropuesta).clave));

    const candidatas = (
      await Promise.all([this.seguimiento(ahora), this.calificacion(ahora), this.reactivacion(ahora), this.meta(ahora), this.atencion(ahora, yaVistas)])
    ).flat();
    if (candidatas.length === 0) return { nuevas: 0 };

    const porAgente = new Map<string, number>();
    const nuevas = candidatas.filter((c) => {
      if (yaVistas.has(c.payload.clave)) return false;
      const usadas = porAgente.get(c.payload.agente) ?? 0;
      porAgente.set(c.payload.agente, usadas + 1);
      return usadas < MAX_POR_REGLA;
    });
    if (nuevas.length > 0) {
      await this.prisma.accionAgente.createMany({
        data: nuevas.map((n) => ({
          tipo: n.tipo,
          clienteId: n.clienteId ?? null,
          payload: n.payload as unknown as Prisma.InputJsonValue,
          razonamiento: n.razonamiento,
          confianza: n.confianza,
          modelo: n.ia?.modelo ?? MODELO,
          tokensEntrada: n.ia?.tokensEntrada ?? 0,
          tokensSalida: n.ia?.tokensSalida ?? 0,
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

  /** `texto` solo aplica a las respuestas de WhatsApp: el asesor puede editar el borrador antes de enviarlo */
  async aprobar(id: string, usuario: UsuarioAutenticado, texto?: string) {
    const previa = await this.prisma.accionAgente.findUnique({ where: { id } });
    if (!previa) throw new NotFoundException('Propuesta no encontrada');
    const mensaje = texto?.trim() || (previa.payload as unknown as PayloadPropuesta).borrador?.trim() || '';
    // Se valida antes de reclamarla: un mensaje vacío no debe gastar la propuesta
    if (previa.tipo === TipoAccion.RESPONDER_WHATSAPP && !mensaje) throw new BadRequestException('Escribe el mensaje que se enviará al cliente.');

    const accion = await this.tomar(id, usuario, EstadoAccion.APROBADA);
    const payload = accion.payload as unknown as PayloadPropuesta;
    try {
      await this.ejecutarAccion(accion.tipo, accion.clienteId, payload, usuario, mensaje);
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

  private async ejecutarAccion(tipo: TipoAccion, clienteId: string | null, p: PayloadPropuesta, usuario: UsuarioAutenticado, mensaje: string) {
    if (tipo === TipoAccion.AGENDAR && p.actividad && clienteId) {
      const inicio = new Date(Date.now() + p.actividad.horasDesdeAhora * 3_600_000);
      await this.actividades.crear({ tipo: p.actividad.tipo, titulo: p.actividad.titulo, clienteId, inicio: inicio.toISOString() }, usuario);
      return;
    }
    if (tipo === TipoAccion.PAUSAR_ANUNCIO && p.campanaId) {
      const campana = await this.prisma.campana.findUnique({ where: { id: p.campanaId }, select: { estado: true } });
      if (campana?.estado !== 'ACTIVA') throw new Error('La campaña ya no está activa.');
      // En una campaña de Meta esto la pausa también allá; si Meta falla, aquí sigue activa
      await this.campanas.cambiarEstado(p.campanaId, 'PAUSADA');
      return;
    }
    if (tipo === TipoAccion.RESPONDER_WHATSAPP && p.conversacionId) {
      const editado = mensaje !== (p.borrador?.trim() ?? '');
      await this.whatsapp.registrarMensaje(p.conversacionId, { direccion: DireccionMensaje.SALIENTE, contenido: mensaje }, editado ? AutorMensaje.HUMANO : AutorMensaje.AGENTE);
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
      /** Solo respuestas de WhatsApp: el texto que se enviará (editable) */
      borrador: p.borrador ?? null,
      conversacionId: p.conversacionId ?? null,
    };
  }

  // ─── Reglas de cada agente ──────────────────────────────────────────────

  /** Cotizaciones enviadas que llevan días sin respuesta */
  private async seguimiento(ahora: Date): Promise<PropuestaNueva[]> {
    const limite = new Date(ahora.getTime() - DIAS_SEGUIMIENTO * DIA_MS);
    const cotizaciones = await this.prisma.cotizacion.findMany({
      where: { estado: EstadoCotizacion.ENVIADA, updatedAt: { lte: limite }, validaHasta: { gte: ahora } },
      orderBy: { updatedAt: 'asc' },
      take: LIMITE_CONSULTA,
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

  /**
   * Quién merece una llamada: prospectos bien calificados del GeoScraper y leads que llegaron solos
   * (formulario de Meta o WhatsApp) y que nadie ha atendido todavía.
   */
  private async calificacion(ahora: Date): Promise<PropuestaNueva[]> {
    const hace14Dias = new Date(ahora.getTime() - 14 * DIA_MS);
    const [prospectos, entrantes] = await Promise.all([
      this.prisma.cliente.findMany({
        where: { activo: true, etapa: EtapaComercial.PROSPECTO, puntaje: { gte: PUNTAJE_CALIFICADO }, actividades: { none: {} } },
        orderBy: { puntaje: 'desc' },
        take: LIMITE_CONSULTA,
        select: { id: true, nombre: true, puntaje: true, rubro: true, distrito: true, telefono: true },
      }),
      this.prisma.cliente.findMany({
        where: {
          activo: true,
          etapa: EtapaComercial.LEAD,
          origen: { in: [OrigenContacto.META_LEAD, OrigenContacto.WHATSAPP, OrigenContacto.WEB] },
          createdAt: { gte: hace14Dias },
          actividades: { none: {} },
        },
        orderBy: { createdAt: 'desc' },
        take: LIMITE_CONSULTA,
        select: { id: true, nombre: true, puntaje: true, origen: true, telefono: true, createdAt: true },
      }),
    ]);

    const deEntrada: PropuestaNueva[] = entrantes.map((c) => {
      const via = VIA_ENTRADA[c.origen] ?? 'WhatsApp';
      return {
        tipo: TipoAccion.AGENDAR,
        clienteId: c.id,
        confianza: 85,
        razonamiento: `Escribió por ${via} el ${c.createdAt.toLocaleDateString('es-PE')} y todavía nadie lo ha llamado ni agendado. Un contacto atendido rápido cierra más.`,
        payload: {
          agente: 'calificacion' as const,
          clave: `calificacion:${c.id}`,
          titulo: `Llamar a ${c.nombre} (lead nuevo por ${CANAL_CORTO[c.origen] ?? 'WhatsApp'})`,
          contexto: c.puntaje > 0 ? `Puntaje ${c.puntaje}/100` : 'Aún sin puntaje',
          evidencia: `Contacto entrante por ${via}`,
          clienteNombre: c.nombre,
          actividad: { tipo: TipoActividad.LLAMADA, titulo: `Llamar a ${c.nombre} (lead nuevo)`, horasDesdeAhora: 1 },
        },
      };
    });

    const calificados: PropuestaNueva[] = prospectos.map((c) => ({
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
    return [...deEntrada, ...calificados];
  }

  /**
   * Conversaciones de WhatsApp donde el cliente escribió y nadie ha respondido. Solo corre con la Cloud API
   * conectada (sin ella no se puede enviar desde aquí). Si Claude está conectado deja un borrador listo.
   */
  private async atencion(ahora: Date, yaVistas: Set<string>): Promise<PropuestaNueva[]> {
    if (!(await this.nube.configurado())) return [];
    const esperaDesde = new Date(ahora.getTime() - MINUTOS_SIN_RESPONDER * 60_000);
    const hasta = new Date(ahora.getTime() - DIAS_MAXIMOS_SIN_RESPONDER * DIA_MS);
    const conversaciones = await this.prisma.conversacion.findMany({
      where: { ultimoMensajeAt: { lte: esperaDesde, gte: hasta }, ventanaHasta: { gt: ahora } },
      orderBy: { ultimoMensajeAt: 'asc' },
      take: LIMITE_CONSULTA,
      include: {
        cliente: { select: { id: true, nombre: true, rubro: true, activo: true } },
        mensajes: { orderBy: { createdAt: 'desc' }, take: 12 },
      },
    });

    const propuestas: PropuestaNueva[] = [];
    for (const c of conversaciones) {
      if (propuestas.length >= MAX_POR_REGLA) break;
      const ultimo = c.mensajes[0];
      if (!ultimo || ultimo.direccion !== DireccionMensaje.ENTRANTE || !c.cliente.activo) continue;
      // Antes de gastar tokens en un borrador: si ya se propuso, no se repite
      if (yaVistas.has(`atencion:${ultimo.id}`)) continue;

      let borrador: string | null = null;
      let ia: PropuestaNueva['ia'];
      if (this.claude.disponible()) {
        try {
          const historial = [...c.mensajes].reverse().map((m) => `${m.direccion === DireccionMensaje.ENTRANTE ? 'Cliente' : 'Hidrofluid'}: ${m.contenido}`).join('\n');
          const r = await this.claude.generar({
            sistema: SISTEMA_BORRADOR,
            usuario: `Cliente: ${c.cliente.nombre}${c.cliente.rubro ? ` (${c.cliente.rubro})` : ''}\nConversación:\n${historial}`,
            origen: 'agentes',
            maxTokens: 250,
            temperatura: 0.4,
          });
          borrador = r.texto || null;
          ia = { modelo: r.modelo, tokensEntrada: r.tokensEntrada, tokensSalida: r.tokensSalida };
        } catch (error) {
          this.logger.warn(`Claude no pudo redactar el borrador para ${c.cliente.nombre}: ${error instanceof Error ? error.message : error}`);
        }
      }
      const minutos = Math.floor((ahora.getTime() - ultimo.createdAt.getTime()) / 60_000);
      propuestas.push({
        tipo: TipoAccion.RESPONDER_WHATSAPP,
        clienteId: c.cliente.id,
        confianza: borrador ? 80 : 70,
        razonamiento: `${c.cliente.nombre} escribió hace ${minutos < 60 ? `${minutos} min` : `${Math.floor(minutos / 60)} h`} y no tiene respuesta. La ventana de 24 h sigue abierta.`,
        ia,
        payload: {
          agente: 'atencion' as const,
          clave: `atencion:${ultimo.id}`,
          titulo: `Responder a ${c.cliente.nombre} en WhatsApp`,
          contexto: `Último mensaje: «${ultimo.contenido.slice(0, 140)}»`,
          evidencia: borrador ? 'Borrador redactado por Claude: revísalo antes de enviar' : 'Conversación sin responder (escribe tú el mensaje)',
          clienteNombre: c.cliente.nombre,
          conversacionId: c.id,
          borrador,
        },
      });
    }
    return propuestas;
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
      take: LIMITE_CONSULTA,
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
