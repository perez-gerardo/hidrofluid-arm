'use client';

import { GitBranch, Webhook, Zap } from 'lucide-react';

const FLUJOS_PLANIFICADOS = [
  {
    icon: Zap,
    titulo: 'OT completada → notificación al cliente',
    descripcion: 'Cuando una orden pasa a COMPLETADA, n8n envía un mensaje WhatsApp y un email al contacto del cliente.',
    estado: 'Diseñado — pendiente integración n8n',
  },
  {
    icon: Webhook,
    titulo: 'Cotización aprobada → crear OT automática',
    descripcion: 'Al aprobar una cotización, se genera la orden de trabajo con el técnico disponible asignado.',
    estado: 'Pendiente — Fase 2',
  },
  {
    icon: GitBranch,
    titulo: 'Publicación aprobada → Meta Graph API',
    descripcion: 'El contenido generado por IA y aprobado se publica automáticamente en Facebook/Instagram vía n8n.',
    estado: 'Pendiente — Fase 2',
  },
];

export default function AutomationsView() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-text-primary">Automatizaciones</h1>
        <p className="mt-1 text-text-secondary">Flujos programados para conectar con n8n y la Meta Graph API.</p>
      </div>

      <div className="glass-card border-brand-copper/20 bg-brand-copper/5 p-4 text-sm text-brand-copper">
        Este módulo se activará en la Fase 2 del proyecto. Los flujos están diseñados y listos para ser
        mapeados a webhooks de n8n una vez configurado el servidor de automatización.
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {FLUJOS_PLANIFICADOS.map((flujo) => (
          <div key={flujo.titulo} className="glass-card flex flex-col gap-4 p-6 opacity-70">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-copper/10 text-brand-copper">
              <flujo.icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-text-primary">{flujo.titulo}</h3>
              <p className="mt-1 text-sm leading-relaxed text-text-secondary">{flujo.descripcion}</p>
            </div>
            <span className="mt-auto rounded-lg border border-border-subtle bg-white/5 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
              {flujo.estado}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
