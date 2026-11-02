// Utilidades de color + paleta dinámica desde un hex elegido por el usuario

export type ThemeMode = 'light' | 'dark';

// Índigo eléctrico: con el secundario (+35° de tono) forma el degradado índigo → violeta de la interfaz glass.
export const DEFAULT_CUSTOM_COLOR = '#6D5BFF';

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
  /** Color del texto sobre un relleno de acento (botones): blanco u oscuro según cuál se lea mejor */
  primaryOn: string;
  secondaryOn: string;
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

function rgbToHex(r: number, g: number, b: number): string {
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

function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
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

/** Luminancia relativa WCAG de un color #rrggbb */
function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const canal = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Relación de contraste WCAG entre dos colores (1 = iguales, 21 = blanco sobre negro) */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * Mueve la luminosidad del color (sin cambiar su tono) hasta que se lea sobre TODOS los fondos con al
 * menos `minimo` de contraste: en modo oscuro lo aclara, en claro lo oscurece. Sin esto, un acento
 * oscuro en modo oscuro (o amarillo en modo claro) dejaba textos, iconos y etiquetas invisibles.
 */
export function asegurarContraste(hex: string, fondos: string[], minimo: number, mode: ThemeMode): string {
  const { r, g, b } = hexToRgb(hex);
  const { h, s, l } = rgbToHsl(r, g, b);
  let actual = hex;
  let luz = l;
  for (let i = 0; i < 60; i++) {
    if (fondos.every((f) => contrastRatio(actual, f) >= minimo)) return actual;
    luz = clamp(luz + (mode === 'dark' ? 0.02 : -0.02), 0.04, 0.96);
    actual = hslToHex(h, s, luz);
  }
  return actual;
}

/** Texto sobre un relleno de color: blanco si contrasta lo suficiente, si no casi negro */
export function textoSobre(relleno: string): string {
  return contrastRatio('#FFFFFF', relleno) >= 3 ? '#FFFFFF' : '#0F172A';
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
function buildPaletteFromHex(hex: string, mode: ThemeMode): Palette {
  const { r, g, b } = hexToRgb(hex);
  const { h, s } = rgbToHsl(r, g, b);
  const secondary = hslToHex((h + 35) % 360, clamp(s * 0.85, 0, 1), mode === 'dark' ? 0.55 : 0.45);
  const primaryHover = hslToHex(h, s, mode === 'dark' ? 0.48 : 0.42);

  if (mode === 'dark') {
    // Fondo azul noche con un toque del acento; las tarjetas son vidrio translúcido sobre ese fondo.
    const fondos = [mixHex('#08070F', hex, 0.07), mixHex('#121022', hex, 0.1), mixHex('#0B0A16', hex, 0.06)];
    const legible = asegurarContraste(hex, fondos, 4.5, mode);
    const legible2 = asegurarContraste(secondary, fondos, 4.5, mode);
    return {
      primary: legible,
      primaryHover: asegurarContraste(primaryHover, fondos, 3, mode),
      primaryBg: withAlphaHex(legible, 0.12),
      primaryGlow: withAlphaHex(legible, 0.3),
      secondary: legible2,
      secondaryHover: mixHex(legible2, '#000000', 0.15),
      secondaryBg: withAlphaHex(legible2, 0.12),
      primaryOn: textoSobre(legible),
      secondaryOn: textoSobre(legible2),
      bgMain: fondos[0],
      bgCard: 'rgba(255,255,255,0.045)',
      bgSidebar: withAlphaHex(fondos[2], 0.93),
      borderSubtle: 'rgba(255,255,255,0.09)',
      textPrimary: '#F1F5F9',
      textSecondary: '#94A3B8',
      bodyGlowA: withAlphaHex(hex, 0.32),
      bodyGlowB: withAlphaHex(secondary, 0.22),
      inputBg: 'rgba(255,255,255,0.05)',
    };
  }

  const fondosClaros = [mixHex('#F8FAFC', hex, 0.04), '#FFFFFF', mixHex('#FFFFFF', hex, 0.03)];
  const legible = asegurarContraste(hex, fondosClaros, 4.5, mode);
  const legible2 = asegurarContraste(secondary, fondosClaros, 4.5, mode);
  return {
    primary: legible,
    primaryHover: asegurarContraste(primaryHover, fondosClaros, 4.5, mode),
    primaryBg: withAlphaHex(legible, 0.1),
    primaryGlow: withAlphaHex(legible, 0.22),
    secondary: legible2,
    secondaryHover: mixHex(legible2, '#000000', 0.12),
    secondaryBg: withAlphaHex(legible2, 0.1),
    primaryOn: textoSobre(legible),
    secondaryOn: textoSobre(legible2),
    bgMain: mixHex('#F4F5FB', hex, 0.05),
    bgCard: 'rgba(255,255,255,0.62)',
    bgSidebar: 'rgba(255,255,255,0.78)',
    borderSubtle: withAlphaHex(mixHex('#0F172A', hex, 0.3), 0.1),
    textPrimary: '#0F172A',
    textSecondary: '#64748B',
    bodyGlowA: withAlphaHex(hex, 0.22),
    bodyGlowB: withAlphaHex(secondary, 0.16),
    inputBg: 'rgba(255,255,255,0.7)',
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
  set('--accent-on', palette.primaryOn);
  set('--accent-secondary-on', palette.secondaryOn);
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
