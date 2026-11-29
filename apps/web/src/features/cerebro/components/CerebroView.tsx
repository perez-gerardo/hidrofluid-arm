'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BrainCircuit,
  CalendarClock,
  FileText,
  Globe,
  Loader2,
  Mail,
  Megaphone,
  MessageSquarePlus,
  Search,
  Trash2,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import api from '@/lib/api';
import { cn, mensajeDeError } from '@/lib/utils';
import { ChipsHerramientas, Texto, type Turno } from '@/components/asistente/AsistenteChat';

interface ConversacionResumen {
  id: string;
  titulo: string;
  updatedAt: string;
  _count: { mensajes: number };
}

// Preguntas de ejemplo por área: cada una hace que el Cerebro use una herramienta distinta
const SUGERENCIAS: { icono: typeof Wrench; titulo: string; pregunta: string }[] = [
  { icono: TrendingUp, titulo: 'Mi día', pregunta: '¿Qué debo atender hoy? Dame las 3 prioridades.' },
  { icono: Wrench, titulo: 'Trabajos', pregunta: '¿Qué trabajos están en curso, dónde y cuál está más atrasado?' },
  { icono: FileText, titulo: 'Cotizaciones', pregunta: '¿Qué cotizaciones enviadas siguen sin respuesta y por cuánto?' },
  { icono: Users, titulo: 'Clientes', pregunta: '¿Quiénes son nuestros 5 clientes con más monto cotizado?' },
  { icono: Mail, titulo: 'Correo', pregunta: '¿Qué correos de clientes llegaron y no he leído?' },
  { icono: Globe, titulo: 'Página web', pregunta: '¿Qué pidieron por el formulario de la web y qué está destacado en la portada?' },
  { icono: Megaphone, titulo: 'Campañas', pregunta: '¿Cómo van las campañas de Facebook este mes?' },
  { icono: CalendarClock, titulo: 'Agenda', pregunta: '¿Qué llamadas o visitas tengo esta semana y cuáles están vencidas?' },
];

/** Pantalla completa del Cerebro: conversaciones guardadas a la izquierda y el chat con los datos reales */
export default function CerebroView() {
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [disponible, setDisponible] = useState<boolean | null>(null);
  const [conversacionId, setConversacionId] = useState<string | null>(null);
  const [historial, setHistorial] = useState<ConversacionResumen[] | null>(null);
  const [filtro, setFiltro] = useState('');
  // En el teléfono la lista de conversaciones se abre como panel encima del chat
  const [verHistorial, setVerHistorial] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);

  const cargarHistorial = useCallback(async () => {
    try {
      const { data } = await api.get<ConversacionResumen[]>('/api/v1/asistente/conversaciones');
      setHistorial(data);
    } catch {
      setHistorial([]);
    }
  }, []);

  useEffect(() => {
    api.get<{ disponible: boolean }>('/api/v1/asistente/estado').then(({ data }) => setDisponible(data.disponible)).catch(() => setDisponible(false));
    void cargarHistorial();
    campo.current?.focus();
  }, [cargarHistorial]);

  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [turnos, pensando]);

  const abrir = async (id: string) => {
    setVerHistorial(false);
    try {
      const { data } = await api.get<{ id: string; mensajes: { rol: Turno['rol']; texto: string }[] }>(`/api/v1/asistente/conversaciones/${id}`);
      setConversacionId(data.id);
      setTurnos(data.mensajes.map((m) => ({ rol: m.rol, texto: m.texto })));
    } catch {
      setHistorial((h) => h?.filter((c) => c.id !== id) ?? null);
    }
  };

  const borrar = async (id: string) => {
    await api.delete(`/api/v1/asistente/conversaciones/${id}`).catch(() => undefined);
    setHistorial((h) => h?.filter((c) => c.id !== id) ?? null);
    if (id === conversacionId) nueva();
  };

  const nueva = () => {
    setConversacionId(null);
    setTurnos([]);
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
      setTurnos((t) => [...t, { rol: 'asistente', texto: data.respuesta, herramientas: data.herramientas }]);
      if (data.conversacionId !== conversacionId) {
        setConversacionId(data.conversacionId);
        void cargarHistorial();
      }
    } catch (err: unknown) {
      setTurnos((t) => [...t, { rol: 'asistente', texto: mensajeDeError(err, 'No pude responder ahora. Intenta de nuevo en unos segundos.'), error: true }]);
    } finally {
      setPensando(false);
    }
  };

  const visibles = (historial ?? []).filter((c) => !filtro.trim() || c.titulo.toLowerCase().includes(filtro.trim().toLowerCase()));

  return (
    <div className="glass-card relative grid h-[calc(100dvh-120px)] min-h-[560px] grid-cols-1 overflow-hidden p-0 lg:grid-cols-[270px_minmax(0,1fr)]">
      {/* Conversaciones */}
      <aside className="hidden min-h-0 flex-col border-r border-border-subtle lg:flex">
        <div className="space-y-2 p-3">
          <button onClick={nueva} className="btn-accent w-full justify-center">
            <MessageSquarePlus className="h-4 w-4" /> Nueva conversación
          </button>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary" />
            <input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Buscar conversación" className="input-clean py-1.5 pl-8 text-[13px]" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-3">
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-text-secondary">Historial</p>
          {historial === null ? (
            <Loader2 className="mx-2 h-4 w-4 animate-spin text-text-secondary" />
          ) : visibles.length === 0 ? (
            <p className="px-2 text-xs text-text-secondary">Sin conversaciones todavía.</p>
          ) : (
            <ul className="space-y-0.5">
              {visibles.map((c) => (
                <li key={c.id} className={cn('group flex items-center gap-1 rounded-xl transition-colors', c.id === conversacionId ? 'nav-pill-active' : 'hover:bg-white/5')}>
                  <button onClick={() => void abrir(c.id)} className="min-w-0 flex-1 px-2.5 py-2 text-left">
                    <span className="block truncate text-[13px] text-text-primary">{c.titulo}</span>
                    <span className="block text-[10.5px] text-text-secondary">{new Date(c.updatedAt).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })} · {c._count.mensajes} mensajes</span>
                  </button>
                  <button onClick={() => void borrar(c.id)} aria-label="Borrar conversación" className="mr-1 rounded-lg p-1.5 text-text-secondary opacity-0 hover:text-red-400 group-hover:opacity-100">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* Historial en el teléfono */}
      {verHistorial && (
        <div className="absolute inset-0 z-20 flex flex-col bg-bg-sidebar lg:hidden">
          <div className="flex items-center justify-between border-b border-border-subtle p-3">
            <p className="text-sm font-semibold text-text-primary">Conversaciones</p>
            <button onClick={() => setVerHistorial(false)} className="rounded-lg px-2 py-1 text-xs text-text-secondary hover:bg-white/5">Cerrar</button>
          </div>
          <ul className="flex-1 space-y-0.5 overflow-y-auto p-2">
            {(historial ?? []).map((c) => (
              <li key={c.id}>
                <button onClick={() => void abrir(c.id)} className={cn('w-full rounded-xl px-3 py-2.5 text-left', c.id === conversacionId ? 'nav-pill-active' : 'hover:bg-white/5')}>
                  <span className="block truncate text-[13px] text-text-primary">{c.titulo}</span>
                  <span className="block text-[10.5px] text-text-secondary">{new Date(c.updatedAt).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })} · {c._count.mensajes} mensajes</span>
                </button>
              </li>
            ))}
            {historial?.length === 0 && <li className="p-3 text-xs text-text-secondary">Sin conversaciones todavía.</li>}
          </ul>
        </div>
      )}

      {/* Chat */}
      <section className="flex min-h-0 flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-3 py-2 lg:hidden">
          <button onClick={() => setVerHistorial(true)} className="rounded-full border border-border-subtle px-3 py-1.5 text-xs text-text-primary hover:bg-white/5">Historial</button>
          <button onClick={nueva} className="flex items-center gap-1.5 rounded-full border border-border-subtle px-3 py-1.5 text-xs text-text-primary hover:bg-white/5"><MessageSquarePlus className="h-3.5 w-3.5" /> Nueva</button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-6 md:px-10">
          {turnos.length === 0 ? (
            <div className="mx-auto max-w-3xl">
              <div className="flex flex-col items-center text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg" style={{ backgroundImage: 'var(--accent-gradient)' }}>
                  <BrainCircuit className="h-7 w-7" />
                </span>
                <h1 className="mt-4 text-2xl font-semibold text-text-primary md:text-3xl">¿Qué quieres saber del negocio?</h1>
                <p className="mt-2 max-w-xl text-sm text-text-secondary">
                  El Cerebro lee los clientes, cotizaciones, trabajos, agenda, correos, la página web y las campañas en el momento de responder. Solo consulta: no cambia nada.
                </p>
                {disponible === false && (
                  <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-400">Falta la clave de Claude en el servidor (ANTHROPIC_API_KEY).</p>
                )}
              </div>
              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {SUGERENCIAS.map((s) => (
                  <button
                    key={s.titulo}
                    disabled={disponible === false}
                    onClick={() => void enviar(s.pregunta)}
                    className="group flex items-start gap-3 rounded-2xl border border-border-subtle bg-white/[0.03] p-4 text-left transition-all hover:-translate-y-0.5 hover:bg-white/[0.06] disabled:opacity-40"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle" style={{ backgroundColor: 'var(--accent-primary-bg)', color: 'var(--accent-primary)' }}>
                      <s.icono className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-[13px] font-semibold text-text-primary">{s.titulo}</span>
                      <span className="block text-[12.5px] text-text-secondary">{s.pregunta}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5 text-[14px] leading-relaxed text-text-secondary">
              {turnos.map((t, i) => (
                <div key={i} className={cn('flex gap-3', t.rol === 'usuario' ? 'justify-end' : 'justify-start')}>
                  {t.rol === 'asistente' && (
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundImage: 'var(--accent-gradient)' }}>
                      <BrainCircuit className="h-4 w-4" />
                    </span>
                  )}
                  <div className={cn('max-w-[85%]', t.rol === 'usuario' && 'rounded-2xl rounded-br-md px-4 py-2.5 text-white')} style={t.rol === 'usuario' ? { backgroundImage: 'var(--accent-gradient)' } : undefined}>
                    {t.rol === 'usuario' ? (
                      t.texto
                    ) : (
                      <div className={cn('rounded-2xl rounded-tl-md border border-border-subtle bg-white/[0.04] px-4 py-3', t.error && 'border-red-500/30 text-red-400')}>
                        <Texto texto={t.texto} />
                      </div>
                    )}
                    {t.rol === 'asistente' && <ChipsHerramientas herramientas={t.herramientas} />}
                  </div>
                </div>
              ))}
              {pensando && (
                <div className="flex items-center gap-3 text-xs text-text-secondary">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl text-white" style={{ backgroundImage: 'var(--accent-gradient)' }}>
                    <Loader2 className="h-4 w-4 animate-spin" />
                  </span>
                  Consultando el sistema…
                </div>
              )}
              <div ref={fin} />
            </div>
          )}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); void enviar(texto); }} className="border-t border-border-subtle p-3 md:p-4">
          <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-border-subtle bg-white/[0.04] p-2 focus-within:border-[var(--accent-primary)]">
            <textarea
              ref={campo}
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, 800))}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void enviar(texto); } }}
              rows={1}
              placeholder="Pregunta por un cliente, una cotización, un trabajo, un correo…"
              disabled={disponible === false}
              className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-text-primary outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={pensando || texto.trim().length < 2 || disponible === false}
              aria-label="Enviar"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white disabled:opacity-40"
              style={{ backgroundImage: 'var(--accent-gradient)' }}
            >
              <ArrowUp className="h-[18px] w-[18px]" />
            </button>
          </div>
          <p className="mx-auto mt-1.5 max-w-3xl px-1 text-[10.5px] text-text-secondary">Responde con datos del sistema y puede equivocarse al interpretarlos: confirma las cifras importantes en su pantalla.</p>
        </form>
      </section>
    </div>
  );
}
