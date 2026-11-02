import type { EstadoOT, Prioridad } from '@/types/domain';

/** Una OT tal como la devuelve GET /ordenes/mapa */
export interface ObraEnMapa {
  id: string;
  numero: string;
  estado: EstadoOT;
  prioridad: Prioridad;
  tipoTrabajo: 'SERVICIO' | 'FABRICACION';
  problemaReportado: string;
  direccionServicio: string | null;
  lat: number | null;
  lng: number | null;
  enTaller: boolean;
  fechaInicio: string;
  fechaFin: string | null;
  tecnicosApoyo: string | null;
  cliente: { id: string; nombre: string; distrito: string | null };
  tecnico: { nombre: string; apellido: string };
  cotizacion: { numero: string; total: number; descripcion: string | null };
}

export const ESTADO_OBRA: Record<string, { etiqueta: string; color: string; clase: string }> = {
  PENDIENTE: { etiqueta: 'Por iniciar', color: '#38BDF8', clase: 'bg-sky-500/15 text-sky-400' },
  EN_PROCESO: { etiqueta: 'En proceso', color: '#A78BFA', clase: 'bg-violet-500/15 text-violet-400' },
  COMPLETADA: { etiqueta: 'Terminada', color: '#10B981', clase: 'bg-emerald-500/15 text-emerald-400' },
  CANCELADA: { etiqueta: 'Cancelada', color: '#94A3B8', clase: 'bg-slate-500/15 text-slate-300' },
};
