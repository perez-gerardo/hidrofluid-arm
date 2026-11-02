'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2, Sparkles, X } from 'lucide-react';
import { useSession } from 'next-auth/react';
import api from '@/lib/api';
import { cn, mensajeDeError } from '@/lib/utils';

interface Turno {
  rol: 'usuario' | 'asistente';
  texto: string;
  error?: boolean;
}

const SUGERENCIAS = [
  '¿Qué debo atender hoy?',
  '¿Qué servicios están en curso y dónde?',
  '¿Cuánto hemos cotizado en total y cuánto está aprobado?',
  '¿Qué están proponiendo los agentes?',
];

/** Texto con **negritas** y viñetas con guion; sin HTML, así que lo que escriba el modelo nunca se ejecuta */
function Texto({ texto }: { texto: string }) {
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
  const rol = (session?.user as { rol?: string } | undefined)?.rol;
  const [abierto, setAbierto] = useState(false);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [disponible, setDisponible] = useState<boolean | null>(null);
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

  if (!permitido) return null;

  const enviar = async (pregunta: string) => {
    const mensaje = pregunta.trim();
    if (mensaje.length < 2 || pensando) return;
    const historial = turnos.filter((t) => !t.error).slice(-8).map(({ rol: r, texto: t }) => ({ rol: r, texto: t }));
    setTurnos((t) => [...t, { rol: 'usuario', texto: mensaje }]);
    setTexto('');
    setPensando(true);
    try {
      const { data } = await api.post<{ respuesta: string }>('/api/v1/asistente/mensajes', { mensaje, historial });
      setTurnos((t) => [...t, { rol: 'asistente', texto: data.respuesta }]);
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
          <span className="hidden sm:inline">Pregunta al sistema</span>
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
              <p className="text-sm font-semibold text-text-primary">Asistente Hidrofluid</p>
              <p className="text-[11px] text-text-secondary">{disponible === false ? 'Claude no está conectado' : 'Responde con los datos reales · solo lectura'}</p>
            </div>
            <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="rounded-full border border-border-subtle p-2 text-text-secondary hover:bg-white/5">
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-[13.5px] leading-relaxed text-text-secondary">
            {turnos.length === 0 && (
              <div className="space-y-3">
                <p className="text-text-primary">Hola 👋 Pregúntame por tus clientes, cotizaciones, órdenes, leads o lo que proponen los agentes.</p>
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
        </section>
      )}
    </>
  );
}
