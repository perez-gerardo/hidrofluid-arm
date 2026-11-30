'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight, CalendarCheck, CalendarClock, CalendarPlus, CheckCircle2, Factory, Hammer, Loader2, MapPin, Warehouse } from 'lucide-react';
import api from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { cn, soles } from '@/lib/utils';
import { PageHeader, Panel, StatCard } from '@/components/arm/ui';
import {
  COLOR_VISITA_PASADA,
  COLOR_VISITA_PROXIMA,
  cuandoVisita,
  esProxima,
  ESTADO_OBRA,
  estadoVisita,
  ID_VISITA,
  type ObraEnMapa,
  type VisitaEnMapa,
} from '../tipos';

const MapaObras = dynamic(() => import('./MapaObras'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-text-secondary">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  ),
});

const DIA_MS = 24 * 3600 * 1000;
const diasDesde = (fecha: string) => Math.max(0, Math.floor((Date.now() - new Date(fecha).getTime()) / DIA_MS));

// Pasos de una fabricación, en el orden en que avanza la OT
const PASOS = ['PENDIENTE', 'EN_PROCESO', 'COMPLETADA'] as const;

/** Visitas de los últimos y próximos N días que se muestran en el mapa */
const DIAS_VISITAS = 90;

type Capa = 'trabajos' | 'proximas' | 'pasadas';
type Lista = 'servicios' | 'visitas';

export default function MapaObrasView() {
  const [obras, setObras] = useState<ObraEnMapa[] | null>(null);
  const [error, setError] = useState(false);
  const [visitas, setVisitas] = useState<VisitaEnMapa[] | null>(null);
  const [errorVisitas, setErrorVisitas] = useState(false);
  const [activaId, setActivaId] = useState<string | null>(null);
  const [capas, setCapas] = useState<Record<Capa, boolean>>({ trabajos: true, proximas: true, pasadas: true });
  const [lista, setLista] = useState<Lista>('servicios');
  const visitaPedida = useRef<string | null>(null);
  const mapaRef = useRef<HTMLDivElement>(null);

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<ObraEnMapa[]>('/api/v1/ordenes/mapa');
      setObras(data);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  // Las visitas van aparte: la primera vez se ubican en OpenStreetMap y pueden tardar unos segundos
  const cargarVisitas = useCallback(async () => {
    try {
      const { data } = await api.get<VisitaEnMapa[]>('/api/v1/actividades/visitas/mapa', { params: { dias: DIAS_VISITAS } });
      setVisitas(data);
      setErrorVisitas(false);
    } catch {
      setErrorVisitas(true);
    }
  }, []);

  useEffect(() => {
    void cargar();
    void cargarVisitas();
  }, [cargar, cargarVisitas]);
  useTiempoReal(['ordenes'], () => void cargar());
  useTiempoReal(['calendario'], () => void cargarVisitas());

  // /obras?visita=<id> (desde el calendario): abre la lista de visitas y enfoca esa visita
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('visita');
    if (!id) return;
    visitaPedida.current = id;
    setLista('visitas');
  }, []);

  useEffect(() => {
    if (!visitas || !visitaPedida.current) return;
    const pedida = visitas.find((v) => v.id === visitaPedida.current);
    visitaPedida.current = null;
    if (!pedida) return;
    setCapas((c) => ({ ...c, [esProxima(pedida) ? 'proximas' : 'pasadas']: true }));
    setActivaId(ID_VISITA + pedida.id);
  }, [visitas]);

  const grupos = useMemo(() => {
    const listaObras = obras ?? [];
    const activas = listaObras.filter((o) => o.estado !== 'COMPLETADA');
    return {
      enCampo: activas.filter((o) => o.tipoTrabajo === 'SERVICIO' && !o.enTaller),
      serviciosTaller: activas.filter((o) => o.tipoTrabajo === 'SERVICIO' && o.enTaller),
      fabricacion: listaObras.filter((o) => o.tipoTrabajo === 'FABRICACION'),
      terminadas: listaObras.filter((o) => o.estado === 'COMPLETADA'),
      paraMapa: listaObras.filter((o) => o.tipoTrabajo === 'SERVICIO' && !o.enTaller),
    };
  }, [obras]);

  const visitasAgrupadas = useMemo(() => {
    const todas = visitas ?? [];
    const proximas = todas.filter(esProxima);
    // Las pasadas, de la más reciente a la más antigua
    const pasadas = todas.filter((v) => !esProxima(v)).reverse();
    const hoy = new Date().toDateString();
    return { proximas, pasadas, deHoy: proximas.filter((v) => new Date(v.inicio).toDateString() === hoy).length };
  }, [visitas]);

  const visitasEnMapa = useMemo(
    () => [...(capas.proximas ? visitasAgrupadas.proximas : []), ...(capas.pasadas ? visitasAgrupadas.pasadas : [])],
    [capas, visitasAgrupadas],
  );

  /** Elige algo de la lista: lo enfoca en el mapa y, en pantallas angostas (lista debajo), sube hasta el mapa */
  const enfocar = (id: string) => {
    setActivaId(id);
    if (window.matchMedia('(max-width: 1279px)').matches) mapaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const elegirVisita = (v: VisitaEnMapa) => {
    setCapas((c) => ({ ...c, [esProxima(v) ? 'proximas' : 'pasadas']: true }));
    setLista('visitas');
    enfocar(ID_VISITA + v.id);
  };

  if (!obras) {
    return (
      <div className="flex h-60 items-center justify-center text-sm text-text-secondary">
        {error ? 'No se pudo cargar el mapa de obras.' : <Loader2 className="h-6 w-6 animate-spin" />}
      </div>
    );
  }

  const fabricacionActiva = grupos.fabricacion.filter((o) => o.estado !== 'COMPLETADA');
  const serviciosEnCurso = [...grupos.enCampo, ...grupos.serviciosTaller];
  const totalVisitas = visitasAgrupadas.proximas.length + visitasAgrupadas.pasadas.length;

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Operación · Trabajos"
        titulo="Mapa de trabajos"
        descripcion="Dónde trabaja hoy el equipo de Hidrofluid, dónde fueron o serán las visitas técnicas y qué equipos se fabrican en el taller."
        acciones={
          <>
            <Link
              href="/calendario?nueva=visita"
              className="flex items-center gap-2 rounded-full border border-border-subtle px-4 py-2 text-sm text-text-primary hover:bg-white/5"
            >
              <CalendarPlus className="h-4 w-4" /> Agendar visita
            </Link>
            <Link href="/ordenes?accion=nueva" className="btn-accent">
              Nueva orden <ArrowRight className="h-4 w-4" />
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <StatCard titulo="Servicios en planta del cliente" valor={String(grupos.enCampo.length)} color="#2F8FF5" icono={MapPin} detalle="pendientes o en proceso" />
        <StatCard titulo="Servicios en el taller" valor={String(grupos.serviciosTaller.length)} color="#38BDF8" icono={Warehouse} detalle="equipos recibidos en Santa Anita" />
        <StatCard
          titulo="Visitas técnicas próximas"
          valor={visitas ? String(visitasAgrupadas.proximas.length) : '…'}
          color={COLOR_VISITA_PROXIMA}
          icono={CalendarCheck}
          detalle={visitasAgrupadas.deHoy > 0 ? `${visitasAgrupadas.deHoy} para hoy` : 'agendadas en el calendario'}
        />
        <StatCard titulo="En fabricación" valor={String(fabricacionActiva.length)} color="#F59E0B" icono={Factory} detalle="equipos a medida" />
        <StatCard titulo="Terminadas" valor={String(grupos.terminadas.length)} color="#10B981" icono={CheckCircle2} detalle="últimos 15 días" className="col-span-2 md:col-span-1" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div ref={mapaRef} className="glass-card flex scroll-mt-24 flex-col overflow-hidden p-0 xl:col-span-2">
          {/* La leyenda también filtra: cada chip muestra u oculta su capa */}
          <div className="flex flex-wrap gap-2 border-b border-border-subtle p-3">
            <ChipCapa activa={capas.trabajos} onClick={() => setCapas((c) => ({ ...c, trabajos: !c.trabajos }))}>
              <span className="h-2.5 w-2.5 rounded-full border-2 border-white/80" style={{ background: '#2F8FF5' }} />
              Trabajos en planta · {grupos.paraMapa.length}
            </ChipCapa>
            <ChipCapa activa={capas.proximas} onClick={() => setCapas((c) => ({ ...c, proximas: !c.proximas }))}>
              <span className="h-2.5 w-2.5 rotate-45 rounded-[2px]" style={{ background: COLOR_VISITA_PROXIMA }} />
              Visitas próximas · {visitas ? visitasAgrupadas.proximas.length : '…'}
            </ChipCapa>
            <ChipCapa activa={capas.pasadas} onClick={() => setCapas((c) => ({ ...c, pasadas: !c.pasadas }))}>
              <span className="h-2.5 w-2.5 rotate-45 rounded-[2px]" style={{ background: COLOR_VISITA_PASADA }} />
              Visitas pasadas · {visitas ? visitasAgrupadas.pasadas.length : '…'}
            </ChipCapa>
            {!visitas && !errorVisitas && (
              <span className="flex items-center gap-1.5 px-1 text-xs text-text-secondary">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Ubicando visitas…
              </span>
            )}
          </div>
          <div className="h-[380px] sm:h-[460px]">
            <MapaObras
              obras={capas.trabajos ? grupos.paraMapa : []}
              visitas={visitasEnMapa}
              enTaller={grupos.serviciosTaller.length + fabricacionActiva.length}
              activaId={activaId}
              onElegir={(id) => {
                setActivaId(id);
                if (id.startsWith(ID_VISITA)) setLista('visitas');
                else setLista('servicios');
              }}
            />
          </div>
        </div>

        <div className="glass-card flex max-h-[540px] flex-col overflow-hidden p-0">
          <div className="flex gap-1 border-b border-border-subtle p-2" role="tablist" aria-label="Qué listar">
            <Pestana activa={lista === 'servicios'} onClick={() => setLista('servicios')}>
              Servicios en curso · {serviciosEnCurso.length}
            </Pestana>
            <Pestana activa={lista === 'visitas'} onClick={() => setLista('visitas')}>
              Visitas técnicas · {visitas ? totalVisitas : '…'}
            </Pestana>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {lista === 'servicios' ? (
              serviciosEnCurso.length === 0 ? (
                <p className="text-sm text-text-secondary">No hay servicios pendientes ni en proceso.</p>
              ) : (
                <ul className="space-y-2">
                  {serviciosEnCurso.map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={() => enfocar(o.id)}
                        className={cn(
                          'w-full rounded-2xl border border-border-subtle p-3 text-left transition-colors',
                          activaId === o.id ? 'bg-white/[0.08]' : 'bg-white/[0.03] hover:bg-white/[0.06]',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-text-primary">{o.cliente.nombre}</p>
                          <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold', ESTADO_OBRA[o.estado].clase)}>{ESTADO_OBRA[o.estado].etiqueta}</span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-text-secondary">{o.problemaReportado}</p>
                        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-text-secondary">
                          {o.enTaller ? <Warehouse className="h-3 w-3 shrink-0" /> : <MapPin className="h-3 w-3 shrink-0" />}
                          <span className="min-w-0 truncate">
                            {o.enTaller ? 'En el taller' : o.direccionServicio}
                            {!o.enTaller && o.lat === null && ' · sin ubicar en el mapa'}
                          </span>
                          <span className="ml-auto shrink-0">{o.numero} · {o.tecnico.nombre}</span>
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : errorVisitas ? (
              <p className="text-sm text-text-secondary">No se pudieron cargar las visitas técnicas.</p>
            ) : !visitas ? (
              <p className="flex items-center gap-2 text-sm text-text-secondary">
                <Loader2 className="h-4 w-4 animate-spin" /> Ubicando las visitas en el mapa…
              </p>
            ) : totalVisitas === 0 ? (
              <div className="space-y-3 text-sm text-text-secondary">
                <p>No hay visitas técnicas en los últimos ni en los próximos {DIAS_VISITAS} días.</p>
                <Link href="/calendario?nueva=visita" className="inline-flex items-center gap-1.5 font-semibold text-brand-copper hover:underline">
                  <CalendarPlus className="h-4 w-4" /> Agendar la primera visita
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <GrupoVisitas titulo="Próximas" visitas={visitasAgrupadas.proximas} activaId={activaId} onElegir={elegirVisita} vacio="No hay visitas agendadas." />
                <GrupoVisitas titulo="Pasadas" visitas={visitasAgrupadas.pasadas} activaId={activaId} onElegir={elegirVisita} vacio={`Sin visitas en los últimos ${DIAS_VISITAS} días.`} />
              </div>
            )}
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Taller Santa Anita</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-text-primary">En fabricación</h2>
          </div>
          <span className="text-xs text-text-secondary">{grupos.fabricacion.length} equipos</span>
        </div>

        {grupos.fabricacion.length === 0 ? (
          <Panel>
            <p className="text-sm text-text-secondary">No hay fabricaciones activas. Al crear una orden elige el tipo «Fabricación».</p>
          </Panel>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {grupos.fabricacion.map((o) => {
              const paso = PASOS.indexOf(o.estado as (typeof PASOS)[number]);
              return (
                <Link key={o.id} href={`/ordenes?id=${o.id}`} className="glass-card group block p-5 transition-transform hover:-translate-y-0.5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundImage: 'var(--accent-gradient)' }}>
                      <Hammer className="h-[18px] w-[18px]" />
                    </span>
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', ESTADO_OBRA[o.estado].clase)}>{ESTADO_OBRA[o.estado].etiqueta}</span>
                  </div>
                  <p className="mt-4 text-[15px] font-semibold leading-snug text-text-primary">{o.problemaReportado}</p>
                  <p className="mt-1 text-sm text-text-secondary">Para {o.cliente.nombre}</p>

                  <div className="mt-4 flex items-center gap-1.5">
                    {PASOS.map((p, i) => (
                      <span key={p} className={cn('h-1.5 flex-1 rounded-full', i <= paso ? '' : 'bg-white/10')} style={i <= paso ? { backgroundImage: 'var(--accent-gradient)' } : undefined} />
                    ))}
                  </div>
                  <div className="mt-1.5 flex justify-between text-[10px] uppercase tracking-wider text-text-secondary">
                    <span>Por iniciar</span><span>En taller</span><span>Entregado</span>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-text-secondary">
                    <span>{o.numero} · {o.tecnico.nombre}</span>
                    <span>
                      {o.estado === 'COMPLETADA' ? 'Entregado' : `${diasDesde(o.fechaInicio)} días`} · <b className="text-text-primary">{soles(o.cotizacion.total)}</b>
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function ChipCapa({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activa}
      title={activa ? 'Ocultar en el mapa' : 'Mostrar en el mapa'}
      className={cn(
        'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
        activa ? 'border-border-subtle bg-white/[0.08] text-text-primary' : 'border-dashed border-border-subtle text-text-secondary opacity-60 hover:opacity-100',
      )}
    >
      {children}
    </button>
  );
}

function Pestana({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={activa}
      onClick={onClick}
      className={cn(
        'flex-1 rounded-xl px-3 py-2 text-xs font-semibold transition-colors sm:text-sm',
        activa ? 'bg-white/[0.08] text-text-primary' : 'text-text-secondary hover:bg-white/5',
      )}
    >
      {children}
    </button>
  );
}

function GrupoVisitas({
  titulo,
  visitas,
  activaId,
  onElegir,
  vacio,
}: {
  titulo: string;
  visitas: VisitaEnMapa[];
  activaId: string | null;
  onElegir: (v: VisitaEnMapa) => void;
  vacio: string;
}) {
  return (
    <section>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-secondary">
        {titulo} · {visitas.length}
      </p>
      {visitas.length === 0 ? (
        <p className="text-sm text-text-secondary">{vacio}</p>
      ) : (
        <ul className="space-y-2">
          {visitas.map((v) => {
            const estado = estadoVisita(v);
            return (
              <li key={v.id}>
                <button
                  type="button"
                  onClick={() => onElegir(v)}
                  className={cn(
                    'w-full rounded-2xl border border-border-subtle p-3 text-left transition-colors',
                    activaId === ID_VISITA + v.id ? 'bg-white/[0.08]' : 'bg-white/[0.03] hover:bg-white/[0.06]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-text-primary">
                      <span className="h-2.5 w-2.5 shrink-0 rotate-45 rounded-[2px]" style={{ background: estado.color }} />
                      <span className="truncate">{v.cliente?.nombre ?? v.titulo}</span>
                    </p>
                    <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold', estado.clase)}>{estado.etiqueta}</span>
                  </div>
                  {v.cliente && <p className="mt-1 line-clamp-2 text-xs text-text-secondary">{v.titulo}</p>}
                  <p className="mt-1.5 flex items-start gap-1 text-[11px] text-text-secondary">
                    <MapPin className="mt-px h-3 w-3 shrink-0" />
                    <span className="min-w-0">
                      {v.direccion ?? 'Sin dirección registrada'}
                      {v.lat === null && ' · sin ubicar en el mapa'}
                    </span>
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-text-secondary">
                    <CalendarClock className="h-3 w-3 shrink-0" />
                    <span className="min-w-0 truncate">{cuandoVisita(v.inicio)} · {v.responsable}</span>
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
