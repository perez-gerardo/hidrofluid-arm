'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUp, History, Loader2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import api from '@/lib/api';
import { cn, mensajeDeError } from '@/lib/utils';

export interface Turno {
  rol: 'usuario' | 'asistente';
  texto: string;
  error?: boolean;
  /** Herramientas que el Cerebro consultó para esta respuesta */
  herramientas?: string[];
}

/** Nombre legible de cada herramienta del Cerebro (chips «Consultó: …») */
export const HERRAMIENTAS: Record<string, string> = {
  resumen_negocio: 'Resumen del negocio',
  buscar_contactos: 'Contactos',
  ficha_cliente: 'Ficha del cliente',
  cotizaciones: 'Cotizaciones',
  trabajos: 'Trabajos',
  agenda: 'Agenda',
  correos_recientes: 'Correo',
  pagina_web: 'Página web',
  catalogo_web: 'Catálogo web',
  campanas: 'Campañas',
  propuestas_agentes: 'Agentes',
};

export function ChipsHerramientas({ herramientas }: { herramientas?: string[] }) {
  if (!herramientas?.length) return null;
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1 pl-1 text-[10.5px] text-text-secondary">
      <span>Consultó:</span>
      {herramientas.map((h) => (
        <span key={h} className="rounded-full border border-border-subtle bg-white/[0.04] px-2 py-0.5">{HERRAMIENTAS[h] ?? h}</span>
      ))}
    </div>
  );
}

interface ConversacionResumen {
  id: string;
  titulo: string;
  updatedAt: string;
  _count: { mensajes: number };
}

const SUGERENCIAS = [
  '¿Qué debo atender hoy?',
  '¿Qué servicios están en curso y dónde?',
  '¿Cuánto hemos cotizado en total y cuánto está aprobado?',
  '¿Qué están proponiendo los agentes?',
];

/** Texto con **negritas** y viñetas con guion; sin HTML, así que lo que escriba el modelo nunca se ejecuta */
export function Texto({ texto }: { texto: string }) {
  return (
    <div className="space-y-1.5">
      {texto.split('\n').map((linea, i) => {
        const viñeta = /^\s*[-•*]\s+/.test(linea);
        const limpio = linea.replace(/^\s*[-•*]\s+/, '');
        if (!limpio.trim()) return null;
        const partes = limpio.split(/(\*\*[^*]+\*\*)/g).map((p, j) =>
          p.startsWith('**') && p.endsWith('**') ? <strong key={j} className="font-semibold text-text-primary">{p.slice(2, -2)}</strong> : <Fragment key={j}>{p}</Fragment>,
        );
        return viñeta ? (
          <p key={i} className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-text-secondary" /><span>{partes}</span></p>
        ) : (
          <p key={i}>{partes}</p>
        );
      })}
    </div>
  );
}

/** Chat con el sistema: responde con los datos reales del CRM (solo lectura). Solo para administración y gerencia. */
export default function AsistenteChat() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const rol = (session?.user as { rol?: string } | undefined)?.rol;
  const [abierto, setAbierto] = useState(false);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [disponible, setDisponible] = useState<boolean | null>(null);
  // La conversación vive en la base de datos: el servidor guarda cada turno y arma el contexto
  const [conversacionId, setConversacionId] = useState<string | null>(null);
  const [vista, setVista] = useState<'chat' | 'historial'>('chat');
  const [historial, setHistorial] = useState<ConversacionResumen[] | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);

  const permitido = rol === 'ADMIN' || rol === 'GERENTE';

  useEffect(() => {
    if (!abierto || disponible !== null || !permitido) return;
    api.get<{ disponible: boolean }>('/api/v1/asistente/estado').then(({ data }) => setDisponible(data.disponible)).catch(() => setDisponible(false));
  }, [abierto, disponible, permitido]);

  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [turnos, pensando]);
  useEffect(() => { if (abierto) campo.current?.focus(); }, [abierto]);
  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [abierto]);

  // En la pantalla del Cerebro el chat ya ocupa la página: el botón flotante sobra
  if (!permitido || pathname.startsWith('/asistente')) return null;

  const verHistorial = async () => {
    setVista('historial');
    try {
      const { data } = await api.get<ConversacionResumen[]>('/api/v1/asistente/conversaciones');
      setHistorial(data);
    } catch {
      setHistorial([]);
    }
  };

  const abrirConversacion = async (id: string) => {
    try {
      const { data } = await api.get<{ id: string; mensajes: { rol: Turno['rol']; texto: string }[] }>(`/api/v1/asistente/conversaciones/${id}`);
      setConversacionId(data.id);
      setTurnos(data.mensajes.map((m) => ({ rol: m.rol, texto: m.texto })));
      setVista('chat');
    } catch {
      setHistorial((h) => h?.filter((c) => c.id !== id) ?? null);
    }
  };

  const borrarConversacion = async (id: string) => {
    await api.delete(`/api/v1/asistente/conversaciones/${id}`).catch(() => undefined);
    setHistorial((h) => h?.filter((c) => c.id !== id) ?? null);
    if (id === conversacionId) nuevaConversacion();
  };

  const nuevaConversacion = () => {
    setConversacionId(null);
    setTurnos([]);
    setVista('chat');
    campo.current?.focus();
  };

  const enviar = async (pregunta: string) => {
    const mensaje = pregunta.trim();
    if (mensaje.length < 2 || pensando) return;
    setTurnos((t) => [...t, { rol: 'usuario', texto: mensaje }]);
    setTexto('');
    setPensando(true);
    try {
      const { data } = await api.post<{ respuesta: string; conversacionId: string; herramientas?: string[] }>('/api/v1/asistente/mensajes', {
        mensaje,
        conversacionId: conversacionId ?? undefined,
      });
      setConversacionId(data.conversacionId);
      setHistorial(null);
      setTurnos((t) => [...t, { rol: 'asistente', texto: data.respuesta, herramientas: data.herramientas }]);
    } catch (err: unknown) {
      setTurnos((t) => [...t, { rol: 'asistente', texto: mensajeDeError(err, 'No pude responder ahora. Intenta de nuevo en unos segundos.'), error: true }]);
    } finally {
      setPensando(false);
    }
  };

  return (
    <>
      {!abierto && (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          aria-label="Abrir el asistente"
          className="fixed bottom-5 right-5 z-[60] flex h-14 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white shadow-2xl transition-transform hover:-translate-y-0.5"
          style={{ backgroundImage: 'var(--accent-gradient)', boxShadow: '0 18px 40px -14px var(--accent-primary-glow)' }}
        >
          <Sparkles className="h-[18px] w-[18px]" />
          <span className="hidden sm:inline">Pregúntale al Cerebro</span>
        </button>
      )}

      {abierto && (
        <section
          aria-label="Asistente del sistema"
          className="menu-panel animar-menu fixed bottom-5 right-5 z-[60] backdrop-blur-2xl flex h-[min(640px,calc(100dvh-2.5rem))] w-[min(420px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl"
        >
          <header className="flex items-center gap-3 border-b border-border-subtle px-4 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl text-white" style={{ backgroundImage: 'var(--accent-gradient)' }}>
              <Sparkles className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-text-primary">Cerebro Hidrofluid</p>
              <p className="text-[11px] text-text-secondary">{disponible === false ? 'Claude no está conectado' : 'Claude con los datos reales · solo lectura'}</p>
            </div>
            {vista === 'chat' ? (
              <button type="button" onClick={() => void verHistorial()} title="Conversaciones anteriores" aria-label="Conversaciones anteriores" className="rounded-full border border-border-subtle p-2 text-text-secondary hover:bg-white/5">
                <History className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" onClick={() => setVista('chat')} title="Volver al chat" aria-label="Volver al chat" className="rounded-full border border-border-subtle p-2 text-text-secondary hover:bg-white/5">
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <button type="button" onClick={nuevaConversacion} title="Nueva conversación" aria-label="Nueva conversación" className="rounded-full border border-border-subtle p-2 text-text-secondary hover:bg-white/5">
              <Plus className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="rounded-full border border-border-subtle p-2 text-text-secondary hover:bg-white/5">
              <X className="h-4 w-4" />
            </button>
          </header>

          {vista === 'historial' && (
            <div className="flex-1 overflow-y-auto p-3">
              <p className="px-1 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-text-secondary">Tus conversaciones</p>
              {historial === null ? (
                <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-text-secondary" /></div>
              ) : historial.length === 0 ? (
                <p className="px-1 text-sm text-text-secondary">Aún no tienes conversaciones guardadas.</p>
              ) : (
                <ul className="space-y-1.5">
                  {historial.map((c) => (
                    <li key={c.id} className={cn('group flex items-center gap-2 rounded-2xl border border-border-subtle px-3 py-2.5 transition-colors hover:bg-white/5', c.id === conversacionId && 'bg-white/[0.06]')}>
                      <button type="button" onClick={() => void abrirConversacion(c.id)} className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-sm font-medium text-text-primary">{c.titulo}</span>
                        <span className="block text-[11px] text-text-secondary">
                          {new Date(c.updatedAt).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })} · {c._count.mensajes} mensajes
                        </span>
                      </button>
                      <button type="button" onClick={() => void borrarConversacion(c.id)} title="Borrar conversación" aria-label="Borrar conversación" className="rounded-full p-1.5 text-text-secondary opacity-60 hover:bg-red-500/10 hover:text-red-400 group-hover:opacity-100">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {vista === 'chat' && (<>
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-[13.5px] leading-relaxed text-text-secondary">
            {turnos.length === 0 && (
              <div className="space-y-3">
                <p className="text-text-primary">Hola. Pregúntame por clientes, cotizaciones, trabajos, correos, la página web o las campañas: consulto los datos reales del sistema.</p>
                <div className="flex flex-wrap gap-2">
                  {SUGERENCIAS.map((s) => (
                    <button key={s} type="button" disabled={disponible === false} onClick={() => void enviar(s)} className="rounded-full border border-border-subtle px-3 py-1.5 text-left text-xs text-text-primary transition-colors hover:bg-white/5 disabled:opacity-40">
                      {s}
                    </button>
                  ))}
                </div>
                {disponible === false && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-400">Falta la clave de Claude en el servidor (ANTHROPIC_API_KEY).</p>}
              </div>
            )}

            {turnos.map((t, i) => (
              <div key={i} className={cn('flex', t.rol === 'usuario' ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[88%] rounded-2xl px-3.5 py-2.5',
                    t.rol === 'usuario' ? 'rounded-br-md text-white' : 'rounded-bl-md border border-border-subtle bg-white/[0.05]',
                    t.error && 'border-red-500/30 text-red-400',
                  )}
                  style={t.rol === 'usuario' ? { backgroundImage: 'var(--accent-gradient)' } : undefined}
                >
                  {t.rol === 'usuario' ? t.texto : <Texto texto={t.texto} />}
                  {t.rol === 'asistente' && <ChipsHerramientas herramientas={t.herramientas} />}
                </div>
              </div>
            ))}

            {pensando && (
              <div className="flex items-center gap-2 text-xs text-text-secondary">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Revisando los datos…
              </div>
            )}
            <div ref={fin} />
          </div>

          <form
            onSubmit={(e) => { e.preventDefault(); void enviar(texto); }}
            className="flex items-end gap-2 border-t border-border-subtle p-3"
          >
            <textarea
              ref={campo}
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, 800))}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void enviar(texto); } }}
              rows={1}
              placeholder="Escribe tu pregunta…"
              disabled={disponible === false}
              className="max-h-28 min-h-10 flex-1 resize-none rounded-2xl border border-border-subtle bg-white/5 px-4 py-2.5 text-sm text-text-primary focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={pensando || texto.trim().length < 2 || disponible === false}
              aria-label="Enviar"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white disabled:opacity-40"
              style={{ backgroundImage: 'var(--accent-gradient)' }}
            >
              <ArrowUp className="h-[18px] w-[18px]" />
            </button>
          </form>
          </>)}
        </section>
      )}
    </>
  );
}
