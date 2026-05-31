import { Zap, Plus, MessageSquare } from 'lucide-react';

export default function AutomationsView() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Automatizaciones</h1>
          <p className="text-text-secondary mt-1">Configura flujos de trabajo inteligentes para ahorrar tiempo.</p>
        </div>
        <button className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold">
          <Plus className="w-4 h-4" />
          Nuevo Flujo
        </button>
      </div>

      <div className="glass-card p-12 flex flex-col items-center justify-center text-text-secondary">
        <Zap className="w-12 h-12 mb-4 opacity-30" />
        <p className="text-sm">Sin automatizaciones configuradas</p>
        <p className="text-xs mt-1">Los flujos de n8n aparecerán aquí</p>
      </div>

      <div className="glass-card p-8 border-dashed border-slate-800">
        <div className="flex flex-col items-center justify-center space-y-8 py-12">
          <div className="p-4 rounded-2xl bg-brand-blue/10 border border-brand-blue/20 flex flex-col items-center text-center max-w-[200px]">
            <div className="w-10 h-10 rounded-full bg-brand-blue flex items-center justify-center mb-3">
              <Plus className="w-5 h-5 text-white" />
            </div>
            <p className="text-sm font-bold text-text-primary">Trigger</p>
            <p className="text-[10px] text-text-secondary mt-1">OT Completada</p>
          </div>
          <div className="h-12 w-[2px] bg-gradient-to-b from-brand-blue to-brand-neon" />
          <div className="p-4 rounded-2xl bg-brand-neon/10 border border-brand-neon/20 flex flex-col items-center text-center max-w-[200px]">
            <div className="w-10 h-10 rounded-full bg-brand-neon flex items-center justify-center mb-3">
              <MessageSquare className="w-5 h-5 text-bg-main" />
            </div>
            <p className="text-sm font-bold text-text-primary">Acción</p>
            <p className="text-[10px] text-text-secondary mt-1">Email al Cliente</p>
          </div>
          <button className="mt-8 text-text-secondary hover:text-brand-blue text-sm font-medium flex items-center gap-2 transition-colors">
            <Plus className="w-4 h-4" />
            Añadir paso al flujo
          </button>
        </div>
      </div>
    </div>
  );
}
