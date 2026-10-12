'use client';

import { useState } from 'react';
import { ChevronDown, Monitor, Moon, Palette, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme } from '@/components/providers/ThemeProvider';
import InteractiveColorPicker from '@/components/settings/InteractiveColorPicker';

type ModeOption = { value: 'light' | 'dark' | 'system'; label: string; icon: typeof Moon };

const MODE_OPTIONS: ModeOption[] = [
  { value: 'dark', label: 'Oscuro', icon: Moon },
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'system', label: 'Auto', icon: Monitor },
];

interface ThemeColorPickerProps {
  compact?: boolean;
  collapsible?: boolean;
}

export default function ThemeColorPicker({ compact = false, collapsible = false }: ThemeColorPickerProps) {
  const { mode, customColor, update } = useTheme();
  const [open, setOpen] = useState(false);

  const panelContent = (
    <div className={cn('space-y-3', compact && 'space-y-2')}>
      <div
        className="flex items-center gap-1 rounded-xl border border-border-subtle p-1"
        style={{ backgroundColor: 'var(--theme-input-bg)' }}
      >
        {MODE_OPTIONS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            title={label}
            onClick={() => update({ mode: value })}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all',
              mode === value ? 'shadow-sm' : 'text-text-secondary hover:text-text-primary',
            )}
            style={
              mode === value
                ? { backgroundColor: 'var(--accent-primary)', color: 'var(--accent-on)' }
                : undefined
            }
          >
            <Icon className="h-3.5 w-3.5" />
            {!compact && <span>{label}</span>}
          </button>
        ))}
      </div>

      <InteractiveColorPicker
        compact={compact}
        color={customColor}
        onChange={(hex) => update({ customColor: hex })}
      />
    </div>
  );

  if (!collapsible) {
    return (
      <div className={cn('space-y-3', compact && 'space-y-2')}>
        {!compact && (
          <p className="px-1 text-[10px] font-bold uppercase tracking-widest text-text-secondary">
            Apariencia
          </p>
        )}
        {panelContent}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Apariencia"
        className={cn(
          'flex w-full items-center gap-3 rounded-xl border border-border-subtle px-3 py-2.5 text-sm transition-all',
          open
            ? 'border-brand-copper/30 bg-brand-copper/10 text-brand-copper'
            : 'text-text-secondary hover:bg-white/5 hover:text-text-primary',
          compact && 'justify-center px-2',
        )}
      >
        <Palette className="h-[18px] w-[18px] shrink-0" />
        {!compact && (
          <>
            <span className="flex-1 truncate text-left font-medium">Apariencia</span>
            <span
              className="h-4 w-4 shrink-0 rounded-full border border-white/30"
              style={{ backgroundColor: customColor }}
            />
            <ChevronDown
              className={cn('h-4 w-4 shrink-0 transition-transform duration-200', open && 'rotate-180')}
            />
          </>
        )}
      </button>
      {open && (
        <div
          className={cn(
            'overflow-hidden rounded-xl border border-border-subtle p-3 duration-200',
            compact && 'p-2',
          )}
          style={{ backgroundColor: 'var(--theme-input-bg)' }}
        >
          {panelContent}
        </div>
      )}
    </div>
  );
}
