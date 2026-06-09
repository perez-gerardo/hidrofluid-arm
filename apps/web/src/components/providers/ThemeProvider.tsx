'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { type AccentColor, type ThemeMode, applyThemeToDocument } from '@/lib/themeColors';

const STORAGE_KEY = 'hidrofluid-theme';
const EVENT_NAME = 'hidrofluid:theme-changed';

interface ThemeSettings {
  mode: 'light' | 'dark' | 'system';
  accent: AccentColor;
}

interface ThemeContextValue extends ThemeSettings {
  resolvedMode: ThemeMode;
  update: (patch: Partial<ThemeSettings>) => void;
}

const DEFAULT_SETTINGS: ThemeSettings = { mode: 'dark', accent: 'copper' };

const ThemeContext = createContext<ThemeContextValue | null>(null);

function load(): ThemeSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
      return {
        mode: parsed.mode ?? DEFAULT_SETTINGS.mode,
        accent: parsed.accent ?? DEFAULT_SETTINGS.accent,
      };
    }
  } catch {
    /* ignorar error de parse */
  }
  return DEFAULT_SETTINGS;
}

function resolveMode(mode: ThemeSettings['mode']): ThemeMode {
  if (mode !== 'system') return mode;
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export default function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<ThemeSettings>(DEFAULT_SETTINGS);

  // Cargar configuración de localStorage al montar en el cliente
  useEffect(() => {
    setSettings(load());
  }, []);

  const resolvedMode = resolveMode(settings.mode);

  const applyAll = useCallback((next: ThemeSettings) => {
    const resolved = resolveMode(next.mode);
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themeMode = next.mode;
    document.documentElement.style.colorScheme = resolved;
    applyThemeToDocument(next.accent, resolved);
  }, []);

  // Aplicar al montar
  useEffect(() => {
    applyAll(settings);
  }, [settings, applyAll]);

  // Escuchar cambios del sistema (cuando mode = 'system')
  useEffect(() => {
    if (settings.mode !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const handler = () => applyAll(settings);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, [settings, applyAll]);

  // Escuchar eventos de otras pestañas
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
    [settings, resolvedMode, update]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be inside ThemeProvider');
  return ctx;
}

// Compatibilidad con código que importa useThemeMode
export function useThemeMode() {
  const { mode, update } = useTheme();
  return {
    mode: mode as 'light' | 'dark' | 'system',
    setMode: (m: 'light' | 'dark' | 'system') => update({ mode: m }),
  };
}

export type { AccentColor, ThemeMode };
