import { Injectable } from '@nestjs/common';
import { EstadoActividad, EstadoCotizacion, EtapaComercial, OrigenContacto } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CacheService } from '@/modules/cache/cache.service';

export interface DashboardArm {
  contactosMes: number;
  contactosMesAnterior: number;
  /** % de contactos que ya pasaron de prospecto y terminaron como CLIENTE */
  conversion: number | null;
  /** Horas promedio entre el alta del contacto y su primer contacto (últimos 90 días) */
  primeraRespuestaHoras: number | null;
  /** % de cotizaciones decididas que se aprobaron (aprobadas / aprobadas + rechazadas + vencidas) */
  tasaCierre: number | null;
  cotizadoMes: number;
  porMes: { mes: string; contactos: number; convertidos: number; cotizado: number; aprobado: number }[];
  porFuente: { origen: OrigenContacto; total: number }[];
  pendientes: { tipo: 'COTIZACION' | 'ACTIVIDAD'; titulo: string; detalle: string; enlace: string }[];
  recientes: {
    id: string; nombre: string; razonSocial: string | null; rubro: string | null; distrito: string | null;
    origen: OrigenContacto; etapa: EtapaComercial; puntaje: number; createdAt: Date;
  }[];
}

const CACHE_TTL_SEGUNDOS = 20; // TiempoRealService borra "dashboard:" en cada escritura
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];
const APROBADAS: EstadoCotizacion[] = [EstadoCotizacion.APROBADA, EstadoCotizacion.CONVERTIDA_OT];
const NO_APROBADAS: EstadoCotizacion[] = [EstadoCotizacion.RECHAZADA, EstadoCotizacion.VENCIDA];
const DIAS_SIN_RESPUESTA = 3;

const porcentaje = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 1000) / 10 : null);
const claveMes = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;

/**
 * Indicadores comerciales del panel ARM, calculados con datos reales del CRM. Campañas, inversión
 * y ROI no están aquí: dependen de la Meta Marketing API (sprint 3).
 */
@Injectable()
export class DashboardArmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async obtener(): Promise<DashboardArm> {
    const clave = 'dashboard:arm';
    const cacheado = await this.cache.obtener<DashboardArm>(clave);
    if (cacheado) return cacheado;
    const datos = await this.calcular(new Date());
    await this.cache.guardar(clave, datos, CACHE_TTL_SEGUNDOS);
    return datos;
  }

  private async calcular(ahora: Date): Promise<DashboardArm> {
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const inicioMesAnterior = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1);
    const inicioSeisMeses = new Date(ahora.getFullYear(), ahora.getMonth() - 5, 1);
    const hace90Dias = new Date(ahora.getTime() - 90 * 86_400_000);
    const limiteSinRespuesta = new Date(ahora.getTime() - DIAS_SIN_RESPUESTA * 86_400_000);

    const [clientes, cotizaciones, fuentes, etapas, conPrimerContacto, decididas, sinRespuesta, vencidas, recientes] =
      await Promise.all([
        this.prisma.cliente.findMany({
          where: { activo: true, createdAt: { gte: inicioSeisMeses } },
          select: { createdAt: true, etapa: true },
        }),
        this.prisma.cotizacion.findMany({
          where: { createdAt: { gte: inicioSeisMeses }, moneda: 'PEN' },
          select: { createdAt: true, estado: true, total: true },
        }),
        this.prisma.cliente.groupBy({ by: ['origen'], where: { activo: true }, _count: { _all: true } }),
        this.prisma.cliente.groupBy({ by: ['etapa'], where: { activo: true }, _count: { _all: true } }),
        this.prisma.cliente.findMany({
          where: { activo: true, primerContactoAt: { not: null }, createdAt: { gte: hace90Dias } },
          select: { createdAt: true, primerContactoAt: true },
        }),
        this.prisma.cotizacion.groupBy({
          by: ['estado'],
          where: { estado: { in: [...APROBADAS, ...NO_APROBADAS] } },
          _count: { _all: true },
        }),
        this.prisma.cotizacion.findMany({
          where: { estado: EstadoCotizacion.ENVIADA, updatedAt: { lt: limiteSinRespuesta } },
          select: { id: true, numero: true, updatedAt: true, cliente: { select: { nombre: true } } },
          orderBy: { updatedAt: 'asc' },
          take: 3,
        }),
        this.prisma.actividad.findMany({
          where: { estado: EstadoActividad.PENDIENTE, inicio: { lt: ahora } },
          select: { titulo: true, tipo: true, inicio: true, cliente: { select: { nombre: true } } },
          orderBy: { inicio: 'asc' },
          take: 3,
        }),
        this.prisma.cliente.findMany({
          where: { activo: true },
          select: {
            id: true, nombre: true, razonSocial: true, rubro: true, distrito: true,
            origen: true, etapa: true, puntaje: true, createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
      ]);

    // Serie de los últimos 6 meses (incluye meses en cero para que el gráfico no salte)
    const porMes = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(ahora.getFullYear(), ahora.getMonth() - 5 + i, 1);
      return { clave: claveMes(d), mes: MESES[d.getMonth()], contactos: 0, convertidos: 0, cotizado: 0, aprobado: 0 };
    });
    const indice = new Map(porMes.map((m, i) => [m.clave, i]));
    for (const c of clientes) {
      const m = porMes[indice.get(claveMes(c.createdAt)) ?? -1];
      if (!m) continue;
      m.contactos += 1;
      if (c.etapa === EtapaComercial.CLIENTE) m.convertidos += 1;
    }
    for (const c of cotizaciones) {
      const m = porMes[indice.get(claveMes(c.createdAt)) ?? -1];
      if (!m) continue;
      const total = Number(c.total);
      m.cotizado += total;
      if (APROBADAS.includes(c.estado)) m.aprobado += total;
    }

    const conteoEtapa = Object.fromEntries(etapas.map((e) => [e.etapa, e._count._all])) as Partial<Record<EtapaComercial, number>>;
    const fueraDeProspecto = etapas.filter((e) => e.etapa !== EtapaComercial.PROSPECTO).reduce((a, e) => a + e._count._all, 0);

    const horas = conPrimerContacto.map((c) => (c.primerContactoAt!.getTime() - c.createdAt.getTime()) / 3_600_000);
    const primeraRespuestaHoras = horas.length ? Math.round((horas.reduce((a, h) => a + h, 0) / horas.length) * 10) / 10 : null;

    const aprobadas = decididas.filter((d) => APROBADAS.includes(d.estado)).reduce((a, d) => a + d._count._all, 0);
    const totalDecididas = decididas.reduce((a, d) => a + d._count._all, 0);

    // "27-set." trae su propio punto; se quita para no duplicarlo al cerrar la oración
    const fecha = (d: Date) => d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }).replace(/\.$/, '');
    const pendientes: DashboardArm['pendientes'] = [
      ...sinRespuesta.map((c) => ({
        tipo: 'COTIZACION' as const,
        titulo: `${c.numero} sin respuesta`,
        detalle: `${c.cliente.nombre} · enviada el ${fecha(c.updatedAt)}. Hacer seguimiento.`,
        enlace: '/cotizaciones',
      })),
      ...vencidas.map((a) => ({
        tipo: 'ACTIVIDAD' as const,
        titulo: a.titulo,
        detalle: `${a.tipo.toLowerCase()}${a.cliente ? ` con ${a.cliente.nombre}` : ''} · era el ${fecha(a.inicio)}. Marcar hecha o reprogramar.`,
        enlace: '/calendario',
      })),
    ];

    const mesActual = porMes[porMes.length - 1];
    return {
      contactosMes: mesActual.contactos,
      contactosMesAnterior: porMes[porMes.length - 2].contactos,
      conversion: porcentaje(conteoEtapa.CLIENTE ?? 0, fueraDeProspecto),
      primeraRespuestaHoras,
      tasaCierre: porcentaje(aprobadas, totalDecididas),
      cotizadoMes: Math.round(mesActual.cotizado * 100) / 100,
      porMes: porMes.map(({ clave: _clave, ...m }) => ({ ...m, cotizado: Math.round(m.cotizado), aprobado: Math.round(m.aprobado) })),
      porFuente: fuentes.map((f) => ({ origen: f.origen, total: f._count._all })).sort((a, b) => b.total - a.total),
      pendientes,
      recientes,
    };
  }
}
