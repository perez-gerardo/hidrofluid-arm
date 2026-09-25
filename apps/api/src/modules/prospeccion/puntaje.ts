import { Rubro } from './rubros';

/** Sede de Hidrofluid: Av. Colectora, Urb. Sucre, Santa Anita (Lima) */
export const SEDE_HIDROFLUID = { lat: -12.0433, lng: -76.9619 };

export interface RazonPuntaje {
  regla: string;
  puntos: number;
  detalle: string;
}

export interface DatosNegocio {
  lat: number;
  lng: number;
  telefono: string | null;
  sitioWeb: string | null;
  email: string | null;
}

/** Distancia en km entre dos coordenadas (fórmula de haversine) */
export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/**
 * Puntaje de ajuste (0–50) con reglas fijas y explicables. La otra mitad del puntaje (0–50,
 * intención de compra) la aporta el agente al leer las conversaciones, en un sprint posterior.
 */
export function calcularPuntajeAjuste(negocio: DatosNegocio, rubro: Rubro): { puntaje: number; razones: RazonPuntaje[] } {
  const razones: RazonPuntaje[] = [];

  const puntosRubro = rubro.prioridad === 'ALTA' ? 20 : rubro.prioridad === 'MEDIA' ? 12 : 8;
  razones.push({ regla: 'rubro_objetivo', puntos: puntosRubro, detalle: `${rubro.nombre}: ${rubro.motivo}` });

  const km = distanciaKm(SEDE_HIDROFLUID, negocio);
  const puntosDistancia = km <= 5 ? 15 : km <= 10 ? 10 : km <= 20 ? 5 : 0;
  razones.push({
    regla: 'distancia_sede',
    puntos: puntosDistancia,
    detalle: `A ${km.toFixed(1)} km de la sede en Santa Anita`,
  });

  if (negocio.telefono) razones.push({ regla: 'tiene_telefono', puntos: 7, detalle: 'Tiene teléfono público para el primer contacto' });
  if (negocio.sitioWeb) razones.push({ regla: 'tiene_web', puntos: 4, detalle: 'Tiene sitio web (negocio formal)' });
  if (negocio.email) razones.push({ regla: 'tiene_email', puntos: 4, detalle: 'Tiene email público' });

  const puntaje = Math.min(50, razones.reduce((acc, r) => acc + r.puntos, 0));
  return { puntaje, razones };
}

/** Normaliza un teléfono peruano a 9 dígitos (celular) o deja el fijo tal cual en dígitos */
export function normalizarTelefono(valor?: string | null): string | null {
  if (!valor) return null;
  const primero = valor.split(/[;,/]/)[0];
  let digitos = primero.replace(/\D/g, '');
  if (digitos.startsWith('51') && digitos.length > 9) digitos = digitos.slice(2);
  // Fijo de Lima guardado como +51 1 XXXXXXX: se devuelve con su prefijo 01
  if (digitos.length === 8 && digitos.startsWith('1')) digitos = `0${digitos}`;
  return digitos.length >= 7 ? digitos : null;
}
