import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Valor para un `<input type="datetime-local">` en HORA LOCAL. `toISOString()` devuelve la hora UTC,
 * así que el "ahora" por defecto de los formularios salía 5 horas adelantado en Lima (y de noche, un día).
 */
export function aInputLocal(fecha: Date = new Date()) {
  const local = new Date(fecha.getTime() - fecha.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/** Mensaje de error que devuelve la API (`{ mensaje }`, texto o lista de textos), o `porDefecto` si no hay */
export function mensajeDeError(error: unknown, porDefecto: string): string {
  const mensaje = (error as { response?: { data?: { mensaje?: string | string[] } } })?.response?.data?.mensaje;
  return Array.isArray(mensaje) ? mensaje.join('. ') : (mensaje ?? porDefecto);
}

/**
 * Versión legible de un color fijo (p. ej. el cian de un icono) sobre el fondo del tema: lo mezcla con el color
 * de texto, así se oscurece en modo claro y se aclara en modo oscuro.
 */
export const legible = (color: string) => `color-mix(in srgb, ${color} 72%, var(--theme-text-primary))`;

export const soles = (n: number) =>
  `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

export const soles2 = (n: number) =>
  `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const compacto = (n: number) =>
  n >= 1000 ? `${(n / 1000).toLocaleString('es-PE', { maximumFractionDigits: 1 })}k` : String(n);
