'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, ExternalLink, FileText, Loader2, MessageCirclePlus, Paperclip, Pencil, Search, Send, Sparkles, Trash2, UserRound, X } from 'lucide-react';
import api, { cachedGet } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { LiveBadge, PageHeader, useToast } from '@/components/arm/ui';
import { TEMPERATURA, temperaturaDe } from '@/lib/temperatura';
import { cn, mensajeDeError } from '@/lib/utils';
import Paginacion, { usePaginacion } from '@/components/ui/Paginacion';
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

interface EstadoConexion {
  nube: boolean;
  claude: boolean;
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
  const [conexion, setConexion] = useState<EstadoConexion>({ nube: false, claude: false });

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
    api.get<EstadoConexion>('/api/v1/whatsapp/conversaciones/estado').then((r) => setConexion(r.data)).catch(() => undefined);
  }, []);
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
  const pagLista = usePaginacion(lista, buscar);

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
            {pagLista.visibles.map((c) => {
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
          {lista.length > 0 && <Paginacion compacto className="border-t border-border-subtle px-3" pagina={pagLista.pagina} totalPaginas={pagLista.totalPaginas} total={pagLista.total} onCambiar={pagLista.setPagina} etiqueta="chats" />}
        </aside>

        <section className="flex min-h-0 flex-col">
          {!activaId || !abierta ? (
            <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-text-secondary">
              {activaId ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Elige una conversación o abre una nueva.'}
            </div>
          ) : (
            <Chat key={abierta.id} detalle={abierta} nube={conexion.nube} claude={conexion.claude} onRegistrado={async () => { await Promise.all([cargarLista(), cargarDetalle(abierta.id)]); }} onEliminada={async () => { await cargarLista(); setDetalle(null); setActivaId(null); }} toast={toast} />
          )}
        </section>
      </div>

      {nueva && (
        <NuevaConversacion
          nube={conexion.nube}
          onClose={() => setNueva(false)}
          onAbierta={async (id) => { setNueva(false); await cargarLista(); setActivaId(id); }}
        />
      )}
    </div>
  );
}

/** Mensajes predeterminados: tocar uno lo copia al cuadro de texto para revisarlo o editarlo antes de enviar */
const RESPUESTAS_RAPIDAS = [
  { titulo: 'Saludo', texto: 'Hola {nombre}, gracias por escribir a Hidrofluid Service. ¿En qué podemos ayudarte?' },
  { titulo: 'Pedir datos', texto: 'Para ayudarte mejor, ¿nos indicas el equipo o servicio que necesitas, tu distrito y un número de contacto?' },
  { titulo: 'Cotización', texto: 'Con gusto te preparamos una cotización. ¿Nos confirmas tu RUC o DNI y la dirección donde se haría el servicio?' },
  { titulo: 'Visita técnica', texto: 'Podemos coordinar una visita técnica para revisar el equipo. ¿Qué día y hora te vienen mejor?' },
  { titulo: 'Cotización enviada', texto: 'Te enviamos la cotización a tu correo. Si tienes alguna duda, escríbenos por aquí.' },
  { titulo: 'Despedida', texto: 'Gracias por tu confianza, {nombre}. Quedamos atentos a lo que necesites.' },
];

function Chat({ detalle, nube, claude, onRegistrado, onEliminada, toast }: { detalle: DetalleConversacion; nube: boolean; claude: boolean; onRegistrado: () => Promise<void>; onEliminada: () => Promise<void>; toast: ReturnType<typeof useToast> }) {
  const [modo, setModo] = useState<'SALIENTE' | 'ENTRANTE'>('SALIENTE');
  const [texto, setTexto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [sugiriendo, setSugiriendo] = useState(false);
  const [plantillas, setPlantillas] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const enviandoRef = useRef(false);
  const { cliente } = detalle;
  const temp = temperaturaDe(cliente.puntaje);
  const ventanaAbierta = !!detalle.ventanaHasta && new Date(detalle.ventanaHasta).getTime() > Date.now();

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: 'smooth' });
  }, [detalle.mensajes.length]);

  const enviar = async () => {
    const contenido = texto.trim();
    // El ref evita un doble envío (clic más Enter) antes de que React actualice "guardando"
    if (!contenido || guardando || enviandoRef.current) return;
    enviandoRef.current = true;
    // El enlace se abre antes del await: si no, el navegador bloquea la ventana emergente
    if (modo === 'SALIENTE' && cliente.numero && !nube) {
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
      enviandoRef.current = false;
      setGuardando(false);
    }
  };

  const archivoRef = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [cotizaciones, setCotizaciones] = useState<{ id: string; numero: string; estado: string }[] | null>(null);

  const adjuntar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    const form = new FormData();
    form.append('archivo', archivo);
    if (texto.trim()) form.append('texto', texto.trim());
    setSubiendo(true);
    try {
      await api.post(`/api/v1/whatsapp/conversaciones/${detalle.id}/archivo`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
      setTexto('');
      toast('Archivo enviado.');
      await onRegistrado();
    } catch (err) {
      toast(mensajeDeError(err, 'No se pudo enviar el archivo.'), 'error');
    } finally {
      setSubiendo(false);
    }
  };

  const abrirCotizaciones = async () => {
    if (cotizaciones) return setCotizaciones(null);
    try {
      const { data } = await api.get<{ id: string; numero: string; estado: string }[]>('/api/v1/cotizaciones', { params: { clienteId: cliente.id } });
      setCotizaciones(data);
    } catch (err) {
      toast(mensajeDeError(err, 'No se pudieron cargar las cotizaciones.'), 'error');
    }
  };

  const enviarCotizacion = async (cotizacionId: string) => {
    setSubiendo(true);
    try {
      await api.post(`/api/v1/whatsapp/conversaciones/${detalle.id}/cotizacion`, { cotizacionId });
      setCotizaciones(null);
      toast('Cotización enviada por WhatsApp.');
      await onRegistrado();
    } catch (err) {
      toast(mensajeDeError(err, 'No se pudo enviar la cotización.'), 'error');
    } finally {
      setSubiendo(false);
    }
  };

  const [editandoNombre, setEditandoNombre] = useState(false);
  const [nombreNuevo, setNombreNuevo] = useState('');

  // Mismo servicio que "editar cliente": el nombre cambia en toda la plataforma
  const guardarNombre = async () => {
    const nombre = nombreNuevo.trim();
    if (nombre.length < 2) return toast('El nombre debe tener al menos 2 caracteres.', 'error');
    try {
      await api.patch(`/api/v1/clientes/${cliente.id}`, { nombre });
      setEditandoNombre(false);
      toast('Nombre actualizado.');
      await onRegistrado();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo cambiar el nombre.'), 'error');
    }
  };

  const eliminarChat = async () => {
    if (!confirm(`¿Borrar el chat con ${cliente.nombre}? Se eliminan todos sus mensajes. El cliente y sus cotizaciones se conservan.`)) return;
    try {
      await api.delete(`/api/v1/whatsapp/conversaciones/${detalle.id}`);
      toast('Chat borrado.');
      await onEliminada();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo borrar el chat.'), 'error');
    }
  };

  const sugerir = async () => {
    setSugiriendo(true);
    try {
      const { data } = await api.post<{ texto: string }>(`/api/v1/whatsapp/conversaciones/${detalle.id}/sugerencia`);
      setModo('SALIENTE');
      setTexto(data.texto);
      toast('Claude redactó una respuesta. Revísala antes de enviar.');
    } catch (e) {
      toast(mensajeDeError(e, 'Claude no pudo redactar la respuesta.'), 'error');
    } finally {
      setSugiriendo(false);
    }
  };

  // Con la Cloud API, WhatsApp solo deja escribir texto libre dentro de las 24 h; después, solo plantillas
  const soloPlantilla = nube && modo === 'SALIENTE' && !ventanaAbierta;

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-3">
        <div>
          {editandoNombre ? (
            <form onSubmit={(e) => { e.preventDefault(); void guardarNombre(); }} className="flex items-center gap-1.5">
              <input autoFocus value={nombreNuevo} onChange={(e) => setNombreNuevo(e.target.value)} maxLength={150} className="rounded-lg border border-border-subtle bg-white/5 px-2 py-1 text-sm text-text-primary" />
              <button type="submit" className="rounded-lg bg-brand-copper px-2.5 py-1 text-xs font-bold text-white">Guardar</button>
              <button type="button" onClick={() => setEditandoNombre(false)} className="rounded-lg px-2 py-1 text-xs text-text-secondary hover:bg-white/5">Cancelar</button>
            </form>
          ) : (
            <p className="flex items-center gap-1.5 font-semibold text-text-primary">
              {cliente.nombre}
              <button onClick={() => { setNombreNuevo(cliente.nombre); setEditandoNombre(true); }} title="Cambiar el nombre del cliente" className="rounded p-1 text-text-secondary hover:bg-white/10 hover:text-text-primary">
                <Pencil className="h-3.5 w-3.5" />
              </button>
            </p>
          )}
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
          <button onClick={eliminarChat} title="Borrar este chat" className="flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/10">
            <Trash2 className="h-3.5 w-3.5" />Borrar chat
          </button>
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
        {nube && <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">Cloud API conectada</span>}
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
        {nube && modo === 'ENTRANTE' && (
          <p className="mb-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            Esto solo anota en el sistema algo que el cliente dijo fuera de aquí. No abre la ventana de 24 h de WhatsApp: esa se abre cuando el cliente escribe de verdad al número de la empresa.
          </p>
        )}
        {soloPlantilla ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-300">
            <span>Pasaron más de 24 h desde el último mensaje del cliente. Solo puedes enviarle una plantilla aprobada.</span>
            <button onClick={() => setPlantillas(true)} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90">
              <FileText className="h-4 w-4" />Enviar plantilla
            </button>
          </div>
        ) : (
        <>
        {modo === 'SALIENTE' && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {RESPUESTAS_RAPIDAS.map((r) => (
              <button
                key={r.titulo}
                type="button"
                onClick={() => setTexto(r.texto.replace('{nombre}', cliente.nombre.split(' ')[0]))}
                title={r.texto}
                className="rounded-full border border-border-subtle bg-white/5 px-3 py-1 text-[11px] font-semibold text-text-secondary hover:bg-white/10 hover:text-text-primary"
              >
                {r.titulo}
              </button>
            ))}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); void enviar(); }} className="flex items-center gap-2">
          {nube && modo === 'SALIENTE' && (
            <>
              <input ref={archivoRef} type="file" accept="application/pdf,image/jpeg,image/png" onChange={adjuntar} className="hidden" />
              <button type="button" onClick={() => archivoRef.current?.click()} disabled={subiendo} title="Adjuntar un PDF o una imagen" className="rounded-xl border border-border-subtle p-2.5 text-text-secondary hover:bg-white/5 disabled:opacity-50">
                {subiendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
              </button>
              <div className="relative">
                <button type="button" onClick={abrirCotizaciones} disabled={subiendo} title="Enviar el PDF de una cotización de este cliente" className="rounded-xl border border-border-subtle p-2.5 text-text-secondary hover:bg-white/5 disabled:opacity-50">
                  <FileText className="h-4 w-4" />
                </button>
                {cotizaciones && (
                  <div className="absolute bottom-12 left-0 z-20 w-60 rounded-xl border border-border-subtle bg-bg-sidebar p-2 shadow-2xl">
                    <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-secondary">Enviar PDF de cotización</p>
                    {cotizaciones.length === 0 && <p className="px-2 py-2 text-xs text-text-secondary">Este cliente aún no tiene cotizaciones.</p>}
                    {cotizaciones.map((c) => (
                      <button key={c.id} type="button" onClick={() => void enviarCotizacion(c.id)} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-text-primary hover:bg-white/10">
                        <span className="font-semibold">{c.numero}</span>
                        <span className="text-text-secondary">{c.estado.toLowerCase()}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
          {claude && modo === 'SALIENTE' && (
            <button type="button" onClick={sugerir} disabled={sugiriendo} title="Que Claude redacte una respuesta" className="rounded-xl border border-purple-500/30 p-2.5 text-purple-400 hover:bg-purple-500/10 disabled:opacity-50">
              {sugiriendo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            </button>
          )}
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
        </>
        )}
        <p className="mt-1.5 text-[11px] text-text-secondary">
          {nube
            ? 'Los mensajes salen por la WhatsApp Cloud API y los del cliente llegan solos. "Respuesta del cliente" solo sirve para registrar algo que ocurrió fuera del sistema.'
            : 'Hasta conectar la WhatsApp Cloud API, el envío se hace desde tu WhatsApp (se abre con el mensaje) y aquí queda el registro.'}
        </p>
        {plantillas && (
          <PlantillaModal
            conversacionId={detalle.id}
            nombre={cliente.nombre}
            onClose={() => setPlantillas(false)}
            onEnviada={async () => { setPlantillas(false); toast('Plantilla enviada.'); await onRegistrado(); }}
          />
        )}
      </div>
    </>
  );
}

function NuevaConversacion({ nube, onClose, onAbierta }: { nube: boolean; onClose: () => void; onAbierta: (id: string) => Promise<void> }) {
  const toast = useToast();
  const [clientes, setClientes] = useState<Cliente[] | null>(null);
  const [q, setQ] = useState('');
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [saludo, setSaludo] = useState(true);
  const [consentimiento, setConsentimiento] = useState(false);

  useEffect(() => {
    api
      .get<{ datos: Cliente[] }>('/api/v1/clientes', { params: { limite: 200 } })
      .then((r) => setClientes(r.data.datos.filter((c) => c.telefono || (c as { whatsapp?: string | null }).whatsapp)))
      .catch(() => setClientes([]));
  }, []);

  const coincidencias = (clientes ?? []).filter((c) => c.nombre.toLowerCase().includes(q.toLowerCase()));
  const pagModal = usePaginacion(coincidencias, q);
  const visibles = pagModal.visibles;

  const abrir = async (c: Cliente) => {
    setAbriendo(c.id);
    try {
      const { data } = await api.post<{ id: string; bienvenida?: { enviada: boolean; error?: string } }>('/api/v1/whatsapp/conversaciones', {
        clienteId: c.id,
        bienvenida: nube && saludo,
        consentimiento,
      });
      if (data.bienvenida?.enviada) toast('Chat abierto y saludo de bienvenida enviado.');
      else if (data.bienvenida?.error) toast(data.bienvenida.error, 'error');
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
        {nube && (
          <div className="space-y-2 border-b border-border-subtle px-5 pb-4 text-xs text-text-secondary">
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={saludo} onChange={(e) => setSaludo(e.target.checked)} className="mt-0.5" />
              <span>Enviar un saludo de bienvenida al abrir un chat nuevo (WhatsApp exige un primer mensaje con plantilla).</span>
            </label>
            {saludo && (
              <label className="flex items-start gap-2">
                <input type="checkbox" checked={consentimiento} onChange={(e) => setConsentimiento(e.target.checked)} className="mt-0.5" />
                <span>El cliente aceptó recibir mensajes por WhatsApp.</span>
              </label>
            )}
          </div>
        )}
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
        {coincidencias.length > 0 && <Paginacion compacto className="border-t border-border-subtle px-5" pagina={pagModal.pagina} totalPaginas={pagModal.totalPaginas} total={pagModal.total} onCambiar={pagModal.setPagina} etiqueta="clientes" />}
      </div>
    </div>
  );
}

interface PlantillaWhatsApp {
  nombre: string;
  idioma: string;
  estado: string;
  cuerpo: string;
}

/** Cuántas variables ({{1}}, {{2}}…) tiene el cuerpo de una plantilla */
const variablesDe = (cuerpo: string) => new Set(cuerpo.match(/\{\{\d+\}\}/g) ?? []).size;

function PlantillaModal({ conversacionId, nombre, onClose, onEnviada }: { conversacionId: string; nombre: string; onClose: () => void; onEnviada: () => Promise<void> }) {
  const toast = useToast();
  const [plantillas, setPlantillas] = useState<PlantillaWhatsApp[] | null>(null);
  const [error, setError] = useState('');
  const [elegida, setElegida] = useState<PlantillaWhatsApp | null>(null);
  const [variables, setVariables] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api
      .get<PlantillaWhatsApp[]>('/api/v1/whatsapp/conversaciones/plantillas')
      .then((r) => setPlantillas(r.data.filter((p) => p.estado === 'APPROVED')))
      .catch((e) => { setError(mensajeDeError(e, 'No se pudieron cargar las plantillas.')); setPlantillas([]); });
  }, []);

  const elegir = (p: PlantillaWhatsApp) => {
    setElegida(p);
    setVariables(Array.from({ length: variablesDe(p.cuerpo) }, (_, i) => (i === 0 ? nombre.split(' ')[0] : '')));
  };

  const enviar = async () => {
    if (!elegida) return;
    if (variables.some((v) => !v.trim())) return toast('Completa todas las variables de la plantilla.', 'error');
    setEnviando(true);
    try {
      await api.post(`/api/v1/whatsapp/conversaciones/${conversacionId}/plantilla`, { nombre: elegida.nombre, idioma: elegida.idioma, variables: variables.map((v) => v.trim()) });
      await onEnviada();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo enviar la plantilla.'), 'error');
      setEnviando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 flex max-h-[80vh] w-full max-w-lg flex-col rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle p-5">
          <h2 className="text-lg font-bold text-text-primary">Enviar plantilla a {nombre}</h2>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-5">
          {plantillas === null && <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-text-secondary" /></div>}
          {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
          {plantillas?.length === 0 && !error && <p className="text-sm text-text-secondary">No hay plantillas aprobadas. Créalas en el Administrador de WhatsApp de Meta y espera su aprobación.</p>}
          {plantillas?.map((p) => (
            <button key={`${p.nombre}-${p.idioma}`} onClick={() => elegir(p)} className={cn('w-full rounded-xl border p-3 text-left', elegida?.nombre === p.nombre && elegida.idioma === p.idioma ? 'border-brand-copper bg-brand-copper/10' : 'border-border-subtle hover:bg-white/5')}>
              <p className="text-sm font-semibold text-text-primary">{p.nombre} <span className="text-xs font-normal text-text-secondary">({p.idioma})</span></p>
              <p className="mt-1 whitespace-pre-wrap text-xs text-text-secondary">{p.cuerpo}</p>
            </button>
          ))}
          {elegida && variables.length > 0 && (
            <div className="space-y-2 pt-2">
              {variables.map((v, i) => (
                <input key={i} value={v} onChange={(e) => setVariables((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`Valor de {{${i + 1}}}`} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
              ))}
            </div>
          )}
        </div>
        <div className="flex justify-end gap-3 border-t border-border-subtle p-5">
          <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
          <button onClick={enviar} disabled={!elegida || enviando} className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-40">
            {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
            Enviar
          </button>
        </div>
      </div>
    </div>
  );
}
