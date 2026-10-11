import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CacheService } from '@/modules/cache/cache.service';
import { MetaCredencialesService } from '@/modules/meta/meta-credenciales.service';
import { MetaGraphService } from '@/modules/meta/meta-graph.service';

export type EstadoIntegracion = 'CONECTADO' | 'ERROR' | 'PENDIENTE';

export interface Integracion {
  id: 'postgres' | 'osm' | 'brevo' | 'meta' | 'whatsapp' | 'claude';
  estado: EstadoIntegracion;
  /** Qué se comprobó o qué falta, en español, para mostrarlo tal cual */
  detalle: string;
}

const CLAVE_CACHE = 'integraciones:estado';
// Se comprueba contra servicios externos: no en cada visita a la pantalla
const CACHE_SEGUNDOS = 60;
const TIMEOUT_MS = 4_000;

/** Estado REAL de cada servicio conectado, para la pantalla Configuración (antes eran textos fijos) */
@Injectable()
export class IntegracionesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly metaCredenciales: MetaCredencialesService,
    private readonly metaGraph: MetaGraphService,
  ) {}

  async estado(): Promise<Integracion[]> {
    const cacheado = await this.cache.obtener<Integracion[]>(CLAVE_CACHE);
    if (cacheado) return cacheado;

    const resultado = await Promise.all([
      this.postgres(),
      this.osm(),
      this.brevo(),
      this.meta(),
      this.whatsapp(),
      this.claude(),
    ]);
    await this.cache.guardar(CLAVE_CACHE, resultado, CACHE_SEGUNDOS);
    return resultado;
  }

  private async postgres(): Promise<Integracion> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { id: 'postgres', estado: 'CONECTADO', detalle: 'La base de datos responde' };
    } catch {
      return { id: 'postgres', estado: 'ERROR', detalle: 'No se pudo consultar la base de datos' };
    }
  }

  private osm(): Integracion {
    return { id: 'osm', estado: 'CONECTADO', detalle: 'Servicio público: no necesita clave' };
  }

  /** Prueba la clave contra Brevo. Aquí aparece el bloqueo por IP desconocida que impedía enviar los correos */
  async brevo(): Promise<Integracion> {
    const clave = process.env.BREVO_API_KEY;
    if (!clave) return { id: 'brevo', estado: 'PENDIENTE', detalle: 'Falta BREVO_API_KEY en la configuración del servidor' };
    try {
      const res = await fetch('https://api.brevo.com/v3/account', {
        headers: { 'api-key': clave, accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) return { id: 'brevo', estado: 'CONECTADO', detalle: 'La clave es válida y este servidor puede enviar correos' };

      const cuerpo = (await res.json().catch(() => ({}))) as { message?: string };
      if (res.status === 401 && /unrecognised IP/i.test(cuerpo.message ?? '')) {
        return {
          id: 'brevo',
          estado: 'ERROR',
          detalle: 'Brevo bloquea la IP de este servidor. Autorízala en Brevo → Seguridad → IP autorizadas o desactiva el bloqueo.',
        };
      }
      if (res.status === 401) return { id: 'brevo', estado: 'ERROR', detalle: 'Brevo rechazó la clave de API (revocada o incorrecta)' };
      return { id: 'brevo', estado: 'ERROR', detalle: `Brevo respondió con el error ${res.status}` };
    } catch {
      return { id: 'brevo', estado: 'ERROR', detalle: 'No se pudo comunicar con Brevo' };
    }
  }

  /** Distingue "no hay app", "hay app pero falta el token de la página" y "token que funciona o que falló" */
  async meta(): Promise<Integracion> {
    const hayApp = Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
    const creds = await this.metaCredenciales.obtenerCredencialesDescifradas();
    if (!creds) {
      return {
        id: 'meta',
        estado: 'PENDIENTE',
        detalle: hayApp
          ? 'La app de Meta está configurada, pero falta el token de acceso de la página'
          : 'Falta crear la app de Meta y su token de acceso',
      };
    }
    try {
      const pagina = await this.metaGraph.verificarPagina(creds.pageId, creds.pageAccessToken);
      return { id: 'meta', estado: 'CONECTADO', detalle: `Página «${pagina.nombre}» accesible` };
    } catch (error) {
      return { id: 'meta', estado: 'ERROR', detalle: error instanceof Error ? error.message : 'Meta rechazó la conexión' };
    }
  }

  private whatsapp(): Integracion {
    return { id: 'whatsapp', estado: 'PENDIENTE', detalle: 'Falta el número de WhatsApp Business y la verificación del negocio en Meta' };
  }

  private claude(): Integracion {
    return process.env.ANTHROPIC_API_KEY
      ? { id: 'claude', estado: 'CONECTADO', detalle: 'Clave configurada (todavía no se usa: los agentes llegan en el sprint 5)' }
      : { id: 'claude', estado: 'PENDIENTE', detalle: 'Falta ANTHROPIC_API_KEY y créditos' };
  }
}
