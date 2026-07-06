'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, ArrowRight, Briefcase, ClipboardList, Clock, Loader2, PiggyBank, Plus, Timer, TrendingUp, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { cachedGet } from '@/lib/api';
import type { IngresosDashboardItem, ServiciosDashboardItem } from './DashboardCharts';

const IngresosChart = dynamic(
  () => import('./DashboardCharts').then((m) => m.IngresosChart),
  { ssr: false, loading: () => <div className="h-[300px] animate-pulse rounded-xl bg-white/5" /> },
);

const ServiciosChart = dynamic(
  () => import('./DashboardCharts').then((m) => m.ServiciosChart),
  { ssr: false, loading: () => <div className="h-[300px] animate-pulse rounded-xl bg-white/5" /> },
);

interface DashboardKpisResponse {
  ordenesDelDia: number;
  ingresosMensuales: number;
  clientesActivos: number;
  serviciosPendientes: number;
  inversionMes: number;
  margenMes: number;
  diasPromedioCierre: number;
  ingresosPorDia: { etiqueta: string; ingresos: number }[];
  serviciosPorDia: { etiqueta: string; servicios: number }[];
}

interface DashboardViewProps {
  initialKpis?: DashboardKpisResponse | null;
}

function moneda(valor: number) {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    maximumFractionDigits: 2,
  }).format(valor);
}

const actividad = [
  'Registrar cliente desde CRM',
  'Crear cotizacion para un servicio solicitado',
  'Aprobar cotizacion antes de convertirla en OT',
  'Cerrar OT y registrar resultado del servicio',
];

export default function DashboardView({ initialKpis = null }: DashboardViewProps) {
  const router = useRouter();
  const [rango, setRango] = useState<'7d' | '30d'>('7d');
  const [mostrarActividad, setMostrarActividad] = useState(false);
  const [loading, setLoading] = useState(!initialKpis);
  const [mensaje, setMensaje] = useState('');
  const [kpis, setKpis] = useState<DashboardKpisResponse | null>(initialKpis);

  const cargarDashboard = useCallback(async () => {
    setLoading(true);
    setMensaje('');
    try {
      const dias = rango === '7d' ? '7' : '30';
      const res = await cachedGet<DashboardKpisResponse>(`/api/v1/dashboard/kpis?dias=${dias}`, {
        ttlMs: 90_000,
      });
      setKpis(res.data);
    } catch {
      setMensaje('No se pudieron cargar los indicadores del dashboard. Verifica que la API esté corriendo en el puerto 3001.');
    } finally {
      setLoading(false);
    }
  }, [rango]);

  useEffect(() => {
    if (rango === '7d' && initialKpis && kpis === initialKpis) {
      return;
    }
    void cargarDashboard();
  }, [cargarDashboard, initialKpis, kpis, rango]);

  const datos = useMemo(() => {
    const k = kpis ?? {
      ordenesDelDia: 0,
      ingresosMensuales: 0,
      clientesActivos: 0,
      serviciosPendientes: 0,
      inversionMes: 0,
      margenMes: 0,
      diasPromedioCierre: 0,
      ingresosPorDia: [],
      serviciosPorDia: [],
    };

    return {
      stats: [
        { label: 'Ordenes del dia', value: String(k.ordenesDelDia), icon: ClipboardList, color: 'text-brand-copper' },
        { label: 'Ingresos mensuales', value: moneda(k.ingresosMensuales), icon: TrendingUp, color: 'text-brand-verdigris' },
        { label: 'Clientes activos', value: String(k.clientesActivos), icon: Users, color: 'text-brand-copper' },
        { label: 'Servicios pendientes', value: String(k.serviciosPendientes), icon: Clock, color: 'text-brand-copper' },
      ],
      // Finanzas reales del mes (OTs completadas)
      finanzas: [
        { label: 'Margen de ganancia (mes)', value: moneda(k.margenMes), icon: PiggyBank, color: 'text-brand-verdigris', hint: 'Total cotizado − inversión en trabajos completados' },
        { label: 'Inversión en trabajos (mes)', value: moneda(k.inversionMes), icon: Briefcase, color: 'text-brand-copper', hint: 'Materiales, repuestos y costos ejecutados' },
        { label: 'Días promedio de cierre', value: k.diasPromedioCierre > 0 ? `${k.diasPromedioCierre} días` : '—', icon: Timer, color: 'text-purple-400', hint: 'Tiempo promedio entre inicio y fin de OT' },
      ],
      ingresosChart: k.ingresosPorDia.map((d) => ({ name: d.etiqueta, ingresos: d.ingresos })) as IngresosDashboardItem[],
      serviciosChart: k.serviciosPorDia.map((d) => ({ name: d.etiqueta, servicios: d.servicios })) as ServiciosDashboardItem[],
    };
  }, [kpis]);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">Dashboard</h1>
          <p className="mt-1 text-text-secondary">Resumen de la actividad operativa de Hidrofluid.</p>
        </div>
        <button
          onClick={() => router.push('/ordenes?accion=nueva')}
          className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 font-bold text-bg-main transition-all glow-copper hover:bg-brand-copper-hover"
        >
          <Plus className="h-4 w-4" />
          Nueva Orden
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {datos.stats.map((stat) => (
          <div key={stat.label} className="glass-card p-6 transition-all hover:border-brand-copper/30">
            <div className="mb-4 flex items-center justify-between">
              <div className={cn('rounded-lg bg-white/5 p-2', stat.color)}>
                <stat.icon className="h-5 w-5" />
              </div>
              <Activity className="h-4 w-4 text-text-secondary opacity-40" />
            </div>
            <p className="text-sm font-medium text-text-secondary">{stat.label}</p>
            <h3 className="mt-1 text-2xl font-bold text-text-primary">{stat.value}</h3>
          </div>
        ))}
      </div>

      {/* Finanzas reales del mes */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {datos.finanzas.map((stat) => (
          <div key={stat.label} className="glass-card p-6 transition-all hover:border-brand-copper/30" title={stat.hint}>
            <div className="mb-4 flex items-center justify-between">
              <div className={cn('rounded-lg bg-white/5 p-2', stat.color)}>
                <stat.icon className="h-5 w-5" />
              </div>
            </div>
            <p className="text-sm font-medium text-text-secondary">{stat.label}</p>
            <h3 className="mt-1 text-2xl font-bold text-text-primary">{stat.value}</h3>
            <p className="mt-1 text-xs text-text-secondary opacity-70">{stat.hint}</p>
          </div>
        ))}
      </div>

      {loading && (
        <div className="glass-card flex items-center gap-3 p-4 text-sm text-text-secondary">
          <Loader2 className="h-4 w-4 animate-spin text-brand-copper" />
          Cargando indicadores...
        </div>
      )}
      {mensaje && (
        <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{mensaje}</p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="glass-card p-6 lg:col-span-2 min-w-0">
          <div className="mb-4 flex items-center justify-between h-[28px]">
            <h3 className="text-lg font-semibold text-text-primary">Rendimiento de Ingresos</h3>
            <select
              value={rango}
              onChange={(e) => setRango(e.target.value as '7d' | '30d')}
              className="rounded-lg border border-border-subtle bg-white/5 px-3 py-1 text-xs text-text-secondary focus:outline-none"
            >
              <option value="7d">Ultimos 7 dias</option>
              <option value="30d">Ultimo mes</option>
            </select>
          </div>
          <div className="h-[300px] min-h-[300px] w-full">
            <IngresosChart data={datos.ingresosChart} />
          </div>
        </div>

        <div className="glass-card p-6 min-w-0">
          <div className="mb-4 flex items-center justify-between h-[28px]">
            <h3 className="text-lg font-semibold text-text-primary">Servicios por Dia</h3>
          </div>
          <div className="h-[300px] min-h-[300px] w-full">
            <ServiciosChart data={datos.serviciosChart} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-card p-6">
          <div className="mb-6 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-text-primary">Actividad Reciente</h3>
            <button
              onClick={() => setMostrarActividad((actual) => !actual)}
              className="text-sm text-brand-copper hover:underline"
            >
              {mostrarActividad ? 'Ocultar' : 'Ver todo'}
            </button>
          </div>
          {mostrarActividad ? (
            <div className="space-y-3">
              {actividad.map((item) => (
                <button
                  key={item}
                  onClick={() =>
                    router.push(
                      item.includes('cliente') ? '/clientes' : item.includes('OT') ? '/ordenes' : '/dashboard',
                    )
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-border-subtle bg-white/5 px-4 py-3 text-left transition-colors hover:bg-white/10"
                >
                  <span className="text-sm text-text-secondary">{item}</span>
                  <ArrowRight className="h-4 w-4 text-brand-copper" />
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-text-secondary">
              <ClipboardList className="mb-3 h-10 w-10 opacity-30" />
              <p className="text-sm">Sin actividad reciente</p>
            </div>
          )}
        </div>

        <div className="glass-card p-6">
          <h3 className="mb-6 text-lg font-semibold text-text-primary">Alertas</h3>
          <div className="flex flex-col items-center justify-center py-12 text-text-secondary">
            <Clock className="mb-3 h-10 w-10 opacity-30" />
            <p className="text-sm">Sin alertas pendientes</p>
          </div>
        </div>
      </div>
    </div>
  );
}
