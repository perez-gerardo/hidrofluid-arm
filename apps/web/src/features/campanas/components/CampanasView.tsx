'use client';

import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DollarSign, MousePointerClick, Pause, Pencil, Play, Plus, Target, TrendingUp, X } from 'lucide-react';
import { DemoBadge, PageHeader, Panel, StatCard, TOOLTIP_ESTILO, useToast } from '@/components/arm/ui';
import { CAMPANAS, metricasCampana, soles, soles2, compacto, type Campana, type EstadoCampana } from '@/lib/mock/arm';
import { cn } from '@/lib/utils';

const ESTADOS: Record<EstadoCampana, string> = {
  ACTIVA: 'bg-emerald-500/15 text-emerald-400',
  PAUSADA: 'bg-amber-500/15 text-amber-400',
  FINALIZADA: 'bg-slate-500/15 text-slate-300',
  BORRADOR: 'bg-blue-500/15 text-blue-400',
};

const PLATAFORMAS: Record<Campana['plataforma'], string> = { META: 'Meta', GOOGLE: 'Google', TIKTOK: 'TikTok' };

export default function CampanasView() {
  const toast = useToast();
  const [campanas, setCampanas] = useState<Campana[]>(CAMPANAS);
  const [estado, setEstado] = useState<'TODAS' | EstadoCampana>('TODAS');
  const [plataforma, setPlataforma] = useState<'TODAS' | Campana['plataforma']>('TODAS');
  const [detalle, setDetalle] = useState<Campana | null>(null);
  const [edicion, setEdicion] = useState<Campana | 'nueva' | null>(null);

  const filtradas = campanas.filter((c) => (estado === 'TODAS' || c.estado === estado) && (plataforma === 'TODAS' || c.plataforma === plataforma));
  const totales = useMemo(() => {
    const gastado = campanas.reduce((a, c) => a + c.gastado, 0);
    const clics = campanas.reduce((a, c) => a + c.clics, 0);
    return {
      gastado,
      leads: campanas.reduce((a, c) => a + c.leads, 0),
      cpc: clics ? gastado / clics : 0,
      conversiones: campanas.reduce((a, c) => a + c.conversiones, 0),
    };
  }, [campanas]);

  const alternar = (c: Campana) => {
    const nuevo: EstadoCampana = c.estado === 'ACTIVA' ? 'PAUSADA' : 'ACTIVA';
    setCampanas((prev) => prev.map((x) => (x.id === c.id ? { ...x, estado: nuevo } : x)));
    toast(`Campaña ${nuevo === 'ACTIVA' ? 'activada' : 'pausada'}: ${c.nombre}`);
  };

  const guardar = (c: Campana) => {
    setCampanas((prev) => (prev.some((x) => x.id === c.id) ? prev.map((x) => (x.id === c.id ? c : x)) : [c, ...prev]));
    setEdicion(null);
    toast(`Campaña guardada: ${c.nombre}`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Captar · Publicidad"
        titulo="Campañas"
        descripcion="Gestiona tus campañas y mide cuántos leads y ventas genera cada sol invertido."
        badge={<DemoBadge api="Meta Marketing API" />}
        acciones={
          <button onClick={() => setEdicion('nueva')} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90">
            <Plus className="h-4 w-4" />
            Nueva campaña
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard titulo="Total gastado" valor={soles(totales.gastado)} color="#3B82F6" icono={DollarSign} detalle="este mes" />
        <StatCard titulo="Leads generados" valor={String(totales.leads)} color="#A855F7" icono={Target} variacion={30} />
        <StatCard titulo="CPC promedio" valor={soles2(totales.cpc)} color="#06B6D4" icono={MousePointerClick} variacion={-8} />
        <StatCard titulo="Conversiones" valor={String(totales.conversiones)} color="#10B981" icono={TrendingUp} variacion={24} />
      </div>

      <div className="glass-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle p-4">
          {(['TODAS', 'ACTIVA', 'PAUSADA', 'FINALIZADA', 'BORRADOR'] as const).map((e) => (
            <button key={e} onClick={() => setEstado(e)} className={cn('rounded-lg px-3 py-1.5 text-xs font-bold', estado === e ? 'bg-brand-copper text-white' : 'bg-white/5 text-text-secondary hover:bg-white/10')}>
              {e === 'TODAS' ? 'Todas' : e.charAt(0) + e.slice(1).toLowerCase()}
            </button>
          ))}
          <select value={plataforma} onChange={(e) => setPlataforma(e.target.value as typeof plataforma)} className="ml-auto rounded-lg border border-border-subtle bg-white/5 px-3 py-1.5 text-xs text-text-secondary">
            <option value="TODAS">Todas las plataformas</option>
            <option value="META">Meta (Facebook + Instagram)</option>
            <option value="GOOGLE">Google Ads</option>
            <option value="TIKTOK">TikTok Ads</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-white/5 text-xs font-bold uppercase tracking-wider text-text-secondary">
              <tr>
                <th className="px-4 py-3">Campaña</th>
                <th className="px-4 py-3">Plataforma</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Presupuesto</th>
                <th className="px-4 py-3">Gastado</th>
                <th className="px-4 py-3">Leads</th>
                <th className="px-4 py-3">CPC</th>
                <th className="px-4 py-3">CTR</th>
                <th className="px-4 py-3">ROAS</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-sm [&_td]:whitespace-nowrap [&_td:first-child]:whitespace-normal">
              {filtradas.map((c) => {
                const ctr = c.impresiones ? (c.clics / c.impresiones) * 100 : 0;
                const cpc = c.clics ? c.gastado / c.clics : 0;
                const roas = c.gastado ? c.ingresos / c.gastado : 0;
                const avance = c.presupuesto ? Math.min(100, (c.gastado / c.presupuesto) * 100) : 0;
                return (
                  <tr key={c.id} className="cursor-pointer hover:bg-white/5" onClick={() => setDetalle(c)}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-text-primary">{c.nombre}</p>
                      <p className="text-xs text-text-secondary">Objetivo: {c.objetivo.toLowerCase()} · desde {c.fechaInicio}</p>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">{PLATAFORMAS[c.plataforma]}</td>
                    <td className="px-4 py-3"><span className={cn('rounded-full px-2 py-0.5 text-xs font-bold', ESTADOS[c.estado])}>{c.estado.toLowerCase()}</span></td>
                    <td className="px-4 py-3 text-text-secondary">{soles(c.presupuesto)}</td>
                    <td className="px-4 py-3">
                      <p className="text-text-primary">{soles(c.gastado)}</p>
                      <div className="mt-1 h-1 w-20 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-brand-copper" style={{ width: `${avance}%` }} /></div>
                    </td>
                    <td className="px-4 py-3 font-bold text-text-primary">{c.leads}</td>
                    <td className="px-4 py-3 text-text-secondary">{soles2(cpc)}</td>
                    <td className="px-4 py-3 text-text-secondary">{ctr.toFixed(2)}%</td>
                    <td className={cn('px-4 py-3 font-bold', roas >= 5 ? 'text-emerald-400' : roas > 0 ? 'text-amber-400' : 'text-text-secondary')}>{roas ? `${roas.toFixed(1)}x` : '–'}</td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-1">
                        {(c.estado === 'ACTIVA' || c.estado === 'PAUSADA') && (
                          <button title={c.estado === 'ACTIVA' ? 'Pausar' : 'Activar'} onClick={() => alternar(c)} className="rounded-lg p-2 text-text-secondary hover:bg-white/10">
                            {c.estado === 'ACTIVA' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                          </button>
                        )}
                        <button title="Editar" onClick={() => setEdicion(c)} className="rounded-lg p-2 text-text-secondary hover:bg-white/10"><Pencil className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-xs text-text-secondary">
        ROAS = ingresos de las ventas atribuidas a la campaña ÷ gasto. Se calcula con las cotizaciones aprobadas del CRM, no con lo que reporta Meta.
      </p>

      {detalle && <DetalleCampana campana={detalle} onClose={() => setDetalle(null)} />}
      {edicion && <FormCampana inicial={edicion === 'nueva' ? null : edicion} onClose={() => setEdicion(null)} onGuardar={guardar} />}
    </div>
  );
}

function DetalleCampana({ campana, onClose }: { campana: Campana; onClose: () => void }) {
  const datos = useMemo(() => metricasCampana(campana, 14), [campana]);
  const cpl = campana.leads ? campana.gastado / campana.leads : 0;
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 h-full w-full max-w-2xl overflow-y-auto border-l border-border-subtle bg-bg-sidebar p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-copper">Detalle de campaña</p>
            <h2 className="mt-1 text-xl font-bold text-text-primary">{campana.nombre}</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ['Impresiones', compacto(campana.impresiones)],
            ['Alcance', compacto(campana.alcance)],
            ['Costo por lead', soles2(cpl)],
            ['Ventas atribuidas', soles(campana.ingresos)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-border-subtle p-3">
              <p className="text-xs text-text-secondary">{k}</p>
              <p className="text-lg font-bold text-text-primary">{v}</p>
            </div>
          ))}
        </div>
        <Panel titulo="Gasto vs leads · últimos 14 días" className="mt-5">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={datos}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="etiqueta" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis yAxisId="g" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <YAxis yAxisId="l" orientation="right" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip {...TOOLTIP_ESTILO} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="g" dataKey="gastado" name="Gasto (S/)" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Line yAxisId="l" type="monotone" dataKey="leads" name="Leads" stroke="#10B981" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel titulo="Clics por día" className="mt-4">
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={datos}>
                <XAxis dataKey="etiqueta" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                <Tooltip {...TOOLTIP_ESTILO} />
                <Area type="monotone" dataKey="clics" name="Clics" stroke="#06B6D4" fill="#06B6D4" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <div className="mt-4 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4 text-sm text-text-primary">
          <p className="font-bold text-cyan-400">🤖 Agente de Meta Ads</p>
          <p className="mt-1 text-text-secondary">
            {cpl && cpl < 10
              ? `Costo por lead de ${soles2(cpl)}, por debajo del objetivo (S/ 12). Recomienda subir el presupuesto diario un 20%.`
              : 'Aún no hay datos suficientes para recomendar cambios.'}
          </p>
        </div>
      </div>
    </div>
  );
}

function FormCampana({ inicial, onClose, onGuardar }: { inicial: Campana | null; onClose: () => void; onGuardar: (c: Campana) => void }) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [plataforma, setPlataforma] = useState<Campana['plataforma']>(inicial?.plataforma ?? 'META');
  const [objetivo, setObjetivo] = useState<Campana['objetivo']>(inicial?.objetivo ?? 'MENSAJES');
  const [presupuesto, setPresupuesto] = useState(String(inicial?.presupuesto ?? 1000));
  const [fechaInicio, setFechaInicio] = useState(inicial?.fechaInicio ?? new Date().toISOString().slice(0, 10));
  const [error, setError] = useState('');

  const guardar = () => {
    if (nombre.trim().length < 3) return setError('El nombre debe tener al menos 3 caracteres.');
    if (!(Number(presupuesto) > 0)) return setError('El presupuesto debe ser mayor a 0.');
    onGuardar({
      ...(inicial ?? { id: `c${Date.now()}`, gastado: 0, estado: 'BORRADOR' as const, impresiones: 0, alcance: 0, clics: 0, leads: 0, conversiones: 0, ingresos: 0 }),
      nombre: nombre.trim(),
      plataforma,
      objetivo,
      presupuesto: Number(presupuesto),
      fechaInicio,
    });
  };

  const campo = 'w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle p-5">
          <h2 className="text-lg font-bold text-text-primary">{inicial ? 'Editar campaña' : 'Nueva campaña'}</h2>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3 p-5">
          <input className={campo} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Mantenimiento de aire acondicionado · Surco" />
          <div className="grid grid-cols-2 gap-3">
            <select className={campo} value={plataforma} onChange={(e) => setPlataforma(e.target.value as Campana['plataforma'])}>
              <option value="META">Meta (FB + IG)</option>
              <option value="GOOGLE">Google Ads</option>
              <option value="TIKTOK">TikTok Ads</option>
            </select>
            <select className={campo} value={objetivo} onChange={(e) => setObjetivo(e.target.value as Campana['objetivo'])}>
              <option value="MENSAJES">Mensajes a WhatsApp</option>
              <option value="LEADS">Formulario de leads</option>
              <option value="CONVERSIONES">Conversiones</option>
              <option value="BRANDING">Reconocimiento</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-text-secondary">
              Presupuesto mensual (S/)
              <input className={campo} type="number" min={1} value={presupuesto} onChange={(e) => setPresupuesto(e.target.value)} />
            </label>
            <label className="space-y-1 text-xs text-text-secondary">
              Fecha de inicio
              <input className={campo} type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />
            </label>
          </div>
          <p className="text-xs text-text-secondary">≈ {soles(Number(presupuesto) / 30 || 0)} por día. Al conectar Meta API la campaña se creará pausada en tu cuenta publicitaria.</p>
          {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
        </div>
        <div className="flex justify-end gap-3 border-t border-border-subtle p-5">
          <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
          <button onClick={guardar} className="rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90">Guardar</button>
        </div>
      </div>
    </div>
  );
}
