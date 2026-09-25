'use client';

import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, Area } from 'recharts';
import { DollarSign, Eye, MousePointerClick, Percent, Target, Users, Wallet } from 'lucide-react';
import { DemoBadge, PageHeader, Panel, StatCard, TOOLTIP_ESTILO } from '@/components/arm/ui';
import { CAMPANAS, metricasDiarias, soles, soles2, compacto } from '@/lib/mock/arm';
import { cn } from '@/lib/utils';

const RANGOS = [7, 14, 30] as const;

export default function MetaAdsView() {
  const [dias, setDias] = useState<(typeof RANGOS)[number]>(30);
  const serie = useMemo(() => metricasDiarias(dias), [dias]);
  const anterior = useMemo(() => metricasDiarias(dias * 2).slice(0, dias), [dias]);

  const suma = (arr: typeof serie, k: 'gastado' | 'impresiones' | 'clics' | 'leads') => arr.reduce((a, x) => a + x[k], 0);
  const gasto = suma(serie, 'gastado');
  const impresiones = suma(serie, 'impresiones');
  const clics = suma(serie, 'clics');
  const leads = suma(serie, 'leads');
  const variar = (actual: number, previo: number) => (previo ? Math.round(((actual - previo) / previo) * 100) : 0);
  const hoy = serie[serie.length - 1];

  const activas = CAMPANAS.filter((c) => c.plataforma === 'META' && c.estado !== 'BORRADOR');
  const porCampana = activas.map((c) => ({
    nombre: c.nombre.split('·')[0].trim().slice(0, 22),
    Leads: c.leads,
    'Gasto (S/)': c.gastado,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Captar · Publicidad"
        titulo="Meta Ads"
        descripcion="Rendimiento de Facebook e Instagram Ads de Hidrofluid."
        badge={<DemoBadge api="Meta Marketing API" />}
        acciones={
          <div className="flex rounded-xl border border-border-subtle bg-white/5 p-1">
            {RANGOS.map((r) => (
              <button key={r} onClick={() => setDias(r)} className={cn('rounded-lg px-3 py-1.5 text-xs font-bold', dias === r ? 'bg-brand-copper text-white' : 'text-text-secondary')}>
                Últimos {r} días
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-7">
        <StatCard titulo="Impresiones" valor={compacto(impresiones)} color="#3B82F6" icono={Eye} variacion={variar(impresiones, suma(anterior, 'impresiones'))} />
        <StatCard titulo="Alcance" valor={compacto(Math.round(impresiones * 0.42))} color="#6366F1" icono={Users} />
        <StatCard titulo="Clics" valor={compacto(clics)} color="#06B6D4" icono={MousePointerClick} variacion={variar(clics, suma(anterior, 'clics'))} />
        <StatCard titulo="CTR" valor={`${((clics / impresiones) * 100).toFixed(2)}%`} color="#A855F7" icono={Percent} />
        <StatCard titulo="CPC" valor={soles2(gasto / clics)} color="#F59E0B" icono={DollarSign} />
        <StatCard titulo="Gastado hoy" valor={soles(hoy.gastado)} color="#EF4444" icono={Wallet} />
        <StatCard titulo="Leads hoy" valor={String(hoy.leads)} color="#10B981" icono={Target} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel titulo={`Gasto vs leads · últimos ${dias} días`} extra={<span className="text-xs text-text-secondary">Costo por lead: <b className="text-text-primary">{soles2(gasto / leads)}</b></span>}>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={serie}>
                <defs>
                  <linearGradient id="gGasto" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="etiqueta" tick={{ fill: '#94A3B8', fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis yAxisId="g" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis yAxisId="l" orientation="right" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip {...TOOLTIP_ESTILO} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area yAxisId="g" type="monotone" dataKey="gastado" name="Gasto (S/)" stroke="#3B82F6" fill="url(#gGasto)" strokeWidth={2} />
                <Line yAxisId="l" type="monotone" dataKey="leads" name="Leads" stroke="#10B981" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel titulo="Rendimiento por campaña">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={porCampana} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis type="number" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis type="category" dataKey="nombre" width={120} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip {...TOOLTIP_ESTILO} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Leads" fill="#10B981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <Panel titulo="Campañas activas">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              <tr>
                <th className="py-2 pr-4">Campaña</th>
                <th className="py-2 pr-4">Impresiones</th>
                <th className="py-2 pr-4">Clics</th>
                <th className="py-2 pr-4">CTR</th>
                <th className="py-2 pr-4">CPC</th>
                <th className="py-2 pr-4">Leads</th>
                <th className="py-2 pr-4">Costo/lead</th>
                <th className="py-2 pr-4">Gastado</th>
                <th className="py-2">ROAS real</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {activas.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 pr-4 font-semibold text-text-primary">{c.nombre}</td>
                  <td className="py-3 pr-4 text-text-secondary">{c.impresiones.toLocaleString('es-PE')}</td>
                  <td className="py-3 pr-4 text-text-secondary">{c.clics.toLocaleString('es-PE')}</td>
                  <td className="py-3 pr-4 text-text-secondary">{((c.clics / c.impresiones) * 100).toFixed(2)}%</td>
                  <td className="py-3 pr-4 text-text-secondary">{soles2(c.gastado / c.clics)}</td>
                  <td className="py-3 pr-4 font-bold text-text-primary">{c.leads}</td>
                  <td className="py-3 pr-4 text-text-secondary">{soles2(c.gastado / c.leads)}</td>
                  <td className="py-3 pr-4 text-text-secondary">{soles(c.gastado)}</td>
                  <td className="py-3 font-bold text-emerald-400">{(c.ingresos / c.gastado).toFixed(1)}x</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
