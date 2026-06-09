'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  UserCog,
  Sparkles,
  Target,
  Zap,
  BarChart3,
  Menu,
  X,
  LogOut,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/clientes', label: 'Clientes (CRM)', icon: Users },
  { href: '/ordenes', label: 'Órdenes de Trabajo', icon: ClipboardList },
  { href: '/staff', label: 'Personal / RRHH', icon: UserCog },
  { href: '/ia', label: 'Generador IA', icon: Sparkles, accent: true },
  { href: '/leads', label: 'Prospección', icon: Target },
  { href: '/automatizaciones', label: 'Automatizaciones', icon: Zap },
  { href: '/reportes', label: 'Reportes', icon: BarChart3 },
];

export default function Sidebar() {
  const [open, setOpen] = useState(true);
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        'flex shrink-0 flex-col border-r border-border-subtle bg-bg-sidebar transition-[width] duration-150 ease-out',
        open ? 'w-[248px]' : 'w-[76px]'
      )}
    >
      <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-5 py-5">
        {open ? (
          <div className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 shadow-sm">
            <img
              src="/hidrofluid-logo-v2.png?v=20260606"
              alt="Hidrofluid Service SAC"
              className="h-8 w-auto max-w-[150px] object-contain"
            />
          </div>
        ) : (
          <img
            src="/hidrofluid-mark.png"
            alt="Hidrofluid Service SAC"
            className="h-9 w-9 rounded-lg object-contain shadow-sm"
          />
        )}
        <button
          onClick={() => setOpen(!open)}
          className="shrink-0 rounded-lg p-1.5 text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={open ? undefined : item.label}
              style={{ borderLeft: isActive ? '2px solid var(--color-brand-copper)' : '2px solid transparent' }}
              className={cn(
                'flex items-center gap-3 rounded-r-lg py-2.5 pl-[10px] pr-3 text-sm transition-colors',
                isActive
                  ? 'bg-brand-copper/10 font-semibold text-brand-copper'
                  : 'text-text-secondary hover:bg-white/5 hover:text-text-primary',
                item.accent && !isActive && 'text-brand-verdigris'
              )}
            >
              <item.icon className="h-[18px] w-[18px] shrink-0" />
              {open && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border-subtle p-3">
        <button
          onClick={() => signOut({ callbackUrl: '/login' })}
          title={open ? undefined : 'Cerrar sesión'}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-text-secondary transition-colors hover:bg-red-500/10 hover:text-red-400"
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {open && <span>Cerrar sesión</span>}
        </button>
      </div>
    </aside>
  );
}
