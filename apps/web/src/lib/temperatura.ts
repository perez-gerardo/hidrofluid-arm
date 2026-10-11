export type Temperatura = 'HOT' | 'WARM' | 'COLD';

export const TEMPERATURA: Record<Temperatura, { etiqueta: string; clase: string }> = {
  HOT: { etiqueta: 'HOT', clase: 'bg-red-500/15 text-red-400' },
  WARM: { etiqueta: 'WARM', clase: 'bg-amber-500/15 text-amber-400' },
  COLD: { etiqueta: 'COLD', clase: 'bg-sky-500/15 text-sky-400' },
};

/** Temperatura comercial según el puntaje 0–100 del contacto */
export function temperaturaDe(puntaje: number): Temperatura {
  return puntaje >= 70 ? 'HOT' : puntaje >= 40 ? 'WARM' : 'COLD';
}
