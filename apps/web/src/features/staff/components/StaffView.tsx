import { Plus, Camera, Briefcase, Award, ChevronRight, Upload, Users } from 'lucide-react';
import type { User } from '@/types/domain';

const tecnicos: User[] = [];

export default function StaffView() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Personal Técnico</h1>
          <p className="text-text-secondary mt-1">Gestiona tu equipo de especialistas.</p>
        </div>
        <button className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold">
          <Plus className="w-4 h-4" />
          Nuevo Técnico
        </button>
      </div>

      {tecnicos.length === 0 ? (
        <div className="glass-card p-16 flex flex-col items-center justify-center text-text-secondary">
          <Users className="w-12 h-12 mb-4 opacity-30" />
          <p className="text-sm">Sin técnicos registrados</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tecnicos.map((tec) => (
            <div key={tec.id} className="glass-card overflow-hidden group">
              <div className="h-24 bg-gradient-to-r from-brand-blue/20 to-brand-neon/20 relative">
                <div className="absolute -bottom-10 left-6">
                  <div className="w-20 h-20 rounded-2xl border-4 border-bg-card bg-brand-blue/10 flex items-center justify-center shadow-xl">
                    <span className="text-2xl font-bold text-brand-blue">{tec.nombre.charAt(0)}</span>
                  </div>
                </div>
              </div>
              <div className="pt-12 p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-text-primary">{tec.nombre} {tec.apellido}</h3>
                    <p className="text-sm text-brand-blue font-medium">{tec.rol}</p>
                  </div>
                  <div className="bg-white/5 p-2 rounded-lg text-text-secondary group-hover:text-brand-neon transition-colors">
                    <Award className="w-5 h-5" />
                  </div>
                </div>
                <div className="space-y-3">
                  <button className="w-full flex items-center justify-between p-3 rounded-xl bg-white/5 border border-border-subtle hover:bg-white/10 transition-all group/btn">
                    <div className="flex items-center gap-3">
                      <Camera className="w-4 h-4 text-text-secondary group-hover/btn:text-brand-blue" />
                      <span className="text-sm font-medium text-text-secondary">Subir fotos de trabajo</span>
                    </div>
                    <Upload className="w-4 h-4 text-text-secondary group-hover/btn:text-brand-blue" />
                  </button>
                  <button className="w-full flex items-center justify-between p-3 rounded-xl bg-white/5 border border-border-subtle hover:bg-white/10 transition-all group/btn">
                    <div className="flex items-center gap-3">
                      <Briefcase className="w-4 h-4 text-text-secondary group-hover/btn:text-brand-blue" />
                      <span className="text-sm font-medium text-text-secondary">Ver historial de OTs</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-text-secondary group-hover/btn:text-brand-blue" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
