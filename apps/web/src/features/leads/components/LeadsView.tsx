import { Target, Plus } from 'lucide-react';

export default function LeadsView() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Prospección de Leads</h1>
          <p className="text-text-secondary mt-1">Identifica y contacta nuevas oportunidades de negocio.</p>
        </div>
        <button className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold">
          <Plus className="w-4 h-4" />
          Añadir Empresa
        </button>
      </div>

      <div className="glass-card p-16 flex flex-col items-center justify-center text-text-secondary">
        <Target className="w-12 h-12 mb-4 opacity-30" />
        <p className="text-sm">Sin leads registrados</p>
        <p className="text-xs mt-1">Agrega empresas para hacer seguimiento comercial</p>
      </div>
    </div>
  );
}
