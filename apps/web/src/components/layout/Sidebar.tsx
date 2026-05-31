'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  UserCog,
  Image as ImageIcon,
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
  { href: '/contenido', label: 'Banco de Contenido', icon: ImageIcon },
  { href: '/ia', label: 'Generador IA', icon: Sparkles, accent: true },
  { href: '/leads', label: 'Prospección', icon: Target },
  { href: '/automatizaciones', label: 'Automatizaciones', icon: Zap },
  { href: '/reportes', label: 'Reportes', icon: BarChart3 },
];

export default function Sidebar() {
  const [open, setOpen] = useState(true);
  const pathname = usePathname();

  return (
    <motion.aside
      initial={false}
      animate={{ width: open ? 280 : 80 }}
      className="bg-bg-sidebar border-r border-border-subtle flex flex-col z-50 backdrop-blur-xl shrink-0"
    >
      <div className="p-6 flex items-center justify-between">
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-brand-blue flex items-center justify-center neon-glow-blue">
              <Zap className="w-5 h-5 text-bg-main" />
            </div>
            <span className="font-bold text-lg tracking-tight text-text-primary">HIDROFLUID</span>
          </motion.div>
        )}
        <button
          onClick={() => setOpen(!open)}
          className="p-2 hover:bg-white/5 rounded-lg transition-colors text-text-secondary"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group relative',
                isActive
                  ? 'bg-brand-blue/10 text-brand-blue'
                  : 'text-text-secondary hover:bg-white/5 hover:text-text-primary',
                item.accent && !isActive && 'text-brand-neon hover:text-brand-neon'
              )}
            >
              <item.icon
                className={cn(
                  'w-5 h-5 shrink-0',
                  isActive ? 'text-brand-blue' : 'text-text-secondary group-hover:text-text-primary',
                  item.accent && !isActive && 'text-brand-neon'
                )}
              />
              {open && <span className="font-medium text-sm">{item.label}</span>}
              {isActive && (
                <motion.div
                  layoutId="active-pill"
                  className="absolute left-0 w-1 h-6 bg-brand-blue rounded-r-full"
                />
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-border-subtle">
        <button
          onClick={() => signOut({ callbackUrl: '/login' })}
          className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-text-secondary hover:bg-red-500/10 hover:text-red-400 transition-all"
        >
          <LogOut className="w-5 h-5" />
          {open && <span className="font-medium text-sm">Cerrar Sesión</span>}
        </button>
      </div>
    </motion.aside>
  );
}
