'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import { Bot, Building2, CalendarClock, CalendarPlus, Camera, ExternalLink, FileText, Globe, Loader2, Mail, MapPin, MessageCircle, Phone, Search, User, UserCheck, X } from 'lucide-react';
import Avatar, { MiniMapa } from '@/components/arm/Avatar';
import api, { cachedGet } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { BarraScore, LiveBadge, PageHeader, useToast } from '@/components/arm/ui';
import { TEMPERATURA, temperaturaDe as temperatura } from '@/lib/temperatura';
import { cn, mensajeDeError } from '@/lib/utils';
import type { Actividad, Cliente, EtapaComercial, OrigenContacto } from '@/types/domain';

/** Columnas = etapas reales del cliente (campo `etapa`). Antes eran leads de ejemplo. */
const ETAPAS: { id: EtapaComercial; titulo: string; color: string }[] = [
  { id: 'PROSPECTO', titulo: 'Prospecto', color: '#94A3B8' },
  { id: 'LEAD', titulo: 'Lead', color: '#3B82F6' },
  { id: 'CALIFICADO', titulo: 'Calificado', color: '#22B8CF' },
  { id: 'CLIENTE', titulo: 'Cliente', color: '#10B981' },
  { id: 'PERDIDO', titulo: 'Perdido', color: '#EF4444' },
];

const ORIGENES: Record<OrigenContacto, { etiqueta: string; clase: string }> = {
  META_LEAD: { etiqueta: 'Meta Lead Ads', clase: 'bg-blue-500/15 text-blue-400' },
  WEB: { etiqueta: 'Página web', clase: 'bg-pink-500/15 text-pink-500' },
  WHATSAPP: { etiqueta: 'WhatsApp', clase: 'bg-emerald-500/15 text-emerald-400' },
  GEO: { etiqueta: 'Mapa', clase: 'bg-cyan-500/15 text-cyan-400' },
  REFERIDO: { etiqueta: 'Referido', clase: 'bg-purple-500/15 text-purple-400' },
  MANUAL: { etiqueta: 'Manual', clase: 'bg-slate-500/15 text-slate-300' },
};

function fechaCorta(iso: string) {
  return new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

/** Coordenadas del contacto (los prospectos del mapa las traen de OpenStreetMap) */
function coordenadas(c: Cliente): { lat: number; lng: number } | null {
  const lat = Number(c.lat);
  const lng = Number(c.lng);
  return c.lat != null && c.lng != null && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

function empresaDe(c: Cliente) {
  return c.tipoCliente === 'EMPRESA' ? (c.razonSocial ?? null) : null;
}

export default function LeadsView() {
  const toast = useToast();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [buscar, setBuscar] = useState('');
  const [origen, setOrigen] = useState<'TODOS' | OrigenContacto>('TODOS');
  const [abiertoId, setAbiertoId] = useState<string | null>(null);

  const cargar = useCallback(async (opciones?: { silencioso?: boolean }) => {
    if (!opciones?.silencioso) setCargando(true);
    try {
      const { data } = await cachedGet<{ datos: Cliente[] }>('/api/v1/clientes?limite=1000&pagina=1', { ttlMs: 20_000 });
      setClientes(data.datos);
    } catch {
      if (!opciones?.silencioso) toast('No se pudieron cargar los leads. Verifica que la API esté corriendo.', 'error');
    } finally {
      setCargando(false);
    }
  }, [toast]);

  useEffect(() => { void cargar(); }, [cargar]);
  useTiempoReal(['clientes'], () => void cargar({ silencioso: true }));

  const visibles = useMemo(() => {
    const q = buscar.toLowerCase();
    return clientes.filter(
      (c) =>
        (origen === 'TODOS' || c.origen === origen) &&
        `${c.nombre} ${c.razonSocial ?? ''} ${c.rubro ?? ''} ${c.distrito ?? ''}`.toLowerCase().includes(q),
    );
  }, [clientes, buscar, origen]);

  const moverEtapa = async (id: string, etapa: EtapaComercial) => {
    const anterior = clientes.find((c) => c.id === id);
    if (!anterior || anterior.etapa === etapa) return;
    setClientes((prev) => prev.map((c) => (c.id === id ? { ...c, etapa } : c)));
    try {
      const { data } = await api.patch<Cliente>(`/api/v1/clientes/${id}/etapa`, { etapa });
      setClientes((prev) => prev.map((c) => (c.id === id ? data : c)));
      toast(`${anterior.nombre} → ${ETAPAS.find((e) => e.id === etapa)?.titulo}`);
    } catch {
      setClientes((prev) => prev.map((c) => (c.id === id ? anterior : c)));
      toast('No se pudo cambiar la etapa.', 'error');
    }
  };

  const alSoltar = ({ destination, draggableId, source }: DropResult) => {
    if (!destination || destination.droppableId === source.droppableId) return;
    void moverEtapa(draggableId, destination.droppableId as EtapaComercial);
  };

  const abiertos = clientes.filter((c) => c.etapa !== 'CLIENTE' && c.etapa !== 'PERDIDO').length;
  const abierto = clientes.find((c) => c.id === abiertoId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Ventas · Leads"
        titulo="Leads"
        descripcion="Cada oportunidad con su logo o su ubicación. Arrastra la tarjeta entre etapas: el cambio se guarda en el CRM."
        badge={<LiveBadge texto="Datos reales" />}
        acciones={
          <Link href="/prospeccion" className="flex items-center gap-2 rounded-full border border-border-subtle px-4 py-2 text-sm text-text-primary hover:bg-white/5">
            <MapPin className="h-4 w-4" /> Buscar empresas en el mapa
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar lead, empresa, rubro…" className="input-clean pl-9" />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['TODOS', ...Object.keys(ORIGENES)] as ('TODOS' | OrigenContacto)[]).map((o) => (
            <button key={o} onClick={() => setOrigen(o)} className={cn('rounded-full border px-3 py-1.5 text-xs font-medium transition-colors', origen === o ? 'nav-pill-active border-transparent' : 'border-border-subtle text-text-secondary hover:bg-white/5')}>
              {o === 'TODOS' ? 'Todas las fuentes' : ORIGENES[o].etiqueta}
            </button>
          ))}
        </div>
        <p className="ml-auto text-sm text-text-secondary">{abiertos} leads abiertos</p>
      </div>

      {cargando ? (
        <div className="flex h-64 items-center justify-center text-text-secondary"><Loader2 className="h-6 w-6 animate-spin" /></div>
      ) : (
        <DragDropContext onDragEnd={alSoltar}>
          <div className="flex gap-4 overflow-x-auto pb-4">
            {ETAPAS.map((etapa) => {
              const columna = visibles.filter((c) => c.etapa === etapa.id);
              return (
                <div key={etapa.id} className="flex min-w-[230px] flex-1 basis-0 flex-col">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: etapa.color }} />
                      <h3 className="text-sm font-bold uppercase tracking-wider text-text-primary">{etapa.titulo}</h3>
                    </div>
                    <span className="rounded-full bg-white/5 px-2 py-0.5 text-xs font-bold text-text-secondary">{columna.length}</span>
                  </div>
                  <Droppable droppableId={etapa.id}>
                    {(prov, snap) => (
                      <div
                        ref={prov.innerRef}
                        {...prov.droppableProps}
                        className={cn('min-h-[420px] flex-1 space-y-2 rounded-2xl border border-dashed p-2 transition-colors', snap.isDraggingOver ? 'border-brand-copper bg-brand-copper/5' : 'border-transparent bg-white/[0.02]')}
                      >
                        {columna.map((c, index) => {
                          const temp = temperatura(c.puntaje);
                          return (
                            <Draggable key={c.id} draggableId={c.id} index={index}>
                              {(p, s) => (
                                <div
                                  ref={p.innerRef}
                                  {...p.draggableProps}
                                  {...p.dragHandleProps}
                                  onClick={() => setAbiertoId(c.id)}
                                  className={cn('glass-card cursor-grab overflow-hidden p-0 transition-shadow', s.isDragging && 'shadow-2xl ring-2 ring-[var(--accent-primary)]')}
                                >
                                  {coordenadas(c) && !c.fotoUrl && (
                                    <MiniMapa lat={coordenadas(c)!.lat} lng={coordenadas(c)!.lng} className="h-[72px] w-full" />
                                  )}
                                  <div className="p-3">
                                    <div className="flex items-start gap-2.5">
                                      <Avatar nombre={c.nombre} fotoUrl={c.fotoUrl} sitioWeb={c.sitioWeb} correo={c.email} size={34} cuadrado={c.tipoCliente === 'EMPRESA'} className={coordenadas(c) && !c.fotoUrl ? '-mt-7 ring-2 ring-[var(--theme-bg-main)]' : undefined} />
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                          <p className="min-w-0 break-words text-[13px] font-semibold leading-snug text-text-primary">{c.nombre}</p>
                                          {c.puntaje > 0 && <span className={cn('shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold', TEMPERATURA[temp].clase)}>{temp}</span>}
                                        </div>
                                        {empresaDe(c) && empresaDe(c) !== c.nombre && <p className="truncate text-[11.5px] text-text-secondary">{empresaDe(c)}</p>}
                                      </div>
                                    </div>
                                    <p className="mt-1.5 line-clamp-2 text-xs text-text-primary/80">{[c.rubro, c.distrito].filter(Boolean).join(' · ') || 'Sin rubro registrado'}</p>
                                    {c.puntaje > 0 && <div className="mt-2"><BarraScore valor={c.puntaje} /></div>}
                                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-text-secondary">
                                      <span className={cn('shrink-0 rounded-full px-2 py-0.5 font-semibold', ORIGENES[c.origen].clase)}>{ORIGENES[c.origen].etiqueta}</span>
                                      <span className="min-w-0 truncate">{c.telefono ?? 'sin teléfono'} · {fechaCorta(c.createdAt)}</span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </Draggable>
                          );
                        })}
                        {prov.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              );
            })}
          </div>
        </DragDropContext>
      )}

      {abierto && (
        <DrawerLead
          cliente={abierto}
          onClose={() => setAbiertoId(null)}
          onMarcarCliente={() => void moverEtapa(abierto.id, 'CLIENTE')}
          onActualizado={(c) => setClientes((prev) => prev.map((x) => (x.id === c.id ? c : x)))}
        />
      )}
    </div>
  );
}

function DrawerLead({ cliente, onClose, onMarcarCliente, onActualizado }: { cliente: Cliente; onClose: () => void; onMarcarCliente: () => void; onActualizado: (c: Cliente) => void }) {
  const toast = useToast();
  const [actividades, setActividades] = useState<Actividad[] | null>(null);
  const [editandoFoto, setEditandoFoto] = useState(false);
  const [foto, setFoto] = useState(cliente.fotoUrl ?? '');
  const [web, setWeb] = useState(cliente.sitioWeb ?? '');
  const [guardando, setGuardando] = useState(false);
  const punto = coordenadas(cliente);
  const telefono = cliente.whatsapp ?? (cliente.telefono ? `51${cliente.telefono}` : null);

  const guardarFoto = async () => {
    setGuardando(true);
    try {
      const { data } = await api.patch<Cliente>(`/api/v1/clientes/${cliente.id}`, { fotoUrl: foto.trim(), sitioWeb: web.trim() });
      onActualizado(data);
      setEditandoFoto(false);
      toast('Foto y página web actualizadas.');
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo guardar.'), 'error');
    } finally {
      setGuardando(false);
    }
  };
  const temp = temperatura(cliente.puntaje);
  const razones = cliente.puntajeRazones ?? [];

  useEffect(() => {
    let vigente = true;
    api.get<Actividad[]>(`/api/v1/actividades/cliente/${cliente.id}`)
      .then(({ data }) => vigente && setActividades(data))
      .catch(() => vigente && setActividades([]));
    return () => { vigente = false; };
  }, [cliente.id]);

  // Historial real: alta en el CRM, primer contacto y actividades del calendario
  const historial = useMemo(() => {
    const eventos: { fecha: string; texto: string; autor: 'SISTEMA' | 'HUMANO' }[] = [
      { fecha: cliente.createdAt, texto: `Ingresó al CRM por ${ORIGENES[cliente.origen].etiqueta}`, autor: 'SISTEMA' },
    ];
    if (cliente.primerContactoAt) eventos.push({ fecha: cliente.primerContactoAt, texto: 'Primer contacto registrado', autor: 'HUMANO' });
    for (const a of actividades ?? []) {
      eventos.push({ fecha: a.inicio, texto: `${a.tipo.toLowerCase()} · ${a.titulo} (${a.estado.toLowerCase()})`, autor: 'HUMANO' });
    }
    return eventos.sort((x, y) => x.fecha.localeCompare(y.fecha));
  }, [cliente, actividades]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 h-full w-full max-w-md overflow-y-auto border-l border-border-subtle bg-bg-sidebar shadow-2xl">
        {punto ? (
          <MiniMapa lat={punto.lat} lng={punto.lng} zoom={17} className="h-36 w-full" />
        ) : (
          <div className="h-24 w-full" style={{ backgroundImage: 'var(--accent-gradient)', opacity: 0.35 }} />
        )}
        <button onClick={onClose} className="absolute right-3 top-3 rounded-full bg-black/40 p-2 text-white hover:bg-black/60" aria-label="Cerrar"><X className="h-4 w-4" /></button>
        <div className="px-6 pb-6">
        <div className="-mt-9 flex items-end gap-3">
          <div className="relative">
            <Avatar nombre={cliente.nombre} fotoUrl={cliente.fotoUrl} sitioWeb={cliente.sitioWeb} correo={cliente.email} size={72} cuadrado={cliente.tipoCliente === 'EMPRESA'} className="ring-4 ring-[var(--theme-bg-main)]" />
            <button onClick={() => setEditandoFoto((v) => !v)} className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-border-subtle bg-bg-sidebar text-text-secondary hover:text-text-primary" title="Cambiar foto o logo">
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>
          {cliente.puntaje > 0 && <span className={cn('mb-1 rounded-full px-2 py-0.5 text-[11px] font-extrabold', TEMPERATURA[temp].clase)}>{temp} · {cliente.puntaje}/100</span>}
        </div>
        <h2 className="mt-3 text-xl font-bold text-text-primary">{cliente.nombre}</h2>
        {empresaDe(cliente) && <p className="text-sm text-text-secondary">{empresaDe(cliente)}</p>}

        {editandoFoto && (
          <div className="mt-3 space-y-2 rounded-xl border border-border-subtle p-3">
            <input value={web} onChange={(e) => setWeb(e.target.value)} placeholder="Página web (de aquí sale su logo): empresa.com.pe" className="input-clean" />
            <input value={foto} onChange={(e) => setFoto(e.target.value)} placeholder="o enlace https a su logo o foto" className="input-clean" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditandoFoto(false)} className="rounded-full border border-border-subtle px-3 py-1.5 text-xs text-text-secondary hover:bg-white/5">Cancelar</button>
              <button onClick={guardarFoto} disabled={guardando} className="btn-accent px-3 py-1.5 text-xs">{guardando && <Loader2 className="h-3.5 w-3.5 animate-spin" />}Guardar</button>
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-4 gap-2">
          <Accion href={cliente.telefono ? `tel:+51${cliente.telefono}` : undefined} icono={Phone} texto="Llamar" />
          <Accion href={telefono ? `https://wa.me/${telefono}` : undefined} icono={MessageCircle} texto="WhatsApp" externo />
          <Accion href={cliente.email ? `/correo?para=${encodeURIComponent(cliente.email)}&cliente=${cliente.id}` : undefined} icono={Mail} texto="Correo" />
          <Accion href={cliente.sitioWeb ? (/^https?:/.test(cliente.sitioWeb) ? cliente.sitioWeb : `https://${cliente.sitioWeb}`) : punto ? `https://www.openstreetmap.org/?mlat=${punto.lat}&mlon=${punto.lng}#map=18/${punto.lat}/${punto.lng}` : undefined} icono={cliente.sitioWeb ? Globe : ExternalLink} texto={cliente.sitioWeb ? 'Web' : 'Mapa'} externo />
        </div>

        <div className="mt-5 space-y-2 text-sm text-text-secondary">
          {cliente.telefono && <p className="flex items-center gap-2"><Phone className="h-4 w-4" />{cliente.telefono}</p>}
          {cliente.email && <p className="flex items-center gap-2"><Mail className="h-4 w-4" />{cliente.email}</p>}
          {(cliente.distrito || cliente.direccion) && <p className="flex items-center gap-2"><MapPin className="h-4 w-4" />{cliente.direccion ?? cliente.distrito}</p>}
          {cliente.contactoPrincipal && <p className="flex items-center gap-2"><Building2 className="h-4 w-4" />Contacto: {cliente.contactoPrincipal}</p>}
        </div>

        <div className="mt-5 rounded-xl border border-border-subtle p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Rubro</p>
          <p className="mt-1 text-sm font-semibold text-text-primary">{cliente.rubro ?? 'Sin rubro registrado'}</p>
          <p className="mt-2 text-xs text-text-secondary">Fuente: {ORIGENES[cliente.origen].etiqueta}</p>
          {cliente.notas && <p className="mt-2 text-xs text-text-primary/80">{cliente.notas}</p>}
        </div>

        <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/5 p-4">
          <p className="flex items-center gap-2 text-xs font-bold text-red-400"><Bot className="h-3.5 w-3.5" />Calificación automática</p>
          {razones.length > 0 ? (
            <ul className="mt-2 space-y-1 text-xs text-text-secondary">
              {razones.map((r) => (
                <li key={r.regla} className="flex justify-between gap-3"><span>{r.detalle}</span><span className="shrink-0 font-bold text-text-primary">+{r.puntos}</span></li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-text-secondary">Sin puntaje todavía: solo los prospectos del mapa (Reclutamiento) se califican por ahora. La intención de compra la sumará el agente de Claude.</p>
          )}
        </div>

        <h3 className="mt-6 flex items-center gap-2 text-sm font-bold text-text-primary"><CalendarClock className="h-4 w-4" />Historial</h3>
        {actividades === null ? (
          <Loader2 className="mt-3 h-4 w-4 animate-spin text-text-secondary" />
        ) : (
          <ol className="mt-3 space-y-3 border-l border-border-subtle pl-4">
            {historial.map((h, i) => (
              <li key={i} className="relative">
                <span className={cn('absolute -left-[21px] top-1 flex h-3 w-3 rounded-full', h.autor === 'HUMANO' ? 'bg-amber-400' : 'bg-slate-400')} />
                <p className="text-xs text-text-primary">{h.texto}</p>
                <p className="flex items-center gap-1 text-[11px] text-text-secondary">
                  <User className="h-3 w-3" />
                  {h.autor.toLowerCase()} · {new Date(h.fecha).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })}
                </p>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-6 space-y-2">
          <Link
            href={`/cotizaciones/nueva?clienteId=${cliente.id}`}
            className="btn-accent w-full justify-center rounded-xl py-2.5"
          >
            <FileText className="h-4 w-4" /> Crear cotización
          </Link>
          <Link
            href={`/calendario?nueva=visita&cliente=${cliente.id}`}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-border-subtle px-4 py-2.5 text-sm font-semibold text-text-primary hover:bg-white/5"
          >
            <CalendarPlus className="h-4 w-4" /> Agendar visita técnica
          </Link>
          {cliente.etapa !== 'CLIENTE' && (
            <button
              onClick={onMarcarCliente}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white hover:opacity-90"
            >
              <UserCheck className="h-4 w-4" /> Marcar como cliente
            </button>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}

function Accion({ href, icono: Icono, texto, externo }: { href?: string; icono: React.ComponentType<{ className?: string }>; texto: string; externo?: boolean }) {
  const clase = 'flex flex-col items-center gap-1 rounded-xl border border-border-subtle py-2.5 text-[11px] font-medium transition-colors';
  if (!href) return <span className={cn(clase, 'cursor-not-allowed text-text-secondary/40')} title="Sin dato"><Icono className="h-4 w-4" />{texto}</span>;
  return externo ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cn(clase, 'text-text-primary hover:bg-white/5')}><Icono className="h-4 w-4" />{texto}</a>
  ) : (
    <Link href={href} className={cn(clase, 'text-text-primary hover:bg-white/5')}><Icono className="h-4 w-4" />{texto}</Link>
  );
}
