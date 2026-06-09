'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Briefcase, Calendar, DollarSign, Download, Loader2, Users } from 'lucide-react';
import * as XLSX from 'xlsx';
import api from '@/lib/api';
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

export default function ReportsView() {
  const hoy = new Date();
  const [mes, setMes] = useState(hoy.getMonth());
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [mensaje, setMensaje] = useState('');
  const [loading, setLoading] = useState(true);
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    setMensaje('');
    try {
      const [oRes, cRes, qRes] = await Promise.all([
        api.get<OrdenTrabajo[]>('/api/v1/ordenes'),
        api.get<ClientesResponse>('/api/v1/clientes'),
        api.get<Cotizacion[]>('/api/v1/cotizaciones'),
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

  useEffect(() => { cargarDatos(); }, [cargarDatos]);

  const stats = useMemo(() => {
    const ordenesPeriodo = ordenes.filter((o) => enMesAnio(o.createdAt, mes, anio));
    const cotizacionesPeriodo = cotizaciones.filter((c) => enMesAnio(c.createdAt, mes, anio));
    const clientesPeriodo = clientes.filter((c) => enMesAnio(c.createdAt, mes, anio));

    const completadas = ordenesPeriodo.filter((o) => o.estado === 'COMPLETADA');
    const canceladas = ordenesPeriodo.filter((o) => o.estado === 'CANCELADA');
    const enProceso = ordenesPeriodo.filter((o) => o.estado === 'EN_PROCESO');
    const pendientes = ordenesPeriodo.filter((o) => o.estado === 'PENDIENTE');

    const ingresosEjecutados = completadas.reduce(
      (acc, o) => acc + Number(o.costoEjecutado ?? o.cotizacion?.total ?? 0), 0
    );
    const ingresosCotizados = cotizacionesPeriodo
      .filter((c) => c.estado !== 'RECHAZADA')
      .reduce((acc, c) => acc + Number(c.total ?? 0), 0);

    const totalOp = completadas.length + canceladas.length;
    const eficiencia = totalOp > 0 ? Math.round((completadas.length / totalOp) * 100) : 0;

    const porDia = new Map<string, number>();
    cotizacionesPeriodo
      .filter((c) => c.estado !== 'RECHAZADA')
      .forEach((c) => {
        const k = etiquetaDia(c.createdAt);
        porDia.set(k, (porDia.get(k) ?? 0) + Number(c.total ?? 0));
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
      ingresosChart, serviciosChart,
    };
  }, [clientes, cotizaciones, ordenes, mes, anio]);

  const exportarExcel = () => {
    const etiquetaPeriodo = `${MESES[mes]} ${anio}`;
    const wb = XLSX.utils.book_new();

    // --- Hoja 1: Resumen ---
    const resumenData = [
      ['REPORTE HIDROFLUID SERVICE S.A.C.'],
      [`Periodo: ${etiquetaPeriodo}`],
      [],
      ['INDICADOR', 'VALOR'],
      ['Ingresos cotizados (S/)', stats.ingresosCotizados],
      ['Ingresos ejecutados (S/)', stats.ingresosEjecutados],
      ['Eficiencia operativa (%)', stats.eficiencia],
      ['Órdenes del periodo', stats.ordenesPeriodo.length],
      ['  - Completadas', stats.completadas.length],
      ['  - En proceso', stats.enProceso.length],
      ['  - Pendientes', stats.pendientes.length],
      ['  - Canceladas', stats.canceladas.length],
      ['Clientes nuevos', stats.clientesPeriodo.length],
      ['Cotizaciones emitidas', stats.cotizacionesPeriodo.length],
      [],
      ['FÓRMULAS DE VERIFICACIÓN'],
      ['Total ordenes (suma)', { f: 'E6+E7+E8+E9' }],
      ['% Completadas sobre total', { f: 'E6/E9' }],
    ];
    const wsResumen = XLSX.utils.aoa_to_sheet(resumenData);
    wsResumen['!cols'] = [{ wch: 32 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');

    // --- Hoja 2: Órdenes de trabajo ---
    const ordenesRows = [
      ['N° Orden', 'Cliente', 'Estado', 'Prioridad', 'Costo ejecutado (S/)', 'Total cotización (S/)', 'Fecha creación'],
      ...stats.ordenesPeriodo.map((o) => [
        o.numero ?? '',
        o.cliente?.nombre ?? '',
        o.estado,
        o.prioridad ?? '',
        Number(o.costoEjecutado ?? 0),
        Number(o.cotizacion?.total ?? 0),
        new Date(o.createdAt).toLocaleDateString('es-PE'),
      ]),
      [],
      ['', '', '', 'TOTAL EJECUTADO', { f: `SUM(E2:E${stats.ordenesPeriodo.length + 1})` }],
    ];
    const wsOrdenes = XLSX.utils.aoa_to_sheet(ordenesRows);
    wsOrdenes['!cols'] = [{ wch: 16 }, { wch: 26 }, { wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 22 }, { wch: 16 }];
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
        c.ruc ?? c.dni ?? '',
        c.email ?? '',
        new Date(c.createdAt).toLocaleDateString('es-PE'),
      ]),
    ];
    const wsCli = XLSX.utils.aoa_to_sheet(clientesRows);
    wsCli['!cols'] = [{ wch: 28 }, { wch: 12 }, { wch: 14 }, { wch: 28 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, wsCli, 'Clientes nuevos');

    XLSX.writeFile(wb, `reporte-hidrofluid-${MESES[mes].toLowerCase()}-${anio}.xlsx`);
    setMensaje(`Reporte Excel exportado: ${etiquetaPeriodo}`);
  };

  const aniosDisponibles = Array.from({ length: 4 }, (_, i) => hoy.getFullYear() - i);

  const summaryCards = [
    { label: 'Ingresos cotizados',  value: moneda(stats.ingresosCotizados),  icon: DollarSign, color: 'text-brand-copper',    bg: 'bg-brand-copper/10' },
    { label: 'Ingresos ejecutados', value: moneda(stats.ingresosEjecutados), icon: Briefcase,  color: 'text-brand-verdigris', bg: 'bg-brand-verdigris/10' },
    { label: 'Eficiencia operativa',value: `${stats.eficiencia}%`,           icon: Activity,   color: 'text-purple-400',      bg: 'bg-purple-500/10' },
    { label: 'OT del periodo',      value: String(stats.ordenesPeriodo.length), icon: Calendar, color: 'text-orange-400',     bg: 'bg-orange-500/10' },
    { label: 'Clientes nuevos',     value: String(stats.clientesPeriodo.length), icon: Users,  color: 'text-amber-300',       bg: 'bg-amber-500/10' },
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
            className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-bg-main transition-colors hover:bg-brand-copper-hover"
          >
            <Download className="h-4 w-4" />
            Exportar Excel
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
