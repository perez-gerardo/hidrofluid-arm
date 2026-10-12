import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import { EstadoAgente } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CacheService } from '@/modules/cache/cache.service';
import { SecretCryptoService } from '@/common/crypto/secret-crypto.service';
import { ActualizarMetaDto } from './dto/actualizar-meta.dto';
import { MetaGraphService } from './meta-graph.service';

export interface ConfiguracionMetaResumen {
  appId: string | null;
  appSecretEnmascarado: string | null;
  pageAccessTokenEnmascarado: string | null;
  pageId: string | null;
  igBusinessAccountId: string | null;
  adAccountId: string | null;
  wabaId: string | null;
  phoneNumberId: string | null;
  systemUserTokenEnmascarado: string | null;
  /** Se pega tal cual en Meta al configurar el webhook (no es un secreto de acceso) */
  webhookVerifyToken: string;
  pageNombreCache: string | null;
  igUsernameCache: string | null;
  estado: EstadoAgente;
  ultimoError: string | null;
  ultimaPruebaAt: string | null;
  configurado: boolean;
  /** Qué partes del sistema ya pueden funcionar con lo guardado (BD o variables de entorno) */
  capacidades: { paginas: boolean; publicidad: boolean; whatsapp: boolean; webhook: boolean; conversiones: boolean };
}

/** Todo lo que el sistema necesita para hablar con Meta, ya resuelto (BD descifrada primero, luego .env) */
export interface AjustesMeta {
  pageId: string | null;
  pageAccessToken: string | null;
  igBusinessAccountId: string | null;
  /** Siempre con el prefijo act_ */
  adAccountId: string | null;
  /** Token para Marketing API y WhatsApp: el del usuario del sistema; si no hay, el de la página */
  tokenApi: string | null;
  wabaId: string | null;
  phoneNumberId: string | null;
  appSecret: string | null;
  webhookVerifyToken: string;
  /** Dataset (píxel) de la Conversions API */
  datasetId: string | null;
}

const ID_SINGLETON = 'default';

export const conPrefijoAct = (id: string) => (id.startsWith('act_') ? id : `act_${id.replace(/\D/g, '')}`);

@Injectable()
export class MetaCredencialesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly crypto: SecretCryptoService,
    private readonly metaGraph: MetaGraphService,
    private readonly cache: CacheService,
  ) {}

  async obtener(): Promise<ConfiguracionMetaResumen> {
    const config = await this.buscarOCrear();
    return this.aResumen(config, await this.ajustes());
  }

  async actualizar(dto: ActualizarMetaDto): Promise<ConfiguracionMetaResumen> {
    const actual = await this.buscarOCrear();
    const data: Parameters<typeof this.prisma.configuracionMeta.update>[0]['data'] = {};

    if (dto.appId !== undefined) data.appId = dto.appId?.trim() || null;
    if (dto.appSecret !== undefined) {
      data.appSecretCifrado = dto.appSecret?.trim() ? this.crypto.cifrar(dto.appSecret.trim()) : null;
    }
    if (dto.pageAccessToken !== undefined) {
      data.pageAccessTokenCifrado = dto.pageAccessToken?.trim() ? this.crypto.cifrar(dto.pageAccessToken.trim()) : null;
      // Page Access Token de larga duración expira ~60 días tras emitirlo
      data.tokenExpiraAt = dto.pageAccessToken?.trim() ? new Date(Date.now() + 60 * 24 * 60 * 60 * 1000) : null;
    }
    if (dto.systemUserToken !== undefined) {
      data.systemUserTokenCifrado = dto.systemUserToken?.trim() ? this.crypto.cifrar(dto.systemUserToken.trim()) : null;
    }
    if (dto.pageId !== undefined) data.pageId = dto.pageId?.trim() || null;
    if (dto.igBusinessAccountId !== undefined) data.igBusinessAccountId = dto.igBusinessAccountId?.trim() || null;
    if (dto.adAccountId !== undefined) data.adAccountId = dto.adAccountId?.trim() ? conPrefijoAct(dto.adAccountId.trim()) : null;
    if (dto.wabaId !== undefined) data.wabaId = dto.wabaId?.trim() || null;
    if (dto.phoneNumberId !== undefined) data.phoneNumberId = dto.phoneNumberId?.trim() || null;

    const tienePageId = data.pageId !== undefined ? Boolean(data.pageId) : Boolean(actual.pageId);
    const tieneToken = data.pageAccessTokenCifrado !== undefined ? Boolean(data.pageAccessTokenCifrado) : Boolean(actual.pageAccessTokenCifrado);

    const actualizado = await this.prisma.configuracionMeta.update({
      where: { id: ID_SINGLETON },
      data: {
        ...data,
        estado: tienePageId && tieneToken ? EstadoAgente.CONECTADO : EstadoAgente.NO_CONFIGURADO,
        ultimoError: null,
      },
    });
    // El estado de las integraciones se cachea 60 s: tras cambiar una clave debe recalcularse al instante
    await this.cache.eliminar('integraciones:estado');
    return this.aResumen(actualizado, await this.ajustes());
  }

  /** Prueba cada parte configurada (página, Instagram, cuenta publicitaria, número de WhatsApp) */
  async probar(): Promise<{ exito: boolean; mensaje: string; config: ConfiguracionMetaResumen }> {
    await this.cache.eliminar('integraciones:estado');
    const a = await this.ajustes();
    const hayPagina = Boolean(a.pageId && a.pageAccessToken);
    const hayPublicidad = Boolean(a.adAccountId && a.tokenApi);
    const hayWhatsApp = Boolean(a.phoneNumberId && a.tokenApi);
    if (!hayPagina && !hayPublicidad && !hayWhatsApp) {
      throw new BadRequestException('Configura al menos la página (ID y token), la cuenta publicitaria o el número de WhatsApp antes de probar la conexión');
    }

    const partes: string[] = [];
    let pageNombre: string | null = null;
    let igUsername: string | null = null;
    try {
      if (hayPagina) {
        pageNombre = (await this.metaGraph.verificarPagina(a.pageId as string, a.pageAccessToken as string)).nombre;
        partes.push(pageNombre);
        if (a.igBusinessAccountId) {
          igUsername = (await this.metaGraph.verificarInstagram(a.igBusinessAccountId, a.pageAccessToken as string)).username;
          partes.push(`@${igUsername}`);
        }
      }
      if (hayPublicidad) {
        const c = await this.metaGraph.verificarCuentaPublicitaria(a.adAccountId as string, a.tokenApi as string);
        partes.push(`Anuncios: ${c.nombre} (${c.moneda})`);
      }
      if (hayWhatsApp) {
        const n = await this.metaGraph.verificarNumeroWhatsApp(a.phoneNumberId as string, a.tokenApi as string);
        partes.push(`WhatsApp: ${n.numero}`);
      }
      const actualizado = await this.prisma.configuracionMeta.update({
        where: { id: ID_SINGLETON },
        data: {
          estado: EstadoAgente.CONECTADO,
          ...(hayPagina && { pageNombreCache: pageNombre, igUsernameCache: igUsername }),
          ultimoError: null,
          ultimaPruebaAt: new Date(),
        },
      });
      return { exito: true, mensaje: `Conectado: ${partes.join(' · ')}`, config: await this.aResumen(actualizado, a) };
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'Error de conexión con Meta';
      const fallo = await this.prisma.configuracionMeta.update({
        where: { id: ID_SINGLETON },
        data: { estado: EstadoAgente.ERROR, ultimoError: mensaje, ultimaPruebaAt: new Date() },
      });
      return { exito: false, mensaje, config: await this.aResumen(fallo, a) };
    }
  }

  /** Primero lo guardado (cifrado) en la base de datos; si no hay, las variables META_* del .env */
  async obtenerCredencialesDescifradas(): Promise<{
    pageId: string;
    pageAccessToken: string;
    igBusinessAccountId: string | null;
  } | null> {
    const a = await this.ajustes();
    if (!a.pageAccessToken || !a.pageId) return null;
    return { pageId: a.pageId, pageAccessToken: a.pageAccessToken, igBusinessAccountId: a.igBusinessAccountId };
  }

  /** Configuración completa resuelta: BD (descifrada) con respaldo en variables de entorno */
  async ajustes(): Promise<AjustesMeta> {
    const c = await this.buscarOCrear();
    const descifrar = (cifrado: string | null) => {
      if (!cifrado) return null;
      try {
        return this.crypto.descifrar(cifrado);
      } catch {
        return null;
      }
    };
    const env = (nombre: string) => this.config.get<string>(nombre)?.trim() || null;

    const pageAccessToken = descifrar(c.pageAccessTokenCifrado) ?? env('META_PAGE_ACCESS_TOKEN');
    const systemUserToken = descifrar(c.systemUserTokenCifrado) ?? env('META_SYSTEM_USER_TOKEN');
    const adAccount = c.adAccountId ?? env('META_AD_ACCOUNT_ID');
    return {
      pageId: c.pageId ?? env('META_PAGE_ID'),
      pageAccessToken,
      igBusinessAccountId: c.igBusinessAccountId ?? env('META_IG_USER_ID'),
      adAccountId: adAccount ? conPrefijoAct(adAccount) : null,
      tokenApi: systemUserToken ?? pageAccessToken,
      wabaId: c.wabaId ?? env('META_WABA_ID'),
      phoneNumberId: c.phoneNumberId ?? env('META_PHONE_NUMBER_ID'),
      appSecret: descifrar(c.appSecretCifrado) ?? env('META_APP_SECRET'),
      webhookVerifyToken: await this.tokenDeVerificacion(c),
      datasetId: env('META_DATASET_ID'),
    };
  }

  /** El token con el que Meta verifica el webhook: se genera una vez y se guarda */
  private async tokenDeVerificacion(c: { webhookVerifyToken: string | null }): Promise<string> {
    if (c.webhookVerifyToken) return c.webhookVerifyToken;
    const envToken = this.config.get<string>('META_WEBHOOK_VERIFY_TOKEN')?.trim();
    const token = envToken || randomBytes(18).toString('hex');
    await this.prisma.configuracionMeta.update({ where: { id: ID_SINGLETON }, data: { webhookVerifyToken: token } });
    return token;
  }

  private async buscarOCrear() {
    return this.prisma.configuracionMeta.upsert({
      where: { id: ID_SINGLETON },
      update: {},
      create: { id: ID_SINGLETON },
    });
  }

  private async aResumen(
    config: {
      appId: string | null;
      appSecretCifrado: string | null;
      pageAccessTokenCifrado: string | null;
      systemUserTokenCifrado: string | null;
      pageId: string | null;
      igBusinessAccountId: string | null;
      adAccountId: string | null;
      wabaId: string | null;
      phoneNumberId: string | null;
      pageNombreCache: string | null;
      igUsernameCache: string | null;
      estado: EstadoAgente;
      ultimoError: string | null;
      ultimaPruebaAt: Date | null;
    },
    ajustes: AjustesMeta,
  ): Promise<ConfiguracionMetaResumen> {
    const enmascarar = (cifrado: string | null) => {
      if (!cifrado) return null;
      try {
        return this.crypto.enmascarar(this.crypto.descifrar(cifrado));
      } catch {
        return '••••••••';
      }
    };

    return {
      appId: config.appId ?? this.config.get<string>('META_APP_ID') ?? null,
      appSecretEnmascarado: enmascarar(config.appSecretCifrado) ?? (ajustes.appSecret ? this.crypto.enmascarar(ajustes.appSecret) : null),
      pageAccessTokenEnmascarado: enmascarar(config.pageAccessTokenCifrado),
      pageId: config.pageId,
      igBusinessAccountId: config.igBusinessAccountId,
      adAccountId: ajustes.adAccountId,
      wabaId: ajustes.wabaId,
      phoneNumberId: ajustes.phoneNumberId,
      systemUserTokenEnmascarado: enmascarar(config.systemUserTokenCifrado),
      webhookVerifyToken: ajustes.webhookVerifyToken,
      pageNombreCache: config.pageNombreCache,
      igUsernameCache: config.igUsernameCache,
      estado: config.estado,
      ultimoError: config.ultimoError,
      ultimaPruebaAt: config.ultimaPruebaAt?.toISOString() ?? null,
      configurado: Boolean(ajustes.pageId && ajustes.pageAccessToken),
      capacidades: {
        paginas: Boolean(ajustes.pageId && ajustes.pageAccessToken),
        publicidad: Boolean(ajustes.adAccountId && ajustes.tokenApi),
        whatsapp: Boolean(ajustes.phoneNumberId && ajustes.tokenApi),
        webhook: Boolean(ajustes.appSecret),
        conversiones: Boolean(ajustes.datasetId && ajustes.tokenApi),
      },
    };
  }
}
