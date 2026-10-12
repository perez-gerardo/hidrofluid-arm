'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Area, AreaChart, Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CloudUpload, DollarSign, Loader2, MousePointerClick, Pause, Pencil, Play, Plus, RefreshCw, Target, Trash2, Users, X } from 'lucide-react';
import api, { cachedGet } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { LiveBadge, PageHeader, Panel, StatCard, TOOLTIP_ESTILO, useToast } from '@/components/arm/ui';
import { compacto, soles, soles2, cn, mensajeDeError } from '@/lib/utils';

export type EstadoCampana = 'ACTIVA' | 'PAUSADA' | 'FINALIZADA' | 'BORRADOR';
type Plataforma = 'META' | 'GOOGLE' | 'TIKTOK';
type Objetivo = 'MENSAJES' | 'LEADS' | 'CONVERSIONES' | 'BRANDING';

export interface Campana {
  id: string;
  nombre: string;
  plataforma: Plataforma;
  objetivo: Objetivo;
  estado: EstadoCampana;
  presupuesto: number;
  fechaInicio: string | null;
  fechaFin: string | null;
  local: boolean;
  gastado: number;
  impresiones: number;
  alcance: number;
  clics: number;
  leads: number;
  contactos: number;
  ingresos: number;
}

interface MetricaDia {
  fecha: string;
  gastado: number;
  impresiones: number;
  clics: number;
  leads: number;
}

const ESTADOS: Record<EstadoCampana, string> = {
  ACTIVA: 'bg-emerald-500/15 text-emerald-400',
  PAUSADA: 'bg-amber-500/15 text-amber-400',
  FINALIZADA: 'bg-slate-500/15 text-slate-300',
  BORRADOR: 'bg-blue-500/15 text-blue-400',
};

const PLATAFORMAS: Record<Plataforma, string> = { META: 'Meta', GOOGLE: 'Google', TIKTOK: 'TikTok' };

const etiquetaDia = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function CampanasView() {
  const toast = useToast();
  const [campanas, setCampanas] = useState<Campana[]>([]);
  const [cargando, setCargando] = useState(true);
  const [fallo, setFallo] = useState(false);
  const [estado, setEstado] = useState<'TODAS' | EstadoCampana>('TODAS');
  const [plataforma, setPlataforma] = useState<'TODAS' | Plataforma>('TODAS');
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [edicion, setEdicion] = useState<Campana | 'nueva' | null>(null);
  const [sincronizando, setSincronizando] = useState(false);
  const [publicando, setPublicando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const { data } = await cachedGet<Campana[]>('/api/v1/campanas', { ttlMs: 10_000 });
      setCampanas(data);
      setFallo(false);
    } catch {
      setFallo(true);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);
  useTiempoReal(['campanas'], () => void cargar());

  const filtradas = campanas.filter((c) => (estado === 'TODAS' || c.estado === estado) && (plataforma === 'TODAS' || c.plataforma === plataforma));
  const detalle = campanas.find((c) => c.id === detalleId) ?? null;
  const totales = useMemo(() => {
    const gastado = campanas.reduce((a, c) => a + c.gastado, 0);
    const clics = campanas.reduce((a, c) => a + c.clics, 0);
    return {
      gastado,
      leads: campanas.reduce((a, c) => a + c.leads, 0),
      cpc: clics ? gastado / clics : 0,
      contactos: campanas.reduce((a, c) => a + c.contactos, 0),
    };
  }, [campanas]);

  const cambiarEstado = async (c: Campana, nuevo: EstadoCampana) => {
    try {
      await api.patch(`/api/v1/campanas/${c.id}`, { estado: nuevo });
      toast(`Campaña ${nuevo === 'ACTIVA' ? 'activada' : 'pausada'}: ${c.nombre}`);
      await cargar();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo cambiar el estado.'), 'error');
    }
  };

  const sincronizar = async () => {
    setSincronizando(true);
    try {
      const { data } = await api.post<{ campanas: number; metricas: number }>('/api/v1/campanas/sincronizar');
      toast(`Meta sincronizado: ${data.campanas} campaña(s) y ${data.metricas} registro(s) de métricas.`);
      await cargar();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo sincronizar con Meta.'), 'error');
    } finally {
      setSincronizando(false);
    }
  };

  const publicar = async (c: Campana) => {
    if (!window.confirm(`Se creará la campaña "${c.nombre}" en tu cuenta publicitaria de Meta, pausada. Los anuncios (imágenes y textos) se arman allá. ¿Continuar?`)) return;
    setPublicando(c.id);
    try {
      await api.post(`/api/v1/campanas/${c.id}/publicar`);
      toast('Campaña creada en Meta (pausada). Ármale los anuncios en el Administrador de anuncios.');
      await cargar();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo publicar la campaña en Meta.'), 'error');
    } finally {
      setPublicando(null);
    }
  };

  const eliminar = async (c: Campana) => {
    if (!window.confirm(`¿Eliminar la campaña "${c.nombre}"?`)) return;
    try {
      await api.delete(`/api/v1/campanas/${c.id}`);
      toast('Campaña eliminada');
      await cargar();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo eliminar la campaña.'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Captar · Publicidad"
        titulo="Campañas"
        descripcion="Gestiona tus campañas y mide cuántos contactos y ventas genera cada sol invertido."
        badge={<LiveBadge texto="Datos de tu base de datos" />}
        acciones={
          <>
          <button onClick={sincronizar} disabled={sincronizando} className="flex items-center gap-2 rounded-xl border border-border-subtle px-4 py-2 text-sm font-semibold text-text-primary hover:bg-white/5 disabled:opacity-50">
            <RefreshCw className={cn('h-4 w-4', sincronizando && 'animate-spin')} />
            Sincronizar con Meta
          </button>
          <button onClick={() => setEdicion('nueva')} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90">
            <Plus className="h-4 w-4" />
            Nueva campaña
          </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard titulo="Total gastado" valor={soles(totales.gastado)} color="#3B82F6" icono={DollarSign} detalle="este mes" />
        <StatCard titulo="Leads generados" valor={String(totales.leads)} color="#A855F7" icono={Target} detalle="este mes" />
        <StatCard titulo="CPC promedio" valor={totales.cpc ? soles2(totales.cpc) : '–'} color="#06B6D4" icono={MousePointerClick} detalle="este mes" />
        <StatCard titulo="Contactos en el CRM" valor={String(totales.contactos)} color="#10B981" icono={Users} detalle="traídos por campañas" />
      </div>

      {fallo && (
        <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
          No se pudieron cargar las campañas. Verifica que la API esté encendida.
        </p>
      )}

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
              {cargando && (
                <tr><td colSpan={10} className="px-4 py-10 text-center text-text-secondary"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
              )}
              {!cargando && filtradas.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-sm text-text-secondary">
                    {campanas.length === 0 ? 'Aún no hay campañas. Crea la primera con "Nueva campaña".' : 'Ninguna campaña coincide con el filtro.'}
                  </td>
                </tr>
              )}
              {filtradas.map((c) => {
                const ctr = c.impresiones ? (c.clics / c.impresiones) * 100 : 0;
                const cpc = c.clics ? c.gastado / c.clics : 0;
                const roas = c.gastado ? c.ingresos / c.gastado : 0;
                const avance = c.presupuesto ? Math.min(100, (c.gastado / c.presupuesto) * 100) : 0;
                return (
                  <tr key={c.id} className="cursor-pointer hover:bg-white/5" onClick={() => setDetalleId(c.id)}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-text-primary">{c.nombre}</p>
                      <p className="text-xs text-text-secondary">Objetivo: {c.objetivo.toLowerCase()}{c.fechaInicio ? ` · desde ${c.fechaInicio}` : ''}</p>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">{PLATAFORMAS[c.plataforma]}</td>
                    <td className="px-4 py-3"><span className={cn('rounded-full px-2 py-0.5 text-xs font-bold', ESTADOS[c.estado] ?? ESTADOS.BORRADOR)}>{c.estado.toLowerCase()}</span></td>
                    <td className="px-4 py-3 text-text-secondary">{soles(c.presupuesto)}</td>
                    <td className="px-4 py-3">
                      <p className="text-text-primary">{soles(c.gastado)}</p>
                      <div className="mt-1 h-1 w-20 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-brand-copper" style={{ width: `${avance}%` }} /></div>
                    </td>
                    <td className="px-4 py-3 font-bold text-text-primary">{c.leads}</td>
                    <td className="px-4 py-3 text-text-secondary">{cpc ? soles2(cpc) : '–'}</td>
                    <td className="px-4 py-3 text-text-secondary">{ctr ? `${ctr.toFixed(2)}%` : '–'}</td>
                    <td className={cn('px-4 py-3 font-bold', roas >= 5 ? 'text-emerald-400' : roas > 0 ? 'text-amber-400' : 'text-text-secondary')}>{roas ? `${roas.toFixed(1)}x` : '–'}</td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-1">
                        {c.estado !== 'FINALIZADA' && (
                          <button
                            title={c.estado === 'ACTIVA' ? 'Pausar' : 'Activar'}
                            onClick={() => cambiarEstado(c, c.estado === 'ACTIVA' ? 'PAUSADA' : 'ACTIVA')}
                            className="rounded-lg p-2 text-text-secondary hover:bg-white/10"
                          >
                            {c.estado === 'ACTIVA' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                          </button>
                        )}
                        <button title="Editar" onClick={() => setEdicion(c)} className="rounded-lg p-2 text-text-secondary hover:bg-white/10"><Pencil className="h-4 w-4" /></button>
                        {c.local && c.plataforma === 'META' && (
                          <button title="Crear esta campaña en Meta" onClick={() => publicar(c)} disabled={publicando !== null} className="rounded-lg p-2 text-text-secondary hover:bg-white/10 disabled:opacity-50">
                            {publicando === c.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <CloudUpload className="h-4 w-4" />}
                          </button>
                        )}
                        {c.local && (
                          <button title="Eliminar" onClick={() => eliminar(c)} className="rounded-lg p-2 text-text-secondary hover:bg-white/10 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
                        )}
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
        ROAS = ventas aprobadas en el CRM de los contactos que trajo la campaña ÷ gasto del mes. No depende de lo que reporte Meta.
        Con Meta conectado, las campañas y sus métricas se sincronizan solas (y con el botón). Mientras tanto puedes crear campañas y registrar el gasto a mano desde el detalle.
      </p>

      {detalle && <DetalleCampana campana={detalle} onClose={() => setDetalleId(null)} onCambio={cargar} />}
      {edicion && (
        <FormCampana
          inicial={edicion === 'nueva' ? null : edicion}
          onClose={() => setEdicion(null)}
          onGuardada={async (nombre) => { setEdicion(null); toast(`Campaña guardada: ${nombre}`); await cargar(); }}
        />
      )}
    </div>
  );
}

function DetalleCampana({ campana, onClose, onCambio }: { campana: Campana; onClose: () => void; onCambio: () => Promise<void> }) {
  const toast = useToast();
  const [datos, setDatos] = useState<(MetricaDia & { etiqueta: string })[] | null>(null);
  const [form, setForm] = useState({ fecha: hoyISO(), gasto: '', impresiones: '', alcance: '', clics: '', leads: '' });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const cargarSerie = useCallback(async () => {
    try {
      const { data } = await api.get<MetricaDia[]>(`/api/v1/campanas/${campana.id}/metricas`, { params: { dias: 14 } });
      setDatos(data.map((d) => ({ ...d, etiqueta: etiquetaDia(d.fecha) })));
    } catch {
      setDatos([]);
    }
  }, [campana.id]);

  useEffect(() => { void cargarSerie(); }, [cargarSerie]);

  const registrar = async () => {
    setError('');
    const numero = (v: string) => (v.trim() === '' ? 0 : Number(v));
    const valores = [form.gasto, form.impresiones, form.alcance, form.clics, form.leads].map(numero);
    if (valores.some((v) => !Number.isFinite(v) || v < 0)) return setError('Usa solo números mayores o iguales a 0.');
    setGuardando(true);
    try {
      await api.post(`/api/v1/campanas/${campana.id}/metricas`, {
        fecha: form.fecha,
        gasto: valores[0],
        impresiones: Math.round(valores[1]),
        alcance: Math.round(valores[2]),
        clics: Math.round(valores[3]),
        leads: Math.round(valores[4]),
      });
      toast('Métricas guardadas');
      await Promise.all([cargarSerie(), onCambio()]);
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudieron guardar las métricas.'));
    } finally {
      setGuardando(false);
    }
  };

  const cpl = campana.leads ? campana.gastado / campana.leads : 0;
  const hayDatos = (datos ?? []).some((d) => d.gastado > 0 || d.impresiones > 0);
  const campo = 'w-full rounded-lg border border-border-subtle bg-white/5 px-2.5 py-1.5 text-sm text-text-primary';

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
            ['Costo por lead', cpl ? soles2(cpl) : '–'],
            ['Ventas atribuidas', soles(campana.ingresos)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-border-subtle p-3">
              <p className="text-xs text-text-secondary">{k}</p>
              <p className="text-lg font-bold text-text-primary">{v}</p>
            </div>
          ))}
        </div>

        <Panel titulo="Gasto vs leads · últimos 14 días" className="mt-5">
          {datos === null ? (
            <div className="flex h-64 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-text-secondary" /></div>
          ) : !hayDatos ? (
            <p className="flex h-40 items-center justify-center text-center text-sm text-text-secondary">
              Todavía no hay métricas. Regístralas abajo para ver los gráficos.
            </p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 256 }}>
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
          )}
        </Panel>
        {hayDatos && (
          <Panel titulo="Clics por día" className="mt-4">
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 160 }}>
                <AreaChart data={datos ?? []}>
                  <XAxis dataKey="etiqueta" tick={{ fill: '#94A3B8', fontSize: 11 }} />
                  <Tooltip {...TOOLTIP_ESTILO} />
                  <Area type="monotone" dataKey="clics" name="Clics" stroke="#06B6D4" fill="#06B6D4" fillOpacity={0.15} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        )}

        <Panel titulo="Registrar métricas de un día" className="mt-4">
          <p className="mb-3 text-xs text-text-secondary">
            Copia los números del Administrador de anuncios. Si ya hay datos de esa fecha, se reemplazan.
          </p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {([
              ['fecha', 'Fecha', 'date'],
              ['gasto', 'Gasto (S/)', 'number'],
              ['impresiones', 'Impresiones', 'number'],
              ['alcance', 'Alcance', 'number'],
              ['clics', 'Clics', 'number'],
              ['leads', 'Leads', 'number'],
            ] as const).map(([clave, etiqueta, tipo]) => (
              <label key={clave} className="space-y-1 text-xs text-text-secondary">
                {etiqueta}
                <input
                  className={campo}
                  type={tipo}
                  min={tipo === 'number' ? 0 : undefined}
                  max={tipo === 'date' ? hoyISO() : undefined}
                  value={form[clave]}
                  onChange={(e) => setForm((f) => ({ ...f, [clave]: e.target.value }))}
                />
              </label>
            ))}
          </div>
          {error && <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
          <button
            onClick={registrar}
            disabled={guardando}
            className="mt-3 flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar métricas
          </button>
        </Panel>
      </div>
    </div>
  );
}

function FormCampana({ inicial, onClose, onGuardada }: { inicial: Campana | null; onClose: () => void; onGuardada: (nombre: string) => Promise<void> }) {
  const sincronizada = !!inicial && !inicial.local;
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [plataforma, setPlataforma] = useState<Plataforma>(inicial?.plataforma ?? 'META');
  const [objetivo, setObjetivo] = useState<Objetivo>(inicial?.objetivo ?? 'MENSAJES');
  const [presupuesto, setPresupuesto] = useState(String(inicial?.presupuesto || 1000));
  const [inicio, setInicio] = useState(inicial?.fechaInicio ?? hoyISO());
  const [estado, setEstado] = useState<EstadoCampana>(inicial?.estado ?? 'BORRADOR');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async () => {
    if (nombre.trim().length < 3) return setError('El nombre debe tener al menos 3 caracteres.');
    if (!sincronizada && !(Number(presupuesto) > 0)) return setError('El presupuesto debe ser mayor a 0.');
    setGuardando(true);
    setError('');
    try {
      if (inicial) {
        await api.patch(`/api/v1/campanas/${inicial.id}`, {
          nombre: nombre.trim(),
          estado,
          ...(!sincronizada && { plataforma, objetivo, presupuestoMensual: Number(presupuesto), inicio }),
        });
      } else {
        await api.post('/api/v1/campanas', { nombre: nombre.trim(), plataforma, objetivo, presupuestoMensual: Number(presupuesto), inicio });
      }
      await onGuardada(nombre.trim());
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudo guardar la campaña.'));
    } finally {
      setGuardando(false);
    }
  };

  const campo = 'w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary disabled:opacity-50';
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
            <select className={campo} disabled={sincronizada} value={plataforma} onChange={(e) => setPlataforma(e.target.value as Plataforma)}>
              <option value="META">Meta (FB + IG)</option>
              <option value="GOOGLE">Google Ads</option>
              <option value="TIKTOK">TikTok Ads</option>
            </select>
            <select className={campo} disabled={sincronizada} value={objetivo} onChange={(e) => setObjetivo(e.target.value as Objetivo)}>
              <option value="MENSAJES">Mensajes a WhatsApp</option>
              <option value="LEADS">Formulario de leads</option>
              <option value="CONVERSIONES">Conversiones</option>
              <option value="BRANDING">Reconocimiento</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-text-secondary">
              Presupuesto mensual (S/)
              <input className={campo} disabled={sincronizada} type="number" min={1} value={presupuesto} onChange={(e) => setPresupuesto(e.target.value)} />
            </label>
            <label className="space-y-1 text-xs text-text-secondary">
              Fecha de inicio
              <input className={campo} disabled={sincronizada} type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </label>
          </div>
          {inicial && (
            <label className="block space-y-1 text-xs text-text-secondary">
              Estado
              <select className={campo} value={estado} onChange={(e) => setEstado(e.target.value as EstadoCampana)}>
                {!sincronizada && <option value="BORRADOR">Borrador</option>}
                <option value="ACTIVA">Activa</option>
                <option value="PAUSADA">Pausada</option>
                <option value="FINALIZADA">Finalizada</option>
              </select>
            </label>
          )}
          <p className="text-xs text-text-secondary">
            {sincronizada
              ? 'Esta campaña viene de la plataforma: presupuesto y objetivo se cambian allá. Aquí solo puedes ajustar nombre y estado.'
              : `≈ ${soles(Number(presupuesto) / 30 || 0)} por día.`}
          </p>
          {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
        </div>
        <div className="flex justify-end gap-3 border-t border-border-subtle p-5">
          <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
          <button onClick={guardar} disabled={guardando} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
