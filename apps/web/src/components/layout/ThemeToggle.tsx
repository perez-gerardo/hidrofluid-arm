'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useThemeMode } from '@/components/providers/ThemeProvider';

type ModeOption = { mode: 'dark' | 'light' | 'system'; label: string; icon: typeof Moon };

const options: ModeOption[] = [
  { mode: 'dark',   label: 'Oscuro',  icon: Moon    },
  { mode: 'light',  label: 'Claro',   icon: Sun     },
  { mode: 'system', label: 'Sistema', icon: Monitor },
];

export default function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { mode, setMode, mounted } = useThemeMode();

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-border-subtle p-1 backdrop-blur',
        compact ? 'gap-0.5' : 'gap-1',
      )}
      style={{ backgroundColor: 'var(--theme-input-bg)' }}
      aria-label="Modo de apariencia"
    >
      {options.map((option) => {
        const Icon = option.icon;
        const active = mounted && mode === option.mode;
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
                ? 'shadow-sm'
                : 'text-text-secondary hover:bg-white/10 hover:text-text-primary',
            )}
            style={
              active
                ? { backgroundColor: 'var(--accent-primary)', color: 'var(--accent-on)', boxShadow: '0 0 14px var(--accent-primary-glow)' }
                : undefined
            }
          >
            <Icon className="h-4 w-4" />
            {!compact && <span className="text-xs font-bold">{option.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
