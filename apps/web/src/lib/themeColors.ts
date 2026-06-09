// Utilidades de color + paleta dinámica desde un hex elegido por el usuario

export type ThemeMode = 'light' | 'dark';

/** @deprecated Solo compatibilidad — el tema usa customColor */
export type AccentColor = 'custom';

export const DEFAULT_CUSTOM_COLOR = '#3B82F6';

interface Palette {
  primary: string;
  primaryHover: string;
  primaryBg: string;
  primaryGlow: string;
  secondary: string;
  secondaryHover: string;
  secondaryBg: string;
  bgMain: string;
  bgCard: string;
  bgSidebar: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  bodyGlowA: string;
  bodyGlowB: string;
  inputBg: string;
}

function clamp(n: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, n));
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      default:
        h = ((r - g) / d + 4) / 6;
    }
  }
  return { h: h * 360, s, l };
}

export function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (h < 60) {
    rp = c;
    gp = x;
  } else if (h < 120) {
    rp = x;
    gp = c;
  } else if (h < 180) {
    gp = c;
    bp = x;
  } else if (h < 240) {
    gp = x;
    bp = c;
  } else if (h < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }
  return {
    r: (rp + m) * 255,
    g: (gp + m) * 255,
    b: (bp + m) * 255,
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  const { r, g, b } = hslToRgb(h, s, l);
  return rgbToHex(r, g, b);
}

function mixHex(a: string, b: string, t: number): string {
  const c1 = hexToRgb(a);
  const c2 = hexToRgb(b);
  return rgbToHex(
    c1.r + (c2.r - c1.r) * t,
    c1.g + (c2.g - c1.g) * t,
    c1.b + (c2.b - c1.b) * t,
  );
}

function withAlphaHex(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Genera paleta completa a partir del color elegido en el selector */
export function buildPaletteFromHex(hex: string, mode: ThemeMode): Palette {
  const { r, g, b } = hexToRgb(hex);
  const { h, s } = rgbToHsl(r, g, b);
  const secondary = hslToHex((h + 35) % 360, clamp(s * 0.85, 0, 1), mode === 'dark' ? 0.55 : 0.45);
  const primaryHover = hslToHex(h, s, mode === 'dark' ? 0.48 : 0.42);

  if (mode === 'dark') {
    return {
      primary: hex,
      primaryHover,
      primaryBg: withAlphaHex(hex, 0.12),
      primaryGlow: withAlphaHex(hex, 0.3),
      secondary,
      secondaryHover: mixHex(secondary, '#000000', 0.15),
      secondaryBg: withAlphaHex(secondary, 0.12),
      bgMain: mixHex('#0F1117', hex, 0.06),
      bgCard: withAlphaHex(mixHex('#12151F', hex, 0.08), 0.85),
      bgSidebar: withAlphaHex(mixHex('#0A0C12', hex, 0.05), 0.96),
      borderSubtle: withAlphaHex(hex, 0.12),
      textPrimary: '#F1F5F9',
      textSecondary: '#94A3B8',
      bodyGlowA: withAlphaHex(hex, 0.09),
      bodyGlowB: withAlphaHex(secondary, 0.06),
      inputBg: 'rgba(226,232,240,0.05)',
    };
  }

  return {
    primary: hex,
    primaryHover,
    primaryBg: withAlphaHex(hex, 0.1),
    primaryGlow: withAlphaHex(hex, 0.22),
    secondary,
    secondaryHover: mixHex(secondary, '#000000', 0.12),
    secondaryBg: withAlphaHex(secondary, 0.1),
    bgMain: mixHex('#F8FAFC', hex, 0.04),
    bgCard: 'rgba(255,255,255,0.95)',
    bgSidebar: mixHex('#FFFFFF', hex, 0.03),
    borderSubtle: withAlphaHex(hex, 0.14),
    textPrimary: '#0F172A',
    textSecondary: '#64748B',
    bodyGlowA: withAlphaHex(hex, 0.07),
    bodyGlowB: withAlphaHex(secondary, 0.05),
    inputBg: withAlphaHex(hex, 0.05),
  };
}

function applyPalette(palette: Palette) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const set = (name: string, value: string) => root.style.setProperty(name, value);

  set('--accent-primary', palette.primary);
  set('--accent-primary-hover', palette.primaryHover);
  set('--accent-primary-bg', palette.primaryBg);
  set('--accent-primary-glow', palette.primaryGlow);
  set('--accent-secondary', palette.secondary);
  set('--accent-secondary-hover', palette.secondaryHover);
  set('--accent-secondary-bg', palette.secondaryBg);
  set('--theme-bg-main', palette.bgMain);
  set('--theme-bg-card', palette.bgCard);
  set('--theme-bg-sidebar', palette.bgSidebar);
  set('--theme-border-subtle', palette.borderSubtle);
  set('--theme-text-primary', palette.textPrimary);
  set('--theme-text-secondary', palette.textSecondary);
  set('--theme-body-glow-a', palette.bodyGlowA);
  set('--theme-body-glow-b', palette.bodyGlowB);
  set('--theme-input-bg', palette.inputBg);
}

/** Aplica el color personalizado elegido en la paleta interactiva */
export function applyCustomColorToDocument(hex: string, mode: ThemeMode): void {
  applyPalette(buildPaletteFromHex(hex, mode));
}

/** Compatibilidad con código legacy */
export function applyThemeToDocument(_accent: AccentColor, mode: ThemeMode, customColor?: string): void {
  applyCustomColorToDocument(customColor ?? DEFAULT_CUSTOM_COLOR, mode);
}

export const palettes = { dark: {}, light: {} };
