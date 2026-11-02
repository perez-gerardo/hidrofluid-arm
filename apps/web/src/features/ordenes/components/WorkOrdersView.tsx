'use client';

import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { AlertCircle, CheckCircle2, Clock, LayoutGrid, List, Loader2, MoreVertical, Plus, Save, X } from 'lucide-react';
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
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Operar · Servicios</p>
          <h1 className="mt-3 text-3xl font-semibold md:text-[34px] text-text-primary tracking-tight">Órdenes de trabajo</h1>
          <p className="text-text-secondary mt-1">Gestiona servicios técnicos, asignación de trabajador y cierre de OT.</p>
        </div>
        <div className="flex items-center gap-3">
          <select value={estadoFiltro} onChange={(e) => setEstadoFiltro(e.target.value as EstadoOT | 'TODAS')} className="rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-secondary">
            <option value="TODAS">Todas</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="EN_PROCESO">En proceso</option>
            <option value="COMPLETADA">Completada</option>
            <option value="CANCELADA">Cancelada</option>
          </select>
          <div className="bg-white/5 p-1 rounded-xl border border-border-subtle flex">
            <button title="Vista lista" onClick={() => setViewMode('list')} className={cn('p-2 rounded-lg transition-all', viewMode === 'list' ? 'bg-brand-copper text-bg-main' : 'text-text-secondary hover:text-text-primary')}>
              <List className="w-4 h-4" />
            </button>
            <button title="Vista tablero" onClick={() => setViewMode('kanban')} className={cn('p-2 rounded-lg transition-all', viewMode === 'kanban' ? 'bg-brand-copper text-bg-main' : 'text-text-secondary hover:text-text-primary')}>
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
          {!esTecnico && (
            <button onClick={() => setMostrarModal(true)} className="flex items-center gap-2 bg-brand-copper hover:bg-brand-copper-hover text-bg-main px-4 py-2 rounded-xl transition-all glow-copper font-bold">
              <Plus className="w-4 h-4" />
              Nueva Orden
            </button>
          )}
        </div>
      </div>

      {mensaje && (
        <div className="flex items-center justify-between rounded-xl border border-brand-copper/20 bg-brand-copper/10 p-3 text-sm text-brand-copper">
          <span>{mensaje}</span>
          <button onClick={() => setMensaje('')}><X className="h-4 w-4" /></button>
        </div>
      )}

      {viewMode === 'list' ? (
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
                  <tr><td colSpan={6} className="px-6 py-16 text-center text-text-secondary"><Loader2 className="mx-auto h-6 w-6 animate-spin text-brand-copper" /></td></tr>
                ) : ordenesFiltradas.length === 0 ? (
                  <tr><td colSpan={6} className="px-6 py-16 text-center text-text-secondary text-sm">Sin órdenes de trabajo</td></tr>
                ) : (
                  pag.visibles.map((orden) => {
                    const cfg = estadoConfig[orden.estado];
                    const Icon = cfg.icon;
                    return (
                      <tr key={orden.id} className="hover:bg-white/5 transition-colors group">
                        <td className="px-6 py-4">
                          <p className="text-xs font-bold text-brand-copper uppercase tracking-tighter">{orden.numero}</p>
                          <p className="text-sm font-semibold text-text-primary">{orden.cliente?.nombre ?? orden.clienteId}</p>
                        </td>
                        <td className="px-6 py-4 text-sm text-text-secondary">{orden.problemaReportado}</td>
                        <td className="px-6 py-4 text-sm text-text-secondary">{orden.tecnico ? `${orden.tecnico.nombre} ${orden.tecnico.apellido}` : orden.tecnicoId}</td>
                        <td className="px-6 py-4"><div className={cn('flex items-center gap-2 text-xs font-bold uppercase tracking-wider', cfg.color)}><Icon className="w-4 h-4" />{cfg.label}</div></td>
                        <td className="px-6 py-4 text-sm text-text-secondary">{orden.prioridad}</td>
                        <td className="px-6 py-4 text-right">
                          <button title="Ver y actualizar OT" onClick={() => setOrdenSeleccionada(orden)} className="p-2 hover:bg-white/10 rounded-lg text-text-secondary transition-colors"><MoreVertical className="w-4 h-4" /></button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {!cargando && <Paginacion className="border-t border-border-subtle px-6" pagina={pag.pagina} totalPaginas={pag.totalPaginas} total={pag.total} onCambiar={pag.setPagina} etiqueta="órdenes" />}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {(['PENDIENTE', 'EN_PROCESO', 'COMPLETADA', 'CANCELADA'] as EstadoOT[]).filter(
            (status) => status !== 'CANCELADA' || estadoFiltro !== 'TODAS'
          ).map((status) => {
            const cfg = estadoConfig[status];
            const filtered = ordenesFiltradas.filter((o) => o.estado === status);
            return (
              <div key={status} className="space-y-4">
                <div className="flex items-center justify-between px-2">
                  <h3 className="text-sm font-bold text-text-secondary uppercase tracking-widest">{cfg.label}</h3>
                  <span className="text-xs font-bold text-text-secondary bg-white/5 px-2 py-0.5 rounded-full">{filtered.length}</span>
                </div>
                {filtered.length === 0 ? (
                  <div className="glass-card p-6 text-center text-text-secondary text-xs">Vacio</div>
                ) : (
                  filtered.map((orden) => (
                    <button key={orden.id} onClick={() => setOrdenSeleccionada(orden)} className="w-full text-left glass-card p-4 hover:border-brand-copper/30 transition-all">
                      <span className="text-[10px] font-bold text-brand-copper uppercase">{orden.numero}</span>
                      <h4 className="text-sm font-bold text-text-primary mt-1">{orden.cliente?.nombre ?? orden.clienteId}</h4>
                      <p className="text-xs text-text-secondary mt-1">{orden.problemaReportado}</p>
                    </button>
                  ))
                )}
              </div>
            );
          })}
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
