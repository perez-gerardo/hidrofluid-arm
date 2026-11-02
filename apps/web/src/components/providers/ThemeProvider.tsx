'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { type ThemeMode, applyBrandTheme } from '@/lib/themeColors';

const STORAGE_KEY = 'hidrofluid-theme';
const EVENT_NAME = 'hidrofluid:theme-changed';

/** Cuánto se ve a través de las tarjetas: cristal (muy transparente), vidrio (equilibrado) o sólido */
export type Vidrio = 'cristal' | 'vidrio' | 'solido';
/** Qué hay detrás de las tarjetas */
export type Fondo = 'aurora' | 'taller' | 'fabricacion' | 'plano';

interface ThemeSettings {
  mode: 'light' | 'dark' | 'system';
  vidrio: Vidrio;
  fondo: Fondo;
}

interface ThemeContextValue extends ThemeSettings {
  resolvedMode: ThemeMode;
  mounted: boolean;
  update: (patch: Partial<ThemeSettings>) => void;
}

const DEFAULT_SETTINGS: ThemeSettings = { mode: 'dark', vidrio: 'vidrio', fondo: 'aurora' };

const VIDRIOS: Vidrio[] = ['cristal', 'vidrio', 'solido'];
const FONDOS: Fondo[] = ['aurora', 'taller', 'fabricacion', 'plano'];

const ThemeContext = createContext<ThemeContextValue | null>(null);

function load(): ThemeSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      // Se valida cada campo: las preferencias antiguas (con selector de color) o dañadas vuelven al valor por defecto
      const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
      return {
        mode: parsed.mode === 'light' || parsed.mode === 'dark' || parsed.mode === 'system' ? parsed.mode : DEFAULT_SETTINGS.mode,
        vidrio: VIDRIOS.includes(parsed.vidrio as Vidrio) ? (parsed.vidrio as Vidrio) : DEFAULT_SETTINGS.vidrio,
        fondo: FONDOS.includes(parsed.fondo as Fondo) ? (parsed.fondo as Fondo) : DEFAULT_SETTINGS.fondo,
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
  const [settings, setSettings] = useState<ThemeSettings>(DEFAULT_SETTINGS);
  const [mounted, setMounted] = useState(false);

  const resolvedMode = resolveMode(settings.mode);

  const applyAll = useCallback((next: ThemeSettings) => {
    const resolved = resolveMode(next.mode);
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themeMode = next.mode;
    document.documentElement.dataset.vidrio = next.vidrio;
    document.documentElement.dataset.fondo = next.fondo;
    document.documentElement.style.colorScheme = resolved;
    applyBrandTheme(resolved);
  }, []);

  useEffect(() => {
    const stored = load();
    setSettings(stored);
    setMounted(true);
    applyAll(stored);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Aplicar cuando cambia por interacción del usuario
  useEffect(() => {
    if (mounted) applyAll(settings);
  }, [settings, applyAll, mounted]);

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
    () => ({ ...settings, resolvedMode, mounted, update }),
    [settings, resolvedMode, mounted, update],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be inside ThemeProvider');
  return ctx;
}

export function useThemeMode() {
  const { mode, mounted, update } = useTheme();
  return {
    mode: mode as 'light' | 'dark' | 'system',
    mounted,
    setMode: (m: 'light' | 'dark' | 'system') => update({ mode: m }),
  };
}

export type { ThemeMode };
