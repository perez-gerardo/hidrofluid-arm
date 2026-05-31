'use client';

import dynamic from 'next/dynamic';
import { Download, Filter, DollarSign, Briefcase, Activity } from 'lucide-react';

const IngresosBarChart = dynamic(
  () => import('./ReportsCharts').then((m) => m.IngresosBarChart),
  { ssr: false, loading: () => <div className="h-[350px] animate-pulse bg-white/5 rounded-xl" /> }
);

const ServiciosPieChart = dynamic(
  () => import('./ReportsCharts').then((m) => m.ServiciosPieChart),
  { ssr: false, loading: () => <div className="h-[350px] animate-pulse bg-white/5 rounded-xl" /> }
);

const summaryCards = [
  { label: 'Margen Promedio', value: '--', icon: DollarSign, color: 'text-brand-blue', bg: 'bg-brand-blue/10' },
  { label: 'Eficiencia Operativa', value: '--', icon: Briefcase, color: 'text-brand-neon', bg: 'bg-brand-neon/10' },
  { label: 'Crecimiento Anual', value: '--', icon: Activity, color: 'text-purple-400', bg: 'bg-purple-500/10' },
];

export default function ReportsView() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Reportes y Analítica</h1>
          <p className="text-text-secondary mt-1">Visualiza el rendimiento financiero y operativo.</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border-subtle text-sm text-text-secondary hover:bg-white/5 transition-colors">
            <Filter className="w-4 h-4" />
            Filtros
          </button>
          <button className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold">
            <Download className="w-4 h-4" />
            Exportar PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 glass-card p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-8">Ingresos por Mes</h3>
          <div className="h-[350px] w-full">
            <IngresosBarChart />
          </div>
        </div>
        <div className="glass-card p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-8">Distribución de Servicios</h3>
          <div className="h-[350px] w-full">
            <ServiciosPieChart />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {summaryCards.map((card, i) => (
          <div key={i} className="glass-card p-6 flex items-center gap-4">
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
