'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, ExternalLink, Loader2, MessageCirclePlus, Search, Send, UserRound, X } from 'lucide-react';
import api, { cachedGet } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { LiveBadge, PageHeader, useToast } from '@/components/arm/ui';
import { TEMPERATURA, temperaturaDe } from '@/lib/temperatura';
import { cn, mensajeDeError } from '@/lib/utils';
import type { Cliente } from '@/types/domain';

interface ClienteChat {
  id: string;
  nombre: string;
  telefono: string | null;
  whatsapp: string | null;
  numero: string | null;
  etapa: string;
  puntaje: number;
  rubro: string | null;
  distrito: string | null;
  campana: string | null;
}

interface ResumenConversacion {
  id: string;
  noLeidos: number;
  ultimoMensajeAt: string;
  ventanaHasta: string | null;
  ultimo: { contenido: string; direccion: 'ENTRANTE' | 'SALIENTE' } | null;
  cliente: ClienteChat;
}

interface MensajeChat {
  id: string;
  direccion: 'ENTRANTE' | 'SALIENTE';
  autor: 'CONTACTO' | 'HUMANO' | 'AGENTE';
  contenido: string;
  createdAt: string;
}

interface DetalleConversacion {
  id: string;
  ventanaHasta: string | null;
  cliente: ClienteChat;
  mensajes: MensajeChat[];
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });

function etiquetaFecha(iso: string) {
  const d = new Date(iso);
  const hoy = new Date();
  if (d.toDateString() === hoy.toDateString()) return hora(iso);
  return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

function iniciales(nombre: string) {
  return nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase();
}

export default function WhatsAppView() {
  const toast = useToast();
  const [conversaciones, setConversaciones] = useState<ResumenConversacion[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [activaId, setActivaId] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<DetalleConversacion | null>(null);
  const [buscar, setBuscar] = useState('');
  const [nueva, setNueva] = useState(false);

  const cargarLista = useCallback(async () => {
    try {
      const { data } = await cachedGet<ResumenConversacion[]>('/api/v1/whatsapp/conversaciones', { ttlMs: 0 });
      setConversaciones(data);
      setFallo(false);
    } catch {
      setFallo(true);
    }
  }, []);

  const cargarDetalle = useCallback(async (id: string) => {
    try {
      const { data } = await api.get<DetalleConversacion>(`/api/v1/whatsapp/conversaciones/${id}`);
      setDetalle(data);
      setConversaciones((prev) => prev?.map((c) => (c.id === id ? { ...c, noLeidos: 0 } : c)) ?? prev);
    } catch {
      setDetalle(null);
    }
  }, []);

  useEffect(() => { void cargarLista(); }, [cargarLista]);
  useEffect(() => {
    if (activaId) void cargarDetalle(activaId);
    else setDetalle(null);
  }, [activaId, cargarDetalle]);

  // Elige la primera conversación al cargar la bandeja
  useEffect(() => {
    if (!activaId && conversaciones && conversaciones.length > 0) setActivaId(conversaciones[0].id);
  }, [conversaciones, activaId]);

  useTiempoReal(['whatsapp'], () => {
    void cargarLista();
    if (activaId) void cargarDetalle(activaId);
  });

  const lista = useMemo(
    () => (conversaciones ?? []).filter((c) => c.cliente.nombre.toLowerCase().includes(buscar.toLowerCase())),
    [conversaciones, buscar],
  );

  const abierta = detalle && detalle.id === activaId ? detalle : null;

  return (
    <div className="space-y-4">
      <PageHeader
        seccion="Convertir · Conversaciones"
        titulo="WhatsApp"
        descripcion="Historial de conversaciones por cliente. Escribe desde aquí y queda registrado en el CRM."
        badge={<LiveBadge texto="Datos de tu base de datos" />}
        acciones={
          <button onClick={() => setNueva(true)} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90">
            <MessageCirclePlus className="h-4 w-4" />
            Nueva conversación
          </button>
        }
      />

      {fallo && (
        <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
          No se pudieron cargar las conversaciones. Verifica que la API esté encendida.
        </p>
      )}

      <div className="glass-card grid h-[calc(100vh-240px)] min-h-[520px] grid-cols-1 overflow-hidden md:grid-cols-[320px_1fr]">
        <aside className="flex min-h-0 flex-col border-r border-border-subtle">
          <div className="border-b border-border-subtle p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
              <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar conversación" className="w-full rounded-xl border border-border-subtle bg-white/5 py-2 pl-9 pr-3 text-sm text-text-primary" />
            </div>
          </div>
          <ul className="flex-1 overflow-y-auto">
            {conversaciones === null && !fallo && (
              <li className="flex justify-center p-6"><Loader2 className="h-5 w-5 animate-spin text-text-secondary" /></li>
            )}
            {conversaciones?.length === 0 && (
              <li className="p-6 text-center text-sm text-text-secondary">Aún no hay conversaciones. Empieza una con &quot;Nueva conversación&quot;.</li>
            )}
            {conversaciones && conversaciones.length > 0 && lista.length === 0 && (
              <li className="p-6 text-center text-sm text-text-secondary">Ninguna conversación coincide.</li>
            )}
            {lista.map((c) => {
              const temp = temperaturaDe(c.cliente.puntaje);
              return (
                <li key={c.id}>
                  <button onClick={() => setActivaId(c.id)} className={cn('flex w-full gap-3 border-b border-border-subtle px-3 py-3 text-left hover:bg-white/5', c.id === activaId && 'bg-brand-copper/10')}>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-bold text-emerald-400">{iniciales(c.cliente.nombre)}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-text-primary">{c.cliente.nombre}</p>
                        <span className="shrink-0 text-[11px] text-text-secondary">{etiquetaFecha(c.ultimoMensajeAt)}</span>
                      </div>
                      <p className="truncate text-xs text-text-secondary">
                        {c.ultimo ? `${c.ultimo.direccion === 'SALIENTE' ? '✓ ' : ''}${c.ultimo.contenido}` : 'Sin mensajes todavía'}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5">
                        {c.cliente.puntaje > 0 && (
                          <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-extrabold', TEMPERATURA[temp].clase)}>{temp} · {c.cliente.puntaje}</span>
                        )}
                        {c.noLeidos > 0 && <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-white">{c.noLeidos}</span>}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="flex min-h-0 flex-col">
          {!activaId || !abierta ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-text-secondary">
              {activaId ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Elige una conversación o abre una nueva.'}
            </div>
          ) : (
            <Chat key={abierta.id} detalle={abierta} onRegistrado={async () => { await Promise.all([cargarLista(), cargarDetalle(abierta.id)]); }} toast={toast} />
          )}
        </section>
      </div>

      {nueva && (
        <NuevaConversacion
          onClose={() => setNueva(false)}
          onAbierta={async (id) => { setNueva(false); await cargarLista(); setActivaId(id); }}
        />
      )}
    </div>
  );
}

function Chat({ detalle, onRegistrado, toast }: { detalle: DetalleConversacion; onRegistrado: () => Promise<void>; toast: ReturnType<typeof useToast> }) {
  const [modo, setModo] = useState<'SALIENTE' | 'ENTRANTE'>('SALIENTE');
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const { cliente } = detalle;
  const temp = temperaturaDe(cliente.puntaje);
  const ventanaAbierta = !!detalle.ventanaHasta && new Date(detalle.ventanaHasta).getTime() > Date.now();

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: 'smooth' });
  }, [detalle.mensajes.length]);

  const enviar = async () => {
    const contenido = texto.trim();
    if (!contenido || guardando) return;
    // El enlace se abre antes del await: si no, el navegador bloquea la ventana emergente
    if (modo === 'SALIENTE' && cliente.numero) {
      window.open(`https://wa.me/${cliente.numero}?text=${encodeURIComponent(contenido)}`, '_blank', 'noopener,noreferrer');
    }
    setGuardando(true);
    try {
      await api.post(`/api/v1/whatsapp/conversaciones/${detalle.id}/mensajes`, { direccion: modo, contenido });
      setTexto('');
      await onRegistrado();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo guardar el mensaje.'), 'error');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-3">
        <div>
          <p className="font-semibold text-text-primary">{cliente.nombre}</p>
          <p className="text-xs text-text-secondary">
            {cliente.numero ? `+${cliente.numero}` : 'Sin número'} · {cliente.campana ? `Anuncio: ${cliente.campana}` : cliente.etapa.toLowerCase()}
          </p>
        </div>
        <div className="flex gap-2">
          {cliente.puntaje > 0 && (
            <span className={cn('flex items-center rounded-lg px-2.5 text-[11px] font-extrabold', TEMPERATURA[temp].clase)}>{temp} · {cliente.puntaje}/100</span>
          )}
          <Link href={`/clientes?id=${cliente.id}`} className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs text-text-secondary hover:bg-white/5">
            <UserRound className="h-3.5 w-3.5" />Ver cliente
          </Link>
          {cliente.numero && (
            <a href={`https://wa.me/${cliente.numero}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/10">
              <ExternalLink className="h-3.5 w-3.5" />Abrir en WhatsApp
            </a>
          )}
        </div>
      </header>

      <div className="border-b border-border-subtle px-4 py-2 text-xs text-text-secondary">
        {ventanaAbierta
          ? `Ventana de 24 h abierta hasta las ${hora(detalle.ventanaHasta as string)}: puedes responder sin plantilla.`
          : 'Sin ventana de 24 h abierta: si el cliente no ha escrito en el último día, WhatsApp solo permite plantillas aprobadas.'}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-4" style={{ backgroundImage: 'radial-gradient(rgba(148,163,184,0.06) 1px, transparent 1px)', backgroundSize: '18px 18px' }}>
        {detalle.mensajes.length === 0 && <p className="pt-10 text-center text-sm text-text-secondary">Aún no hay mensajes. Escribe el primero abajo.</p>}
        {detalle.mensajes.map((m) => (
          <div key={m.id} className={cn('flex', m.direccion === 'ENTRANTE' ? 'justify-start' : 'justify-end')}>
            <div className={cn('max-w-[75%] rounded-2xl px-3 py-2 text-sm shadow', m.direccion === 'ENTRANTE' ? 'rounded-tl-sm bg-white/10 text-text-primary' : m.autor === 'AGENTE' ? 'rounded-tr-sm bg-cyan-600/30 text-text-primary' : 'rounded-tr-sm bg-emerald-600/40 text-text-primary')}>
              {m.direccion === 'SALIENTE' && (
                <p className="mb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                  {m.autor === 'AGENTE' ? <Bot className="h-3 w-3" /> : <UserRound className="h-3 w-3" />}{m.autor === 'AGENTE' ? 'Agente' : 'Asesor'}
                </p>
              )}
              <p className="whitespace-pre-wrap break-words">{m.contenido}</p>
              <p className="mt-0.5 text-right text-[10px] text-text-secondary">{hora(m.createdAt)}</p>
            </div>
          </div>
        ))}
        <div ref={fin} />
      </div>

      <div className="border-t border-border-subtle p-3">
        <div className="mb-2 flex gap-1 text-xs">
          {([['SALIENTE', 'Mensaje que envío'], ['ENTRANTE', 'Respuesta del cliente']] as const).map(([valor, etiqueta]) => (
            <button key={valor} onClick={() => setModo(valor)} className={cn('rounded-lg px-3 py-1 font-semibold', modo === valor ? 'bg-brand-copper text-white' : 'bg-white/5 text-text-secondary hover:bg-white/10')}>
              {etiqueta}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void enviar(); }} className="flex items-center gap-2">
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={4000}
            placeholder={modo === 'SALIENTE' ? 'Escribe el mensaje: se abrirá WhatsApp con el texto listo' : 'Pega lo que respondió el cliente'}
            className="flex-1 rounded-xl border border-border-subtle bg-white/5 px-3 py-2.5 text-sm text-text-primary"
          />
          <button type="submit" disabled={!texto.trim() || guardando || (modo === 'SALIENTE' && !cliente.numero)} className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-40">
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {modo === 'SALIENTE' ? 'Enviar' : 'Guardar'}
          </button>
        </form>
        <p className="mt-1.5 text-[11px] text-text-secondary">
          Hasta conectar la WhatsApp Cloud API, el envío se hace desde tu WhatsApp (se abre con el mensaje) y aquí queda el registro.
        </p>
      </div>
    </>
  );
}

function NuevaConversacion({ onClose, onAbierta }: { onClose: () => void; onAbierta: (id: string) => Promise<void> }) {
  const toast = useToast();
  const [clientes, setClientes] = useState<Cliente[] | null>(null);
  const [q, setQ] = useState('');
  const [abriendo, setAbriendo] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<{ datos: Cliente[] }>('/api/v1/clientes', { params: { limite: 200 } })
      .then((r) => setClientes(r.data.datos.filter((c) => c.telefono || (c as { whatsapp?: string | null }).whatsapp)))
      .catch(() => setClientes([]));
  }, []);

  const visibles = (clientes ?? []).filter((c) => c.nombre.toLowerCase().includes(q.toLowerCase())).slice(0, 50);

  const abrir = async (c: Cliente) => {
    setAbriendo(c.id);
    try {
      const { data } = await api.post<{ id: string }>('/api/v1/whatsapp/conversaciones', { clienteId: c.id });
      await onAbierta(data.id);
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo abrir la conversación.'), 'error');
      setAbriendo(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle p-5">
          <h2 className="text-lg font-bold text-text-primary">Nueva conversación</h2>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
        </div>
        <div className="p-4">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente con teléfono" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
        </div>
        <ul className="flex-1 divide-y divide-border-subtle overflow-y-auto">
          {clientes === null && <li className="flex justify-center p-6"><Loader2 className="h-5 w-5 animate-spin text-text-secondary" /></li>}
          {clientes && visibles.length === 0 && <li className="p-6 text-center text-sm text-text-secondary">No hay clientes con teléfono que coincidan.</li>}
          {visibles.map((c) => (
            <li key={c.id}>
              <button onClick={() => abrir(c)} disabled={abriendo !== null} className="flex w-full items-center justify-between px-5 py-3 text-left hover:bg-white/5 disabled:opacity-50">
                <span>
                  <span className="block text-sm font-semibold text-text-primary">{c.nombre}</span>
                  <span className="block text-xs text-text-secondary">{c.telefono} · {c.etapa.toLowerCase()}</span>
                </span>
                {abriendo === c.id && <Loader2 className="h-4 w-4 animate-spin" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
