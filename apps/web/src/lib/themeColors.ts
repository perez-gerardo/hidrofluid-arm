// Sistema de paletas de acento — Hidrofluid Service AI
// Cada acento define variables CSS que se inyectan en :root

export type AccentColor = 'copper' | 'blue' | 'green' | 'purple' | 'rose';
export type ThemeMode = 'light' | 'dark';

export const ACCENT_LABELS: Record<AccentColor, string> = {
  copper: 'Hidrofluid',
  blue: 'Azul',
  green: 'Verde',
  purple: 'Morado',
  rose: 'Rosa',
};

// Cada paleta define los valores de las variables CSS que se inyectarán
interface Palette {
  // Color de acento principal (botones, activo, glow)
  primary: string;
  primaryHover: string;
  primaryBg: string;       // fondo suave del acento (10% opacidad)
  primaryGlow: string;     // sombra de glow

  // Acento secundario
  secondary: string;
  secondaryHover: string;
  secondaryBg: string;

  // Fondo del app
  bgMain: string;
  bgCard: string;
  bgSidebar: string;
  borderSubtle: string;

  // Texto
  textPrimary: string;
  textSecondary: string;

  // Efectos body
  bodyGlowA: string;
  bodyGlowB: string;

  // Inputs
  inputBg: string;
}

// ─── DARK ───────────────────────────────────────────────────────────────────

const dark: Record<AccentColor, Palette> = {
  // Paleta oficial Hidrofluid — industrial, técnico, premium sobrio
  // Primario: naranja cobre industrial / Acento: dorado técnico
  copper: {
    primary: '#C97342',
    primaryHover: '#B96536',
    primaryBg: 'rgba(201,115,66,0.12)',
    primaryGlow: 'rgba(201,115,66,0.30)',
    secondary: '#D4B15A',
    secondaryHover: '#C2A04C',
    secondaryBg: 'rgba(212,177,90,0.12)',
    bgMain: '#0D0B09',
    bgCard: '#1B1613',
    bgSidebar: '#16120F',
    borderSubtle: '#2B241F',
    textPrimary: '#F5F2EE',
    textSecondary: '#B7AEA6',
    bodyGlowA: 'rgba(201,115,66,0.08)',
    bodyGlowB: 'rgba(212,177,90,0.05)',
    inputBg: 'rgba(245,242,238,0.05)',
  },
  blue: {
    primary: '#3B82F6',
    primaryHover: '#2563EB',
    primaryBg: 'rgba(59,130,246,0.12)',
    primaryGlow: 'rgba(59,130,246,0.30)',
    secondary: '#06B6D4',
    secondaryHover: '#0891B2',
    secondaryBg: 'rgba(6,182,212,0.12)',
    bgMain: '#0F1117',
    bgCard: 'rgba(24,27,38,0.75)',
    bgSidebar: 'rgba(13,15,22,0.96)',
    borderSubtle: 'rgba(226,232,240,0.08)',
    textPrimary: '#EFF6FF',
    textSecondary: '#94A3B8',
    bodyGlowA: 'rgba(59,130,246,0.09)',
    bodyGlowB: 'rgba(6,182,212,0.06)',
    inputBg: 'rgba(226,232,240,0.05)',
  },
  green: {
    primary: '#22C55E',
    primaryHover: '#16A34A',
    primaryBg: 'rgba(34,197,94,0.12)',
    primaryGlow: 'rgba(34,197,94,0.30)',
    secondary: '#14B8A6',
    secondaryHover: '#0D9488',
    secondaryBg: 'rgba(20,184,166,0.12)',
    bgMain: '#0D1410',
    bgCard: 'rgba(20,30,23,0.75)',
    bgSidebar: 'rgba(11,17,13,0.96)',
    borderSubtle: 'rgba(220,252,231,0.08)',
    textPrimary: '#F0FDF4',
    textSecondary: '#86EFAC',
    bodyGlowA: 'rgba(34,197,94,0.09)',
    bodyGlowB: 'rgba(20,184,166,0.06)',
    inputBg: 'rgba(220,252,231,0.05)',
  },
  purple: {
    primary: '#A855F7',
    primaryHover: '#9333EA',
    primaryBg: 'rgba(168,85,247,0.12)',
    primaryGlow: 'rgba(168,85,247,0.30)',
    secondary: '#EC4899',
    secondaryHover: '#DB2777',
    secondaryBg: 'rgba(236,72,153,0.12)',
    bgMain: '#120E1A',
    bgCard: 'rgba(30,22,42,0.75)',
    bgSidebar: 'rgba(14,10,20,0.96)',
    borderSubtle: 'rgba(245,240,255,0.08)',
    textPrimary: '#FAF5FF',
    textSecondary: '#C4B5FD',
    bodyGlowA: 'rgba(168,85,247,0.09)',
    bodyGlowB: 'rgba(236,72,153,0.06)',
    inputBg: 'rgba(245,240,255,0.05)',
  },
  rose: {
    primary: '#F43F5E',
    primaryHover: '#E11D48',
    primaryBg: 'rgba(244,63,94,0.12)',
    primaryGlow: 'rgba(244,63,94,0.30)',
    secondary: '#FB923C',
    secondaryHover: '#EA580C',
    secondaryBg: 'rgba(251,146,60,0.12)',
    bgMain: '#170E10',
    bgCard: 'rgba(35,20,23,0.75)',
    bgSidebar: 'rgba(18,10,12,0.96)',
    borderSubtle: 'rgba(255,228,230,0.08)',
    textPrimary: '#FFF1F2',
    textSecondary: '#FDA4AF',
    bodyGlowA: 'rgba(244,63,94,0.09)',
    bodyGlowB: 'rgba(251,146,60,0.06)',
    inputBg: 'rgba(255,228,230,0.05)',
  },
};

// ─── LIGHT ──────────────────────────────────────────────────────────────────

const light: Record<AccentColor, Palette> = {
  // Paleta oficial Hidrofluid en claro — cobre industrial sobre crema cálido
  copper: {
    primary: '#B96536',
    primaryHover: '#8C4A28',
    primaryBg: 'rgba(185,101,54,0.08)',
    primaryGlow: 'rgba(185,101,54,0.20)',
    secondary: '#A8893E',
    secondaryHover: '#8F7434',
    secondaryBg: 'rgba(168,137,62,0.10)',
    bgMain: '#F8F5F0',
    bgCard: 'rgba(255,255,255,0.92)',
    bgSidebar: 'rgba(250,248,244,0.98)',
    borderSubtle: 'rgba(43,36,31,0.12)',
    textPrimary: '#1E160E',
    textSecondary: '#6B5A4A',
    bodyGlowA: 'rgba(185,101,54,0.06)',
    bodyGlowB: 'rgba(168,137,62,0.04)',
    inputBg: 'rgba(43,36,31,0.04)',
  },
  blue: {
    primary: '#2563EB',
    primaryHover: '#1D4ED8',
    primaryBg: 'rgba(37,99,235,0.08)',
    primaryGlow: 'rgba(37,99,235,0.20)',
    secondary: '#0891B2',
    secondaryHover: '#0E7490',
    secondaryBg: 'rgba(8,145,178,0.08)',
    bgMain: '#F5F8FF',
    bgCard: 'rgba(255,255,255,0.95)',
    bgSidebar: 'rgba(248,250,255,0.98)',
    borderSubtle: 'rgba(30,64,175,0.10)',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    bodyGlowA: 'rgba(37,99,235,0.06)',
    bodyGlowB: 'rgba(8,145,178,0.04)',
    inputBg: 'rgba(30,64,175,0.04)',
  },
  green: {
    primary: '#16A34A',
    primaryHover: '#15803D',
    primaryBg: 'rgba(22,163,74,0.08)',
    primaryGlow: 'rgba(22,163,74,0.20)',
    secondary: '#0D9488',
    secondaryHover: '#0F766E',
    secondaryBg: 'rgba(13,148,136,0.08)',
    bgMain: '#F2FBF4',
    bgCard: 'rgba(255,255,255,0.95)',
    bgSidebar: 'rgba(245,253,247,0.98)',
    borderSubtle: 'rgba(20,83,45,0.10)',
    textPrimary: '#0A2E14',
    textSecondary: '#3D7A4E',
    bodyGlowA: 'rgba(22,163,74,0.06)',
    bodyGlowB: 'rgba(13,148,136,0.04)',
    inputBg: 'rgba(20,83,45,0.04)',
  },
  purple: {
    primary: '#7C3AED',
    primaryHover: '#6D28D9',
    primaryBg: 'rgba(124,58,237,0.08)',
    primaryGlow: 'rgba(124,58,237,0.20)',
    secondary: '#DB2777',
    secondaryHover: '#BE185D',
    secondaryBg: 'rgba(219,39,119,0.08)',
    bgMain: '#FAF5FF',
    bgCard: 'rgba(255,255,255,0.95)',
    bgSidebar: 'rgba(252,248,255,0.98)',
    borderSubtle: 'rgba(88,28,135,0.10)',
    textPrimary: '#1A0533',
    textSecondary: '#6D28D9',
    bodyGlowA: 'rgba(124,58,237,0.06)',
    bodyGlowB: 'rgba(219,39,119,0.04)',
    inputBg: 'rgba(88,28,135,0.04)',
  },
  rose: {
    primary: '#E11D48',
    primaryHover: '#BE123C',
    primaryBg: 'rgba(225,29,72,0.08)',
    primaryGlow: 'rgba(225,29,72,0.20)',
    secondary: '#EA580C',
    secondaryHover: '#C2410C',
    secondaryBg: 'rgba(234,88,12,0.08)',
    bgMain: '#FFF5F7',
    bgCard: 'rgba(255,255,255,0.95)',
    bgSidebar: 'rgba(255,248,250,0.98)',
    borderSubtle: 'rgba(136,19,55,0.10)',
    textPrimary: '#1A0810',
    textSecondary: '#9F1239',
    bodyGlowA: 'rgba(225,29,72,0.06)',
    bodyGlowB: 'rgba(234,88,12,0.04)',
    inputBg: 'rgba(136,19,55,0.04)',
  },
};

export const palettes = { dark, light };

// Inyecta las variables CSS en el :root del documento
export function applyThemeToDocument(accent: AccentColor, mode: ThemeMode): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  const palette = palettes[mode][accent];

  const set = (name: string, value: string) => root.style.setProperty(name, value);

  // Acento principal
  set('--accent-primary', palette.primary);
  set('--accent-primary-hover', palette.primaryHover);
  set('--accent-primary-bg', palette.primaryBg);
  set('--accent-primary-glow', palette.primaryGlow);

  // Acento secundario
  set('--accent-secondary', palette.secondary);
  set('--accent-secondary-hover', palette.secondaryHover);
  set('--accent-secondary-bg', palette.secondaryBg);

  // Fondos
  set('--theme-bg-main', palette.bgMain);
  set('--theme-bg-card', palette.bgCard);
  set('--theme-bg-sidebar', palette.bgSidebar);
  set('--theme-border-subtle', palette.borderSubtle);

  // Texto
  set('--theme-text-primary', palette.textPrimary);
  set('--theme-text-secondary', palette.textSecondary);

  // Efectos
  set('--theme-body-glow-a', palette.bodyGlowA);
  set('--theme-body-glow-b', palette.bodyGlowB);
  set('--theme-input-bg', palette.inputBg);
}
