'use client';

import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Facebook,
  FileText,
  Loader2,
  MessageSquare,
  Settings,
  Users,
  Webhook,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { cachedGet } from '@/lib/api';

interface Flujo {
  id: string;
  titulo: string;
  descripcion: string;
  categoria: 'n8n' | 'meta' | 'interno';
  activo: boolean;
  configurado: boolean;
  evento: string;
}

interface EstadoAutomatizaciones {
  webhookSecretConfigurado: boolean;
  flujos: Flujo[];
}

const ICONO_FLUJO: Record<string, typeof Zap> = {
  cliente_creado: Users,
  ot_completada: MessageSquare,
  meta_publicacion: Facebook,
  cotizacion_a_ot: FileText,
};

const CATEGORIA_CONFIG = {
  n8n: { label: 'n8n Webhook', color: 'text-orange-400', badge: 'bg-orange-400/10 text-orange-400 border-orange-400/20' },
  meta: { label: 'Meta Graph API', color: 'text-blue-400', badge: 'bg-blue-400/10 text-blue-400 border-blue-400/20' },
  interno: { label: 'Interno', color: 'text-cyan-400', badge: 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20' },
};

const ACCION_FLUJO: Record<string, { href: string; label: string }> = {
  cliente_creado: { href: '/clientes', label: 'Ver Clientes' },
  ot_completada: { href: '/ordenes', label: 'Ver OTs' },
  meta_publicacion: { href: '/contenido', label: 'Banco de Contenido' },
  cotizacion_a_ot: { href: '/cotizaciones', label: 'Ver Cotizaciones' },
};

function FlujoCard({ flujo }: { flujo: Flujo }) {
  const Icono = ICONO_FLUJO[flujo.id] ?? Webhook;
  const cat = CATEGORIA_CONFIG[flujo.categoria];
  const accion = ACCION_FLUJO[flujo.id];

  return (
    <div className={`glass-card flex flex-col gap-4 p-5 ${!flujo.activo ? 'opacity-70' : ''}`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: 'var(--accent-primary-bg)' }}
        >
          <Icono className="h-5 w-5" style={{ color: 'var(--accent-primary)' }} />
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${cat.badge}`}>
            {cat.label}
          </span>
          {flujo.activo ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-green-500/20 bg-green-500/10 px-2 py-0.5 text-[10px] font-semibold text-green-400">
              <CheckCircle2 className="h-3 w-3" />
              Activo
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
              <AlertCircle className="h-3 w-3" />
              Sin configurar
            </span>
          )}
        </div>
      </div>

      {/* Contenido */}
      <div className="flex-1">
        <h3 className="font-semibold text-text-primary">{flujo.titulo}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{flujo.descripcion}</p>
      </div>

      {/* Evento */}
      <div className="rounded-lg border border-border-subtle bg-black/20 px-3 py-2">
        <p className="font-mono text-xs text-text-secondary">
          <span className="text-text-secondary/60">evento: </span>
          <span className="text-accent">{flujo.evento}</span>
        </p>
      </div>

      {/* Acción */}
      {accion && (
        <Link
          href={accion.href}
          className="flex w-full items-center justify-between rounded-xl border border-border-subtle px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary"
        >
          <span>{accion.label}</span>
          <ChevronRight className="h-4 w-4" />
        </Link>
      )}

      {/* Alerta si n8n no configurado */}
      {flujo.categoria === 'n8n' && !flujo.activo && (
        <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-3 text-xs text-orange-300">
          Configura <code className="rounded bg-orange-500/10 px-1 font-mono">N8N_WEBHOOK_{flujo.id.toUpperCase()}</code> en el archivo <code className="font-mono">.env</code> del backend.
        </div>
      )}
    </div>
  );
}

export default function AutomationsView() {
  const [estado, setEstado] = useState<EstadoAutomatizaciones | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    cachedGet<EstadoAutomatizaciones>('/api/v1/automatizaciones/estado', { ttlMs: 10_000 })
      .then(({ data }) => setEstado(data))
      .catch(() => setEstado(null))
      .finally(() => setLoading(false));
  }, []);

  const activos = estado?.flujos?.filter((f) => f.activo).length ?? 0;
  const total = estado?.flujos?.length ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">Automatizaciones</h1>
          <p className="mt-1 text-text-secondary">
            Flujos que conectan eventos del sistema con notificaciones, publicaciones y acciones automáticas.
          </p>
        </div>
        {!loading && estado && (
          <div className="shrink-0 rounded-2xl border border-border-subtle bg-bg-card px-5 py-3 text-center">
            <p className="text-2xl font-bold text-text-primary">{activos}<span className="text-text-secondary text-lg">/{total}</span></p>
            <p className="text-xs text-text-secondary mt-0.5">activos</p>
          </div>
        )}
      </div>

      {/* Banner de estado general */}
      {!loading && estado && (
        <div className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
          activos === total
            ? 'border-green-500/20 bg-green-500/5 text-green-300'
            : activos > 0
              ? 'border-orange-500/20 bg-orange-500/5 text-orange-300'
              : 'border-border-subtle bg-white/5 text-text-secondary'
        }`}>
          {activos === total ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <div>
            {activos === total
              ? 'Todos los flujos están activos. El sistema procesa eventos automáticamente.'
              : activos > 0
                ? `${activos} de ${total} flujos activos. Los flujos de n8n requieren configurar la URL del webhook en el archivo .env del backend.`
                : 'Los flujos internos y de Meta están activos. Solo faltan configurar los webhooks de n8n.'}
            {!estado.webhookSecretConfigurado && (
              <span className="block mt-1 font-semibold">
                ⚠ Configura también <code className="font-mono text-xs bg-orange-500/10 px-1 rounded">AUTOMATION_WEBHOOK_SECRET</code> para proteger los webhooks.
              </span>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div className="glass-card p-16 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-accent" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {estado?.flujos?.map((flujo) => (
            <FlujoCard key={flujo.id} flujo={flujo} />
          ))}
        </div>
      )}

      {/* Sección de configuración */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="h-4 w-4 text-text-secondary" />
          <h2 className="font-semibold text-text-primary">Cómo configurar n8n</h2>
        </div>
        <ol className="space-y-3 text-sm text-text-secondary">
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border-subtle text-[10px] font-bold text-text-secondary">1</span>
            <span>Instala n8n en tu servidor (<code className="rounded bg-white/5 px-1 font-mono text-xs">npm install -g n8n</code>) o usa n8n Cloud.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border-subtle text-[10px] font-bold text-text-secondary">2</span>
            <span>Crea dos flujos en n8n con trigger <strong className="text-text-primary">Webhook</strong>: uno para <code className="font-mono text-xs bg-white/5 px-1 rounded">cliente-creado</code> y otro para <code className="font-mono text-xs bg-white/5 px-1 rounded">ot-completada</code>.</span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border-subtle text-[10px] font-bold text-text-secondary">3</span>
            <span>Copia las URLs de webhook de n8n y pégalas en <code className="font-mono text-xs bg-white/5 px-1 rounded">apps/api/.env</code>:</span>
          </li>
        </ol>
        <pre className="rounded-xl border border-border-subtle bg-black/30 p-4 font-mono text-xs text-text-secondary overflow-x-auto">
{`N8N_WEBHOOK_CLIENTE_CREADO="https://n8n.tuservidor.com/webhook/cliente-creado"
N8N_WEBHOOK_OT_COMPLETADA="https://n8n.tuservidor.com/webhook/ot-completada"
AUTOMATION_WEBHOOK_SECRET="tu_secreto_seguro"`}
        </pre>
        <div className="flex items-start gap-3 rounded-xl border border-border-subtle bg-white/5 p-4 text-sm">
          <ClipboardList className="h-4 w-4 shrink-0 mt-0.5 text-text-secondary" />
          <div>
            <p className="font-medium text-text-primary">El sistema ya envía los datos automáticamente</p>
            <p className="mt-0.5 text-text-secondary">Solo necesitas configurar las URLs — el backend emite los eventos y llama a n8n sin ningún cambio de código adicional.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
