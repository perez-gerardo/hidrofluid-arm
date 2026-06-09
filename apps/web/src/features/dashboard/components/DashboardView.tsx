'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, ClipboardList, Clock, Loader2, Plus, TrendingUp, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import api from '@/lib/api';
import type { Cliente, Cotizacion, OrdenTrabajo } from '@/types/domain';
import type { IngresosDashboardItem, ServiciosDashboardItem } from './DashboardCharts';

const IngresosChart = dynamic(
  () => import('./DashboardCharts').then((m) => m.IngresosChart),
  { ssr: false, loading: () => <div className="h-[300px] animate-pulse bg-white/5 rounded-xl" /> }
);

const ServiciosChart = dynamic(
  () => import('./DashboardCharts').then((m) => m.ServiciosChart),
  { ssr: false, loading: () => <div className="h-[300px] animate-pulse bg-white/5 rounded-xl" /> }
);

type ClientesResponse = Cliente[] | { datos: Cliente[] };

function normalizarClientes(respuesta: ClientesResponse): Cliente[] {
  return Array.isArray(respuesta) ? respuesta : respuesta.datos;
}

function moneda(valor: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    maximumFractionDigits: 2,
  }).format(valor);
}

function mismoDia(fecha: string) {
  const origen = new Date(fecha);
  const hoy = new Date();
  return origen.getFullYear() === hoy.getFullYear()
    && origen.getMonth() === hoy.getMonth()
    && origen.getDate() === hoy.getDate();
}

function enUltimosDias(fecha: string, dias: number) {
  const limite = new Date();
  limite.setDate(limite.getDate() - dias + 1);
  limite.setHours(0, 0, 0, 0);
  return new Date(fecha) >= limite;
}

function etiquetaDia(fecha: string) {
  return new Date(fecha).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

const actividad = [
  'Registrar cliente desde CRM',
  'Crear cotizacion para un servicio solicitado',
  'Aprobar cotizacion antes de convertirla en OT',
  'Cerrar OT y registrar resultado del servicio',
];

export default function DashboardView() {
  const router = useRouter();
  const [rango, setRango] = useState<'7d' | '30d'>('7d');
  const [mostrarActividad, setMostrarActividad] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mensaje, setMensaje] = useState('');
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);

  const cargarDashboard = useCallback(async () => {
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
      setMensaje('No se pudieron cargar los indicadores del dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDashboard();
  }, [cargarDashboard]);

  const datos = useMemo(() => {
    const dias = rango === '7d' ? 7 : 30;
    const ordenesRango = ordenes.filter((orden) => enUltimosDias(orden.createdAt, dias));
    const cotizacionesRango = cotizaciones.filter((cotizacion) => enUltimosDias(cotizacion.createdAt, dias));
    const ordenesDia = ordenes.filter((orden) => mismoDia(orden.createdAt)).length;
    const ingresosMensuales = cotizaciones
      .filter((cotizacion) => {
        const fecha = new Date(cotizacion.createdAt);
        const hoy = new Date();
        return fecha.getFullYear() === hoy.getFullYear()
          && fecha.getMonth() === hoy.getMonth()
          && cotizacion.estado !== 'RECHAZADA';
      })
      .reduce((acc, cotizacion) => acc + Number(cotizacion.total ?? 0), 0);
    const clientesActivos = clientes.filter((cliente) => cliente.activo).length;
    const pendientes = ordenes.filter((orden) => orden.estado === 'PENDIENTE' || orden.estado === 'EN_PROCESO').length;

    const ingresosMap = new Map<string, number>();
    cotizacionesRango
      .filter((cotizacion) => cotizacion.estado !== 'RECHAZADA')
      .forEach((cotizacion) => {
        const etiqueta = etiquetaDia(cotizacion.createdAt);
        ingresosMap.set(etiqueta, (ingresosMap.get(etiqueta) ?? 0) + Number(cotizacion.total ?? 0));
      });

    const serviciosMap = new Map<string, number>();
    ordenesRango.forEach((orden) => {
      const etiqueta = etiquetaDia(orden.createdAt);
      serviciosMap.set(etiqueta, (serviciosMap.get(etiqueta) ?? 0) + 1);
    });

    const ingresosChart: IngresosDashboardItem[] = Array.from(ingresosMap.entries()).map(([name, ingresos]) => ({ name, ingresos }));
    const serviciosChart: ServiciosDashboardItem[] = Array.from(serviciosMap.entries()).map(([name, servicios]) => ({ name, servicios }));

    return {
      stats: [
        { label: 'Ordenes del dia', value: String(ordenesDia), icon: ClipboardList, color: 'text-brand-copper' },
        { label: 'Ingresos mensuales', value: moneda(ingresosMensuales), icon: TrendingUp, color: 'text-brand-verdigris' },
        { label: 'Clientes activos', value: String(clientesActivos), icon: Users, color: 'text-purple-400' },
        { label: 'Servicios pendientes', value: String(pendientes), icon: Clock, color: 'text-orange-400' },
      ],
      ingresosChart,
      serviciosChart,
    };
  }, [clientes, cotizaciones, ordenes, rango]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Dashboard</h1>
          <p className="text-text-secondary mt-1">Resumen de la actividad operativa de Hidrofluid.</p>
        </div>
        <button
          onClick={() => router.push('/ordenes?accion=nueva')}
          className="flex items-center gap-2 bg-brand-copper hover:bg-brand-copper-hover text-bg-main px-4 py-2 rounded-xl transition-all glow-copper font-bold"
        >
          <Plus className="w-4 h-4" />
          Nueva Orden
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {datos.stats.map((stat) => (
          <div key={stat.label} className="glass-card p-6 hover:border-brand-copper/30 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className={cn('p-2 rounded-lg bg-white/5', stat.color)}>
                <stat.icon className="w-5 h-5" />
              </div>
              <Activity className="w-4 h-4 text-text-secondary opacity-40" />
            </div>
            <p className="text-text-secondary text-sm font-medium">{stat.label}</p>
            <h3 className="text-2xl font-bold text-text-primary mt-1">{stat.value}</h3>
          </div>
        ))}
      </div>

      {loading && (
        <div className="glass-card p-4 flex items-center gap-3 text-sm text-text-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-brand-copper" />
          Cargando indicadores...
        </div>
      )}
      {mensaje && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{mensaje}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-text-primary">Rendimiento de Ingresos</h3>
            <select
              value={rango}
              onChange={(e) => setRango(e.target.value as '7d' | '30d')}
              className="bg-white/5 border border-border-subtle rounded-lg px-3 py-1 text-xs text-text-secondary focus:outline-none"
            >
              <option value="7d">Ultimos 7 dias</option>
              <option value="30d">Ultimo mes</option>
            </select>
          </div>
          <p className="mb-6 text-xs text-text-secondary">
            Mostrando {rango === '7d' ? 'actividad semanal' : 'actividad mensual'}.
          </p>
          <div className="h-[300px] min-h-[300px] w-full">
            <IngresosChart data={datos.ingresosChart} />
          </div>
        </div>

        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-8">Servicios por Dia</h3>
          <div className="h-[300px] min-h-[300px] w-full">
            <ServiciosChart data={datos.serviciosChart} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-text-primary">Actividad Reciente</h3>
            <button
              onClick={() => setMostrarActividad((actual) => !actual)}
              className="text-brand-copper text-sm hover:underline"
            >
              {mostrarActividad ? 'Ocultar' : 'Ver todo'}
            </button>
          </div>
          {mostrarActividad ? (
            <div className="space-y-3">
              {actividad.map((item) => (
                <button
                  key={item}
                  onClick={() => router.push(item.includes('cliente') ? '/clientes' : item.includes('OT') ? '/ordenes' : '/dashboard')}
                  className="w-full flex items-center justify-between rounded-xl border border-border-subtle bg-white/5 px-4 py-3 text-left hover:bg-white/10 transition-colors"
                >
                  <span className="text-sm text-text-secondary">{item}</span>
                  <ArrowRight className="h-4 w-4 text-brand-copper" />
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-text-secondary">
              <ClipboardList className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm">Sin actividad reciente</p>
            </div>
          )}
        </div>

        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-6">Alertas</h3>
          <div className="flex flex-col items-center justify-center py-12 text-text-secondary">
            <Clock className="w-10 h-10 mb-3 opacity-30" />
            <p className="text-sm">Sin alertas pendientes</p>
          </div>
        </div>
      </div>
    </div>
  );
}
