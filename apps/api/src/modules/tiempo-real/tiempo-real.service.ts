import { Injectable } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';
import { CacheService } from '@/modules/cache/cache.service';

/** Conjuntos de datos que el frontend puede volver a pedir cuando cambian */
export type Recurso = 'clientes' | 'cotizaciones' | 'ordenes' | 'calendario' | 'dashboard' | 'users' | 'campanas' | 'whatsapp' | 'agentes';

export interface CambioDatos {
  recursos: Recurso[];
  fecha: string;
}

/**
 * Qué datos quedan desactualizados según el primer segmento de la ruta modificada.
 * Incluye los efectos cruzados: crear una OT cambia el estado de la cotización y aparece en el
 * calendario; agendar una actividad puede pasar un PROSPECTO a LEAD.
 */
const AFECTADOS: Record<string, Recurso[]> = {
  clientes: ['clientes', 'dashboard'],
  prospeccion: ['clientes', 'dashboard'],
  cotizaciones: ['cotizaciones', 'clientes', 'dashboard'],
  ordenes: ['ordenes', 'cotizaciones', 'calendario', 'dashboard'],
  actividades: ['calendario', 'clientes'],
  users: ['users', 'ordenes'],
  campanas: ['campanas', 'dashboard'],
  whatsapp: ['whatsapp', 'clientes', 'dashboard'],
  agentes: ['agentes', 'calendario', 'clientes', 'campanas', 'dashboard'],
};

/** Operaciones que no modifican datos aunque usen POST */
const SIN_CAMBIOS = [/^cotizaciones\/vista-previa$/, /^prospeccion\/buscar$/, /^meta\/credenciales\/probar$/];

/**
 * Bus de cambios en tiempo real (Server-Sent Events). Un solo proceso de API, así que basta un
 * Subject en memoria; si algún día hay varias instancias, se reemplaza por Postgres LISTEN/NOTIFY.
 */
@Injectable()
export class TiempoRealService {
  private readonly cambios = new Subject<CambioDatos>();

  constructor(private readonly cache: CacheService) {}

  get flujo(): Observable<CambioDatos> {
    return this.cambios.asObservable();
  }

  /** Recursos afectados por una escritura en `ruta` (sin el prefijo /api/v1/), o [] si no aplica */
  recursosDeRuta(ruta: string): Recurso[] {
    if (SIN_CAMBIOS.some((patron) => patron.test(ruta))) return [];
    return AFECTADOS[ruta.split('/')[0]] ?? [];
  }

  async publicar(recursos: Recurso[]): Promise<void> {
    if (recursos.length === 0) return;
    // La caché del servidor se invalida en el acto para que el refresco del cliente traiga datos nuevos
    if (recursos.includes('dashboard')) await this.cache.eliminarPrefijo('dashboard:');
    if (recursos.includes('clientes')) await this.cache.eliminarPrefijo('clientes:');
    if (recursos.includes('users')) await this.cache.eliminarPrefijo('users:');
    this.cambios.next({ recursos, fecha: new Date().toISOString() });
  }
}
