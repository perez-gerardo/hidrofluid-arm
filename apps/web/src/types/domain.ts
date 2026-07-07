export type Rol = 'ADMIN' | 'GERENTE' | 'TECNICO';
export type TipoCliente = 'EMPRESA' | 'PERSONA_NATURAL';
export type EstadoCotizacion = 'BORRADOR' | 'ENVIADA' | 'APROBADA' | 'RECHAZADA' | 'VENCIDA' | 'CONVERTIDA_OT';
export type EstadoOT = 'PENDIENTE' | 'EN_PROCESO' | 'COMPLETADA' | 'CANCELADA';
export type Prioridad = 'BAJA' | 'MEDIA' | 'ALTA' | 'URGENTE';
export type TipoImagen = 'ANTES' | 'DURANTE' | 'DESPUES' | 'EVIDENCIA_GENERAL';
export type Plataforma = 'FACEBOOK' | 'INSTAGRAM' | 'THREADS';
export type EstadoContenido = 'BORRADOR' | 'APROBADO' | 'PUBLICADO' | 'RECHAZADO';
export type TipoProveedorIa = 'GEMINI' | 'CLOUDINARY' | 'OLLAMA';
export type EstadoAgente = 'CONECTADO' | 'ERROR' | 'NO_CONFIGURADO' | 'INACTIVO';
export type Moneda = 'PEN' | 'USD';

export interface User {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  telefono?: string;
  rol: Rol;
  activo: boolean;
}

export interface Cliente {
  id: string;
  tipoCliente: TipoCliente;
  nombre: string;
  razonSocial?: string;
  ruc?: string;
  contactoPrincipal?: string;
  telefono: string;
  email?: string;
  direccion?: string;
  notas?: string;
  activo: boolean;
  createdAt: string;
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
  imagenes?: Imagen[];
  createdAt: string;
}

export interface Imagen {
  id: string;
  ordenId: string;
  url: string;
  publicId: string;
  tipo: TipoImagen;
  nombre?: string;
}

export interface PublicacionRedSocial {
  id: string;
  contenidoId: string;
  plataforma: Plataforma;
  /** Reusa EstadoAgente: NO_CONFIGURADO=pendiente, CONECTADO=publicado, ERROR=fallo */
  estado: EstadoAgente;
  postId?: string;
  postUrl?: string;
  ultimoError?: string;
  publicadoAt?: string;
}

export interface ContenidoMarketing {
  id: string;
  ordenId?: string;
  titulo: string;
  texto: string;
  hashtags: string[];
  imagenUrl?: string;
  plataforma: Plataforma[];
  estado: EstadoContenido;
  publicadoAt?: string;
  postId?: string;
  postUrl?: string;
  publicaciones?: PublicacionRedSocial[];
  createdAt: string;
}

export interface ConfiguracionMeta {
  appId: string | null;
  appSecretEnmascarado: string | null;
  pageAccessTokenEnmascarado: string | null;
  pageId: string | null;
  igBusinessAccountId: string | null;
  pageNombreCache: string | null;
  igUsernameCache: string | null;
  estado: EstadoAgente;
  ultimoError: string | null;
  ultimaPruebaAt: string | null;
  configurado: boolean;
}

export interface AgenteIa {
  id: string;
  tipo: TipoProveedorIa;
  nombre: string;
  modelo: string;
  activo: boolean;
  estado: EstadoAgente;
  apiKeyEnmascarada: string | null;
  cloudName: string | null;
  baseUrl: string | null;
  tokensEntrada: number;
  tokensSalida: number;
  tokensTotal: number;
  solicitudes: number;
  ultimoError: string | null;
  ultimaPruebaAt: string | null;
  configurado: boolean;
  usadoPor: string[];
}
