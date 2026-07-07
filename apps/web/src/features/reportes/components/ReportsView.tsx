'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Briefcase, Calendar, DollarSign, Download, Loader2, PiggyBank, Timer, Users } from 'lucide-react';
import { cachedGet } from '@/lib/api';
import type { Cliente, Cotizacion, OrdenTrabajo } from '@/types/domain';
import type { IngresosChartItem, ServiciosChartItem } from './ReportsCharts';

const IngresosBarChart = dynamic(
  () => import('./ReportsCharts').then((m) => m.IngresosBarChart),
  { ssr: false, loading: () => <div className="h-[220px] animate-pulse rounded-xl bg-white/5" /> }
);
const ServiciosPieChart = dynamic(
  () => import('./ReportsCharts').then((m) => m.ServiciosPieChart),
  { ssr: false, loading: () => <div className="h-[220px] animate-pulse rounded-xl bg-white/5" /> }
);

type ClientesResponse = Cliente[] | { datos: Cliente[]; meta?: unknown };

function normalizarClientes(res: ClientesResponse): Cliente[] {
  return Array.isArray(res) ? res : res.datos;
}

function moneda(v: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', maximumFractionDigits: 2 }).format(v);
}

function enMesAnio(fecha: string, mes: number, anio: number) {
  const d = new Date(fecha);
  return d.getFullYear() === anio && d.getMonth() === mes;
}

function etiquetaDia(fecha: string) {
  return new Date(fecha).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

interface ReportsViewProps {
  initialOrdenes?: OrdenTrabajo[];
  initialClientes?: Cliente[];
  initialCotizaciones?: Cotizacion[];
}

export default function ReportsView({
  initialOrdenes,
  initialClientes,
  initialCotizaciones,
}: ReportsViewProps) {
  const hoy = new Date();
  const [mes, setMes] = useState(hoy.getMonth());
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [mensaje, setMensaje] = useState('');
  const [loading, setLoading] = useState(!(initialOrdenes && initialClientes && initialCotizaciones));
  const [exportando, setExportando] = useState(false);
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>(initialOrdenes ?? []);
  const [clientes, setClientes] = useState<Cliente[]>(initialClientes ?? []);
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>(initialCotizaciones ?? []);

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    setMensaje('');
    try {
      const [oRes, cRes, qRes] = await Promise.all([
        cachedGet<OrdenTrabajo[]>('/api/v1/ordenes', { ttlMs: 90_000 }),
        cachedGet<ClientesResponse>('/api/v1/clientes?limite=1000', { ttlMs: 90_000 }),
        cachedGet<Cotizacion[]>('/api/v1/cotizaciones', { ttlMs: 90_000 }),
      ]);
      setOrdenes(oRes.data);
      setClientes(normalizarClientes(cRes.data));
      setCotizaciones(qRes.data);
    } catch {
      setMensaje('No se pudieron cargar las estadisticas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialOrdenes && initialClientes && initialCotizaciones) {
      return;
    }
    void cargarDatos();
  }, [cargarDatos, initialClientes, initialCotizaciones, initialOrdenes]);

  const stats = useMemo(() => {
    const ordenesPeriodo = ordenes.filter((o) => enMesAnio(o.createdAt, mes, anio));
    const cotizacionesPeriodo = cotizaciones.filter((c) => enMesAnio(c.createdAt, mes, anio));
    const clientesPeriodo = clientes.filter((c) => enMesAnio(c.createdAt, mes, anio));

    const completadas = ordenesPeriodo.filter((o) => o.estado === 'COMPLETADA');
    const canceladas = ordenesPeriodo.filter((o) => o.estado === 'CANCELADA');
    const enProceso = ordenesPeriodo.filter((o) => o.estado === 'EN_PROCESO');
    const pendientes = ordenesPeriodo.filter((o) => o.estado === 'PENDIENTE');

    // Lo que pagó el cliente por los trabajos completados (total de la cotización)
    const ingresosEjecutados = completadas.reduce(
      (acc, o) => acc + Number(o.cotizacion?.total ?? 0), 0
    );
    // Lo que invirtió Hidrofluid en materiales/repuestos para esos trabajos
    const inversionPeriodo = completadas.reduce(
      (acc, o) => acc + Number(o.costoEjecutado ?? 0), 0
    );
    // Ganancia neta real de la empresa
    const margenReal = ingresosEjecutados - inversionPeriodo;

    // Días de demora promedio (fechaFin − fechaInicio) sobre completadas con fecha de cierre
    const conFechas = completadas.filter((o) => o.fechaFin);
    const diasPromedio = conFechas.length
      ? Math.round(
          (conFechas.reduce(
            (acc, o) => acc + Math.max(0, new Date(o.fechaFin as string).getTime() - new Date(o.fechaInicio).getTime()),
            0,
          ) / conFechas.length / 86_400_000) * 10,
        ) / 10
      : 0;

    const ingresosCotizados = cotizacionesPeriodo
      .filter((c) => c.estado !== 'RECHAZADA')
      .reduce((acc, c) => acc + Number(c.total ?? 0), 0);

    const totalOp = completadas.length + canceladas.length;
    const eficiencia = totalOp > 0 ? Math.round((completadas.length / totalOp) * 100) : 0;

    const porDia = new Map<string, number>();
    completadas
      .filter((o) => o.fechaFin)
      .forEach((o) => {
        const k = etiquetaDia(o.fechaFin as string);
        porDia.set(k, (porDia.get(k) ?? 0) + Number(o.cotizacion?.total ?? 0));
      });

    const ingresosChart: IngresosChartItem[] = Array.from(porDia.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, ingresos]) => ({ name, ingresos }));

    const serviciosChart: ServiciosChartItem[] = [
      { name: 'Pendientes',  value: pendientes.length,  color: '#FB923C' },
      { name: 'En proceso',  value: enProceso.length,   color: '#60A5FA' },
      { name: 'Completadas', value: completadas.length, color: '#4FA89B' },
      { name: 'Canceladas',  value: canceladas.length,  color: '#EF4444' },
    ];

    return {
      ordenesPeriodo, cotizacionesPeriodo, clientesPeriodo,
      completadas, canceladas, enProceso, pendientes,
      ingresosEjecutados, ingresosCotizados, eficiencia,
      inversionPeriodo, margenReal, diasPromedio,
      ingresosChart, serviciosChart,
    };
  }, [clientes, cotizaciones, ordenes, mes, anio]);

  const exportarExcel = async () => {
    setExportando(true);
    // xlsx pesa ~600KB minificado: se carga solo al exportar, no en el bundle inicial de /reportes
    const XLSX = await import('xlsx');
    const etiquetaPeriodo = `${MESES[mes]} ${anio}`;
    const wb = XLSX.utils.book_new();

    // --- Hoja 1: Resumen ---
    const resumenData = [
      ['REPORTE HIDROFLUID SERVICE S.A.C.'],
      [`Periodo: ${etiquetaPeriodo}`],
      [],
      ['INDICADOR', 'VALOR'],
      ['Ingresos cotizados (S/)', stats.ingresosCotizados],              // B5
      ['Ingresos cobrados por trabajos (S/)', stats.ingresosEjecutados], // B6
      ['Inversión en trabajos (S/)', stats.inversionPeriodo],            // B7
      ['Margen de ganancia real (S/)', stats.margenReal],                // B8
      ['Días de demora promedio', stats.diasPromedio],                   // B9
      ['Eficiencia operativa (%)', stats.eficiencia],                    // B10
      ['Órdenes del periodo', stats.ordenesPeriodo.length],              // B11
      ['  - Completadas', stats.completadas.length],                     // B12
      ['  - En proceso', stats.enProceso.length],                        // B13
      ['  - Pendientes', stats.pendientes.length],                       // B14
      ['  - Canceladas', stats.canceladas.length],                       // B15
      ['Clientes nuevos', stats.clientesPeriodo.length],                 // B16
      ['Cotizaciones emitidas', stats.cotizacionesPeriodo.length],       // B17
      [],
      ['FÓRMULAS DE VERIFICACIÓN'],
      ['Margen = Cobrado − Inversión', { f: 'B6-B7' }],
      ['Total órdenes (suma de estados)', { f: 'B12+B13+B14+B15' }],
    ];
    const wsResumen = XLSX.utils.aoa_to_sheet(resumenData);
    wsResumen['!cols'] = [{ wch: 32 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');

    // --- Hoja 2: Órdenes de trabajo (con finanzas por OT) ---
    const filaUltima = stats.ordenesPeriodo.length + 1;
    const ordenesRows = [
      ['N° Orden', 'Cliente', 'Estado', 'Prioridad', 'Total cotización (S/)', 'Inversión (S/)', 'Margen (S/)', 'Días demora', 'Fecha creación'],
      ...stats.ordenesPeriodo.map((o) => {
        const totalCot = Number(o.cotizacion?.total ?? 0);
        const inversion = Number(o.costoEjecutado ?? 0);
        const dias = o.fechaFin
          ? Math.max(0, Math.round((new Date(o.fechaFin).getTime() - new Date(o.fechaInicio).getTime()) / 86_400_000))
          : '';
        return [
          o.numero ?? '',
          o.cliente?.nombre ?? '',
          o.estado,
          o.prioridad ?? '',
          totalCot,
          inversion,
          o.estado === 'COMPLETADA' ? totalCot - inversion : '',
          dias,
          new Date(o.createdAt).toLocaleDateString('es-PE'),
        ];
      }),
      [],
      ['', '', '', 'TOTALES', { f: `SUM(E2:E${filaUltima})` }, { f: `SUM(F2:F${filaUltima})` }, { f: `SUM(G2:G${filaUltima})` }],
    ];
    const wsOrdenes = XLSX.utils.aoa_to_sheet(ordenesRows);
    wsOrdenes['!cols'] = [{ wch: 16 }, { wch: 26 }, { wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsOrdenes, 'Órdenes');

    // --- Hoja 3: Cotizaciones ---
    const cotizRows = [
      ['N° Cotización', 'Cliente', 'Estado', 'Total (S/)', 'Fecha'],
      ...stats.cotizacionesPeriodo.map((c) => [
        c.numero ?? '',
        c.cliente?.nombre ?? '',
        c.estado,
        Number(c.total ?? 0),
        new Date(c.createdAt).toLocaleDateString('es-PE'),
      ]),
      [],
      ['', '', 'TOTAL', { f: `SUM(D2:D${stats.cotizacionesPeriodo.length + 1})` }],
    ];
    const wsCot = XLSX.utils.aoa_to_sheet(cotizRows);
    wsCot['!cols'] = [{ wch: 18 }, { wch: 26 }, { wch: 14 }, { wch: 16 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, wsCot, 'Cotizaciones');

    // --- Hoja 4: Clientes nuevos ---
    const clientesRows = [
      ['Nombre', 'Tipo', 'RUC/DNI', 'Email', 'Fecha registro'],
      ...stats.clientesPeriodo.map((c) => [
        c.nombre,
        c.tipoCliente ?? '',
        c.ruc ?? '',
        c.email ?? '',
        new Date(c.createdAt).toLocaleDateString('es-PE'),
      ]),
    ];
    const wsCli = XLSX.utils.aoa_to_sheet(clientesRows);
    wsCli['!cols'] = [{ wch: 28 }, { wch: 12 }, { wch: 14 }, { wch: 28 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsCli, 'Clientes nuevos');

    XLSX.writeFile(wb, `reporte-hidrofluid-${MESES[mes].toLowerCase()}-${anio}.xlsx`);
    setMensaje(`Reporte Excel exportado: ${etiquetaPeriodo}`);
    setExportando(false);
  };

  const aniosDisponibles = Array.from({ length: 4 }, (_, i) => hoy.getFullYear() - i);

  const summaryCards = [
    { label: 'Margen de ganancia real', value: moneda(stats.margenReal),       icon: PiggyBank,  color: 'text-brand-verdigris', bg: 'bg-brand-verdigris/10' },
    { label: 'Inversión en trabajos',   value: moneda(stats.inversionPeriodo), icon: Briefcase,  color: 'text-brand-copper',    bg: 'bg-brand-copper/10' },
    { label: 'Días de demora promedio', value: stats.diasPromedio > 0 ? `${stats.diasPromedio} días` : '—', icon: Timer, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Ingresos cotizados',  value: moneda(stats.ingresosCotizados),  icon: DollarSign, color: 'text-brand-copper',    bg: 'bg-brand-copper/10' },
    { label: 'Ingresos cobrados',   value: moneda(stats.ingresosEjecutados), icon: DollarSign, color: 'text-brand-verdigris', bg: 'bg-brand-verdigris/10' },
    { label: 'Eficiencia operativa',value: `${stats.eficiencia}%`,           icon: Activity,   color: 'text-purple-400',      bg: 'bg-purple-500/10' },
    { label: 'OT del periodo',      value: String(stats.ordenesPeriodo.length), icon: Calendar, color: 'text-orange-400',     bg: 'bg-orange-500/10' },
    { label: 'Clientes nuevos', value: String(stats.clientesPeriodo.length), icon: Users, color: 'text-brand-copper', bg: 'bg-brand-copper/10' },
    { label: 'Cotizaciones',        value: String(stats.cotizacionesPeriodo.length), icon: DollarSign, color: 'text-emerald-300', bg: 'bg-emerald-500/10' },
  ];

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">Reportes y Analítica</h1>
          <p className="mt-1 text-text-secondary">Rendimiento financiero y operativo.</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Selector mes */}
          <select
            value={mes}
            onChange={(e) => setMes(Number(e.target.value))}
            className="rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-brand-copper/50"
          >
            {MESES.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
          {/* Selector año */}
          <select
            value={anio}
            onChange={(e) => setAnio(Number(e.target.value))}
            className="rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-brand-copper/50"
          >
            {aniosDisponibles.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <button
            onClick={exportarExcel}
            disabled={exportando}
            className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-bg-main transition-colors hover:bg-brand-copper-hover disabled:opacity-60"
          >
            {exportando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {exportando ? 'Exportando...' : 'Exportar Excel'}
          </button>
        </div>
      </div>

      {mensaje && (
        <p className="rounded-xl border border-brand-copper/20 bg-brand-copper/10 p-3 text-sm text-brand-copper">
          {mensaje}
        </p>
      )}

      {loading && (
        <div className="glass-card flex items-center gap-3 p-6 text-text-secondary">
          <Loader2 className="h-5 w-5 animate-spin text-brand-copper" />
          Cargando estadísticas...
        </div>
      )}

      {/* Gráficos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="glass-card p-6 lg:col-span-2">
          <h3 className="mb-6 text-base font-semibold text-text-primary">
            Ingresos por día — {MESES[mes]} {anio}
          </h3>
          <div className="h-[240px] w-full">
            <IngresosBarChart data={stats.ingresosChart} />
          </div>
        </div>
        <div className="glass-card p-6">
          <h3 className="mb-2 text-base font-semibold text-text-primary">
            Distribución de Servicios
          </h3>
          <div className="h-[300px] w-full">
            <ServiciosPieChart data={stats.serviciosChart} />
          </div>
        </div>
      </div>

      {/* Tarjetas resumen */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {summaryCards.map((card) => (
          <div key={card.label} className="glass-card flex items-center gap-4 p-6">
            <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${card.bg} ${card.color}`}>
              <card.icon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">{card.label}</p>
              <p className="text-2xl font-bold text-text-primary">{card.value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
