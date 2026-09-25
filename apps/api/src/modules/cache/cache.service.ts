import { Injectable } from '@nestjs/common';

interface Entrada {
  valor: string;
  expiraEn: number;
}

/**
 * Caché en memoria del proceso. Reemplaza a Redis: con un solo servidor y pocos usuarios,
 * un servicio externo más no se justifica. Se pierde al reiniciar la API, y los callers ya
 * recalculan el valor cuando no está.
 */
@Injectable()
export class CacheService {
  private readonly entradas = new Map<string, Entrada>();

  async obtener<T>(clave: string): Promise<T | null> {
    const entrada = this.entradas.get(clave);
    if (!entrada) return null;
    if (entrada.expiraEn <= Date.now()) {
      this.entradas.delete(clave);
      return null;
    }
    return JSON.parse(entrada.valor) as T;
  }

  async guardar(clave: string, valor: unknown, ttlSegundos: number): Promise<void> {
    this.entradas.set(clave, {
      valor: JSON.stringify(valor),
      expiraEn: Date.now() + ttlSegundos * 1000,
    });
  }

  async eliminar(...claves: string[]): Promise<void> {
    for (const clave of claves) this.entradas.delete(clave);
  }

  async eliminarPrefijo(prefijo: string): Promise<void> {
    for (const clave of this.entradas.keys()) {
      if (clave.startsWith(prefijo)) this.entradas.delete(clave);
    }
  }
}
