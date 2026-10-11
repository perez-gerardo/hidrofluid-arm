'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Area, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DollarSign, Eye, Loader2, MousePointerClick, Percent, Target, Wallet } from 'lucide-react';
import { cachedGet } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { LiveBadge, PageHeader, Panel, StatCard, TOOLTIP_ESTILO } from '@/components/arm/ui';
import { compacto, soles, soles2, cn } from '@/lib/utils';
import type { Campana } from '@/features/campanas/components/CampanasView';

interface MetricaDia {
  fecha: string;
  gastado: number;
  impresiones: number;
  clics: number;
  leads: number;
}

const RANGOS = [7, 14, 30] as const;

const sumar = (arr: MetricaDia[], k: 'gastado' | 'impresiones' | 'clics' | 'leads') => arr.reduce((a, x) => a + x[k], 0);
/** Variación % contra el periodo anterior; undefined si no hay base para comparar */
const variar = (actual: number, previo: number) => (previo > 0 ? Math.round(((actual - previo) / previo) * 100) : undefined);
const etiquetaDia = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export default function MetaAdsView() {
  const [dias, setDias] = useState<(typeof RANGOS)[number]>(30);
  const [serie, setSerie] = useState<MetricaDia[] | null>(null);
  const [campanas, setCampanas] = useState<Campana[]>([]);
  const [fallo, setFallo] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([
        cachedGet<MetricaDia[]>(`/api/v1/campanas/metricas?dias=${dias * 2}`, { ttlMs: 10_000 }),
        cachedGet<Campana[]>(`/api/v1/campanas/rendimiento?dias=${dias}`, { ttlMs: 10_000 }),
      ]);
      setSerie(s.data);
      setCampanas(c.data);
      setFallo(false);
    } catch {
      setFallo(true);
    }
  }, [dias]);

  useEffect(() => { void cargar(); }, [cargar]);
  useTiempoReal(['campanas'], () => void cargar());

  const { actual, anterior } = useMemo(() => {
    const todo = serie ?? [];
    return { actual: todo.slice(-dias), anterior: todo.slice(0, Math.max(0, todo.length - dias)) };
  }, [serie, dias]);

  const datos = useMemo(() => actual.map((d) => ({ ...d, etiqueta: etiquetaDia(d.fecha) })), [actual]);
  const gasto = sumar(actual, 'gastado');
  const impresiones = sumar(actual, 'impresiones');
  const clics = sumar(actual, 'clics');
  const leads = sumar(actual, 'leads');
  const hoy = actual[actual.length - 1];
  const hayDatos = gasto > 0 || impresiones > 0;

  const delPeriodo = campanas.filter((c) => c.plataforma === 'META' && (c.gastado > 0 || c.impresiones > 0));
  const porCampana = delPeriodo.map((c) => ({ nombre: c.nombre.split('·')[0].trim().slice(0, 22), Leads: c.leads }));

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Captar · Publicidad"
        titulo="Meta Ads"
        descripcion="Rendimiento de Facebook e Instagram Ads de Hidrofluid."
        badge={<LiveBadge texto="Datos de tu base de datos" />}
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

      {fallo && (
        <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
          No se pudieron cargar las métricas. Verifica que la API esté encendida.
        </p>
      )}

      {serie === null && !fallo ? (
        <div className="glass-card flex h-48 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-text-secondary" /></div>
      ) : !hayDatos ? (
        <div className="glass-card p-10 text-center">
          <p className="text-lg font-bold text-text-primary">Aún no hay métricas en este periodo</p>
          <p className="mx-auto mt-2 max-w-xl text-sm text-text-secondary">
            Crea una campaña y registra el gasto y los resultados de cada día desde su detalle. Cuando Meta esté conectado, esta pantalla se
            llenará sola.
          </p>
          <Link href="/campanas" className="mt-4 inline-block rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90">
            Ir a Campañas
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <StatCard titulo="Impresiones" valor={compacto(impresiones)} color="#3B82F6" icono={Eye} variacion={variar(impresiones, sumar(anterior, 'impresiones'))} />
            <StatCard titulo="Clics" valor={compacto(clics)} color="#06B6D4" icono={MousePointerClick} variacion={variar(clics, sumar(anterior, 'clics'))} />
            <StatCard titulo="CTR" valor={impresiones ? `${((clics / impresiones) * 100).toFixed(2)}%` : '–'} color="#A855F7" icono={Percent} />
            <StatCard titulo="CPC" valor={clics ? soles2(gasto / clics) : '–'} color="#F59E0B" icono={DollarSign} />
            <StatCard titulo="Gastado hoy" valor={soles(hoy?.gastado ?? 0)} color="#EF4444" icono={Wallet} />
            <StatCard titulo="Leads hoy" valor={String(hoy?.leads ?? 0)} color="#10B981" icono={Target} />
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
            <Panel
              titulo={`Gasto vs leads · últimos ${dias} días`}
              extra={<span className="text-xs text-text-secondary">Costo por lead: <b className="text-text-primary">{leads ? soles2(gasto / leads) : '–'}</b></span>}
            >
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 700, height: 288 }}>
                  <ComposedChart data={datos}>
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
            <Panel titulo="Leads por campaña">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 288 }}>
                  <BarChart data={porCampana} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <YAxis type="category" dataKey="nombre" width={120} tick={{ fill: '#94A3B8', fontSize: 11 }} />
                    <Tooltip {...TOOLTIP_ESTILO} />
                    <Bar dataKey="Leads" fill="#10B981" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <Panel titulo={`Campañas con actividad · últimos ${dias} días`}>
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
                  {delPeriodo.map((c) => {
                    const roas = c.gastado ? c.ingresos / c.gastado : 0;
                    return (
                      <tr key={c.id}>
                        <td className="py-3 pr-4 font-semibold text-text-primary">{c.nombre}</td>
                        <td className="py-3 pr-4 text-text-secondary">{c.impresiones.toLocaleString('es-PE')}</td>
                        <td className="py-3 pr-4 text-text-secondary">{c.clics.toLocaleString('es-PE')}</td>
                        <td className="py-3 pr-4 text-text-secondary">{c.impresiones ? `${((c.clics / c.impresiones) * 100).toFixed(2)}%` : '–'}</td>
                        <td className="py-3 pr-4 text-text-secondary">{c.clics ? soles2(c.gastado / c.clics) : '–'}</td>
                        <td className="py-3 pr-4 font-bold text-text-primary">{c.leads}</td>
                        <td className="py-3 pr-4 text-text-secondary">{c.leads ? soles2(c.gastado / c.leads) : '–'}</td>
                        <td className="py-3 pr-4 text-text-secondary">{soles(c.gastado)}</td>
                        <td className={cn('py-3 font-bold', roas >= 5 ? 'text-emerald-400' : roas > 0 ? 'text-amber-400' : 'text-text-secondary')}>{roas ? `${roas.toFixed(1)}x` : '–'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
