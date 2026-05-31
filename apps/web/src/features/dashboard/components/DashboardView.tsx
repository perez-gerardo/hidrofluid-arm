'use client';

import dynamic from 'next/dynamic';
import { TrendingUp, Users, ClipboardList, Clock, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

const IngresosChart = dynamic(
  () => import('./DashboardCharts').then((m) => m.IngresosChart),
  { ssr: false, loading: () => <div className="h-[300px] animate-pulse bg-white/5 rounded-xl" /> }
);

const ServiciosChart = dynamic(
  () => import('./DashboardCharts').then((m) => m.ServiciosChart),
  { ssr: false, loading: () => <div className="h-[300px] animate-pulse bg-white/5 rounded-xl" /> }
);

const stats = [
  { label: 'Órdenes del día', value: '--', icon: ClipboardList, color: 'text-brand-blue' },
  { label: 'Ingresos Mensuales', value: '--', icon: TrendingUp, color: 'text-brand-neon' },
  { label: 'Clientes Activos', value: '--', icon: Users, color: 'text-purple-400' },
  { label: 'Servicios Pendientes', value: '--', icon: Clock, color: 'text-orange-400' },
];

export default function DashboardView() {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Dashboard</h1>
          <p className="text-text-secondary mt-1">Resumen de la actividad operativa de Hidrofluid.</p>
        </div>
        <button className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold">
          <Plus className="w-4 h-4" />
          Nueva Orden
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="glass-card p-6 hover:border-brand-blue/30 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className={cn('p-2 rounded-lg bg-white/5', stat.color)}>
                <stat.icon className="w-5 h-5" />
              </div>
            </div>
            <p className="text-text-secondary text-sm font-medium">{stat.label}</p>
            <h3 className="text-2xl font-bold text-text-primary mt-1">{stat.value}</h3>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-6">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-lg font-semibold text-text-primary">Rendimiento de Ingresos</h3>
            <select className="bg-white/5 border border-border-subtle rounded-lg px-3 py-1 text-xs text-text-secondary focus:outline-none">
              <option>Últimos 7 días</option>
              <option>Último mes</option>
            </select>
          </div>
          <div className="h-[300px] w-full">
            <IngresosChart />
          </div>
        </div>

        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-8">Servicios por Día</h3>
          <div className="h-[300px] w-full">
            <ServiciosChart />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-text-primary">Actividad Reciente</h3>
            <button className="text-brand-blue text-sm hover:underline">Ver todo</button>
          </div>
          <div className="flex flex-col items-center justify-center py-12 text-text-secondary">
            <ClipboardList className="w-10 h-10 mb-3 opacity-30" />
            <p className="text-sm">Sin actividad reciente</p>
          </div>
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
