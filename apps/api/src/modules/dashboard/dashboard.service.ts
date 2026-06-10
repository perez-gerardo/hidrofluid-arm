import { Injectable } from '@nestjs/common';
import { EstadoCotizacion, EstadoOT } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';

export interface DashboardKpis {
  ordenesDelDia: number;
  ingresosMensuales: number;
  clientesActivos: number;
  serviciosPendientes: number;
  /// Suma de costoEjecutado (inversión en materiales/repuestos) de OTs completadas en el mes
  inversionMes: number;
  /// Ganancia neta del mes: total cotizado − inversión, sobre OTs completadas
  margenMes: number;
  /// Promedio de días entre fechaInicio y fechaFin de OTs completadas en el mes
  diasPromedioCierre: number;
  ingresosPorDia: { fecha: string; etiqueta: string; ingresos: number }[];
  serviciosPorDia: { fecha: string; etiqueta: string; servicios: number }[];
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async obtenerKpis(rangoDias = 7): Promise<DashboardKpis> {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const limiteRango = new Date(hoy);
    limiteRango.setDate(limiteRango.getDate() - rangoDias + 1);

    const [ordenes, clientesActivos, cotizacionesMes, cotizacionesRango] = await Promise.all([
      this.prisma.ordenTrabajo.findMany({
        select: {
          id: true,
          estado: true,
          createdAt: true,
          fechaInicio: true,
          fechaFin: true,
          costoEjecutado: true,
          cotizacion: { select: { total: true } },
        },
      }),
      this.prisma.cliente.count({ where: { activo: true } }),
      this.prisma.cotizacion.findMany({
        where: {
          createdAt: { gte: inicioMes },
          estado: { in: [EstadoCotizacion.APROBADA, EstadoCotizacion.CONVERTIDA_OT] },
        },
        select: { total: true, createdAt: true },
      }),
      this.prisma.cotizacion.findMany({
        where: { createdAt: { gte: limiteRango } },
        select: { total: true, createdAt: true, estado: true },
      }),
    ]);

    const ordenesDelDia = ordenes.filter((o) => {
      const d = new Date(o.createdAt);
      return d >= hoy;
    }).length;

    const serviciosPendientes = ordenes.filter(
      (o) => o.estado === EstadoOT.PENDIENTE || o.estado === EstadoOT.EN_PROCESO,
    ).length;

    const ingresosMensuales = cotizacionesMes.reduce(
      (sum, c) => sum + Number(c.total),
      0,
    );

    // ─── Finanzas reales: OTs completadas cuyo cierre cae en el mes actual ───
    const completadasMes = ordenes.filter((o) => {
      if (o.estado !== EstadoOT.COMPLETADA) return false;
      const cierre = o.fechaFin ?? o.createdAt;
      return new Date(cierre) >= inicioMes;
    });

    const inversionMes = completadasMes.reduce(
      (sum, o) => sum + Number(o.costoEjecutado ?? 0),
      0,
    );

    // Margen = lo que pagó el cliente (total cotización) − lo invertido en el trabajo
    const margenMes = completadasMes.reduce(
      (sum, o) => sum + (Number(o.cotizacion?.total ?? 0) - Number(o.costoEjecutado ?? 0)),
      0,
    );

    const conFechas = completadasMes.filter((o) => o.fechaFin);
    const diasPromedioCierre = conFechas.length
      ? Math.round(
          (conFechas.reduce(
            (sum, o) =>
              sum + Math.max(0, new Date(o.fechaFin as Date).getTime() - new Date(o.fechaInicio).getTime()),
            0,
          ) / conFechas.length / 86_400_000) * 10,
        ) / 10
      : 0;

    const ingresosPorDia = this.agruparIngresosPorDia(
      cotizacionesRango.filter((c) =>
        c.estado === EstadoCotizacion.APROBADA || c.estado === EstadoCotizacion.CONVERTIDA_OT,
      ),
      rangoDias,
    );

    const serviciosPorDia = this.agruparServiciosPorDia(
      ordenes.filter((o) => new Date(o.createdAt) >= limiteRango),
      rangoDias,
    );

    return {
      ordenesDelDia,
      ingresosMensuales,
      clientesActivos,
      serviciosPendientes,
      inversionMes,
      margenMes,
      diasPromedioCierre,
      ingresosPorDia,
      serviciosPorDia,
    };
  }

  private agruparIngresosPorDia(
    items: { createdAt: Date; total: unknown }[],
    dias: number,
  ) {
    return this.iterarDias(dias, (dia, fin) => {
      const delDia = items.filter((item) => {
        const f = new Date(item.createdAt);
        return f >= dia && f <= fin;
      });
      const ingresos = delDia.reduce((s, c) => s + Number(c.total), 0);
      return {
        fecha: dia.toISOString().slice(0, 10),
        etiqueta: dia.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }),
        ingresos,
      };
    });
  }

  private agruparServiciosPorDia(items: { createdAt: Date }[], dias: number) {
    return this.iterarDias(dias, (dia, fin) => {
      const servicios = items.filter((item) => {
        const f = new Date(item.createdAt);
        return f >= dia && f <= fin;
      }).length;
      return {
        fecha: dia.toISOString().slice(0, 10),
        etiqueta: dia.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }),
        servicios,
      };
    });
  }

  private iterarDias<T>(dias: number, fn: (dia: Date, fin: Date) => T): T[] {
    const resultado: T[] = [];
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    for (let i = dias - 1; i >= 0; i--) {
      const dia = new Date(hoy);
      dia.setDate(dia.getDate() - i);
      const fin = new Date(dia);
      fin.setHours(23, 59, 59, 999);
      resultado.push(fn(dia, fin));
    }

    return resultado;
  }
}
