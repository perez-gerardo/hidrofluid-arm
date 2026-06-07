'use client';

import { useState } from 'react';
import { CheckCircle2, MessageSquare, Plus, Zap } from 'lucide-react';

type Paso = { id: string; tipo: string; descripcion: string };

export default function AutomationsView() {
  const [pasos, setPasos] = useState<Paso[]>([
    { id: 'trigger', tipo: 'Trigger', descripcion: 'OT completada' },
    { id: 'accion', tipo: 'Accion', descripcion: 'Preparar mensaje al cliente' },
  ]);
  const [mensaje, setMensaje] = useState('n8n se conectara despues mediante webhooks; por ahora este flujo es visual/local.');

  const addFlow = () => {
    setPasos([
      { id: crypto.randomUUID(), tipo: 'Trigger', descripcion: 'Contenido aprobado' },
      { id: crypto.randomUUID(), tipo: 'Accion', descripcion: 'Enviar a n8n para publicacion' },
    ]);
    setMensaje('Nuevo flujo local creado para publicacion de contenido.');
  };

  const addStep = () => {
    setPasos((actuales) => [...actuales, { id: crypto.randomUUID(), tipo: 'Paso', descripcion: 'Revision humana antes de ejecutar' }]);
    setMensaje('Paso agregado al flujo local.');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Automatizaciones</h1>
          <p className="text-text-secondary mt-1">Disena flujos que luego se ejecutaran en n8n.</p>
        </div>
        <button onClick={addFlow} className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold">
          <Plus className="w-4 h-4" />
          Nuevo Flujo
        </button>
      </div>

      <p className="rounded-xl border border-brand-blue/20 bg-brand-blue/10 p-3 text-sm text-brand-blue">{mensaje}</p>

      <div className="glass-card p-12 flex flex-col items-center justify-center text-text-secondary">
        <Zap className="w-12 h-12 mb-4 opacity-30" />
        <p className="text-sm">Flujo preparado localmente</p>
        <p className="text-xs mt-1">Cuando n8n este listo, estos pasos se mapearan a webhooks reales.</p>
      </div>

      <div className="glass-card p-8 border-dashed border-slate-800">
        <div className="flex flex-col items-center justify-center space-y-6 py-8">
          {pasos.map((paso, index) => (
            <div key={paso.id} className="flex flex-col items-center">
              <div className="p-4 rounded-2xl bg-white/5 border border-border-subtle flex flex-col items-center text-center min-w-[220px]">
                <div className="w-10 h-10 rounded-full bg-brand-blue flex items-center justify-center mb-3">
                  {paso.tipo === 'Accion' ? <MessageSquare className="w-5 h-5 text-white" /> : <CheckCircle2 className="w-5 h-5 text-white" />}
                </div>
                <p className="text-sm font-bold text-text-primary">{paso.tipo}</p>
                <p className="text-[10px] text-text-secondary mt-1">{paso.descripcion}</p>
              </div>
              {index < pasos.length - 1 && <div className="h-10 w-[2px] bg-gradient-to-b from-brand-blue to-brand-neon" />}
            </div>
          ))}
          <button onClick={addStep} className="mt-4 text-text-secondary hover:text-brand-blue text-sm font-medium flex items-center gap-2 transition-colors">
            <Plus className="w-4 h-4" />
            Anadir paso al flujo
          </button>
        </div>
      </div>
    </div>
  );
}
