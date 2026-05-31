'use client';

import { useState } from 'react';
import { Plus, List, LayoutGrid, MapPin, Clock, CheckCircle2, AlertCircle, MoreVertical } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { OrdenTrabajo, EstadoOT } from '@/types/domain';

const ordenes: OrdenTrabajo[] = [];

const estadoConfig: Record<EstadoOT, { label: string; icon: React.ElementType; color: string }> = {
  COMPLETADA: { label: 'Completada', icon: CheckCircle2, color: 'text-brand-neon' },
  EN_PROCESO: { label: 'En Proceso', icon: Clock, color: 'text-blue-400' },
  PENDIENTE: { label: 'Pendiente', icon: AlertCircle, color: 'text-orange-400' },
  CANCELADA: { label: 'Cancelada', icon: AlertCircle, color: 'text-red-400' },
};

export default function WorkOrdersView() {
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Órdenes de Trabajo</h1>
          <p className="text-text-secondary mt-1">Gestiona los servicios técnicos en campo.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-white/5 p-1 rounded-xl border border-border-subtle flex">
            <button
              onClick={() => setViewMode('list')}
              className={cn('p-2 rounded-lg transition-all', viewMode === 'list' ? 'bg-brand-blue text-bg-main' : 'text-text-secondary hover:text-text-primary')}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              className={cn('p-2 rounded-lg transition-all', viewMode === 'kanban' ? 'bg-brand-blue text-bg-main' : 'text-text-secondary hover:text-text-primary')}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
          <button className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold">
            <Plus className="w-4 h-4" />
            Nueva Orden
          </button>
        </div>
      </div>

      {viewMode === 'list' ? (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white/5">
                  <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Nro / Cliente</th>
                  <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Problema</th>
                  <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Estado</th>
                  <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Prioridad</th>
                  <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Fecha</th>
                  <th className="px-6 py-4" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {ordenes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center text-text-secondary text-sm">
                      Sin órdenes de trabajo
                    </td>
                  </tr>
                ) : (
                  ordenes.map((orden) => {
                    const cfg = estadoConfig[orden.estado];
                    const Icon = cfg.icon;
                    return (
                      <tr key={orden.id} className="hover:bg-white/5 transition-colors group">
                        <td className="px-6 py-4">
                          <p className="text-xs font-bold text-brand-blue uppercase tracking-tighter">{orden.numero}</p>
                          <p className="text-sm font-semibold text-text-primary">{orden.cliente?.nombre ?? orden.clienteId}</p>
                        </td>
                        <td className="px-6 py-4 text-sm text-text-secondary">{orden.problemaReportado}</td>
                        <td className="px-6 py-4">
                          <div className={cn('flex items-center gap-2 text-xs font-bold uppercase tracking-wider', cfg.color)}>
                            <Icon className="w-4 h-4" />
                            {cfg.label}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-text-secondary">{orden.prioridad}</td>
                        <td className="px-6 py-4 text-sm text-text-secondary">{new Date(orden.fechaInicio).toLocaleDateString('es-PE')}</td>
                        <td className="px-6 py-4 text-right">
                          <button className="p-2 hover:bg-white/10 rounded-lg text-text-secondary transition-colors">
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(['PENDIENTE', 'EN_PROCESO', 'COMPLETADA'] as EstadoOT[]).map((status) => {
            const cfg = estadoConfig[status];
            const filtered = ordenes.filter((o) => o.estado === status);
            return (
              <div key={status} className="space-y-4">
                <div className="flex items-center justify-between px-2">
                  <h3 className="text-sm font-bold text-text-secondary uppercase tracking-widest flex items-center gap-2">
                    <div className={cn('w-2 h-2 rounded-full', cfg.color.replace('text-', 'bg-'))} />
                    {cfg.label}
                  </h3>
                  <span className="text-xs font-bold text-text-secondary bg-white/5 px-2 py-0.5 rounded-full">{filtered.length}</span>
                </div>
                {filtered.length === 0 ? (
                  <div className="glass-card p-6 text-center text-text-secondary text-xs">Vacío</div>
                ) : (
                  filtered.map((orden) => (
                    <div key={orden.id} className="glass-card p-4 hover:border-brand-blue/30 transition-all cursor-pointer">
                      <span className="text-[10px] font-bold text-brand-blue uppercase">{orden.numero}</span>
                      <h4 className="text-sm font-bold text-text-primary mt-1">{orden.cliente?.nombre ?? orden.clienteId}</h4>
                      <p className="text-xs text-text-secondary mt-1">{orden.problemaReportado}</p>
                      <div className="flex items-center justify-between pt-4 border-t border-border-subtle mt-4">
                        <span className="text-[10px] text-text-secondary font-medium">{orden.prioridad}</span>
                        <span className="text-[10px] text-text-secondary font-bold uppercase">{new Date(orden.fechaInicio).toLocaleDateString('es-PE')}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
