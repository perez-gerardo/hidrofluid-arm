import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EstadoAgente, TipoProveedorIa } from '@prisma/client';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { v2 as cloudinary } from 'cloudinary';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { SecretCryptoService } from '@/common/crypto/secret-crypto.service';
import { ActualizarAgenteDto } from './dto/actualizar-agente.dto';

export interface AgenteResumen {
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

const AGENTES_DEFAULT: Record<
  TipoProveedorIa,
  { nombre: string; modelo: string; usadoPor: string[] }
> = {
  GEMINI: {
    nombre: 'Google Gemini',
    modelo: 'gemini-1.5-flash',
    usadoPor: ['Generador IA', 'Captions', 'Imagen (Imagen 3)'],
  },
  CLOUDINARY: {
    nombre: 'Cloudinary',
    modelo: 'Media CDN',
    usadoPor: ['Banco de Contenido', 'Fotos OT', 'Imágenes generadas'],
  },
  OLLAMA: {
    nombre: 'Ollama (local)',
    modelo: 'llama3.2',
    usadoPor: ['Generador IA (fallback local)', 'Texto offline'],
  },
};

@Injectable()
export class AgentesService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly crypto: SecretCryptoService,
  ) {}

  async onModuleInit() {
    await this.inicializarDesdeEnv();
  }

  async listar(): Promise<AgenteResumen[]> {
    try {
      let agentes = await this.prisma.configuracionAgente.findMany({
        orderBy: { tipo: 'asc' },
      });
      if (agentes.length === 0) {
        await this.inicializarDesdeEnv();
        agentes = await this.prisma.configuracionAgente.findMany({ orderBy: { tipo: 'asc' } });
      }
      return agentes.map((a) => this.aResumen(a));
    } catch {
      return this.listarFallback();
    }
  }

  /** Fallback si la migración aún no corrió — la UI sigue mostrando formularios */
  private listarFallback(): AgenteResumen[] {
    return (Object.keys(AGENTES_DEFAULT) as TipoProveedorIa[]).map((tipo) => ({
      id: `fallback-${tipo}`,
      tipo,
      nombre: AGENTES_DEFAULT[tipo].nombre,
      modelo: AGENTES_DEFAULT[tipo].modelo,
      activo: true,
      estado: EstadoAgente.NO_CONFIGURADO,
      apiKeyEnmascarada: null,
      cloudName: null,
      baseUrl: tipo === 'OLLAMA' ? 'http://localhost:11434' : null,
      tokensEntrada: 0,
      tokensSalida: 0,
      tokensTotal: 0,
      solicitudes: 0,
      ultimoError: 'Ejecuta: cd packages/database && npx prisma migrate deploy',
      ultimaPruebaAt: null,
      configurado: false,
      usadoPor: AGENTES_DEFAULT[tipo].usadoPor,
    }));
  }

  async actualizar(tipo: TipoProveedorIa, dto: ActualizarAgenteDto) {
    const agente = await this.buscarPorTipo(tipo);
    const data: Parameters<typeof this.prisma.configuracionAgente.update>[0]['data'] = {};

    // dto.apiKey?.trim() en vez de dto.apiKey.trim(): si algún cliente (Postman, app móvil
    // futura) envía explícitamente `null` para limpiar la credencial, esto no debe tirar
    // un TypeError — el frontend actual nunca lo hace, pero la API no debería asumirlo.
    if (dto.apiKey !== undefined) {
      data.apiKeyCifrada = dto.apiKey?.trim() ? this.crypto.cifrar(dto.apiKey.trim()) : null;
    }
    if (dto.apiSecret !== undefined) {
      data.apiSecretCifrada = dto.apiSecret?.trim() ? this.crypto.cifrar(dto.apiSecret.trim()) : null;
    }
    if (dto.cloudName !== undefined) data.cloudName = dto.cloudName?.trim() || null;
    if (dto.baseUrl !== undefined) data.baseUrl = dto.baseUrl?.trim() || null;
    if (dto.modelo !== undefined) data.modelo = dto.modelo?.trim();
    if (dto.activo !== undefined) data.activo = dto.activo;

    // Recalcular estado contra el resultado final (no solo lo que llegó en este request):
    // si se limpia la API key, debe volver a NO_CONFIGURADO en vez de quedar "CONECTADO" stale.
    const tieneApiKey = data.apiKeyCifrada !== undefined ? Boolean(data.apiKeyCifrada) : Boolean(agente.apiKeyCifrada);
    const tieneApiSecret = data.apiSecretCifrada !== undefined ? Boolean(data.apiSecretCifrada) : Boolean(agente.apiSecretCifrada);
    const tieneCloudName = data.cloudName !== undefined ? Boolean(data.cloudName) : Boolean(agente.cloudName);
    const tieneBaseUrl = data.baseUrl !== undefined ? Boolean(data.baseUrl) : Boolean(agente.baseUrl);

    const quedaConfigurado =
      tipo === TipoProveedorIa.CLOUDINARY
        ? tieneApiKey && tieneApiSecret && tieneCloudName
        : tipo === TipoProveedorIa.OLLAMA
          ? tieneBaseUrl
          : tieneApiKey;

    const actualizado = await this.prisma.configuracionAgente.update({
      where: { id: agente.id },
      data: {
        ...data,
        estado: quedaConfigurado ? EstadoAgente.CONECTADO : EstadoAgente.NO_CONFIGURADO,
        ultimoError: null,
      },
    });

    return this.aResumen(actualizado);
  }

  async probar(tipo: TipoProveedorIa) {
    const agente = await this.buscarPorTipo(tipo);

    try {
      if (tipo === TipoProveedorIa.GEMINI) {
        await this.probarGemini(agente);
      } else if (tipo === TipoProveedorIa.CLOUDINARY) {
        await this.probarCloudinary();
      } else {
        await this.probarOllama(agente);
      }

      const ok = await this.prisma.configuracionAgente.update({
        where: { id: agente.id },
        data: { estado: EstadoAgente.CONECTADO, ultimoError: null, ultimaPruebaAt: new Date() },
      });
      return { exito: true, mensaje: 'Conexión exitosa', agente: this.aResumen(ok) };
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'Error de conexión';
      const fallo = await this.prisma.configuracionAgente.update({
        where: { id: agente.id },
        data: { estado: EstadoAgente.ERROR, ultimoError: mensaje, ultimaPruebaAt: new Date() },
      });
      return { exito: false, mensaje, agente: this.aResumen(fallo) };
    }
  }

  /** API key Gemini: BD cifrada → fallback .env */
  async obtenerApiKeyGemini(): Promise<string | null> {
    const agente = await this.prisma.configuracionAgente.findUnique({
      where: { tipo: TipoProveedorIa.GEMINI },
    });
    if (agente?.activo && agente.apiKeyCifrada) {
      try {
        return this.crypto.descifrar(agente.apiKeyCifrada);
      } catch {
        /* fallback env */
      }
    }
    const env = this.config.get<string>('GEMINI_API_KEY');
    return env && env !== 'AIza...' ? env : null;
  }

  async obtenerModeloGemini(): Promise<string> {
    const agente = await this.prisma.configuracionAgente.findUnique({
      where: { tipo: TipoProveedorIa.GEMINI },
    });
    return agente?.modelo || 'gemini-1.5-flash';
  }

  async obtenerCredencialesCloudinary(): Promise<{
    cloud_name: string;
    api_key: string;
    api_secret: string;
  } | null> {
    const agente = await this.prisma.configuracionAgente.findUnique({
      where: { tipo: TipoProveedorIa.CLOUDINARY },
    });

    if (agente?.activo && agente.apiKeyCifrada && agente.apiSecretCifrada && agente.cloudName) {
      try {
        return {
          cloud_name: agente.cloudName,
          api_key: this.crypto.descifrar(agente.apiKeyCifrada),
          api_secret: this.crypto.descifrar(agente.apiSecretCifrada),
        };
      } catch {
        /* fallback a env vars si las credenciales de BD están corruptas */
      }
    }

    const cloud_name = this.config.get<string>('CLOUDINARY_CLOUD_NAME') ?? '';
    const api_key = this.config.get<string>('CLOUDINARY_API_KEY') ?? '';
    const api_secret = this.config.get<string>('CLOUDINARY_API_SECRET') ?? '';

    if (!cloud_name || !api_key || !api_secret) return null;

    return { cloud_name, api_key, api_secret };
  }

  async obtenerOllamaBaseUrl(): Promise<string | null> {
    const agente = await this.prisma.configuracionAgente.findUnique({
      where: { tipo: TipoProveedorIa.OLLAMA },
    });
    if (agente?.activo && agente.baseUrl) return agente.baseUrl;
    return this.config.get<string>('OLLAMA_BASE_URL') ?? null;
  }

  async registrarUsoGemini(tokensEntrada: number, tokensSalida: number) {
    await this.prisma.configuracionAgente.updateMany({
      where: { tipo: TipoProveedorIa.GEMINI },
      data: {
        tokensEntrada: { increment: tokensEntrada },
        tokensSalida: { increment: tokensSalida },
        solicitudes: { increment: 1 },
      },
    });
  }

  async registrarUsoCloudinary() {
    await this.prisma.configuracionAgente.updateMany({
      where: { tipo: TipoProveedorIa.CLOUDINARY },
      data: { solicitudes: { increment: 1 } },
    });
  }

  crearClienteGemini(apiKey: string) {
    return new GoogleGenerativeAI(apiKey);
  }

  private async buscarPorTipo(tipo: TipoProveedorIa) {
    const agente = await this.prisma.configuracionAgente.findUnique({ where: { tipo } });
    if (!agente) throw new NotFoundException(`Agente ${tipo} no encontrado`);
    return agente;
  }

  private aResumen(agente: {
    id: string;
    tipo: TipoProveedorIa;
    nombre: string;
    modelo: string;
    activo: boolean;
    estado: EstadoAgente;
    apiKeyCifrada: string | null;
    apiSecretCifrada: string | null;
    cloudName: string | null;
    baseUrl: string | null;
    tokensEntrada: number;
    tokensSalida: number;
    solicitudes: number;
    ultimoError: string | null;
    ultimaPruebaAt: Date | null;
  }): AgenteResumen {
    let apiKeyEnmascarada: string | null = null;
    if (agente.apiKeyCifrada) {
      try {
        apiKeyEnmascarada = this.crypto.enmascarar(this.crypto.descifrar(agente.apiKeyCifrada));
      } catch {
        apiKeyEnmascarada = '••••••••';
      }
    }

    const configurado =
      agente.tipo === TipoProveedorIa.CLOUDINARY
        ? Boolean(agente.apiKeyCifrada && agente.apiSecretCifrada && agente.cloudName)
        : agente.tipo === TipoProveedorIa.OLLAMA
          ? Boolean(agente.baseUrl)
          : Boolean(agente.apiKeyCifrada);

    return {
      id: agente.id,
      tipo: agente.tipo,
      nombre: agente.nombre,
      modelo: agente.modelo,
      activo: agente.activo,
      estado: agente.estado,
      apiKeyEnmascarada,
      cloudName: agente.cloudName,
      baseUrl: agente.baseUrl,
      tokensEntrada: agente.tokensEntrada,
      tokensSalida: agente.tokensSalida,
      tokensTotal: agente.tokensEntrada + agente.tokensSalida,
      solicitudes: agente.solicitudes,
      ultimoError: agente.ultimoError,
      ultimaPruebaAt: agente.ultimaPruebaAt?.toISOString() ?? null,
      configurado,
      usadoPor: AGENTES_DEFAULT[agente.tipo].usadoPor,
    };
  }

  private async inicializarDesdeEnv() {
    for (const tipo of Object.values(TipoProveedorIa)) {
      const existe = await this.prisma.configuracionAgente.findUnique({ where: { tipo } });
      if (existe) continue;

      const def = AGENTES_DEFAULT[tipo];
      let apiKeyCifrada: string | null = null;
      let apiSecretCifrada: string | null = null;
      let cloudName: string | null = null;
      let baseUrl: string | null = null;
      let estado: EstadoAgente = EstadoAgente.NO_CONFIGURADO;

      if (tipo === TipoProveedorIa.GEMINI) {
        const key = this.config.get<string>('GEMINI_API_KEY');
        if (key && key !== 'AIza...') {
          apiKeyCifrada = this.crypto.cifrar(key);
          estado = EstadoAgente.CONECTADO;
        }
      } else if (tipo === TipoProveedorIa.CLOUDINARY) {
        const cn = this.config.get<string>('CLOUDINARY_CLOUD_NAME');
        const ak = this.config.get<string>('CLOUDINARY_API_KEY');
        const sec = this.config.get<string>('CLOUDINARY_API_SECRET');
        if (cn && ak && sec) {
          cloudName = cn;
          apiKeyCifrada = this.crypto.cifrar(ak);
          apiSecretCifrada = this.crypto.cifrar(sec);
          estado = EstadoAgente.CONECTADO;
        }
      } else {
        baseUrl = this.config.get<string>('OLLAMA_BASE_URL') ?? 'http://localhost:11434';
        estado = EstadoAgente.NO_CONFIGURADO;
      }

      await this.prisma.configuracionAgente.create({
        data: {
          tipo,
          nombre: def.nombre,
          modelo: def.modelo,
          apiKeyCifrada,
          apiSecretCifrada,
          cloudName,
          baseUrl,
          estado,
          activo: tipo !== TipoProveedorIa.OLLAMA,
        },
      });
    }
  }

  private async probarGemini(agente: { apiKeyCifrada: string | null; modelo: string }) {
    const apiKey = agente.apiKeyCifrada
      ? this.crypto.descifrar(agente.apiKeyCifrada)
      : this.config.get<string>('GEMINI_API_KEY');
    if (!apiKey) throw new BadRequestException('API key de Gemini no configurada');

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: agente.modelo || 'gemini-1.5-flash' });
    const res = await model.generateContent('Responde solo: OK');
    if (!res.response.text()) throw new Error('Sin respuesta del modelo');
  }

  private async probarCloudinary() {
    const creds = await this.obtenerCredencialesCloudinary();
    if (!creds) throw new BadRequestException('Cloudinary incompleto (cloud name, key, secret)');

    cloudinary.config(creds);
    const res = await cloudinary.api.ping();
    if (res?.status !== 'ok') throw new Error('Ping fallido');
  }

  private async probarOllama(agente: { baseUrl: string | null }) {
    const url = agente.baseUrl ?? 'http://localhost:11434';
    const res = await fetch(`${url.replace(/\/$/, '')}/api/tags`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`Ollama no responde (${res.status})`);
  }
}
