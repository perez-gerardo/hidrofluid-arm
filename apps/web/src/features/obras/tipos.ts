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
  PENDIENTE: { etiqueta: 'Por iniciar', color: '#F59E0B', clase: 'bg-amber-500/15 text-amber-400' },
  EN_PROCESO: { etiqueta: 'En proceso', color: '#2F8FF5', clase: 'bg-blue-500/15 text-blue-400' },
  COMPLETADA: { etiqueta: 'Terminada', color: '#10B981', clase: 'bg-emerald-500/15 text-emerald-400' },
  CANCELADA: { etiqueta: 'Cancelada', color: '#94A3B8', clase: 'bg-slate-500/15 text-slate-300' },
};

/** Una visita técnica tal como la devuelve GET /actividades/visitas/mapa */
export interface VisitaEnMapa {
  id: string;
  titulo: string;
  estado: 'PENDIENTE' | 'HECHA' | 'CANCELADA';
  inicio: string;
  notas: string | null;
  direccion: string | null;
  lat: number | null;
  lng: number | null;
  /** La fecha ya pasó */
  pasada: boolean;
  cliente: { id: string; nombre: string; distrito: string | null } | null;
  responsable: string;
}

/** Prefijo de las visitas en el elemento activo del mapa (las órdenes usan su id tal cual) */
export const ID_VISITA = 'v:';

/** Próxima: todavía no ocurre y no se marcó como hecha */
export const esProxima = (v: Pick<VisitaEnMapa, 'estado' | 'pasada'>) => !v.pasada && v.estado !== 'HECHA';

/** Las próximas resaltan en violeta; las pasadas quedan como historial (en rojo si nadie confirmó que se hizo) */
export function estadoVisita(v: Pick<VisitaEnMapa, 'estado' | 'pasada'>) {
  if (v.estado === 'HECHA') return { etiqueta: 'Realizada', color: '#64748B', clase: 'bg-slate-500/15 text-text-secondary' };
  if (v.pasada) return { etiqueta: 'Sin confirmar', color: '#F43F5E', clase: 'bg-rose-500/15 text-rose-400' };
  return { etiqueta: 'Próxima', color: '#8B5CF6', clase: 'bg-violet-500/15 text-violet-400' };
}

export const COLOR_VISITA_PROXIMA = '#8B5CF6';
export const COLOR_VISITA_PASADA = '#64748B';

/** «Hoy · 10:00», «Mañana · 15:30» o «lun 1 dic · 09:00» */
export function cuandoVisita(iso: string, ahora = new Date()) {
  const fecha = new Date(iso);
  const hora = fecha.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
  const dias = Math.round((new Date(fecha).setHours(0, 0, 0, 0) - new Date(ahora).setHours(0, 0, 0, 0)) / 86_400_000);
  const dia =
    dias === 0 ? 'Hoy' : dias === 1 ? 'Mañana' : dias === -1 ? 'Ayer'
      : fecha.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\.|,/g, '');
  return `${dia} · ${hora}`;
}

/** Día local en formato AAAA-MM-DD (para abrir el calendario en esa fecha) */
export function diaLocal(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Enlace para abrir la ruta en Google Maps desde el teléfono */
export const comoLlegar = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
