import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Caché compartida en Redis — vive en el proceso de Redis, no en la memoria del proceso Node.
 * A diferencia de un Map en memoria, sobrevive a un restart/redeploy del backend y se comparte
 * entre instancias si algún día corre más de una réplica de la API.
 *
 * Es un complemento de rendimiento, no una dependencia dura: si Redis no responde, cada método
 * falla en silencio (log de warning una sola vez) y el caller debe recalcular el valor — nunca
 * tira la request abajo por un problema de caché.
 */
@Injectable()
export class RedisCacheService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisCacheService.name);
  private readonly client: Redis;
  private avisoCaido = false;

  constructor(config: ConfigService) {
    const url = config.get<string>('REDIS_URL', 'redis://localhost:6379');
    this.client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null, // no reintentar conexión indefinidamente
    });
    this.client.on('error', (err) => {
      if (!this.avisoCaido) {
        this.logger.warn(`Redis no disponible, la caché queda desactivada hasta que vuelva: ${err.message}`);
        this.avisoCaido = true;
      }
    });
  }

  async onModuleDestroy() {
    this.client.disconnect();
  }

  async obtener<T>(clave: string): Promise<T | null> {
    try {
      const raw = await this.client.get(clave);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  async guardar(clave: string, valor: unknown, ttlSegundos: number): Promise<void> {
    try {
      await this.client.set(clave, JSON.stringify(valor), 'EX', ttlSegundos);
    } catch {
      /* sin caché esta vez, no es crítico */
    }
  }

  async eliminar(...claves: string[]): Promise<void> {
    if (claves.length === 0) return;
    try {
      await this.client.del(...claves);
    } catch {
      /* sin caché esta vez, no es crítico */
    }
  }
}
