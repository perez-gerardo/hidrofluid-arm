'use client';

import { useMemo, useState } from 'react';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import { Bot, Building2, Loader2, Mail, MapPin, Phone, Search, UserCheck, User, X } from 'lucide-react';
import api, { clearApiCache } from '@/lib/api';
import { BarraScore, DemoBadge, PageHeader, useToast } from '@/components/arm/ui';
import { ETAPAS_LEAD, FUENTES, LEADS, TEMPERATURA, type EstadoLead, type FuenteLead, type Lead } from '@/lib/mock/arm';
import { cn } from '@/lib/utils';

function fechaCorta(iso: string) {
  return new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

export default function LeadsView() {
  const toast = useToast();
  const [leads, setLeads] = useState<Lead[]>(LEADS);
  const [buscar, setBuscar] = useState('');
  const [fuente, setFuente] = useState<'TODAS' | FuenteLead>('TODAS');
  const [abierto, setAbierto] = useState<Lead | null>(null);

  const visibles = useMemo(
    () =>
      leads.filter(
        (l) =>
          (fuente === 'TODAS' || l.fuente === fuente) &&
          `${l.nombre} ${l.empresa ?? ''} ${l.servicio} ${l.distrito}`.toLowerCase().includes(buscar.toLowerCase()),
      ),
    [leads, buscar, fuente],
  );

  const mover = (id: string, estado: EstadoLead) => {
    setLeads((prev) =>
      prev.map((l) =>
        l.id === id
          ? { ...l, estado, historial: [...l.historial, { fecha: new Date().toISOString(), texto: `Movido a ${estado.replace('_', ' ').toLowerCase()}`, autor: 'HUMANO' as const }] }
          : l,
      ),
    );
  };

  const alSoltar = ({ destination, draggableId, source }: DropResult) => {
    if (!destination || destination.droppableId === source.droppableId) return;
    const estado = destination.droppableId as EstadoLead;
    mover(draggableId, estado);
    const lead = leads.find((l) => l.id === draggableId);
    toast(`${lead?.nombre} → ${ETAPAS_LEAD.find((e) => e.id === estado)?.titulo}`);
  };

  const convertido = (lead: Lead) => {
    mover(lead.id, 'CONVERTIDO');
    setAbierto(null);
  };

  const valorPipeline = leads.filter((l) => l.estado !== 'CONVERTIDO').length;

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Convertir · Pipeline"
        titulo="Leads"
        descripcion="Arrastra cada lead entre etapas. El Agente de Calificación asigna el puntaje y la temperatura."
        badge={<DemoBadge api="Meta Lead Ads y WhatsApp" />}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar lead, empresa, servicio…" className="w-full rounded-xl border border-border-subtle bg-white/5 py-2 pl-9 pr-3 text-sm text-text-primary" />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['TODAS', ...Object.keys(FUENTES)] as ('TODAS' | FuenteLead)[]).map((f) => (
            <button key={f} onClick={() => setFuente(f)} className={cn('rounded-lg px-3 py-1.5 text-xs font-bold', fuente === f ? 'bg-brand-copper text-white' : 'bg-white/5 text-text-secondary hover:bg-white/10')}>
              {f === 'TODAS' ? 'Todas las fuentes' : FUENTES[f].etiqueta}
            </button>
          ))}
        </div>
        <p className="ml-auto text-sm text-text-secondary">{valorPipeline} leads abiertos</p>
      </div>

      <DragDropContext onDragEnd={alSoltar}>
        <div className="flex gap-4 overflow-x-auto pb-4">
          {ETAPAS_LEAD.map((etapa) => {
            const columna = visibles.filter((l) => l.estado === etapa.id);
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
                      {columna.map((l, index) => (
                        <Draggable key={l.id} draggableId={l.id} index={index}>
                          {(p, s) => (
                            <div
                              ref={p.innerRef}
                              {...p.draggableProps}
                              {...p.dragHandleProps}
                              onClick={() => setAbierto(l)}
                              className={cn('glass-card cursor-grab p-3 transition-shadow', s.isDragging && 'shadow-2xl ring-2 ring-brand-copper')}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-bold text-text-primary">{l.nombre}</p>
                                <span className={cn('shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold', TEMPERATURA[l.temperatura].clase)}>{l.temperatura}</span>
                              </div>
                              {l.empresa && <p className="text-xs text-text-secondary">{l.empresa}</p>}
                              <p className="mt-1 line-clamp-2 text-xs text-text-primary/80">{l.servicio}</p>
                              <div className="mt-2"><BarraScore valor={l.score} /></div>
                              <div className="mt-2 flex items-center justify-between text-[11px] text-text-secondary">
                                <span className={cn('rounded-full px-2 py-0.5 font-semibold', FUENTES[l.fuente].clase)}>{FUENTES[l.fuente].etiqueta}</span>
                                <span>{l.telefono} · {fechaCorta(l.creado)}</span>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {prov.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            );
          })}
        </div>
      </DragDropContext>

      {abierto && <DrawerLead lead={leads.find((l) => l.id === abierto.id) ?? abierto} onClose={() => setAbierto(null)} onConvertido={convertido} />}
    </div>
  );
}

function DrawerLead({ lead, onClose, onConvertido }: { lead: Lead; onClose: () => void; onConvertido: (l: Lead) => void }) {
  const toast = useToast();
  const [convirtiendo, setConvirtiendo] = useState(false);

  // Crea un Cliente real en el CRM a partir del lead
  const convertir = async () => {
    setConvirtiendo(true);
    const telefono = lead.telefono.replace(/\D/g, '').slice(-9);
    try {
      await api.post('/api/v1/clientes', {
        tipoCliente: lead.empresa ? 'EMPRESA' : 'PERSONA_NATURAL',
        nombre: lead.empresa ?? lead.nombre,
        ...(lead.empresa && { contactoPrincipal: lead.nombre }),
        telefono,
        ...(lead.email && { email: lead.email }),
        rubro: lead.servicio,
        distrito: lead.distrito,
        etapa: 'CLIENTE',
        notas: `Convertido desde lead (${FUENTES[lead.fuente].etiqueta}). ${lead.notas}`.trim(),
      });
      clearApiCache('/api/v1/clientes');
      toast(`${lead.empresa ?? lead.nombre} ya es cliente. Lo verás en Clientes.`);
      onConvertido(lead);
    } catch (err) {
      const m = (err as { response?: { data?: { mensaje?: string | string[] } } })?.response?.data?.mensaje;
      toast(Array.isArray(m) ? m.join('. ') : (m ?? 'No se pudo crear el cliente.'), 'error');
    } finally {
      setConvirtiendo(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 h-full w-full max-w-md overflow-y-auto border-l border-border-subtle bg-bg-sidebar p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-extrabold', TEMPERATURA[lead.temperatura].clase)}>{lead.temperatura} · {lead.score}/100</span>
            <h2 className="mt-2 text-xl font-bold text-text-primary">{lead.nombre}</h2>
            {lead.empresa && <p className="text-sm text-text-secondary">{lead.empresa}</p>}
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
        </div>

        <div className="mt-5 space-y-2 text-sm text-text-secondary">
          <p className="flex items-center gap-2"><Phone className="h-4 w-4" />{lead.telefono}</p>
          {lead.email && <p className="flex items-center gap-2"><Mail className="h-4 w-4" />{lead.email}</p>}
          <p className="flex items-center gap-2"><MapPin className="h-4 w-4" />{lead.distrito}</p>
          {lead.empresa && <p className="flex items-center gap-2"><Building2 className="h-4 w-4" />{lead.empresa}</p>}
        </div>

        <div className="mt-5 rounded-xl border border-border-subtle p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Servicio solicitado</p>
          <p className="mt-1 text-sm font-semibold text-text-primary">{lead.servicio}</p>
          <p className="mt-2 text-xs text-text-secondary">Fuente: {FUENTES[lead.fuente].etiqueta}{lead.campana ? ` · ${lead.campana}` : ''}</p>
          {lead.notas && <p className="mt-2 text-xs text-text-primary/80">{lead.notas}</p>}
        </div>

        <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/5 p-4">
          <p className="flex items-center gap-2 text-xs font-bold text-red-400"><Bot className="h-3.5 w-3.5" />Agente de Calificación</p>
          <p className="mt-1 text-xs text-text-secondary">
            {lead.temperatura === 'HOT'
              ? 'Urgencia alta y presupuesto confirmado. Recomienda llamar hoy y proponer visita en 24 h.'
              : lead.temperatura === 'WARM'
                ? 'Interés real, falta confirmar presupuesto. Recomienda enviar rango de precios por WhatsApp.'
                : 'Solo consulta de precios. Recomienda seguimiento en 7 días.'}
          </p>
        </div>

        <h3 className="mt-6 text-sm font-bold text-text-primary">Historial</h3>
        <ol className="mt-3 space-y-3 border-l border-border-subtle pl-4">
          {lead.historial.map((h, i) => (
            <li key={i} className="relative">
              <span className={cn('absolute -left-[21px] top-1 flex h-3 w-3 rounded-full', h.autor === 'AGENTE' ? 'bg-red-400' : h.autor === 'HUMANO' ? 'bg-amber-400' : 'bg-slate-400')} />
              <p className="text-xs text-text-primary">{h.texto}</p>
              <p className="flex items-center gap-1 text-[11px] text-text-secondary">
                {h.autor === 'AGENTE' ? <Bot className="h-3 w-3" /> : <User className="h-3 w-3" />}
                {h.autor.toLowerCase()} · {new Date(h.fecha).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })}
              </p>
            </li>
          ))}
        </ol>

        {lead.estado !== 'CONVERTIDO' && (
          <button
            onClick={convertir}
            disabled={convirtiendo}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {convirtiendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserCheck className="h-4 w-4" />}
            Convertir a cliente
          </button>
        )}
      </div>
    </div>
  );
}
