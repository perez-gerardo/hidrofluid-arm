export type Rol = 'ADMIN' | 'GERENTE' | 'TECNICO';
export type TipoCliente = 'EMPRESA' | 'PERSONA_NATURAL';
export type EstadoCotizacion = 'BORRADOR' | 'ENVIADA' | 'APROBADA' | 'RECHAZADA' | 'VENCIDA' | 'CONVERTIDA_OT';
export type EstadoOT = 'PENDIENTE' | 'EN_PROCESO' | 'COMPLETADA' | 'CANCELADA';
export type Prioridad = 'BAJA' | 'MEDIA' | 'ALTA' | 'URGENTE';
export type EtapaComercial = 'PROSPECTO' | 'LEAD' | 'CALIFICADO' | 'CLIENTE' | 'PERDIDO';
export type OrigenContacto = 'GEO' | 'META_LEAD' | 'WHATSAPP' | 'REFERIDO' | 'MANUAL' | 'WEB';
export type TipoActividad = 'LLAMADA' | 'VISITA' | 'SEGUIMIENTO' | 'REUNION';
export type EstadoActividad = 'PENDIENTE' | 'HECHA' | 'CANCELADA';
export type Moneda = 'PEN' | 'USD';
export type TipoComprobante = 'FACTURA' | 'BOLETA';

export interface User {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  telefono?: string;
  rol: Rol;
  activo: boolean;
  /** La cuenta ADMIN más antigua: la única que gestiona usuarios (la API lo marca en el listado) */
  esPrincipal?: boolean;
}

export interface Cliente {
  id: string;
  tipoCliente: TipoCliente;
  nombre: string;
  razonSocial?: string;
  ruc?: string;
  dni?: string | null;
  contactoPrincipal?: string;
  telefono?: string | null;
  email?: string;
  direccion?: string;
  notas?: string;
  activo: boolean;
  etapa: EtapaComercial;
  origen: OrigenContacto;
  rubro?: string | null;
  distrito?: string | null;
  lat?: number | string | null;
  lng?: number | string | null;
  sitioWeb?: string | null;
  /** Logo o foto (URL pública); si falta se usa el ícono del sitio web o las iniciales */
  fotoUrl?: string | null;
  whatsapp?: string | null;
  whatsappOptIn?: boolean;
  puntaje: number;
  puntajeRazones?: RazonPuntaje[] | null;
  primerContactoAt?: string | null;
  createdAt: string;
}

export interface RazonPuntaje {
  regla: string;
  puntos: number;
  detalle: string;
}

export interface Cotizacion {
  id: string;
  numero: string;
  clienteId: string;
  cliente?: Cliente;
  descripcion: string;
  items: CotizacionItem[];
  subtotal: number;
  igv: number;
  total: number;
  moneda: Moneda;
  metodoPago?: string | null;
  tipoComprobante: TipoComprobante;
  estado: EstadoCotizacion;
  validaHasta: string;
  notas?: string;
  /** OT creada al aprobar la cotización (si fue convertida) */
  orden?: { id: string; numero: string; estado: EstadoOT };
  createdAt: string;
}

export interface CotizacionItem {
  concepto: string;
  cantidad: number;
  precioUnit: number;
  subtotal: number;
}

export interface OrdenTrabajo {
  id: string;
  numero: string;
  cotizacionId: string;
  cotizacion?: Pick<Cotizacion, 'id' | 'numero' | 'total'>;
  clienteId: string;
  cliente?: Cliente;
  equipoId?: string;
  tecnicoId: string;
  tecnico?: User;
  estado: EstadoOT;
  prioridad: Prioridad;
  problemaReportado: string;
  /** Técnicos de apoyo (texto libre: "Juan P., Carlos M.") */
  tecnicosApoyo?: string;
  diagnostico?: string;
  trabajoRealizado?: string;
  observaciones?: string;
  costoEjecutado?: number;
  fechaInicio: string;
  fechaFin?: string;
  createdAt: string;
  /** SERVICIO (mantenimiento o reparación) o FABRICACION de un equipo a medida */
  tipoTrabajo?: TipoTrabajo;
  /** Dónde se ejecuta; vacío = en el taller */
  direccionServicio?: string | null;
}

export type TipoTrabajo = 'SERVICIO' | 'FABRICACION';

/** Negocio encontrado por el geo-scraper (todavía no está en el CRM) */
export interface NegocioEncontrado {
  osmId: string;
  nombre: string;
  rubro: string;
  lat: number;
  lng: number;
  direccion: string | null;
  distrito: string | null;
  telefono: string | null;
  sitioWeb: string | null;
  email: string | null;
  /** Distancia al punto buscado (tu ubicación o la dirección escrita) */
  distanciaKm: number;
  distanciaSedeKm: number;
  puntaje: number;
  razones: RazonPuntaje[];
  yaEnCrm: boolean;
}

export interface ResultadoBusquedaGeo {
  busquedaId: string;
  ubicacion: string;
  porGps: boolean;
  centro: { lat: number; lng: number };
  radioMetros: number;
  negocios: NegocioEncontrado[];
}

export interface Actividad {
  id: string;
  tipo: TipoActividad;
  titulo: string;
  clienteId?: string | null;
  cliente?: Pick<Cliente, 'id' | 'nombre'> | null;
  responsableId: string;
  responsable?: Pick<User, 'id' | 'nombre' | 'apellido'>;
  inicio: string;
  fin?: string | null;
  estado: EstadoActividad;
  notas?: string | null;
}

/** Evento unificado del calendario: actividades comerciales + órdenes de trabajo */
export interface EventoCalendario {
  id: string;
  origen: 'ACTIVIDAD' | 'ORDEN';
  tipo: TipoActividad | 'ORDEN';
  titulo: string;
  inicio: string;
  fin?: string | null;
  estado: string;
  clienteNombre?: string | null;
  responsable?: string | null;
  /** Lugar de la visita técnica o del servicio */
  direccion?: string | null;
  enlace: string;
}
