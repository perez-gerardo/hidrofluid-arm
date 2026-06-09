'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme } from '@/components/providers/ThemeProvider';
import { type AccentColor, ACCENT_LABELS } from '@/lib/themeColors';

// Colores de preview visual para cada acento
const ACCENT_SWATCHES: Record<AccentColor, string> = {
  copper:  '#BF6A3D',
  blue:    '#3B82F6',
  green:   '#22C55E',
  purple:  '#A855F7',
  rose:    '#F43F5E',
};

const ACCENT_ORDER: AccentColor[] = ['copper', 'blue', 'green', 'purple', 'rose'];

type ModeOption = { value: 'light' | 'dark' | 'system'; label: string; icon: typeof Moon };

const MODE_OPTIONS: ModeOption[] = [
  { value: 'dark',   label: 'Oscuro', icon: Moon    },
  { value: 'light',  label: 'Claro',  icon: Sun     },
  { value: 'system', label: 'Auto',   icon: Monitor },
];

export default function ThemeColorPicker({ compact = false }: { compact?: boolean }) {
  const { mode, accent, update } = useTheme();

  return (
    <div className={cn('space-y-3', compact && 'space-y-2')}>
      {!compact && (
        <p className="text-[10px] font-bold uppercase tracking-widest text-text-secondary px-1">
          Apariencia
        </p>
      )}

      {/* Selector modo claro / oscuro / auto */}
      <div className="flex items-center gap-1 rounded-xl border border-border-subtle p-1"
           style={{ backgroundColor: 'var(--theme-input-bg)' }}>
        {MODE_OPTIONS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            title={label}
            onClick={() => update({ mode: value })}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all',
              mode === value
                ? 'text-bg-main shadow-sm'
                : 'text-text-secondary hover:text-text-primary',
            )}
            style={
              mode === value
                ? { backgroundColor: 'var(--accent-primary)' }
                : undefined
            }
          >
            <Icon className="h-3.5 w-3.5" />
            {!compact && <span>{label}</span>}
          </button>
        ))}
      </div>

      {/* Selector de color de acento */}
      <div className={cn('flex items-center gap-2', compact ? 'justify-center' : 'px-1')}>
        {ACCENT_ORDER.map((id) => (
          <button
            key={id}
            type="button"
            title={ACCENT_LABELS[id]}
            onClick={() => update({ accent: id })}
            className={cn(
              'relative h-6 w-6 rounded-full transition-all duration-150',
              accent === id ? 'scale-110 ring-2 ring-offset-2' : 'hover:scale-105 opacity-70 hover:opacity-100',
            )}
            style={{
              backgroundColor: ACCENT_SWATCHES[id],
              ringColor: ACCENT_SWATCHES[id],
              '--tw-ring-color': ACCENT_SWATCHES[id],
              '--tw-ring-offset-color': 'var(--theme-bg-sidebar)',
            } as React.CSSProperties}
          >
            {accent === id && (
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="h-2 w-2 rounded-full bg-white/90 shadow-sm" />
              </span>
            )}
          </button>
        ))}
      </div>

      {!compact && (
        <p className="text-center text-[10px] text-text-secondary">
          {ACCENT_LABELS[accent]}
        </p>
      )}
    </div>
  );
}
