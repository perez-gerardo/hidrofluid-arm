import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EstadoAgente } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { SecretCryptoService } from '@/common/crypto/secret-crypto.service';
import { ActualizarMetaDto } from './dto/actualizar-meta.dto';
import { MetaGraphService } from './meta-graph.service';

export interface ConfiguracionMetaResumen {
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

const ID_SINGLETON = 'default';

@Injectable()
export class MetaCredencialesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly crypto: SecretCryptoService,
    private readonly metaGraph: MetaGraphService,
  ) {}

  async obtener(): Promise<ConfiguracionMetaResumen> {
    const config = await this.buscarOCrear();
    return this.aResumen(config);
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
    if (dto.pageId !== undefined) data.pageId = dto.pageId?.trim() || null;
    if (dto.igBusinessAccountId !== undefined) data.igBusinessAccountId = dto.igBusinessAccountId?.trim() || null;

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
    return this.aResumen(actualizado);
  }

  async probar(): Promise<{ exito: boolean; mensaje: string; config: ConfiguracionMetaResumen }> {
    const creds = await this.obtenerCredencialesDescifradas();
    if (!creds?.pageId || !creds.pageAccessToken) {
      throw new BadRequestException('Configura Page ID y Page Access Token antes de probar la conexión');
    }

    try {
      const pagina = await this.metaGraph.verificarPagina(creds.pageId, creds.pageAccessToken);
      let igUsername: string | null = null;
      if (creds.igBusinessAccountId) {
        const ig = await this.metaGraph.verificarInstagram(creds.igBusinessAccountId, creds.pageAccessToken);
        igUsername = ig.username;
      }
      const actualizado = await this.prisma.configuracionMeta.update({
        where: { id: ID_SINGLETON },
        data: {
          estado: EstadoAgente.CONECTADO,
          pageNombreCache: pagina.nombre,
          igUsernameCache: igUsername,
          ultimoError: null,
          ultimaPruebaAt: new Date(),
        },
      });
      return { exito: true, mensaje: `Conectado: ${pagina.nombre}${igUsername ? ` / @${igUsername}` : ''}`, config: this.aResumen(actualizado) };
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'Error de conexión con Meta';
      const fallo = await this.prisma.configuracionMeta.update({
        where: { id: ID_SINGLETON },
        data: { estado: EstadoAgente.ERROR, ultimoError: mensaje, ultimaPruebaAt: new Date() },
      });
      return { exito: false, mensaje, config: this.aResumen(fallo) };
    }
  }

  /** BD cifrada → fallback .env, mismo patrón que AgentesService.obtenerApiKeyGemini() */
  async obtenerCredencialesDescifradas(): Promise<{
    pageId: string;
    pageAccessToken: string;
    igBusinessAccountId: string | null;
  } | null> {
    const config = await this.buscarOCrear();

    let pageAccessToken: string | null = null;
    if (config.pageAccessTokenCifrado) {
      try {
        pageAccessToken = this.crypto.descifrar(config.pageAccessTokenCifrado);
      } catch {
        pageAccessToken = null;
      }
    }
    if (!pageAccessToken) {
      pageAccessToken = this.config.get<string>('META_PAGE_ACCESS_TOKEN') ?? null;
    }

    const pageId = config.pageId ?? this.config.get<string>('META_PAGE_ID') ?? null;
    const igBusinessAccountId = config.igBusinessAccountId ?? this.config.get<string>('META_IG_USER_ID') ?? null;

    if (!pageAccessToken || !pageId) return null;
    return { pageId, pageAccessToken, igBusinessAccountId };
  }

  private async buscarOCrear() {
    const existente = await this.prisma.configuracionMeta.findUnique({ where: { id: ID_SINGLETON } });
    if (existente) return existente;
    return this.prisma.configuracionMeta.create({ data: { id: ID_SINGLETON } });
  }

  private aResumen(config: {
    appId: string | null;
    appSecretCifrado: string | null;
    pageAccessTokenCifrado: string | null;
    pageId: string | null;
    igBusinessAccountId: string | null;
    pageNombreCache: string | null;
    igUsernameCache: string | null;
    estado: EstadoAgente;
    ultimoError: string | null;
    ultimaPruebaAt: Date | null;
  }): ConfiguracionMetaResumen {
    const enmascarar = (cifrado: string | null) => {
      if (!cifrado) return null;
      try {
        return this.crypto.enmascarar(this.crypto.descifrar(cifrado));
      } catch {
        return '••••••••';
      }
    };

    return {
      appId: config.appId,
      appSecretEnmascarado: enmascarar(config.appSecretCifrado),
      pageAccessTokenEnmascarado: enmascarar(config.pageAccessTokenCifrado),
      pageId: config.pageId,
      igBusinessAccountId: config.igBusinessAccountId,
      pageNombreCache: config.pageNombreCache,
      igUsernameCache: config.igUsernameCache,
      estado: config.estado,
      ultimoError: config.ultimoError,
      ultimaPruebaAt: config.ultimaPruebaAt?.toISOString() ?? null,
      configurado: Boolean(config.pageId && config.pageAccessTokenCifrado),
    };
  }
}
