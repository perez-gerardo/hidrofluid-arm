'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Briefcase, Calendar, DollarSign, Download, Filter, Loader2, Users } from 'lucide-react';
import api from '@/lib/api';
import type { Cliente, Cotizacion, OrdenTrabajo } from '@/types/domain';
import type { IngresosChartItem, ServiciosChartItem } from './ReportsCharts';

const IngresosBarChart = dynamic(
  () => import('./ReportsCharts').then((m) => m.IngresosBarChart),
  { ssr: false, loading: () => <div className="h-[350px] animate-pulse bg-white/5 rounded-xl" /> }
);

const ServiciosPieChart = dynamic(
  () => import('./ReportsCharts').then((m) => m.ServiciosPieChart),
  { ssr: false, loading: () => <div className="h-[350px] animate-pulse bg-white/5 rounded-xl" /> }
);

type ClientesResponse = Cliente[] | { datos: Cliente[]; meta?: unknown };
type Periodo = 'diario' | 'semanal' | 'mensual' | 'anual';

function normalizarClientes(respuesta: ClientesResponse): Cliente[] {
  return Array.isArray(respuesta) ? respuesta : respuesta.datos;
}

function inicioPeriodo(periodo: Periodo) {
  const fecha = new Date();
  fecha.setHours(0, 0, 0, 0);

  if (periodo === 'semanal') {
    const dia = fecha.getDay() || 7;
    fecha.setDate(fecha.getDate() - dia + 1);
  }

  if (periodo === 'mensual') {
    fecha.setDate(1);
  }

  if (periodo === 'anual') {
    fecha.setMonth(0, 1);
  }

  return fecha;
}

function estaEnPeriodo(fecha: string, periodo: Periodo) {
  return new Date(fecha) >= inicioPeriodo(periodo);
}

function etiquetaPorPeriodo(fecha: string, periodo: Periodo) {
  const date = new Date(fecha);

  if (periodo === 'diario') {
    return date.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  }

  if (periodo === 'semanal') {
    return date.toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit' });
  }

  if (periodo === 'anual') {
    return date.toLocaleDateString('es-PE', { month: 'short' });
  }

  return date.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

function moneda(valor: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    maximumFractionDigits: 2,
  }).format(valor);
}

export default function ReportsView() {
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [periodo, setPeriodo] = useState<Periodo>('mensual');
  const [tipo, setTipo] = useState('operativo');
  const [mensaje, setMensaje] = useState('');
  const [loading, setLoading] = useState(true);
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    setMensaje('');
    try {
      const [ordenesRes, clientesRes, cotizacionesRes] = await Promise.all([
        api.get<OrdenTrabajo[]>('/api/v1/ordenes'),
        api.get<ClientesResponse>('/api/v1/clientes'),
        api.get<Cotizacion[]>('/api/v1/cotizaciones'),
      ]);

      setOrdenes(ordenesRes.data);
      setClientes(normalizarClientes(clientesRes.data));
      setCotizaciones(cotizacionesRes.data);
    } catch {
      setMensaje('No se pudieron cargar las estadisticas. Verifica backend, sesion y conexion local.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const stats = useMemo(() => {
    const ordenesPeriodo = ordenes.filter((orden) => estaEnPeriodo(orden.createdAt, periodo));
    const cotizacionesPeriodo = cotizaciones.filter((cotizacion) => estaEnPeriodo(cotizacion.createdAt, periodo));
    const clientesPeriodo = clientes.filter((cliente) => estaEnPeriodo(cliente.createdAt, periodo));
    const completadas = ordenesPeriodo.filter((orden) => orden.estado === 'COMPLETADA');
    const canceladas = ordenesPeriodo.filter((orden) => orden.estado === 'CANCELADA');
    const activas = ordenesPeriodo.filter((orden) => orden.estado === 'PENDIENTE' || orden.estado === 'EN_PROCESO');
    const ingresosEjecutados = completadas.reduce((acc, orden) => acc + Number(orden.costoEjecutado ?? orden.cotizacion?.total ?? 0), 0);
    const ingresosCotizados = cotizacionesPeriodo
      .filter((cotizacion) => cotizacion.estado !== 'RECHAZADA')
      .reduce((acc, cotizacion) => acc + Number(cotizacion.total ?? 0), 0);
    const totalOperativo = completadas.length + canceladas.length;
    const eficiencia = totalOperativo > 0 ? Math.round((completadas.length / totalOperativo) * 100) : 0;

    const ingresosPorEtiqueta = new Map<string, number>();
    cotizacionesPeriodo
      .filter((cotizacion) => cotizacion.estado !== 'RECHAZADA')
      .forEach((cotizacion) => {
        const etiqueta = etiquetaPorPeriodo(cotizacion.createdAt, periodo);
        ingresosPorEtiqueta.set(etiqueta, (ingresosPorEtiqueta.get(etiqueta) ?? 0) + Number(cotizacion.total ?? 0));
      });

    const ingresosChart: IngresosChartItem[] = Array.from(ingresosPorEtiqueta.entries()).map(([name, ingresos]) => ({
      name,
      ingresos,
    }));

    const serviciosChart: ServiciosChartItem[] = [
      { name: 'Pendientes', value: ordenesPeriodo.filter((orden) => orden.estado === 'PENDIENTE').length, color: '#FB923C' },
      { name: 'En proceso', value: ordenesPeriodo.filter((orden) => orden.estado === 'EN_PROCESO').length, color: '#60A5FA' },
      { name: 'Completadas', value: completadas.length, color: '#22C55E' },
      { name: 'Canceladas', value: canceladas.length, color: '#EF4444' },
    ];

    return {
      ordenesPeriodo,
      cotizacionesPeriodo,
      clientesPeriodo,
      activas,
      completadas,
      canceladas,
      ingresosEjecutados,
      ingresosCotizados,
      eficiencia,
      ingresosChart,
      serviciosChart,
    };
  }, [clientes, cotizaciones, ordenes, periodo]);

  const summaryCards = [
    { label: 'Ingresos cotizados', value: moneda(stats.ingresosCotizados), icon: DollarSign, color: 'text-brand-blue', bg: 'bg-brand-blue/10' },
    { label: 'Ingresos ejecutados', value: moneda(stats.ingresosEjecutados), icon: Briefcase, color: 'text-brand-neon', bg: 'bg-brand-neon/10' },
    { label: 'Eficiencia operativa', value: `${stats.eficiencia}%`, icon: Activity, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'OT del periodo', value: String(stats.ordenesPeriodo.length), icon: Calendar, color: 'text-orange-400', bg: 'bg-orange-500/10' },
    { label: 'Clientes nuevos', value: String(stats.clientesPeriodo.length), icon: Users, color: 'text-cyan-300', bg: 'bg-cyan-500/10' },
    { label: 'Cotizaciones', value: String(stats.cotizacionesPeriodo.length), icon: DollarSign, color: 'text-emerald-300', bg: 'bg-emerald-500/10' },
  ];

  const exportar = () => {
    const contenido = [
      'Reporte Hidrofluid Service',
      `Periodo: ${periodo}`,
      `Tipo: ${tipo}`,
      `Ingresos cotizados: ${moneda(stats.ingresosCotizados)}`,
      `Ingresos ejecutados: ${moneda(stats.ingresosEjecutados)}`,
      `Eficiencia operativa: ${stats.eficiencia}%`,
      `OT registradas: ${stats.ordenesPeriodo.length}`,
      `Clientes nuevos: ${stats.clientesPeriodo.length}`,
      `Cotizaciones: ${stats.cotizacionesPeriodo.length}`,
      'Nota: exportacion local de prueba; el PDF formal se conectara al backend/reporting.',
    ].join('\n');
    const blob = new Blob([contenido], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reporte-hidrofluid-${periodo}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    setMensaje('Reporte exportado como archivo local.');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Reportes y Analitica</h1>
          <p className="text-text-secondary mt-1">Visualiza el rendimiento financiero y operativo.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setMostrarFiltros((actual) => !actual)} className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border-subtle text-sm text-text-secondary hover:bg-white/5 transition-colors">
            <Filter className="w-4 h-4" />
            Filtros
          </button>
          <button onClick={exportar} className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold">
            <Download className="w-4 h-4" />
            Exportar PDF
          </button>
        </div>
      </div>

      {mensaje && <p className="rounded-xl border border-brand-blue/20 bg-brand-blue/10 p-3 text-sm text-brand-blue">{mensaje}</p>}

      {loading && (
        <div className="glass-card p-6 flex items-center gap-3 text-text-secondary">
          <Loader2 className="h-5 w-5 animate-spin text-brand-blue" />
          Cargando estadisticas desde la API local...
        </div>
      )}

      {mostrarFiltros && (
        <div className="glass-card p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="space-y-1">
            <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-secondary"><Calendar className="h-3.5 w-3.5" />Periodo</span>
            <select value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary">
              <option value="diario">Diario</option>
              <option value="semanal">Semanal</option>
              <option value="mensual">Mensual</option>
              <option value="anual">Anual</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Tipo de reporte</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary">
              <option value="operativo">Operativo</option>
              <option value="financiero">Financiero</option>
              <option value="marketing">Marketing</option>
            </select>
          </label>
          <div className="rounded-xl border border-border-subtle bg-white/5 p-3 text-sm text-text-secondary">
            Vista activa: {periodo} / {tipo}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-8">Ingresos por periodo</h3>
          <div className="h-[350px] min-h-[350px] w-full">
            <IngresosBarChart data={stats.ingresosChart} />
          </div>
        </div>
        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-8">Distribucion de Servicios</h3>
          <div className="h-[350px] min-h-[350px] w-full">
            <ServiciosPieChart data={stats.serviciosChart} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {summaryCards.map((card) => (
          <div key={card.label} className="glass-card p-6 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl ${card.bg} flex items-center justify-center ${card.color}`}>
              <card.icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-text-secondary uppercase tracking-wider">{card.label}</p>
              <p className="text-2xl font-bold text-text-primary">{card.value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
