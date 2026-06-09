'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  BarChart3,
  ClipboardList,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Sparkles,
  Target,
  UserCog,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import ThemeColorPicker from '@/components/settings/ThemeColorPicker';

const navItems = [
  { href: '/dashboard',      label: 'Dashboard',          icon: LayoutDashboard },
  { href: '/clientes',       label: 'Clientes (CRM)',      icon: Users },
  { href: '/ordenes',        label: 'Órdenes de Trabajo',  icon: ClipboardList },
  { href: '/staff',          label: 'Personal / RRHH',     icon: UserCog },
  { href: '/ia',             label: 'Generador IA',        icon: Sparkles, accent: true },
  { href: '/contenido',      label: 'Banco de Contenido',  icon: ImageIcon },
  { href: '/leads',          label: 'Prospección',         icon: Target },
  { href: '/automatizaciones', label: 'Automatizaciones',  icon: Zap },
  { href: '/reportes',       label: 'Reportes',            icon: BarChart3 },
];

export default function Sidebar() {
  const [open, setOpen] = useState(true);
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        'flex shrink-0 flex-col border-r border-border-subtle bg-bg-sidebar transition-[width] duration-200 ease-out',
        open ? 'w-[248px]' : 'w-[72px]',
      )}
    >
      {/* Logo */}
      <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-4 py-4">
        {open ? (
          <div className="flex items-center gap-2 overflow-hidden rounded-xl bg-white px-3 py-2 shadow-sm">
            <img
              src="/hidrofluid-logo-v2.png?v=20260606"
              alt="Hidrofluid Service SAC"
              className="h-8 w-auto max-w-[140px] object-contain"
            />
          </div>
        ) : (
          <img
            src="/hidrofluid-mark.png"
            alt="H"
            className="h-9 w-9 rounded-xl object-contain shadow-sm"
          />
        )}
        <button
          onClick={() => setOpen(!open)}
          className="shrink-0 rounded-lg p-1.5 text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Navegación */}
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        <div className="space-y-0.5">
          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                title={open ? undefined : item.label}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-150',
                  isActive
                    ? 'font-semibold'
                    : 'text-text-secondary hover:text-text-primary',
                  !isActive && 'hover:bg-white/5',
                  item.accent && !isActive && 'text-text-secondary',
                )}
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--accent-primary-bg)',
                        color: 'var(--accent-primary)',
                      }
                    : undefined
                }
              >
                <item.icon
                  className="h-[18px] w-[18px] shrink-0"
                  style={isActive ? { color: 'var(--accent-primary)' } : undefined}
                />
                {open && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Footer con color picker + cerrar sesión */}
      <div className="border-t border-border-subtle p-3 space-y-3">
        {/* Selector de tema */}
        <div className={cn('rounded-xl p-2', !open && 'flex flex-col items-center gap-2')}>
          <ThemeColorPicker compact={!open} />
        </div>

        {/* Cerrar sesión */}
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
