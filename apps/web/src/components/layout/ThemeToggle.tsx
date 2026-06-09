'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ThemeMode, useThemeMode } from '@/components/providers/ThemeProvider';

const options: Array<{ mode: ThemeMode; label: string; icon: typeof Moon }> = [
  { mode: 'dark', label: 'Oscuro', icon: Moon },
  { mode: 'light', label: 'Claro', icon: Sun },
  { mode: 'system', label: 'Sistema', icon: Monitor },
];

export default function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { mode, setMode } = useThemeMode();

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-border-subtle bg-bg-card/80 p-1 backdrop-blur',
        compact ? 'gap-0.5' : 'gap-1'
      )}
      aria-label="Modo de apariencia"
    >
      {options.map((option) => {
        const Icon = option.icon;
        const active = mode === option.mode;
        return (
          <button
            key={option.mode}
            type="button"
            title={option.label}
            aria-label={`Modo ${option.label}`}
            aria-pressed={active}
            onClick={() => setMode(option.mode)}
            className={cn(
              'flex items-center justify-center rounded-lg transition-all',
              compact ? 'h-8 w-8' : 'h-9 gap-2 px-3',
              active
                ? 'bg-brand-copper text-bg-main shadow-[0_0_18px_rgba(191,106,61,0.3)]'
                : 'text-text-secondary hover:bg-white/10 hover:text-text-primary'
            )}
          >
            <Icon className="h-4 w-4" />
            {!compact && <span className="text-xs font-bold">{option.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
