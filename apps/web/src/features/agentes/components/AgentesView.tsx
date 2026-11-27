'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Bot, Brain, Check, Eye, Loader2, RefreshCw, Sparkles, X, Zap } from 'lucide-react';
import api, { cachedGet } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { LiveBadge, PageHeader, Panel, useToast } from '@/components/arm/ui';
import { cn, legible, mensajeDeError } from '@/lib/utils';
import Paginacion, { usePaginacion } from '@/components/ui/Paginacion';
import ConsumoClaude from './ConsumoClaude';

type AgenteId = 'calificacion' | 'seguimiento' | 'reactivacion' | 'meta' | 'atencion';

interface Propuesta {
  id: string;
  tipo: string;
  agente: AgenteId;
  titulo: string;
  contexto: string;
  evidencia: string;
  razonamiento: string;
  confianza: number;
  creadaAt: string;
  /** Respuestas de WhatsApp: texto que se enviará, editable (puede venir vacío si Claude no está conectado) */
  borrador: string | null;
  modelo: string | null;
}

interface Resumen {
  pendientes: number;
  propuestasHoy: number;
  aprobadasHoy: number;
  tasaAprobacion: number | null;
  porAgente: Partial<Record<AgenteId, { propuestas: number; aprobadas: number; hoy: number }>>;
  actividad: { id: string; estado: string; agente: AgenteId; titulo: string; revisor: string | null; fecha: string; error: string | null }[];
}

// Quién es cada agente y qué hace. Las cifras que se muestran salen de la base de datos.
const AGENTES: {
  id: AgenteId;
  nombre: string;
  rol: string;
  color: string;
  descripcion: string;
  observa: string;
  razona: string;
  actua: string;
}[] = [
  {
    id: 'calificacion', nombre: 'Agente de Calificación', rol: 'Prioriza a quién llamar', color: '#EF4444',
    descripcion: 'Revisa los prospectos del mapa de Reclutamiento y propone llamar primero a los mejor calificados que nadie ha contactado.',
    observa: 'Prospectos con puntaje alto y sin actividades', razona: 'Puntaje de rubro y cercanía', actua: 'Agenda la primera llamada',
  },
  {
    id: 'seguimiento', nombre: 'Agente de Seguimiento', rol: 'Mueve las cotizaciones', color: '#3B82F6',
    descripcion: 'Vigila las cotizaciones enviadas que siguen sin respuesta y propone dar seguimiento antes de que venzan.',
    observa: 'Cotizaciones ENVIADAS vigentes', razona: 'Días sin respuesta y fecha de vencimiento', actua: 'Agenda el seguimiento en el calendario',
  },
  {
    id: 'reactivacion', nombre: 'Agente de Reactivación', rol: 'Recupera clientes dormidos', color: '#A855F7',
    descripcion: 'Detecta clientes cuyo último servicio terminó hace más de 6 meses y propone ofrecerles mantenimiento preventivo.',
    observa: 'Órdenes de trabajo completadas', razona: 'Meses desde el último servicio', actua: 'Agenda una llamada de reactivación',
  },
  {
    id: 'atencion', nombre: 'Agente de Atención', rol: 'Responde a tiempo', color: '#10B981',
    descripcion: 'Detecta conversaciones de WhatsApp donde el cliente escribió y nadie respondió, y deja listo un borrador para que lo revises y lo envíes.',
    observa: 'Conversaciones de WhatsApp sin respuesta (ventana de 24 h abierta)', razona: 'Qué preguntó el cliente (con Claude) y cuánto lleva esperando', actua: 'Envía tu respuesta por la WhatsApp Cloud API',
  },
  {
    id: 'meta', nombre: 'Agente de Meta Ads', rol: 'Cuida el presupuesto', color: '#06B6D4',
    descripcion: 'Revisa el gasto de los últimos 7 días y propone pausar campañas que gastan sin traer leads o con un costo por lead muy alto.',
    observa: 'Métricas diarias de las campañas activas', razona: 'Gasto, leads y costo por lead', actua: 'Pausa la campaña en el sistema',
  },
];

const agentePorId = Object.fromEntries(AGENTES.map((a) => [a.id, a])) as Record<AgenteId, (typeof AGENTES)[number]>;

function hace(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return `hace ${Math.floor(h / 24)} d`;
}

const VERBO: Record<string, string> = { EJECUTADA: 'Aprobó', APROBADA: 'Aprobó', RECHAZADA: 'Rechazó', FALLIDA: 'Aprobó (con error)' };

export default function AgentesView() {
  const toast = useToast();
  const [propuestas, setPropuestas] = useState<Propuesta[] | null>(null);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [fallo, setFallo] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [decidiendo, setDecidiendo] = useState<string | null>(null);
  const [textos, setTextos] = useState<Record<string, string>>({});
  const [claudeConectado, setClaudeConectado] = useState(false);
  const pagPropuestas = usePaginacion(propuestas ?? []);
  const pagActividad = usePaginacion(resumen?.actividad ?? []);

  const cargar = useCallback(async () => {
    try {
      const [p, r] = await Promise.all([
        cachedGet<Propuesta[]>('/api/v1/agentes/propuestas', { ttlMs: 0 }),
        cachedGet<Resumen>('/api/v1/agentes/resumen', { ttlMs: 0 }),
      ]);
      setPropuestas(p.data);
      setResumen(r.data);
      setFallo(false);
    } catch {
      setFallo(true);
    }
  }, []);

  const buscar = useCallback(async (avisar: boolean) => {
    setBuscando(true);
    try {
      const { data } = await api.post<{ nuevas: number }>('/api/v1/agentes/ejecutar');
      if (avisar) toast(data.nuevas > 0 ? `Los agentes encontraron ${data.nuevas} oportunidad(es) nueva(s).` : 'Sin novedades: no hay oportunidades nuevas.');
    } catch (e) {
      if (avisar) toast(mensajeDeError(e, 'No se pudo revisar el negocio.'), 'error');
    } finally {
      setBuscando(false);
    }
  }, [toast]);

  // Al entrar, los agentes revisan el negocio y luego se muestra la bandeja
  useEffect(() => {
    void buscar(false).then(cargar);
  }, [buscar, cargar]);

  useEffect(() => {
    cachedGet<{ id: string; estado: string }[]>('/api/v1/integraciones', { ttlMs: 60_000 })
      .then((r) => setClaudeConectado(r.data.some((i) => i.id === 'claude' && i.estado === 'CONECTADO')))
      .catch(() => undefined);
  }, []);

  useTiempoReal(['agentes'], () => void cargar());

  const textoDe = (p: Propuesta) => textos[p.id] ?? p.borrador ?? '';

  const decidir = async (p: Propuesta, decision: 'aprobar' | 'rechazar') => {
    if (decision === 'aprobar' && p.tipo === 'RESPONDER_WHATSAPP' && !textoDe(p).trim()) {
      toast('Escribe el mensaje que se enviará al cliente.', 'error');
      return;
    }
    setDecidiendo(p.id);
    try {
      await api.post(`/api/v1/agentes/propuestas/${p.id}/${decision}`, p.tipo === 'RESPONDER_WHATSAPP' && decision === 'aprobar' ? { texto: textoDe(p).trim() } : {});
      toast(decision === 'aprobar' ? 'Aprobado y ejecutado.' : 'Propuesta rechazada.', decision === 'aprobar' ? 'exito' : 'error');
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo completar la acción.'), 'error');
    } finally {
      setDecidiendo(null);
      await cargar();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="ARM · Agentic Relationship Management"
        titulo="Centro de Agentes"
        descripcion="Tu equipo de agentes observa el negocio y propone; el asesor humano decide."
        badge={<LiveBadge texto={claudeConectado ? 'Claude conectado' : 'Motor de reglas · Claude por conectar'} />}
        acciones={
          <button onClick={() => buscar(true).then(cargar)} disabled={buscando} className="flex items-center gap-2 rounded-xl border border-border-subtle px-4 py-2 text-sm font-semibold text-text-primary hover:bg-white/5 disabled:opacity-50">
            <RefreshCw className={cn('h-4 w-4', buscando && 'animate-spin')} />
            Buscar oportunidades
          </button>
        }
      />

      <div className="glass-card grid grid-cols-1 gap-3 p-5 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] md:items-center">
        {[
          { icono: Eye, titulo: 'Observar', texto: 'Prospectos, cotizaciones, órdenes y campañas', color: '#06B6D4' },
          { icono: Brain, titulo: 'Razonar', texto: claudeConectado ? 'Reglas de negocio y Claude para entender los mensajes' : 'Reglas de negocio (Claude se sumará al conectarlo)', color: '#A855F7' },
          { icono: Sparkles, titulo: 'Proponer', texto: 'Cada agente arma una acción con su evidencia', color: '#3B82F6' },
          { icono: Zap, titulo: 'Actuar', texto: 'Solo se ejecuta cuando el asesor la aprueba', color: '#10B981' },
        ].map((paso, i, arr) => (
          <div key={paso.titulo} className="contents">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${paso.color}22` }}>
                <paso.icono className="h-5 w-5" style={{ color: legible(paso.color) }} />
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

      {fallo && (
        <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
          No se pudo cargar el Centro de Agentes. Verifica que la API esté encendida.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="glass-card p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Propuestas hoy</p>
          <p className="mt-1 text-3xl font-extrabold text-brand-copper">{resumen?.propuestasHoy ?? '–'}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Esperan tu decisión</p>
          <p className="mt-1 text-3xl font-extrabold text-amber-400">{resumen?.pendientes ?? '–'}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Aprobadas hoy</p>
          <p className="mt-1 text-3xl font-extrabold text-emerald-400">{resumen?.aprobadasHoy ?? '–'}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Tasa de aprobación</p>
          <p className="mt-1 text-3xl font-extrabold text-cyan-400">{resumen?.tasaAprobacion != null ? `${resumen.tasaAprobacion}%` : '–'}</p>
          <p className="text-xs text-text-secondary">de lo ya decidido</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel titulo={`Requiere tu decisión · ${propuestas?.length ?? 0}`} extra={<span className="text-xs text-text-secondary">Humano en el bucle</span>}>
          {propuestas === null && !fallo && <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-text-secondary" /></div>}
          {propuestas?.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-text-secondary">
              <Check className="h-8 w-8 text-emerald-400" />
              Todo al día. No hay nada que decidir por ahora.
            </div>
          )}
          <div className="space-y-3">
            {pagPropuestas.visibles.map((p) => {
              const a = agentePorId[p.agente];
              return (
                <div key={p.id} className="rounded-xl border border-border-subtle p-4 transition-colors hover:border-brand-copper/40">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 font-semibold" style={{ color: a ? legible(a.color) : undefined }}>
                      <Bot className="h-3.5 w-3.5" />
                      {a?.nombre ?? p.agente}
                    </span>
                    <span className="text-text-secondary">{hace(p.creadaAt)}</span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-text-primary">{p.titulo}</p>
                  <p className="mt-1 text-xs text-text-secondary">{p.contexto}</p>
                  <p className="mt-1 text-xs text-text-secondary">💡 {p.razonamiento}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                    <span>📎 {p.evidencia}</span>
                    <span className="font-semibold text-text-primary">Confianza {p.confianza}%</span>
                  </div>
                  {p.tipo === 'RESPONDER_WHATSAPP' && (
                    <label className="mt-3 block text-xs text-text-secondary">
                      Mensaje que se enviará{p.borrador ? ' (borrador de Claude, puedes editarlo)' : ' (escríbelo tú)'}
                      <textarea
                        value={textoDe(p)}
                        onChange={(e) => setTextos((t) => ({ ...t, [p.id]: e.target.value }))}
                        rows={3}
                        maxLength={4000}
                        className="mt-1 w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary"
                      />
                    </label>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => decidir(p, 'aprobar')} disabled={decidiendo !== null} className="flex items-center gap-1.5 rounded-lg bg-brand-copper px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50">
                      {decidiendo === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      {p.tipo === 'RESPONDER_WHATSAPP' ? 'Aprobar y enviar' : 'Aprobar'}
                    </button>
                    <button onClick={() => decidir(p, 'rechazar')} disabled={decidiendo !== null} className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs text-text-secondary hover:bg-white/5 disabled:opacity-50">
                      <X className="h-3.5 w-3.5" />
                      Rechazar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {propuestas && propuestas.length > 0 && <Paginacion pagina={pagPropuestas.pagina} totalPaginas={pagPropuestas.totalPaginas} total={pagPropuestas.total} onCambiar={pagPropuestas.setPagina} etiqueta="propuestas" />}
        </Panel>

        <Panel titulo="Decisiones recientes">
          {resumen?.actividad.length === 0 && <p className="py-6 text-center text-sm text-text-secondary">Aún no has aprobado ni rechazado propuestas.</p>}
          <ul className="space-y-3">
            {pagActividad.visibles.map((e) => {
              const a = agentePorId[e.agente];
              return (
                <li key={e.id} className="flex gap-3">
                  <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: a?.color }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-text-primary">
                      <span className="font-semibold">{VERBO[e.estado] ?? e.estado}</span> · {e.titulo}
                    </p>
                    {e.error && <p className="text-xs text-red-300">{e.error}</p>}
                    <p className="text-xs text-text-secondary">{e.revisor ? `${e.revisor} · ` : ''}{hace(e.fecha)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
          {resumen && resumen.actividad.length > 0 && <Paginacion compacto pagina={pagActividad.pagina} totalPaginas={pagActividad.totalPaginas} total={pagActividad.total} onCambiar={pagActividad.setPagina} etiqueta="decisiones" />}
        </Panel>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-bold text-text-primary">Tripulación de agentes</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {AGENTES.map((a) => {
            const cifras = resumen?.porAgente[a.id];
            const tasa = cifras && cifras.propuestas ? Math.round((cifras.aprobadas / cifras.propuestas) * 100) : null;
            return (
              <div key={a.id} className="glass-card flex flex-col p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: `${a.color}22` }}>
                    <Bot className="h-5 w-5" style={{ color: legible(a.color) }} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-text-primary">{a.nombre}</p>
                    <p className="text-xs text-text-secondary">{a.rol}</p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-text-secondary">{a.descripcion}</p>
                <dl className="mt-3 space-y-1.5 text-xs">
                  <div className="flex gap-2"><dt className="w-16 shrink-0 font-bold text-cyan-400">Observa</dt><dd className="text-text-secondary">{a.observa}</dd></div>
                  <div className="flex gap-2"><dt className="w-16 shrink-0 font-bold text-purple-400">Razona</dt><dd className="text-text-secondary">{a.razona}</dd></div>
                  <div className="flex gap-2"><dt className="w-16 shrink-0 font-bold text-emerald-400">Actúa</dt><dd className="text-text-secondary">{a.actua}</dd></div>
                </dl>
                <p className="mt-auto border-t border-border-subtle pt-3 text-xs text-text-secondary">
                  {cifras ? `${cifras.propuestas} propuestas · ${tasa}% aprobadas` : 'Sin propuestas todavía'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <ConsumoClaude />
    </div>
  );
}
