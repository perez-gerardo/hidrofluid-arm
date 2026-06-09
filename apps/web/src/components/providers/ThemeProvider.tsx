'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  type ThemeMode,
  DEFAULT_CUSTOM_COLOR,
  applyCustomColorToDocument,
} from '@/lib/themeColors';

const STORAGE_KEY = 'hidrofluid-theme';
const EVENT_NAME = 'hidrofluid:theme-changed';

interface ThemeSettings {
  mode: 'light' | 'dark' | 'system';
  customColor: string;
}

interface ThemeContextValue extends ThemeSettings {
  resolvedMode: ThemeMode;
  update: (patch: Partial<ThemeSettings>) => void;
}

const DEFAULT_SETTINGS: ThemeSettings = {
  mode: 'dark',
  customColor: DEFAULT_CUSTOM_COLOR,
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function load(): ThemeSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThemeSettings & { accent?: string }>;
      return {
        mode: parsed.mode ?? DEFAULT_SETTINGS.mode,
        customColor: parsed.customColor ?? DEFAULT_SETTINGS.customColor,
      };
    }
  } catch {
    /* ignorar */
  }
  return DEFAULT_SETTINGS;
}

function resolveMode(mode: ThemeSettings['mode']): ThemeMode {
  if (mode !== 'system') return mode;
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<ThemeSettings>(() =>
    typeof window !== 'undefined' ? load() : DEFAULT_SETTINGS,
  );

  const resolvedMode = resolveMode(settings.mode);

  const applyAll = useCallback((next: ThemeSettings) => {
    const resolved = resolveMode(next.mode);
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themeMode = next.mode;
    document.documentElement.style.colorScheme = resolved;
    applyCustomColorToDocument(next.customColor, resolved);
  }, []);

  useEffect(() => {
    applyAll(settings);
  }, [settings, applyAll]);

  useEffect(() => {
    if (settings.mode !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const handler = () => applyAll(settings);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, [settings, applyAll]);

  useEffect(() => {
    const handler = () => setSettings(load());
    window.addEventListener(EVENT_NAME, handler);
    return () => window.removeEventListener(EVENT_NAME, handler);
  }, []);

  const update = useCallback((patch: Partial<ThemeSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(EVENT_NAME));
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ ...settings, resolvedMode, update }),
    [settings, resolvedMode, update],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be inside ThemeProvider');
  return ctx;
}

export function useThemeMode() {
  const { mode, update } = useTheme();
  return {
    mode: mode as 'light' | 'dark' | 'system',
    setMode: (m: 'light' | 'dark' | 'system') => update({ mode: m }),
  };
}

export type { ThemeMode };
