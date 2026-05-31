'use client';

import { Search, Bell } from 'lucide-react';
import { useSession } from 'next-auth/react';

export default function Header() {
  const { data: session } = useSession();
  const nombre = session?.user?.name ?? 'Usuario';
  const inicial = nombre.charAt(0).toUpperCase();
  const rol = (session?.user as { rol?: string })?.rol ?? '—';

  const rolLabel: Record<string, string> = {
    ADMIN: 'Administrador',
    GERENTE: 'Gerente',
    TECNICO: 'Técnico',
  };

  return (
    <header className="h-20 border-b border-border-subtle flex items-center justify-between px-8 bg-bg-main/30 backdrop-blur-md sticky top-0 z-40">
      <div className="flex items-center gap-4 flex-1">
        <div className="relative max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
          <input
            type="text"
            placeholder="Buscar clientes, órdenes, técnicos..."
            className="w-full bg-white/5 border border-border-subtle rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-brand-blue/50 transition-colors"
          />
        </div>
      </div>

      <div className="flex items-center gap-6">
        <button className="relative p-2 text-text-secondary hover:text-text-primary transition-colors">
          <Bell className="w-5 h-5" />
          <span className="absolute top-2 right-2 w-2 h-2 bg-brand-neon rounded-full neon-glow-green" />
        </button>

        <div className="h-8 w-[1px] bg-border-subtle" />

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-text-primary">{nombre}</p>
            <p className="text-xs text-text-secondary">{rolLabel[rol] ?? rol}</p>
          </div>
          <div className="w-10 h-10 rounded-full border-2 border-brand-blue flex items-center justify-center bg-brand-blue/10">
            <span className="text-brand-blue font-bold text-sm">{inicial}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
