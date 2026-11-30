import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CacheService } from '@/modules/cache/cache.service';
import { MetaCredencialesService } from '@/modules/meta/meta-credenciales.service';
import { MetaGraphService } from '@/modules/meta/meta-graph.service';
import { ClaudeService } from '@/modules/ai/claude.service';
import { CredencialesService } from '@/common/credenciales/credenciales.service';

export type EstadoIntegracion = 'CONECTADO' | 'ERROR' | 'PENDIENTE';

export interface Integracion {
  id: 'postgres' | 'osm' | 'brevo' | 'meta' | 'whatsapp' | 'claude' | 'zoho' | 'github' | 'higgsfield';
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
    private readonly claude_: ClaudeService,
    // Opcional: las pruebas antiguas construyen el servicio sin él
    private readonly credenciales?: CredencialesService,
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
      ...(this.credenciales ? [this.zoho(), this.github(), this.higgsfield()] : []),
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

  /** Distingue 'no hay app', 'hay app pero falta el token' y 'token que funciona o que falló' (página y anuncios) */
  async meta(): Promise<Integracion> {
    const hayApp = Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
    const a = await this.metaCredenciales.ajustes();
    const hayPagina = Boolean(a.pageId && a.pageAccessToken);
    const hayAnuncios = Boolean(a.adAccountId && a.tokenApi);
    if (!hayPagina && !hayAnuncios) {
      return {
        id: 'meta',
        estado: 'PENDIENTE',
        detalle: hayApp
          ? 'La app de Meta está configurada, pero falta el token de acceso y la cuenta publicitaria'
          : 'Falta crear la app de Meta y su token de acceso',
      };
    }
    try {
      const partes: string[] = [];
      if (hayPagina) partes.push(`Página «${(await this.metaGraph.verificarPagina(a.pageId as string, a.pageAccessToken as string)).nombre}»`);
      if (hayAnuncios) {
        const c = await this.metaGraph.verificarCuentaPublicitaria(a.adAccountId as string, a.tokenApi as string);
        partes.push(`Anuncios «${c.nombre}» (${c.moneda})`);
      }
      return { id: 'meta', estado: 'CONECTADO', detalle: `${partes.join(' · ')} accesible` };
    } catch (error) {
      return { id: 'meta', estado: 'ERROR', detalle: error instanceof Error ? error.message : 'Meta rechazó la conexión' };
    }
  }

  async whatsapp(): Promise<Integracion> {
    const a = await this.metaCredenciales.ajustes();
    if (!a.phoneNumberId || !a.tokenApi) {
      return { id: 'whatsapp', estado: 'PENDIENTE', detalle: 'Falta el número de WhatsApp Business (ID del número) y el token en Configuración' };
    }
    try {
      const n = await this.metaGraph.verificarNumeroWhatsApp(a.phoneNumberId, a.tokenApi);
      return { id: 'whatsapp', estado: 'CONECTADO', detalle: `Número ${n.numero} (${n.nombre})${a.appSecret ? '' : '. Falta el secreto de la app para recibir mensajes'}` };
    } catch (error) {
      return { id: 'whatsapp', estado: 'ERROR', detalle: error instanceof Error ? error.message : 'Meta rechazó el número de WhatsApp' };
    }
  }

  /** Comprueba la clave con una consulta gratuita (lista de modelos): no gasta créditos */
  async claude(): Promise<Integracion> {
    if (!this.claude_.disponible()) return { id: 'claude', estado: 'PENDIENTE', detalle: 'Falta ANTHROPIC_API_KEY y créditos' };
    try {
      const res = await fetch('https://api.anthropic.com/v1/models?limit=1', {
        headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY as string, 'anthropic-version': '2023-06-01' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) return { id: 'claude', estado: 'CONECTADO', detalle: `Clave válida · modelo ${this.claude_.modelo}` };
      if (res.status === 401) return { id: 'claude', estado: 'ERROR', detalle: 'Claude rechazó la clave de API (incorrecta o revocada)' };
      return { id: 'claude', estado: 'ERROR', detalle: `Claude respondió con el error ${res.status}` };
    } catch {
      return { id: 'claude', estado: 'ERROR', detalle: 'No se pudo comunicar con Claude' };
    }
  }

  /** Bandejas de Zoho Mail conectadas (sin salir a la red: el estado lo actualiza la pantalla Correo al usarlas) */
  async zoho(): Promise<Integracion> {
    const cuentas = await this.credenciales!.listar<{ email?: string }>('zoho:cuenta:');
    if (!cuentas.length) {
      const app = await this.credenciales!.leer('zoho');
      return {
        id: 'zoho',
        estado: 'PENDIENTE',
        detalle: app || process.env.ZOHO_CLIENT_ID ? 'App de Zoho guardada: falta conectar las bandejas en Correo' : 'Crea la app en api-console.zoho.com y conéctala en la pantalla Correo',
      };
    }
    const conError = cuentas.filter((c) => c.estado === 'ERROR');
    return {
      id: 'zoho',
      estado: conError.length ? 'ERROR' : 'CONECTADO',
      detalle: conError.length
        ? `Revisar ${conError.map((c) => c.config.email).join(', ')}: ${conError[0].ultimoError ?? 'Zoho rechazó el acceso'}`
        : `${cuentas.length} bandeja(s): ${cuentas.map((c) => c.config.email).join(', ')}`,
    };
  }

  /** Token de GitHub para publicar la vitrina de la página web */
  async github(): Promise<Integracion> {
    const repo = process.env.GITHUB_LANDING_REPO || 'HidroFluid/landing-page-hidrofluid';
    if (process.env.GITHUB_LANDING_TOKEN) return { id: 'github', estado: 'CONECTADO', detalle: `Token del servidor para ${repo}` };
    const guardada = await this.credenciales!.leer<{ login?: string }>('github');
    if (!guardada?.secretos.token) return { id: 'github', estado: 'PENDIENTE', detalle: 'Falta el token de GitHub (se pega en Página web)' };
    return { id: 'github', estado: 'CONECTADO', detalle: `${repo}${guardada.config.login ? ` · conectado como ${guardada.config.login}` : ''}` };
  }

  /** Clave de API de Higgsfield para el Estudio de imágenes */
  async higgsfield(): Promise<Integracion> {
    if (process.env.HF_CREDENTIALS) return { id: 'higgsfield', estado: 'CONECTADO', detalle: 'Clave de API definida en el servidor' };
    const guardada = await this.credenciales!.leer('higgsfield');
    return guardada?.secretos.keySecret
      ? { id: 'higgsfield', estado: 'CONECTADO', detalle: 'Clave de API guardada; el saldo se lleva en el Estudio de imágenes' }
      : { id: 'higgsfield', estado: 'PENDIENTE', detalle: 'Falta la clave de API (se pega en el Estudio de imágenes)' };
  }

  /**
   * Módulos opcionales que tienen su conexión lista. El menú solo muestra los que funcionan
   * (el asesor pidió no enseñar pantallas a medias). Consulta solo la base: no sale a la red.
   */
  async modulosActivos(): Promise<{ correo: boolean; imagenes: boolean }> {
    if (!this.credenciales) return { correo: false, imagenes: false };
    const [cuentas, higgsfield] = await Promise.all([this.credenciales.listar('zoho:cuenta:'), this.credenciales.leer('higgsfield')]);
    return {
      correo: cuentas.length > 0,
      imagenes: Boolean(process.env.HF_CREDENTIALS || higgsfield?.secretos.keySecret),
    };
  }
}
