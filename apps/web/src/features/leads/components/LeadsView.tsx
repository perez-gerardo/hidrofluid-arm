'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import { Bot, Building2, CalendarClock, FileText, Loader2, Mail, MapPin, Phone, Search, UserCheck, User, X } from 'lucide-react';
import api, { cachedGet } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { BarraScore, LiveBadge, PageHeader, useToast } from '@/components/arm/ui';
import { TEMPERATURA, type Temperatura } from '@/lib/mock/arm';
import { cn } from '@/lib/utils';
import type { Actividad, Cliente, EtapaComercial, OrigenContacto } from '@/types/domain';

/** Columnas = etapas reales del cliente (campo `etapa`). Antes eran leads de ejemplo (lib/mock/arm.ts). */
const ETAPAS: { id: EtapaComercial; titulo: string; color: string }[] = [
  { id: 'PROSPECTO', titulo: 'Prospecto', color: '#94A3B8' },
  { id: 'LEAD', titulo: 'Lead', color: '#3B82F6' },
  { id: 'CALIFICADO', titulo: 'Calificado', color: '#A855F7' },
  { id: 'CLIENTE', titulo: 'Cliente', color: '#10B981' },
  { id: 'PERDIDO', titulo: 'Perdido', color: '#EF4444' },
];

const ORIGENES: Record<OrigenContacto, { etiqueta: string; clase: string }> = {
  META_LEAD: { etiqueta: 'Meta Lead Ads', clase: 'bg-blue-500/15 text-blue-400' },
  WHATSAPP: { etiqueta: 'WhatsApp', clase: 'bg-emerald-500/15 text-emerald-400' },
  GEO: { etiqueta: 'GeoScraper', clase: 'bg-cyan-500/15 text-cyan-400' },
  REFERIDO: { etiqueta: 'Referido', clase: 'bg-purple-500/15 text-purple-400' },
  MANUAL: { etiqueta: 'Manual', clase: 'bg-slate-500/15 text-slate-300' },
};

/**
 * Hoy el puntaje solo tiene la mitad de "ajuste" (0–50, reglas del GeoScraper). La otra mitad
 * (intención de compra) la sumará el agente de Claude, por eso los umbrales están sobre 100.
 */
function temperatura(puntaje: number): Temperatura {
  return puntaje >= 70 ? 'HOT' : puntaje >= 40 ? 'WARM' : 'COLD';
}

function fechaCorta(iso: string) {
  return new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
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
        seccion="Convertir · Pipeline"
        titulo="Leads"
        descripcion="Arrastra cada lead entre etapas: el cambio se guarda en el CRM. El puntaje viene de la calificación automática."
        badge={<LiveBadge texto="Datos reales" />}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar lead, empresa, rubro…" className="w-full rounded-xl border border-border-subtle bg-white/5 py-2 pl-9 pr-3 text-sm text-text-primary" />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['TODOS', ...Object.keys(ORIGENES)] as ('TODOS' | OrigenContacto)[]).map((o) => (
            <button key={o} onClick={() => setOrigen(o)} className={cn('rounded-lg px-3 py-1.5 text-xs font-bold', origen === o ? 'bg-brand-copper text-white' : 'bg-white/5 text-text-secondary hover:bg-white/10')}>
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
                <div key={etapa.id} className="flex w-72 shrink-0 flex-col">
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
                                  className={cn('glass-card cursor-grab p-3 transition-shadow', s.isDragging && 'shadow-2xl ring-2 ring-brand-copper')}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-sm font-bold text-text-primary">{c.nombre}</p>
                                    <span className={cn('shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold', TEMPERATURA[temp].clase)}>{temp}</span>
                                  </div>
                                  {empresaDe(c) && empresaDe(c) !== c.nombre && <p className="text-xs text-text-secondary">{empresaDe(c)}</p>}
                                  <p className="mt-1 line-clamp-2 text-xs text-text-primary/80">{c.rubro ?? 'Sin rubro registrado'}</p>
                                  <div className="mt-2"><BarraScore valor={c.puntaje} /></div>
                                  <div className="mt-2 flex items-center justify-between text-[11px] text-text-secondary">
                                    <span className={cn('rounded-full px-2 py-0.5 font-semibold', ORIGENES[c.origen].clase)}>{ORIGENES[c.origen].etiqueta}</span>
                                    <span>{c.telefono ?? 'sin teléfono'} · {fechaCorta(c.createdAt)}</span>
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
        />
      )}
    </div>
  );
}

function DrawerLead({ cliente, onClose, onMarcarCliente }: { cliente: Cliente; onClose: () => void; onMarcarCliente: () => void }) {
  const [actividades, setActividades] = useState<Actividad[] | null>(null);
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
      <div className="relative z-10 h-full w-full max-w-md overflow-y-auto border-l border-border-subtle bg-bg-sidebar p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-extrabold', TEMPERATURA[temp].clase)}>{temp} · {cliente.puntaje}/100</span>
            <h2 className="mt-2 text-xl font-bold text-text-primary">{cliente.nombre}</h2>
            {empresaDe(cliente) && <p className="text-sm text-text-secondary">{empresaDe(cliente)}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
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
            <p className="mt-1 text-xs text-text-secondary">Sin puntaje todavía: solo los prospectos del GeoScraper se califican por ahora. La intención de compra la sumará el agente de Claude.</p>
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
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-copper px-4 py-2.5 text-sm font-bold text-white hover:opacity-90"
          >
            <FileText className="h-4 w-4" /> Crear cotización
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
  );
}
