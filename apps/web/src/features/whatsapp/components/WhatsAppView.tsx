'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, CheckCheck, Search, Send, ShieldAlert, Sparkles, UserRound } from 'lucide-react';
import { DemoBadge, PageHeader, useToast } from '@/components/arm/ui';
import { CONVERSACIONES, TEMPERATURA, type Conversacion, type Mensaje } from '@/lib/mock/arm';
import { cn } from '@/lib/utils';

const ahora = () => new Date().toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });

function iniciales(nombre: string) {
  return nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase();
}

export default function WhatsAppView() {
  const toast = useToast();
  const [conversaciones, setConversaciones] = useState<Conversacion[]>(CONVERSACIONES);
  const [activaId, setActivaId] = useState(CONVERSACIONES[0].id);
  const [texto, setTexto] = useState('');
  const [buscar, setBuscar] = useState('');
  const [escribiendo, setEscribiendo] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  const activa = conversaciones.find((c) => c.id === activaId)!;
  const lista = useMemo(
    () => conversaciones.filter((c) => c.nombre.toLowerCase().includes(buscar.toLowerCase())),
    [conversaciones, buscar],
  );

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activa.mensajes.length, escribiendo]);

  const abrir = (id: string) => {
    setActivaId(id);
    setConversaciones((prev) => prev.map((c) => (c.id === id ? { ...c, noLeidos: 0 } : c)));
  };

  const agregar = (id: string, m: Mensaje) =>
    setConversaciones((prev) => prev.map((c) => (c.id === id ? { ...c, mensajes: [...c.mensajes, m] } : c)));

  const enviar = () => {
    if (!texto.trim()) return;
    agregar(activa.id, { rol: 'ASESOR', texto: texto.trim(), hora: ahora() });
    setTexto('');
    // Respuesta simulada del cliente para la demo
    setEscribiendo(true);
    setTimeout(() => {
      setEscribiendo(false);
      agregar(activa.id, { rol: 'CLIENTE', texto: 'Perfecto, muchas gracias 👍', hora: ahora() });
    }, 2200);
  };

  const sugerir = () => {
    const ultima = [...activa.mensajes].reverse().find((m) => m.rol === 'CLIENTE');
    const sugerencia = ultima?.texto.toLowerCase().includes('cuánto') || ultima?.texto.toLowerCase().includes('cuesta')
      ? 'El diagnóstico a domicilio cuesta S/ 60 y se descuenta si aprueba la reparación. ¿Le confirmo la visita de mañana a las 9:00?'
      : ultima?.texto.toLowerCase().includes('sábado')
        ? '¡Sí atendemos sábados! Tenemos disponible este sábado a las 10:00 u 11:30. ¿Cuál le acomoda mejor?'
        : 'Gracias por escribirnos. ¿Me indica el distrito y el modelo del equipo para enviarle una cotización?';
    setTexto(sugerencia);
    toast('El agente redactó una respuesta. Revísala antes de enviar.');
  };

  const escalar = () => {
    setConversaciones((prev) => prev.map((c) => (c.id === activa.id ? { ...c, estado: 'ESCALADA' } : c)));
    toast(`Conversación con ${activa.nombre} escalada al asesor humano.`);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        seccion="Convertir · Conversaciones"
        titulo="WhatsApp"
        descripcion="Bandeja compartida: el bot responde y califica; el asesor toma el control cuando hace falta."
        badge={<DemoBadge api="WhatsApp Cloud API" />}
      />

      <div className="glass-card grid h-[calc(100vh-240px)] min-h-[520px] grid-cols-1 overflow-hidden md:grid-cols-[320px_1fr]">
        {/* Lista */}
        <aside className="flex min-h-0 flex-col border-r border-border-subtle">
          <div className="border-b border-border-subtle p-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
              <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar conversación" className="w-full rounded-xl border border-border-subtle bg-white/5 py-2 pl-9 pr-3 text-sm text-text-primary" />
            </div>
          </div>
          <ul className="flex-1 overflow-y-auto">
            {lista.map((c) => {
              const ultimo = c.mensajes[c.mensajes.length - 1];
              return (
                <li key={c.id}>
                  <button onClick={() => abrir(c.id)} className={cn('flex w-full gap-3 border-b border-border-subtle px-3 py-3 text-left hover:bg-white/5', c.id === activaId && 'bg-brand-copper/10')}>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-sm font-bold text-emerald-400">{iniciales(c.nombre)}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-text-primary">{c.nombre}</p>
                        <span className="shrink-0 text-[11px] text-text-secondary">{ultimo.hora}</span>
                      </div>
                      <p className="truncate text-xs text-text-secondary">{ultimo.rol !== 'CLIENTE' && '✓ '}{ultimo.texto}</p>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-extrabold', TEMPERATURA[c.temperatura].clase)}>IA {c.scoreIA}</span>
                        {c.estado === 'ESCALADA' && <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-400">Asesor</span>}
                        {c.estado === 'CERRADA' && <span className="rounded-full bg-slate-500/15 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">Cerrada</span>}
                        {c.noLeidos > 0 && <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-white">{c.noLeidos}</span>}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Chat */}
        <section className="flex min-h-0 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-3">
            <div>
              <p className="font-semibold text-text-primary">{activa.nombre}</p>
              <p className="text-xs text-text-secondary">{activa.telefono} · {activa.origen}</p>
            </div>
            <div className="flex gap-2">
              {activa.leadId && (
                <Link href="/leads" className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs text-text-secondary hover:bg-white/5">
                  <UserRound className="h-3.5 w-3.5" />Ver lead
                </Link>
              )}
              <button onClick={escalar} disabled={activa.estado === 'ESCALADA'} className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 px-3 py-1.5 text-xs font-semibold text-amber-400 hover:bg-amber-500/10 disabled:opacity-40">
                <ShieldAlert className="h-3.5 w-3.5" />{activa.estado === 'ESCALADA' ? 'Con asesor' : 'Escalar a humano'}
              </button>
            </div>
          </header>

          <div className="border-b border-border-subtle bg-purple-500/5 px-4 py-2 text-xs text-text-secondary">
            <span className="font-bold text-purple-400">Resumen del agente · score {activa.scoreIA} ({activa.temperatura}):</span> {activa.resumen}
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto p-4" style={{ backgroundImage: 'radial-gradient(rgba(148,163,184,0.06) 1px, transparent 1px)', backgroundSize: '18px 18px' }}>
            {activa.mensajes.map((m, i) => (
              <div key={i} className={cn('flex', m.rol === 'CLIENTE' ? 'justify-start' : 'justify-end')}>
                <div className={cn('max-w-[75%] rounded-2xl px-3 py-2 text-sm shadow', m.rol === 'CLIENTE' ? 'rounded-tl-sm bg-white/10 text-text-primary' : m.rol === 'BOT' ? 'rounded-tr-sm bg-cyan-600/30 text-text-primary' : 'rounded-tr-sm bg-emerald-600/40 text-text-primary')}>
                  {m.rol !== 'CLIENTE' && (
                    <p className="mb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-text-secondary">
                      {m.rol === 'BOT' ? <Bot className="h-3 w-3" /> : <UserRound className="h-3 w-3" />}{m.rol === 'BOT' ? 'Bot Hidrofluid' : 'Asesor'}
                    </p>
                  )}
                  <p>{m.texto}</p>
                  <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-text-secondary">{m.hora}{m.rol !== 'CLIENTE' && <CheckCheck className="h-3 w-3 text-cyan-400" />}</p>
                </div>
              </div>
            ))}
            {escribiendo && <p className="text-xs italic text-text-secondary">{activa.nombre} está escribiendo…</p>}
            <div ref={fin} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); enviar(); }} className="flex items-center gap-2 border-t border-border-subtle p-3">
            <button type="button" onClick={sugerir} title="Que el agente sugiera una respuesta" className="rounded-xl border border-purple-500/30 p-2.5 text-purple-400 hover:bg-purple-500/10">
              <Sparkles className="h-4 w-4" />
            </button>
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe un mensaje" className="flex-1 rounded-xl border border-border-subtle bg-white/5 px-3 py-2.5 text-sm text-text-primary" />
            <button type="submit" disabled={!texto.trim()} className="rounded-xl bg-emerald-500 p-2.5 text-white hover:opacity-90 disabled:opacity-40">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
