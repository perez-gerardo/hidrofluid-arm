'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import {
  BarChart3,
  Bot,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  UserCog,
  Users,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import ThemeColorPicker from '@/components/settings/ThemeColorPicker';
import type { Rol } from '@/types/domain';

const navItems: { href: string; label: string; icon: typeof LayoutDashboard; roles: Rol[] }[] = [
  { href: '/dashboard',        label: 'Dashboard',           icon: LayoutDashboard, roles: ['ADMIN', 'GERENTE'] },
  { href: '/clientes',         label: 'Clientes (CRM)',       icon: Users,           roles: ['ADMIN', 'GERENTE'] },
  { href: '/cotizaciones',     label: 'Cotizaciones',         icon: FileText,        roles: ['ADMIN', 'GERENTE'] },
  { href: '/ordenes',          label: 'Órdenes de Trabajo',   icon: ClipboardList,   roles: ['ADMIN', 'GERENTE', 'TECNICO'] },
  { href: '/staff',            label: 'Personal / RRHH',      icon: UserCog,         roles: ['ADMIN', 'GERENTE'] },
  { href: '/agentes',          label: 'Agentes (IA)',          icon: Bot,             roles: ['ADMIN', 'GERENTE'] },
  { href: '/contenido',        label: 'Banco de Contenido',   icon: ImageIcon,       roles: ['ADMIN', 'GERENTE'] },
  { href: '/automatizaciones', label: 'Automatizaciones',     icon: Zap,             roles: ['ADMIN', 'GERENTE'] },
  { href: '/reportes',         label: 'Reportes',             icon: BarChart3,       roles: ['ADMIN', 'GERENTE'] },
];

export default function Sidebar() {
  const [open, setOpen] = useState(true);
  const pathname = usePathname();
  const { data: session } = useSession();
  const rol = (session?.user as { rol?: Rol })?.rol;

  const itemsVisibles = useMemo(
    () => (rol ? navItems.filter((item) => item.roles.includes(rol)) : navItems),
    [rol],
  );

  return (
    <aside
      className={cn(
        'relative flex shrink-0 flex-col border-r border-border-subtle bg-bg-sidebar transition-[width] duration-200 ease-out',
        open ? 'w-[248px]' : 'w-[64px]',
      )}
    >
      {/* Logo / header */}
      <div
        className={cn(
          'flex items-center border-b border-border-subtle',
          open ? 'h-[60px] justify-between px-4' : 'h-[60px] justify-center',
        )}
      >
        {open && (
          <Image
            src="/hidrofluid-logo-v2.png"
            alt="Hidrofluid"
            width={701}
            height={356}
            priority
            className="logo-adaptive h-8 w-auto max-w-[148px] object-contain"
          />
        )}
        <button
          onClick={() => setOpen(!open)}
          title={open ? 'Contraer menú' : 'Expandir menú'}
          className={cn(
            'flex items-center justify-center rounded-xl text-text-secondary transition-colors hover:bg-white/8 hover:text-text-primary',
            open ? 'h-8 w-8' : 'h-10 w-10',
          )}
        >
          {open ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
      </div>

      {/* Navegación */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden py-3">
        <div className={cn('space-y-0.5', open ? 'px-2' : 'px-1.5')}>
          {itemsVisibles.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <Link
                key={item.href}
                href={item.href}
                title={!open ? item.label : undefined}
                className={cn(
                  'flex items-center rounded-xl py-2.5 text-sm transition-all duration-150',
                  open ? 'gap-3 px-3' : 'justify-center px-0',
                  isActive
                    ? 'font-semibold'
                    : 'text-text-secondary hover:bg-white/5 hover:text-text-primary',
                )}
                style={
                  isActive
                    ? { backgroundColor: 'var(--accent-primary-bg)', color: 'var(--accent-primary)' }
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

      {/* Footer */}
      <div className={cn('space-y-1 border-t border-border-subtle', open ? 'p-3' : 'p-1.5')}>
        <ThemeColorPicker compact={!open} collapsible />

        <button
          onClick={() => signOut({ callbackUrl: '/login' })}
          title={!open ? 'Cerrar sesión' : undefined}
          className={cn(
            'flex w-full items-center rounded-xl py-2.5 text-sm text-text-secondary transition-colors hover:bg-red-500/10 hover:text-red-400',
            open ? 'gap-3 px-3' : 'justify-center px-0',
          )}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {open && <span>Cerrar sesión</span>}
        </button>
      </div>
    </aside>
  );
}
