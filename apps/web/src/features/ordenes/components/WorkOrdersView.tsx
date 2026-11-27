'use client';

import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { AlertCircle, CheckCircle2, Clock, Factory, Flame, LayoutGrid, List, Loader2, MapPin, MoreVertical, Plus, Save, Warehouse, X } from 'lucide-react';
import { PageHeader, StatCard } from '@/components/arm/ui';
import Avatar from '@/components/arm/Avatar';
import { aInputLocal, cn, mensajeDeError } from '@/lib/utils';
import api, { cachedGet } from '@/lib/api';
import Paginacion, { usePaginacion } from '@/components/ui/Paginacion';
import { useTiempoReal } from '@/lib/tiempo-real';
import type { Cotizacion, EstadoOT, OrdenTrabajo, Prioridad, TipoTrabajo, User } from '@/types/domain';

const estadoConfig: Record<EstadoOT, { label: string; icon: React.ElementType; color: string }> = {
  COMPLETADA: { label: 'Completada', icon: CheckCircle2, color: 'text-brand-verdigris' },
  EN_PROCESO: { label: 'En proceso', icon: Clock, color: 'text-brand-copper' },
  PENDIENTE: { label: 'Pendiente', icon: AlertCircle, color: 'text-orange-400' },
  CANCELADA: { label: 'Cancelada', icon: AlertCircle, color: 'text-red-400' },
};

const PESO_PRIORIDAD: Record<Prioridad, number> = { URGENTE: 4, ALTA: 3, MEDIA: 2, BAJA: 1 };
const ETIQUETA_PRIORIDAD: Record<Prioridad, string> = { URGENTE: 'Urgente', ALTA: 'Alta', MEDIA: 'Media', BAJA: 'Baja' };
const COLOR_PRIORIDAD: Record<Prioridad, string> = { URGENTE: '#EF4444', ALTA: '#F97316', MEDIA: '#2F8FF5', BAJA: '#64748B' };

function hace(iso: string) {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  return `hace ${dias} días`;
}

/** Tarjeta del tablero: cliente con su logo, qué se hace, dónde, quién y desde cuándo */
function TarjetaTrabajo({ orden, movible, onAbrir, onArrastrar, onSoltar }: { orden: OrdenTrabajo; movible: boolean; onAbrir: () => void; onArrastrar: () => void; onSoltar: () => void }) {
  const fabricacion = orden.tipoTrabajo === 'FABRICACION';
  const lugar = fabricacion ? 'Fabricación en taller' : orden.direccionServicio ? orden.direccionServicio : 'En el taller';
  const LugarIcono = fabricacion ? Factory : orden.direccionServicio ? MapPin : Warehouse;
  return (
    <button
      type="button"
      draggable={movible}
      onDragStart={onArrastrar}
      onDragEnd={onSoltar}
      onClick={onAbrir}
      className={cn('glass-card group relative block w-full overflow-hidden p-3.5 text-left transition-all hover:-translate-y-0.5', movible && 'cursor-grab active:cursor-grabbing')}
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: COLOR_PRIORIDAD[orden.prioridad] }} />
      <div className="flex items-start gap-3">
        <Avatar nombre={orden.cliente?.nombre ?? '?'} sitioWeb={orden.cliente?.sitioWeb} correo={orden.cliente?.email} fotoUrl={orden.cliente?.fotoUrl} size={36} cuadrado />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-tight" style={{ color: 'var(--accent-primary)' }}>{orden.numero}</span>
            {(orden.prioridad === 'URGENTE' || orden.prioridad === 'ALTA') && (
              <span className="rounded-full px-1.5 py-px text-[9.5px] font-bold uppercase" style={{ color: COLOR_PRIORIDAD[orden.prioridad], background: `${COLOR_PRIORIDAD[orden.prioridad]}1f` }}>
                {ETIQUETA_PRIORIDAD[orden.prioridad]}
              </span>
            )}
          </div>
          <p className="truncate text-[13.5px] font-semibold text-text-primary">{orden.cliente?.nombre ?? 'Cliente'}</p>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-[12.5px] leading-snug text-text-secondary">{orden.problemaReportado}</p>
      <div className="mt-3 space-y-1 text-[11.5px] text-text-secondary">
        <p className="flex items-center gap-1.5 truncate"><LugarIcono className="h-3.5 w-3.5 shrink-0" />{lugar}</p>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate">{orden.tecnico ? `${orden.tecnico.nombre} ${orden.tecnico.apellido?.[0] ?? ''}.` : 'Sin técnico'}{orden.tecnicosApoyo ? ` + ${orden.tecnicosApoyo.split(',').length}` : ''}</span>
          <span className="shrink-0">{orden.estado === 'COMPLETADA' && orden.fechaFin ? `terminó ${hace(orden.fechaFin)}` : `desde ${hace(orden.fechaInicio)}`}</span>
        </div>
      </div>
    </button>
  );
}

function NuevaOrdenModal({
  cotizaciones,
  tecnicos,
  onClose,
  onCreated,
}: {
  cotizaciones: Cotizacion[];
  tecnicos: User[];
  onClose: () => void;
  onCreated: (orden: OrdenTrabajo) => void;
}) {
  const aprobadas = cotizaciones.filter((c) => c.estado === 'APROBADA');
  const [cotizacionId, setCotizacionId] = useState(aprobadas[0]?.id ?? '');
  const [tecnicoId, setTecnicoId] = useState(tecnicos[0]?.id ?? '');
  const [prioridad, setPrioridad] = useState<Prioridad>('MEDIA');
  const [problemaReportado, setProblemaReportado] = useState('');
  const [tipoTrabajo, setTipoTrabajo] = useState<TipoTrabajo>('SERVICIO');
  const [enPlanta, setEnPlanta] = useState(false);
  const [direccionServicio, setDireccionServicio] = useState('');
  const [fechaInicio, setFechaInicio] = useState(() => aInputLocal());
  const [observaciones, setObservaciones] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!cotizacionId && aprobadas[0]) setCotizacionId(aprobadas[0].id);
  }, [aprobadas, cotizacionId]);

  useEffect(() => {
    if (!tecnicoId && tecnicos[0]) setTecnicoId(tecnicos[0].id);
  }, [tecnicoId, tecnicos]);

  const crear = async () => {
    if (!cotizacionId || !tecnicoId || !problemaReportado.trim()) {
      setError('Selecciona la cotización aprobada, el técnico y el problema reportado.');
      return;
    }
    setGuardando(true);
    setError('');
    try {
      const { data } = await api.post<OrdenTrabajo>('/api/v1/ordenes', {
        cotizacionId,
        tecnicoId,
        prioridad,
        problemaReportado,
        tipoTrabajo,
        // Las fabricaciones y los servicios en el taller no llevan dirección
        direccionServicio: tipoTrabajo === 'SERVICIO' && enPlanta ? direccionServicio.trim() || undefined : undefined,
        fechaInicio: new Date(fechaInicio).toISOString(),
        observaciones,
      });
      onCreated(data);
      onClose();
    } catch (err: unknown) {
      setError(mensajeDeError(err, 'No se pudo crear la OT. Recuerda: la cotización debe estar APROBADA y sin OT previa.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle p-6">
          <div>
            <h2 className="text-lg font-bold text-text-primary">Nueva Orden de Trabajo</h2>
            <p className="mt-1 text-xs text-text-secondary">La OT nace desde una cotización aprobada y se asigna a un técnico activo.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {aprobadas.length === 0 && (
            <div className="rounded-xl border border-orange-500/20 bg-orange-500/10 p-4 text-sm text-orange-300">
              No hay cotizaciones aprobadas. Primero crea, envía y aprueba una cotización.
            </div>
          )}
          {tecnicos.length === 0 && (
            <div className="rounded-xl border border-orange-500/20 bg-orange-500/10 p-4 text-sm text-orange-300">
              No hay técnicos activos. Crea un usuario con rol TECNICO en Usuarios.
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Cotización aprobada</span>
            <select value={cotizacionId} onChange={(e) => setCotizacionId(e.target.value)} disabled={aprobadas.length === 0} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none disabled:opacity-50">
              {aprobadas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.numero} - {c.cliente?.nombre ?? c.clienteId} - {c.moneda ?? 'PEN'} {Number(c.total).toFixed(2)}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Técnico asignado</span>
              <select value={tecnicoId} onChange={(e) => setTecnicoId(e.target.value)} disabled={tecnicos.length === 0} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none disabled:opacity-50">
                {tecnicos.map((tecnico) => (
                  <option key={tecnico.id} value={tecnico.id}>
                    {tecnico.nombre} {tecnico.apellido}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Prioridad</span>
              <select value={prioridad} onChange={(e) => setPrioridad(e.target.value as Prioridad)} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none">
                <option value="BAJA">Baja</option>
                <option value="MEDIA">Media</option>
                <option value="ALTA">Alta</option>
                <option value="URGENTE">Urgente</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Problema reportado</span>
            <textarea value={problemaReportado} onChange={(e) => setProblemaReportado(e.target.value)} rows={3} placeholder="Describe el problema reportado por el cliente" className="w-full resize-none rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none" />
          </label>

          {/* Tipo y lugar: alimentan el Mapa de obras */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Tipo de trabajo</span>
              <div className="flex gap-1 rounded-xl border border-border-subtle bg-white/5 p-1">
                {(['SERVICIO', 'FABRICACION'] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setTipoTrabajo(t)} className={cn('flex-1 rounded-lg py-1.5 text-xs font-semibold', tipoTrabajo === t ? 'bg-brand-copper' : 'text-text-secondary hover:bg-white/5')}>
                    {t === 'SERVICIO' ? 'Mantenimiento / reparación' : 'Fabricación'}
                  </button>
                ))}
              </div>
            </div>
            {tipoTrabajo === 'SERVICIO' ? (
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Lugar</span>
                <div className="flex gap-1 rounded-xl border border-border-subtle bg-white/5 p-1">
                  {[false, true].map((p) => (
                    <button key={String(p)} type="button" onClick={() => setEnPlanta(p)} className={cn('flex-1 rounded-lg py-1.5 text-xs font-semibold', enPlanta === p ? 'bg-brand-copper' : 'text-text-secondary hover:bg-white/5')}>
                      {p ? 'En la planta del cliente' : 'En el taller'}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="self-end rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-xs text-text-secondary">Se fabrica en el taller de Santa Anita y aparece en «En fabricación».</p>
            )}
          </div>
          {tipoTrabajo === 'SERVICIO' && enPlanta && (
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Dirección del servicio</span>
              <input value={direccionServicio} onChange={(e) => setDireccionServicio(e.target.value)} placeholder="Ej.: Av. Nicolás Ayllón 1234, Ate" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none" />
              <span className="text-[11px] text-text-secondary">Con la dirección o el distrito el servicio se ubica en el Mapa de obras.</span>
            </label>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Fecha de inicio</span>
              <input type="datetime-local" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Observaciones</span>
              <input value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Notas internas" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none" />
            </label>
          </div>

          {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        </div>

        <div className="flex justify-end gap-3 border-t border-border-subtle p-6">
          <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
          <button onClick={crear} disabled={guardando || aprobadas.length === 0 || tecnicos.length === 0} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-bg-main hover:bg-brand-copper-hover disabled:opacity-50">
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            Crear OT
          </button>
        </div>
      </div>
    </div>
  );
}

function OrdenDetalleModal({
  orden,
  tecnicos,
  esTecnico,
  onClose,
  onUpdated,
}: {
  orden: OrdenTrabajo;
  tecnicos: User[];
  esTecnico: boolean;
  onClose: () => void;
  onUpdated: (orden: OrdenTrabajo) => void;
}) {
  const [estado, setEstado] = useState<EstadoOT>(orden.estado);
  const [prioridad, setPrioridad] = useState<Prioridad>(orden.prioridad);
  const [tecnicoId, setTecnicoId] = useState(orden.tecnicoId);
  const [tecnicosApoyo, setTecnicosApoyo] = useState(orden.tecnicosApoyo ?? '');
  const [diagnostico, setDiagnostico] = useState(orden.diagnostico ?? '');
  const [trabajoRealizado, setTrabajoRealizado] = useState(orden.trabajoRealizado ?? '');
  const [observaciones, setObservaciones] = useState(orden.observaciones ?? '');
  // 0 es un costo válido (garantía, sin materiales): solo "sin dato" queda vacío
  const [costoEjecutado, setCostoEjecutado] = useState(orden.costoEjecutado != null ? String(orden.costoEjecutado) : '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // Una OT completada o cancelada es definitiva: el servidor no deja cambiarle el estado
  const cerrada = orden.estado === 'COMPLETADA' || orden.estado === 'CANCELADA';

  // Días que demoró el trabajo (solo si ya tiene fecha de fin)
  const diasDemora = orden.fechaFin
    ? Math.max(0, Math.round((new Date(orden.fechaFin).getTime() - new Date(orden.fechaInicio).getTime()) / 86_400_000))
    : null;

  const save = async (nextEstado?: EstadoOT) => {
    const estadoFinal = nextEstado ?? estado;
    if (estadoFinal === 'COMPLETADA' && !trabajoRealizado.trim()) {
      setError('Para completar una OT registra el trabajo realizado.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload: Record<string, unknown> = {
        estado: estadoFinal,
        prioridad,
        tecnicosApoyo,
        diagnostico,
        trabajoRealizado,
        observaciones,
      };
      // El técnico no reasigna la OT ni fija el costo: lo controla el administrador
      if (!esTecnico) {
        payload.tecnicoId = tecnicoId;
        const costo = Number(costoEjecutado);
        if (costoEjecutado !== '' && costo >= 0) payload.costoEjecutado = costo;
      }
      // fechaFin no se envía: el servidor la fija al momento de completar la OT
      const { data } = await api.patch<OrdenTrabajo>(`/api/v1/ordenes/${orden.id}`, payload);
      onUpdated(data);
      onClose();
    } catch (err: unknown) {
      setError(mensajeDeError(err, 'No se pudo actualizar la OT.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle p-6">
          <div>
            <h2 className="text-lg font-bold text-text-primary">{orden.numero}</h2>
            <p className="mt-1 text-xs text-text-secondary">{orden.cliente?.nombre ?? orden.clienteId}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
          </div>
        </div>

        <div className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Estado</span>
              <select value={estado} onChange={(e) => setEstado(e.target.value as EstadoOT)} disabled={cerrada} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary disabled:cursor-not-allowed disabled:opacity-60">
                <option value="PENDIENTE">Pendiente</option>
                <option value="EN_PROCESO">En proceso</option>
                <option value="COMPLETADA">Completada</option>
                {!esTecnico && <option value="CANCELADA">Cancelada</option>}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Prioridad</span>
              <select value={prioridad} onChange={(e) => setPrioridad(e.target.value as Prioridad)} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary">
                <option value="BAJA">Baja</option>
                <option value="MEDIA">Media</option>
                <option value="ALTA">Alta</option>
                <option value="URGENTE">Urgente</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Técnico</span>
              <select
                value={tecnicoId}
                onChange={(e) => setTecnicoId(e.target.value)}
                disabled={esTecnico}
                className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {tecnicos.map((tecnico) => (
                  <option key={tecnico.id} value={tecnico.id}>{tecnico.nombre} {tecnico.apellido}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="space-y-1.5 rounded-xl border border-border-subtle bg-white/5 p-4 text-sm text-text-secondary">
            <p><span className="font-bold text-text-primary">Problema reportado:</span> {orden.problemaReportado}</p>
            <p><span className="font-bold text-text-primary">Tipo:</span> {orden.tipoTrabajo === 'FABRICACION' ? 'Fabricación en el taller' : 'Mantenimiento / reparación'}</p>
            <p><span className="font-bold text-text-primary">Dirección del servicio:</span> {orden.direccionServicio ?? (orden.tipoTrabajo === 'FABRICACION' ? 'Taller de Santa Anita' : orden.cliente?.direccion ?? 'En el taller')}</p>
            <p><span className="font-bold text-text-primary">Teléfono del cliente:</span> {orden.cliente?.telefono ?? '-'}</p>
            {diasDemora !== null && (
              <p>
                <span className="font-bold text-text-primary">Duración del trabajo:</span>{' '}
                {diasDemora === 0 ? 'el mismo día' : `${diasDemora} día${diasDemora === 1 ? '' : 's'}`}
                {' '}({new Date(orden.fechaInicio).toLocaleDateString('es-PE')} → {orden.fechaFin ? new Date(orden.fechaFin).toLocaleDateString('es-PE') : ''})
              </p>
            )}
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Técnicos de apoyo</span>
            <input
              value={tecnicosApoyo}
              onChange={(e) => setTecnicosApoyo(e.target.value)}
              placeholder='Quiénes acompañan al responsable, ej: "Juan P., Carlos M."'
              className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Diagnóstico técnico</span>
            <textarea value={diagnostico} onChange={(e) => setDiagnostico(e.target.value)} rows={3} className="w-full resize-none rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" placeholder="Diagnóstico del técnico" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Trabajo realizado</span>
            <textarea value={trabajoRealizado} onChange={(e) => setTrabajoRealizado(e.target.value)} rows={3} className="w-full resize-none rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" placeholder="Descripción del trabajo realizado" />
          </label>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Observaciones internas</span>
              <input value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Notas internas del trabajo" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
            </label>
            {!esTecnico && (
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Inversión en materiales / repuestos (S/)</span>
              <input type="number" min={0} step="0.01" value={costoEjecutado} onChange={(e) => setCostoEjecutado(e.target.value)} placeholder="Lo que costó realizar el trabajo" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
            </label>
            )}
          </div>

          {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-border-subtle p-6">
          {orden.estado === 'PENDIENTE' && (
            <button onClick={() => save('EN_PROCESO')} disabled={saving} className="rounded-xl border border-brand-copper/20 bg-brand-copper/10 px-4 py-2 text-sm font-bold text-brand-copper hover:bg-brand-copper/20">
              Iniciar trabajo
            </button>
          )}
          <button onClick={() => save()} disabled={saving} className="flex items-center gap-2 rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">
            <Save className="h-4 w-4" />
            Guardar cambios
          </button>
          {!cerrada && (
            <button onClick={() => save('COMPLETADA')} disabled={saving} className="rounded-xl bg-brand-verdigris px-4 py-2 text-sm font-bold text-bg-main hover:bg-green-600 disabled:opacity-50">
              Completar OT
            </button>
          )}
          {!esTecnico && !cerrada && (
            <button onClick={() => save('CANCELADA')} disabled={saving} className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2 text-sm font-bold text-red-300 hover:bg-red-500/20">
              Cancelar OT
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface WorkOrdersViewProps {
  initialOrdenes?: OrdenTrabajo[];
  initialCotizaciones?: Cotizacion[];
  initialTecnicos?: User[];
}

export default function WorkOrdersView({ initialOrdenes, initialCotizaciones, initialTecnicos }: WorkOrdersViewProps = {}) {
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const esTecnico = (session?.user as { rol?: string })?.rol === 'TECNICO';
  const tecnicoIdFiltro = searchParams.get('tecnicoId');
  const hasInitialData = Boolean(initialOrdenes && initialCotizaciones && initialTecnicos);
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban');
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>(initialOrdenes ?? []);
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>(initialCotizaciones ?? []);
  const [tecnicos, setTecnicos] = useState<User[]>(initialTecnicos ?? []);
  const [cargando, setCargando] = useState(!hasInitialData);
  const [mostrarModal, setMostrarModal] = useState(false);
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoOT | 'TODAS'>('TODAS');
  const [ordenSeleccionada, setOrdenSeleccionada] = useState<OrdenTrabajo | null>(null);
  const [mensaje, setMensaje] = useState('');

  // GET /api/v1/ordenes y /cotizaciones y /users/tecnicos son ADMIN/GERENTE — un TECNICO siempre
  // recibía 403 en las tres y la página quedaba permanentemente en "no se pudo cargar". Un técnico
  // sólo ve sus propias OTs (mis-ordenes) y no necesita la lista de cotizaciones ni de técnicos
  // (no puede crear OTs ni reasignarlas).
  const cargar = useCallback(async (opciones?: { silencioso?: boolean }) => {
    if (!opciones?.silencioso) {
      setCargando(true);
      setMensaje('');
    }
    try {
      if (esTecnico) {
        const ordenesRes = await cachedGet<OrdenTrabajo[]>('/api/v1/ordenes/mis-ordenes', { ttlMs: 90_000 });
        setOrdenes(ordenesRes.data);
        setCotizaciones([]);
        setTecnicos([]);
      } else {
        const [ordenesRes, cotizacionesRes, tecnicosRes] = await Promise.all([
          cachedGet<OrdenTrabajo[]>('/api/v1/ordenes', { ttlMs: 90_000 }),
          cachedGet<Cotizacion[]>('/api/v1/cotizaciones', { ttlMs: 90_000 }),
          cachedGet<User[]>('/api/v1/users/tecnicos', { ttlMs: 90_000 }),
        ]);
        setOrdenes(ordenesRes.data);
        setCotizaciones(cotizacionesRes.data);
        setTecnicos(tecnicosRes.data);
      }
    } catch {
      if (opciones?.silencioso) return; // se conservan los datos en pantalla
      setMensaje('No se pudieron cargar las órdenes, las cotizaciones o los técnicos.');
      setOrdenes([]);
      setCotizaciones([]);
      setTecnicos([]);
    } finally {
      setCargando(false);
    }
  }, [esTecnico]);

  useEffect(() => {
    if (!hasInitialData) {
      void cargar();
    }
  }, [cargar, hasInitialData]);

  useTiempoReal(['ordenes', 'cotizaciones', 'users'], () => void cargar({ silencioso: true }));

  useEffect(() => {
    if (searchParams.get('accion') === 'nueva') setMostrarModal(true);
  }, [searchParams]);

  // El buscador del encabezado enlaza con /ordenes?id=… para abrir esa orden
  const idEnlace = searchParams.get('id');
  const abiertaPorEnlace = useRef<string | null>(null);
  useEffect(() => {
    if (!idEnlace || abiertaPorEnlace.current === idEnlace) return;
    const orden = ordenes.find((o) => o.id === idEnlace);
    if (orden) { abiertaPorEnlace.current = idEnlace; setOrdenSeleccionada(orden); }
  }, [idEnlace, ordenes]);

  const ordenesFiltradas = useMemo(
    () => ordenes.filter((orden) => {
      if (tecnicoIdFiltro && orden.tecnicoId !== tecnicoIdFiltro) return false;
      return estadoFiltro === 'TODAS'
        ? orden.estado !== 'CANCELADA'
        : orden.estado === estadoFiltro;
    }),
    [estadoFiltro, ordenes, tecnicoIdFiltro]
  );

  const pag = usePaginacion(ordenesFiltradas, `${estadoFiltro}|${tecnicoIdFiltro ?? ''}`);

  const upsertOrden = (orden: OrdenTrabajo) => {
    setOrdenes((actuales) => {
      const existe = actuales.some((item) => item.id === orden.id);
      if (existe) return actuales.map((item) => item.id === orden.id ? orden : item);
      return [orden, ...actuales];
    });
  };

  // Arrastrar una tarjeta: de «Por iniciar» a «En curso» cambia el estado al instante; para terminarla se
  // abre la ficha (pide el trabajo realizado). Las OT cerradas no se mueven.
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const soltarEn = async (destino: EstadoOT) => {
    const orden = ordenes.find((o) => o.id === arrastrando);
    setArrastrando(null);
    if (!orden || orden.estado === destino) return;
    if (orden.estado === 'COMPLETADA' || orden.estado === 'CANCELADA') return;
    if (destino === 'COMPLETADA' || destino === 'CANCELADA') {
      setOrdenSeleccionada(orden);
      return;
    }
    const anterior = orden.estado;
    upsertOrden({ ...orden, estado: destino });
    try {
      const { data } = await api.patch<OrdenTrabajo>(`/api/v1/ordenes/${orden.id}`, { estado: destino });
      upsertOrden(data);
    } catch (err) {
      upsertOrden({ ...orden, estado: anterior });
      setMensaje(mensajeDeError(err, 'No se pudo mover el trabajo.'));
    }
  };

  const hace30 = Date.now() - 30 * 86_400_000;
  const columnas: { estado: EstadoOT; titulo: string; ayuda: string; color: string }[] = [
    { estado: 'PENDIENTE', titulo: 'Por iniciar', ayuda: 'Asignados, aún sin empezar', color: '#F59E0B' },
    { estado: 'EN_PROCESO', titulo: 'En curso', ayuda: 'Se están trabajando ahora', color: '#2F8FF5' },
    { estado: 'COMPLETADA', titulo: 'Terminados', ayuda: 'Últimos 30 días', color: '#10B981' },
  ];
  const enColumna = (estado: EstadoOT) =>
    ordenesFiltradas
      .filter((o) => o.estado === estado && (estado !== 'COMPLETADA' || new Date(o.fechaFin ?? o.createdAt).getTime() >= hace30))
      .sort((a, b) => PESO_PRIORIDAD[b.prioridad] - PESO_PRIORIDAD[a.prioridad] || new Date(a.fechaInicio).getTime() - new Date(b.fechaInicio).getTime());
  const activas = ordenes.filter((o) => o.estado === 'PENDIENTE' || o.estado === 'EN_PROCESO');

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Operación · Trabajos"
        titulo="Trabajos"
        descripcion={esTecnico ? 'Tus trabajos asignados. Toca una tarjeta para registrar el avance.' : 'Todo lo que se está haciendo: servicios en el taller y en planta, y fabricación. Arrastra una tarjeta para cambiar su estado.'}
        acciones={
          <>
            <select value={estadoFiltro} onChange={(e) => setEstadoFiltro(e.target.value as EstadoOT | 'TODAS')} className="input-clean w-auto rounded-full py-2">
              <option value="TODAS">Activos y terminados</option>
              <option value="PENDIENTE">Por iniciar</option>
              <option value="EN_PROCESO">En curso</option>
              <option value="COMPLETADA">Terminados</option>
              <option value="CANCELADA">Cancelados</option>
            </select>
            <div className="flex rounded-full border border-border-subtle bg-white/[0.03] p-1">
              <button title="Tablero" onClick={() => setViewMode('kanban')} className={cn('flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium', viewMode === 'kanban' ? 'nav-pill-active' : 'text-text-secondary hover:text-text-primary')}>
                <LayoutGrid className="h-3.5 w-3.5" /> Tablero
              </button>
              <button title="Lista" onClick={() => setViewMode('list')} className={cn('flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium', viewMode === 'list' ? 'nav-pill-active' : 'text-text-secondary hover:text-text-primary')}>
                <List className="h-3.5 w-3.5" /> Lista
              </button>
            </div>
            {!esTecnico && (
              <button onClick={() => setMostrarModal(true)} className="btn-accent">
                <Plus className="h-4 w-4" /> Nuevo trabajo
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard titulo="En curso" valor={String(ordenes.filter((o) => o.estado === 'EN_PROCESO').length)} color="#2F8FF5" icono={Clock} detalle="trabajándose ahora" />
        <StatCard titulo="Por iniciar" valor={String(ordenes.filter((o) => o.estado === 'PENDIENTE').length)} color="#F59E0B" icono={AlertCircle} detalle="asignados" />
        <StatCard titulo="Urgentes o de prioridad alta" valor={String(activas.filter((o) => o.prioridad === 'URGENTE' || o.prioridad === 'ALTA').length)} color="#EF4444" icono={Flame} detalle="entre los activos" />
        <StatCard titulo="Terminados en 30 días" valor={String(ordenes.filter((o) => o.estado === 'COMPLETADA' && new Date(o.fechaFin ?? o.createdAt).getTime() >= hace30).length)} color="#10B981" icono={CheckCircle2} detalle={activas.some((o) => o.tipoTrabajo === 'FABRICACION') ? `${activas.filter((o) => o.tipoTrabajo === 'FABRICACION').length} en fabricación` : 'servicios y fabricación'} />
      </div>

      {mensaje && (
        <div className="flex items-center justify-between rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-amber-300">
          <span>{mensaje}</span>
          <button onClick={() => setMensaje('')}><X className="h-4 w-4" /></button>
        </div>
      )}

      {viewMode === 'kanban' ? (
        cargando ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--accent-primary)' }} /></div>
        ) : (
          <div className={cn('grid gap-5', estadoFiltro === 'CANCELADA' ? 'grid-cols-1' : 'lg:grid-cols-3')}>
            {(estadoFiltro === 'CANCELADA' ? [{ estado: 'CANCELADA' as EstadoOT, titulo: 'Cancelados', ayuda: 'No se ejecutaron', color: '#EF4444' }] : columnas)
              .filter((c) => estadoFiltro === 'TODAS' || estadoFiltro === c.estado)
              .map((col) => {
                const lista = enColumna(col.estado);
                return (
                  <section
                    key={col.estado}
                    onDragOver={(e) => { if (arrastrando) e.preventDefault(); }}
                    onDrop={() => void soltarEn(col.estado)}
                    className={cn('flex min-h-[200px] flex-col rounded-[22px] border border-border-subtle bg-white/[0.02] p-3 transition-colors', arrastrando && 'border-dashed')}
                  >
                    <header className="mb-3 flex items-center gap-2 px-1.5 pt-1">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: col.color }} />
                      <h3 className="text-sm font-semibold text-text-primary">{col.titulo}</h3>
                      <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-text-secondary">{lista.length}</span>
                      <span className="ml-auto truncate text-[11px] text-text-secondary">{col.ayuda}</span>
                    </header>
                    <div className="space-y-2.5">
                      {lista.length === 0 ? (
                        <p className="rounded-2xl border border-dashed border-border-subtle p-5 text-center text-xs text-text-secondary">Nada aquí</p>
                      ) : (
                        lista.map((orden) => (
                          <TarjetaTrabajo
                            key={orden.id}
                            orden={orden}
                            movible={!esTecnico && orden.estado !== 'COMPLETADA' && orden.estado !== 'CANCELADA'}
                            onAbrir={() => setOrdenSeleccionada(orden)}
                            onArrastrar={() => setArrastrando(orden.id)}
                            onSoltar={() => setArrastrando(null)}
                          />
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
          </div>
        )
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white/5">
                  <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Nro / Cliente</th>
                  <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Problema</th>
                  <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Técnico</th>
                  <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Estado</th>
                  <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Prioridad</th>
                  <th className="px-6 py-4" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {cargando ? (
                  <tr><td colSpan={6} className="px-6 py-16 text-center text-text-secondary"><Loader2 className="mx-auto h-6 w-6 animate-spin" style={{ color: 'var(--accent-primary)' }} /></td></tr>
                ) : ordenesFiltradas.length === 0 ? (
                  <tr><td colSpan={6} className="px-6 py-16 text-center text-text-secondary text-sm">Sin trabajos</td></tr>
                ) : (
                  pag.visibles.map((orden) => {
                    const cfg = estadoConfig[orden.estado];
                    const Icon = cfg.icon;
                    return (
                      <tr key={orden.id} className="hover:bg-white/5 transition-colors group cursor-pointer" onClick={() => setOrdenSeleccionada(orden)}>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <Avatar nombre={orden.cliente?.nombre ?? '?'} sitioWeb={orden.cliente?.sitioWeb} correo={orden.cliente?.email} fotoUrl={orden.cliente?.fotoUrl} size={34} cuadrado />
                            <div>
                              <p className="text-[11px] font-bold uppercase tracking-tight" style={{ color: 'var(--accent-primary)' }}>{orden.numero}</p>
                              <p className="text-sm font-semibold text-text-primary">{orden.cliente?.nombre ?? orden.clienteId}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-text-secondary">{orden.problemaReportado}</td>
                        <td className="px-6 py-4 text-sm text-text-secondary">{orden.tecnico ? `${orden.tecnico.nombre} ${orden.tecnico.apellido}` : orden.tecnicoId}</td>
                        <td className="px-6 py-4"><div className={cn('flex items-center gap-2 text-xs font-bold uppercase tracking-wider', cfg.color)}><Icon className="w-4 h-4" />{cfg.label}</div></td>
                        <td className="px-6 py-4 text-sm text-text-secondary">{ETIQUETA_PRIORIDAD[orden.prioridad]}</td>
                        <td className="px-6 py-4 text-right">
                          <button title="Ver y actualizar" onClick={(e) => { e.stopPropagation(); setOrdenSeleccionada(orden); }} className="p-2 hover:bg-white/10 rounded-lg text-text-secondary transition-colors"><MoreVertical className="w-4 h-4" /></button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {!cargando && <Paginacion className="border-t border-border-subtle px-6" pagina={pag.pagina} totalPaginas={pag.totalPaginas} total={pag.total} onCambiar={pag.setPagina} etiqueta="trabajos" />}
        </div>
      )}

      {mostrarModal && <NuevaOrdenModal cotizaciones={cotizaciones} tecnicos={tecnicos} onClose={() => setMostrarModal(false)} onCreated={upsertOrden} />}
      {ordenSeleccionada && (
        <OrdenDetalleModal
          orden={ordenSeleccionada}
          tecnicos={tecnicos}
          esTecnico={esTecnico}
          onClose={() => setOrdenSeleccionada(null)}
          onUpdated={upsertOrden}
        />
      )}
    </div>
  );
}
