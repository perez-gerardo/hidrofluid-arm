import { Search, Filter, Plus, Mail, FileText, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Cliente } from '@/types/domain';

const clientes: Cliente[] = [];

const statusLabel: Record<string, string> = {
  EMPRESA: 'Empresa',
  PERSONA_NATURAL: 'Persona Natural',
};

export default function CRMView() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Gestión de Clientes</h1>
          <p className="text-text-secondary mt-1">Administra los clientes corporativos.</p>
        </div>
        <button className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold">
          <Plus className="w-4 h-4" />
          Nuevo Cliente
        </button>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="p-4 border-b border-border-subtle flex items-center justify-between bg-white/5">
          <div className="flex items-center gap-4 flex-1">
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
              <input
                type="text"
                placeholder="Buscar cliente..."
                className="w-full bg-bg-main border border-border-subtle rounded-lg py-1.5 pl-10 pr-4 text-sm focus:outline-none focus:border-brand-blue/50"
              />
            </div>
            <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border-subtle text-sm text-text-secondary hover:bg-white/5">
              <Filter className="w-4 h-4" />
              Filtros
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/5">
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Cliente</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Tipo</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Teléfono</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {clientes.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-16 text-center text-text-secondary text-sm">
                    Sin clientes registrados
                  </td>
                </tr>
              ) : (
                clientes.map((cliente) => (
                  <tr key={cliente.id} className="hover:bg-white/5 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-brand-blue/10 flex items-center justify-center text-brand-blue font-bold">
                          {cliente.nombre.charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-text-primary">{cliente.nombre}</p>
                          <p className="text-xs text-text-secondary">{cliente.email ?? '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        'px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider',
                        cliente.tipoCliente === 'EMPRESA' ? 'bg-brand-blue/10 text-brand-blue' : 'bg-purple-500/10 text-purple-400'
                      )}>
                        {statusLabel[cliente.tipoCliente]}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-text-secondary">{cliente.telefono}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button className="p-2 hover:bg-brand-blue/10 rounded-lg text-brand-blue transition-colors">
                          <Mail className="w-4 h-4" />
                        </button>
                        <button className="p-2 hover:bg-brand-neon/10 rounded-lg text-brand-neon transition-colors">
                          <FileText className="w-4 h-4" />
                        </button>
                        <button className="p-2 hover:bg-white/10 rounded-lg text-text-secondary transition-colors">
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
