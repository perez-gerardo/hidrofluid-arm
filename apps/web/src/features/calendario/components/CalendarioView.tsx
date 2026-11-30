'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Check, ChevronLeft, ChevronRight, Loader2, MapPin, Navigation, Plus, Trash2, X } from 'lucide-react';
import api from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { aInputLocal, cn } from '@/lib/utils';
import type { Cliente, EventoCalendario, TipoActividad } from '@/types/domain';

const TIPOS_ACTIVIDAD: TipoActividad[] = ['LLAMADA', 'VISITA', 'SEGUIMIENTO', 'REUNION'];

const EJEMPLO_TITULO: Record<TipoActividad, string> = {
  LLAMADA: 'Ej. Ofrecer mantenimiento de hidrolavadora',
  VISITA: 'Ej. Diagnóstico de gata hidráulica en el local',
  SEGUIMIENTO: 'Ej. Confirmar si aprobaron la cotización',
  REUNION: 'Ej. Reunión con el jefe de mantenimiento',
};

/** Ruta en Google Maps hacia una dirección (para el técnico que va a la visita) */
const rutaGoogleMaps = (direccion: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${direccion}, Lima, Perú`)}`;

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const ESTILO_TIPO: Record<string, { etiqueta: string; clase: string }> = {
  ORDEN: { etiqueta: 'Orden de trabajo', clase: 'bg-blue-500/15 text-blue-500 border-blue-500/30' },
  LLAMADA: { etiqueta: 'Llamada', clase: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' },
  VISITA: { etiqueta: 'Visita', clase: 'bg-amber-500/15 text-amber-500 border-amber-500/30' },
  SEGUIMIENTO: { etiqueta: 'Seguimiento', clase: 'bg-violet-500/15 text-violet-500 border-violet-500/30' },
  REUNION: { etiqueta: 'Reunión', clase: 'bg-pink-500/15 text-pink-500 border-pink-500/30' },
};

function claveDia(fecha: Date) {
  return `${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`;
}

/** 6 semanas visibles que empiezan en lunes y cubren todo el mes */
function diasDeLaGrilla(mes: Date) {
  const primero = new Date(mes.getFullYear(), mes.getMonth(), 1);
  const desplazamiento = (primero.getDay() + 6) % 7;
  const inicio = new Date(primero);
  inicio.setDate(primero.getDate() - desplazamiento);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(inicio);
    d.setDate(inicio.getDate() + i);
    return d;
  });
}

function hora(fechaIso: string) {
  return new Date(fechaIso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export default function CalendarioView() {
  const { data: session } = useSession();
  const esTecnico = (session?.user as { rol?: string })?.rol === 'TECNICO';
  const hoy = new Date();
  const [mes, setMes] = useState(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const [eventos, setEventos] = useState<EventoCalendario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [diaSeleccionado, setDiaSeleccionado] = useState<Date>(hoy);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [formInicial, setFormInicial] = useState<{ tipo?: TipoActividad; clienteId?: string }>({});

  const dias = useMemo(() => diasDeLaGrilla(mes), [mes]);

  // Enlaces desde otras pantallas: ?dia=AAAA-MM-DD abre ese día; ?nueva=visita&cliente=<id> abre el formulario
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const dia = p.get('dia')?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dia) {
      const fecha = new Date(Number(dia[1]), Number(dia[2]) - 1, Number(dia[3]));
      setMes(new Date(fecha.getFullYear(), fecha.getMonth(), 1));
      setDiaSeleccionado(fecha);
    }
    const nueva = p.get('nueva')?.toUpperCase() as TipoActividad | undefined;
    if (nueva) {
      setFormInicial({ tipo: TIPOS_ACTIVIDAD.includes(nueva) ? nueva : undefined, clienteId: p.get('cliente') ?? undefined });
      setMostrarForm(true);
    }
    // Se limpia la dirección para que al recargar no se vuelva a abrir el formulario
    if (dia || nueva) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const cargar = useCallback(async (opciones?: { silencioso?: boolean }) => {
    if (!opciones?.silencioso) setCargando(true);
    setError('');
    const desde = dias[0];
    const hasta = new Date(dias[41]);
    hasta.setDate(hasta.getDate() + 1);
    try {
      const { data } = await api.get<EventoCalendario[]>('/api/v1/calendario', {
        params: { desde: desde.toISOString(), hasta: hasta.toISOString() },
      });
      setEventos(data);
    } catch {
      setError('No se pudo cargar el calendario.');
    } finally {
      setCargando(false);
    }
  }, [dias]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useTiempoReal(['calendario'], () => void cargar({ silencioso: true }));

  const porDia = useMemo(() => {
    const mapa = new Map<string, EventoCalendario[]>();
    for (const e of eventos) {
      const clave = claveDia(new Date(e.inicio));
      mapa.set(clave, [...(mapa.get(clave) ?? []), e]);
    }
    return mapa;
  }, [eventos]);

  const eventosDelDia = porDia.get(claveDia(diaSeleccionado)) ?? [];

  const cambiarEstado = async (evento: EventoCalendario, estado: 'HECHA' | 'CANCELADA') => {
    try {
      await api.patch(`/api/v1/actividades/${evento.id}`, { estado });
      setEventos((prev) => prev.map((e) => (e.id === evento.id ? { ...e, estado } : e)));
    } catch {
      setError('No se pudo actualizar la actividad.');
    }
  };

  const eliminar = async (evento: EventoCalendario) => {
    try {
      await api.delete(`/api/v1/actividades/${evento.id}`);
      setEventos((prev) => prev.filter((e) => e.id !== evento.id));
    } catch {
      setError('No se pudo eliminar la actividad.');
    }
  };

  const mover = (delta: number) => setMes(new Date(mes.getFullYear(), mes.getMonth() + delta, 1));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Operación · Calendario</p>
          <h1 className="mt-3 text-3xl font-semibold md:text-[34px] tracking-tight text-text-primary">Calendario</h1>
          <p className="mt-1 text-text-secondary">Llamadas, visitas y seguimientos comerciales junto con las órdenes de trabajo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => mover(-1)} className="rounded-xl border border-border-subtle p-2 text-text-secondary hover:bg-white/5" title="Mes anterior">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="min-w-[8.5rem] text-center text-sm font-bold text-text-primary sm:w-40">{MESES[mes.getMonth()]} {mes.getFullYear()}</p>
          <button onClick={() => mover(1)} className="rounded-xl border border-border-subtle p-2 text-text-secondary hover:bg-white/5" title="Mes siguiente">
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            onClick={() => { setMes(new Date(hoy.getFullYear(), hoy.getMonth(), 1)); setDiaSeleccionado(hoy); }}
            className="rounded-xl border border-border-subtle px-3 py-2 text-sm text-text-secondary hover:bg-white/5"
          >
            Hoy
          </button>
          <button
            onClick={() => { setFormInicial({}); setMostrarForm(true); }}
            className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Nueva actividad
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
          <span>{error}</span>
          <button onClick={() => setError('')}><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {Object.entries(ESTILO_TIPO).map(([tipo, e]) => (
          <span key={tipo} className={cn('rounded-full border px-2.5 py-0.5 text-xs font-semibold', e.clase)}>{e.etiqueta}</span>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_320px]">
        <div className="glass-card overflow-x-auto p-3">
          <div className="grid min-w-[640px] grid-cols-7 gap-1">
            {DIAS.map((d) => (
              <p key={d} className="px-2 py-1 text-xs font-bold uppercase tracking-wider text-text-secondary">{d}</p>
            ))}
            {dias.map((d) => {
              const delMes = d.getMonth() === mes.getMonth();
              const esHoy = claveDia(d) === claveDia(hoy);
              const elegido = claveDia(d) === claveDia(diaSeleccionado);
              const lista = porDia.get(claveDia(d)) ?? [];
              return (
                <button
                  key={d.toISOString()}
                  onClick={() => setDiaSeleccionado(d)}
                  className={cn(
                    'flex min-h-[92px] flex-col gap-1 rounded-xl border p-1.5 text-left transition-colors',
                    elegido ? 'border-brand-copper bg-brand-copper/5' : 'border-border-subtle hover:bg-white/5',
                    !delMes && 'opacity-40',
                  )}
                >
                  <span className={cn('flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold', esHoy ? 'bg-brand-copper text-white' : 'text-text-primary')}>
                    {d.getDate()}
                  </span>
                  {lista.slice(0, 3).map((e) => (
                    <span
                      key={e.id}
                      className={cn(
                        'truncate rounded-md border px-1.5 py-0.5 text-[11px] font-medium',
                        ESTILO_TIPO[e.tipo]?.clase,
                        (e.estado === 'HECHA' || e.estado === 'COMPLETADA') && 'line-through opacity-60',
                      )}
                    >
                      {hora(e.inicio)} {e.titulo}
                    </span>
                  ))}
                  {lista.length > 3 && <span className="text-[11px] text-text-secondary">+{lista.length - 3} más</span>}
                </button>
              );
            })}
          </div>
          {cargando && <Loader2 className="mx-auto mt-3 h-5 w-5 animate-spin text-brand-copper" />}
        </div>

        <div className="glass-card p-4">
          <p className="text-sm font-bold text-text-primary">
            {diaSeleccionado.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <p className="mb-3 text-xs text-text-secondary">{eventosDelDia.length} evento(s)</p>
          <ul className="space-y-2">
            {eventosDelDia.length === 0 && <li className="text-sm text-text-secondary">Sin eventos este día.</li>}
            {eventosDelDia.map((e) => (
              <li key={e.id} className="rounded-xl border border-border-subtle p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className={cn('rounded-full border px-2 py-0.5 text-[11px] font-semibold', ESTILO_TIPO[e.tipo]?.clase)}>
                    {ESTILO_TIPO[e.tipo]?.etiqueta ?? e.tipo}
                  </span>
                  <span className="text-xs text-text-secondary">{hora(e.inicio)}</span>
                </div>
                <p className={cn('mt-1.5 text-sm font-semibold text-text-primary', e.estado === 'HECHA' && 'line-through opacity-60')}>{e.titulo}</p>
                <p className="text-xs text-text-secondary">
                  {[e.clienteNombre ?? 'Sin cliente', e.responsable, e.estado.toLowerCase().replace('_', ' ')].filter(Boolean).join(' · ')}
                </p>
                {e.tipo === 'VISITA' && e.direccion && (
                  <div className="mt-1.5 space-y-1">
                    <p className="flex items-start gap-1 text-xs text-text-secondary">
                      <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                      <span className="min-w-0 break-words">{e.direccion}</span>
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      {!esTecnico && (
                        <Link href={`/obras?visita=${e.id}`} className="font-semibold text-brand-copper hover:underline">
                          Ver en el mapa →
                        </Link>
                      )}
                      <a href={rutaGoogleMaps(e.direccion)} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-semibold text-brand-copper hover:underline">
                        <Navigation className="h-3 w-3" /> Cómo llegar
                      </a>
                    </div>
                  </div>
                )}
                <div className="mt-2 flex gap-2">
                  {e.origen === 'ACTIVIDAD' && e.estado === 'PENDIENTE' && (
                    <>
                      <button onClick={() => cambiarEstado(e, 'HECHA')} className="flex items-center gap-1 rounded-lg border border-emerald-500/30 px-2 py-1 text-xs text-emerald-500 hover:bg-emerald-500/10">
                        <Check className="h-3 w-3" />Hecha
                      </button>
                      <button onClick={() => cambiarEstado(e, 'CANCELADA')} className="rounded-lg border border-border-subtle px-2 py-1 text-xs text-text-secondary hover:bg-white/5">
                        Cancelar
                      </button>
                    </>
                  )}
                  {e.origen === 'ACTIVIDAD' && (
                    <button onClick={() => eliminar(e)} title="Eliminar" className="ml-auto rounded-lg p-1 text-text-secondary hover:text-red-400">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {e.origen === 'ORDEN' && (
                    <Link href={e.enlace} className="text-xs text-brand-copper hover:underline">Ver orden →</Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {mostrarForm && (
        <NuevaActividadModal
          fechaInicial={diaSeleccionado}
          tipoInicial={formInicial.tipo}
          clienteInicial={formInicial.clienteId}
          puedeElegirCliente={!esTecnico}
          onClose={() => setMostrarForm(false)}
          onCreada={() => { setMostrarForm(false); void cargar(); }}
        />
      )}
    </div>
  );
}

function NuevaActividadModal({ fechaInicial, tipoInicial, clienteInicial, puedeElegirCliente, onClose, onCreada }: {
  fechaInicial: Date;
  tipoInicial?: TipoActividad;
  clienteInicial?: string;
  puedeElegirCliente: boolean;
  onClose: () => void;
  onCreada: () => void;
}) {
  const inicioPorDefecto = new Date(fechaInicial);
  inicioPorDefecto.setHours(10, 0, 0, 0);
  const [tipo, setTipo] = useState<TipoActividad>(tipoInicial ?? 'LLAMADA');
  const [titulo, setTitulo] = useState('');
  const [clienteId, setClienteId] = useState(clienteInicial ?? '');
  // Dirección de la visita: se llena con la del cliente hasta que el usuario la cambie
  const [direccion, setDireccion] = useState('');
  const [direccionEditada, setDireccionEditada] = useState(false);
  const [inicio, setInicio] = useState(aInputLocal(inicioPorDefecto));
  const [notas, setNotas] = useState('');
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!puedeElegirCliente) return;
    api
      .get<{ datos: Cliente[] }>('/api/v1/clientes', { params: { limite: 500 } })
      .then((r) => setClientes(r.data.datos))
      .catch(() => setClientes([]));
  }, [puedeElegirCliente]);

  const clienteElegido = clientes.find((c) => c.id === clienteId);
  const direccionCliente = [clienteElegido?.direccion, clienteElegido?.distrito].filter(Boolean).join(', ');
  useEffect(() => {
    if (!direccionEditada) setDireccion(direccionCliente);
  }, [direccionCliente, direccionEditada]);

  const guardar = async () => {
    if (titulo.trim().length < 3) { setError('Escribe un título de al menos 3 caracteres.'); return; }
    if (Number.isNaN(new Date(inicio).getTime())) { setError('Elige una fecha y hora válidas.'); return; }
    setGuardando(true);
    setError('');
    try {
      await api.post('/api/v1/actividades', {
        tipo,
        titulo: titulo.trim(),
        inicio: new Date(inicio).toISOString(),
        ...(clienteId && { clienteId }),
        ...(tipo === 'VISITA' && direccion.trim() && { direccion: direccion.trim() }),
        ...(notas.trim() && { notas: notas.trim() }),
      });
      onCreada();
    } catch {
      setError('No se pudo crear la actividad.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle p-5">
          <h2 className="text-lg font-bold text-text-primary">{tipo === 'VISITA' ? 'Agendar visita técnica' : 'Nueva actividad'}</h2>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3 p-5">
          <div className="grid grid-cols-2 gap-2">
            {TIPOS_ACTIVIDAD.map((t) => (
              <button
                key={t}
                onClick={() => setTipo(t)}
                className={cn('rounded-xl border py-2 text-xs font-semibold', tipo === t ? ESTILO_TIPO[t].clase : 'border-border-subtle text-text-secondary')}
              >
                {ESTILO_TIPO[t].etiqueta}
              </button>
            ))}
          </div>
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder={EJEMPLO_TITULO[tipo]}
            className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary"
          />
          {puedeElegirCliente && (
            <select
              value={clienteId}
              onChange={(e) => setClienteId(e.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary"
            >
              <option value="">Sin cliente</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.etapa !== 'CLIENTE' ? `(${c.etapa.toLowerCase()})` : ''}
                </option>
              ))}
            </select>
          )}
          {tipo === 'VISITA' && (
            <div>
              <label className="relative block">
                <span className="sr-only">Dirección de la visita</span>
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                <input
                  value={direccion}
                  onChange={(e) => { setDireccion(e.target.value); setDireccionEditada(true); }}
                  placeholder="Dirección del local o planta (ej. Av. Los Frutales 120, Ate)"
                  maxLength={200}
                  className="w-full rounded-xl border border-border-subtle bg-white/5 py-2 pl-9 pr-3 text-sm text-text-primary"
                />
              </label>
              <p className="mt-1 text-xs text-text-secondary">
                {direccionEditada || !direccionCliente
                  ? 'Se marcará en el Mapa de trabajos.'
                  : 'Es la dirección del cliente; cámbiala si la visita es en otro local. Se marcará en el Mapa de trabajos.'}
              </p>
            </div>
          )}
          <input
            type="datetime-local"
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
            className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary"
          />
          <textarea
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            placeholder="Notas (opcional)"
            rows={2}
            className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary"
          />
          {clienteId && (
            <p className="text-xs text-text-secondary">Si el contacto es un prospecto, al agendar pasa automáticamente a lead.</p>
          )}
          {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
        </div>
        <div className="flex justify-end gap-3 border-t border-border-subtle p-5">
          <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
          <button
            onClick={guardar}
            disabled={guardando}
            className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
