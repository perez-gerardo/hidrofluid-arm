'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Bot, Brain, Check, Eye, Pencil, Sparkles, X, Zap } from 'lucide-react';
import { DemoBadge, LiveBadge, PageHeader, Panel, useToast } from '@/components/arm/ui';
import { AGENTES, EVENTOS_AGENTES, NUEVOS_EVENTOS, PROPUESTAS, type EventoAgente, type Propuesta } from '@/lib/mock/arm';
import { cn } from '@/lib/utils';

const agentePorId = Object.fromEntries(AGENTES.map((a) => [a.id, a]));

const ESTADO_AGENTE = {
  ACTIVO: { texto: 'Activo', clase: 'bg-emerald-500/15 text-emerald-400' },
  EN_ESPERA: { texto: 'Esperando API', clase: 'bg-amber-500/15 text-amber-400' },
  CONFIGURAR: { texto: 'Configurar', clase: 'bg-slate-500/15 text-slate-300' },
};

export default function AgentesView() {
  const toast = useToast();
  const [propuestas, setPropuestas] = useState<Propuesta[]>(PROPUESTAS);
  const [eventos, setEventos] = useState<EventoAgente[]>(EVENTOS_AGENTES);
  const [aprobadas, setAprobadas] = useState(17);

  // Simula la actividad en vivo de la "tripulación" de agentes
  useEffect(() => {
    let i = 0;
    const timer = setInterval(() => {
      const nuevo = NUEVOS_EVENTOS[i % NUEVOS_EVENTOS.length];
      i += 1;
      setEventos((prev) => [{ ...nuevo, id: `n${Date.now()}`, hace: 'ahora' }, ...prev.map((e) => (e.hace === 'ahora' ? { ...e, hace: 'hace un momento' } : e))].slice(0, 9));
    }, 7000);
    return () => clearInterval(timer);
  }, []);

  const decidir = (p: Propuesta, decision: 'aprobar' | 'rechazar' | 'editar') => {
    if (decision === 'editar') {
      toast('Abrirás el borrador para editarlo antes de enviarlo (disponible al conectar Claude API).');
      return;
    }
    setPropuestas((prev) => prev.filter((x) => x.id !== p.id));
    const agente = agentePorId[p.agenteId];
    setEventos((prev) => [
      {
        id: `d${Date.now()}`,
        agenteId: 'asesor',
        texto: `${decision === 'aprobar' ? 'Aprobó' : 'Rechazó'} la propuesta de ${agente.nombre}: ${p.titulo}`,
        hace: 'ahora',
      },
      ...prev,
    ]);
    if (decision === 'aprobar') {
      setAprobadas((n) => n + 1);
      toast(`Aprobado. ${agente.nombre} ejecutará la acción.`);
    } else {
      toast('Propuesta rechazada. El agente aprende de esta decisión.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="ARM · Agentic Relationship Management"
        titulo="Centro de Agentes"
        descripcion="Tu equipo de agentes observa, razona y propone; el asesor humano decide."
        badge={<DemoBadge api="Claude API" />}
      />

      {/* Ciclo ARM */}
      <div className="glass-card grid grid-cols-1 gap-3 p-5 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] md:items-center">
        {[
          { icono: Eye, titulo: 'Observar', texto: 'WhatsApp, formularios de Meta, cotizaciones y órdenes', color: '#06B6D4' },
          { icono: Brain, titulo: 'Razonar', texto: 'Claude interpreta urgencia, intención y presupuesto', color: '#A855F7' },
          { icono: Sparkles, titulo: 'Proponer', texto: 'Cada agente arma una acción con su evidencia', color: '#3B82F6' },
          { icono: Zap, titulo: 'Actuar', texto: 'Solo se ejecuta cuando el asesor la aprueba', color: '#10B981' },
        ].map((paso, i, arr) => (
          <div key={paso.titulo} className="contents">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${paso.color}22` }}>
                <paso.icono className="h-5 w-5" style={{ color: paso.color }} />
              </div>
              <div>
                <p className="text-sm font-bold text-text-primary">{paso.titulo}</p>
                <p className="text-xs text-text-secondary">{paso.texto}</p>
              </div>
            </div>
            {i < arr.length - 1 && <ArrowRight className="hidden h-4 w-4 text-text-secondary md:block" />}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="glass-card p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Acciones hoy</p>
          <p className="mt-1 text-3xl font-extrabold text-brand-copper">{AGENTES.reduce((a, x) => a + x.accionesHoy, 0)}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Esperan tu decisión</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-400">{propuestas.length}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Aprobadas hoy</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-400">{aprobadas}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">1.ª respuesta promedio</p>
          <p className="mt-1 text-3xl font-extrabold text-cyan-400">2 min</p>
          <p className="text-xs text-text-secondary">antes: 3 h 40 min (manual)</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        {/* Bandeja de decisiones */}
        <Panel titulo={`Requiere tu decisión · ${propuestas.length}`} extra={<span className="text-xs text-text-secondary">Humano en el bucle</span>}>
          {propuestas.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-text-secondary">
              <Check className="h-8 w-8 text-emerald-400" />
              Todo al día. Los agentes seguirán trabajando.
            </div>
          )}
          <div className="space-y-3">
            {propuestas.map((p) => {
              const a = agentePorId[p.agenteId];
              return (
                <div key={p.id} className="rounded-xl border border-border-subtle p-4 transition-colors hover:border-brand-copper/40">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 font-semibold" style={{ color: a.color }}>
                      <Bot className="h-3.5 w-3.5" />
                      {a.nombre}
                    </span>
                    <span className="text-text-secondary">{p.hace}</span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-text-primary">{p.titulo}</p>
                  <p className="mt-1 text-xs text-text-secondary">{p.contexto}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                    <span>📎 {p.evidencia}</span>
                    <span className="font-semibold text-text-primary">Confianza {p.confianza}%</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => decidir(p, 'aprobar')} className="flex items-center gap-1.5 rounded-lg bg-brand-copper px-3 py-1.5 text-xs font-bold text-white hover:opacity-90">
                      <Check className="h-3.5 w-3.5" />
                      Aprobar
                    </button>
                    <button onClick={() => decidir(p, 'editar')} className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs text-text-secondary hover:bg-white/5">
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </button>
                    <button onClick={() => decidir(p, 'rechazar')} className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs text-text-secondary hover:bg-white/5">
                      <X className="h-3.5 w-3.5" />
                      Rechazar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        {/* Actividad en vivo */}
        <Panel titulo="Actividad de los agentes" extra={<LiveBadge texto="En vivo" />}>
          <ul className="space-y-3">
            {eventos.map((e) => {
              const a = agentePorId[e.agenteId];
              return (
                <li key={e.id} className="flex gap-3">
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: a.color }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-text-primary">
                      <span className="font-semibold" style={{ color: a.color }}>{a.nombre.replace('Agente de ', '')}</span> · {e.texto}
                    </p>
                    <p className="text-xs text-text-secondary">{e.hace}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      {/* Tripulación */}
      <div>
        <h2 className="mb-3 text-lg font-bold text-text-primary">Tripulación de agentes</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {AGENTES.map((a) => (
            <div key={a.id} className="glass-card flex flex-col p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: `${a.color}22` }}>
                    <Bot className="h-5 w-5" style={{ color: a.color }} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-text-primary">{a.nombre}</p>
                    <p className="text-xs text-text-secondary">{a.rol}</p>
                  </div>
                </div>
                <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', ESTADO_AGENTE[a.estado].clase)}>{ESTADO_AGENTE[a.estado].texto}</span>
              </div>
              <p className="mt-3 text-xs text-text-secondary">{a.descripcion}</p>
              <dl className="mt-3 space-y-1.5 text-xs">
                <div className="flex gap-2"><dt className="w-16 shrink-0 font-bold text-cyan-400">Observa</dt><dd className="text-text-secondary">{a.observa}</dd></div>
                <div className="flex gap-2"><dt className="w-16 shrink-0 font-bold text-purple-400">Razona</dt><dd className="text-text-secondary">{a.razona}</dd></div>
                <div className="flex gap-2"><dt className="w-16 shrink-0 font-bold text-emerald-400">Actúa</dt><dd className="text-text-secondary">{a.actua}</dd></div>
              </dl>
              <div className="mt-auto flex items-center justify-between border-t border-border-subtle pt-3 text-xs">
                <span className="text-text-secondary">{a.accionesHoy} acciones hoy · {a.tasaAprobacion}% aprobadas</span>
              </div>
              <p className="mt-1 text-[11px] text-text-secondary/80">🔌 {a.integracion}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
