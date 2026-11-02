import { Injectable, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@/modules/prisma/prisma.service';

const API_URL = 'https://api.anthropic.com/v1/messages';
const VERSION_API = '2023-06-01';
const MODELO_POR_DEFECTO = 'claude-haiku-5-5';
const TIMEOUT_MS = 30_000;

export interface RespuestaClaude {
  texto: string;
  modelo: string;
  tokensEntrada: number;
  tokensSalida: number;
}

/**
 * Cliente mínimo de la Claude API (Messages). Sin ANTHROPIC_API_KEY `disponible()` es false y el resto
 * del sistema sigue funcionando con reglas: ningún flujo depende de que Claude responda.
 */
@Injectable()
export class ClaudeService {
  private readonly logger = new Logger(ClaudeService.name);

  constructor(
    private readonly config: ConfigService,
    // Opcional para poder probar el servicio sin base de datos
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  disponible(): boolean {
    return Boolean(this.config.get<string>('ANTHROPIC_API_KEY')?.trim());
  }

  get modelo(): string {
    return this.config.get<string>('ANTHROPIC_MODEL')?.trim() || MODELO_POR_DEFECTO;
  }

  async generar(opciones: {
    sistema: string;
    usuario: string;
    maxTokens?: number;
    /** Se ignora: los modelos actuales ya no aceptan `temperature` */
    temperatura?: number;
    /** Qué función del sistema hace la llamada; se registra para medir el consumo */
    origen?: string;
  }): Promise<RespuestaClaude> {
    const clave = this.config.get<string>('ANTHROPIC_API_KEY')?.trim();
    if (!clave) throw new ServiceUnavailableException('Claude no está conectado: falta ANTHROPIC_API_KEY en el servidor.');

    let res: Response;
    try {
      res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'x-api-key': clave, 'anthropic-version': VERSION_API, 'content-type': 'application/json' },
        body: JSON.stringify({
          model: this.modelo,
          max_tokens: opciones.maxTokens ?? 400,
          system: opciones.sistema,
          messages: [{ role: 'user', content: opciones.usuario }],
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ServiceUnavailableException('No se pudo comunicar con Claude. Inténtalo de nuevo en un momento.');
    }

    const cuerpo = (await res.json().catch(() => null)) as {
      content?: { type: string; text?: string }[];
      usage?: { input_tokens?: number; output_tokens?: number };
      error?: { message?: string };
    } | null;

    if (!res.ok) {
      this.logger.warn(`Claude respondió ${res.status}: ${cuerpo?.error?.message ?? 'sin detalle'}`);
      if (res.status === 401) throw new ServiceUnavailableException('Claude rechazó la clave de API (incorrecta o revocada).');
      if (res.status === 429) throw new ServiceUnavailableException('Claude está limitando las peticiones. Espera un momento.');
      if (res.status === 400 && /credit/i.test(cuerpo?.error?.message ?? '')) {
        throw new ServiceUnavailableException('La cuenta de Claude no tiene créditos.');
      }
      throw new ServiceUnavailableException(`Claude respondió con el error ${res.status}.`);
    }

    const texto = (cuerpo?.content ?? [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text ?? '')
      .join('')
      .trim();
    const resultado = {
      texto,
      modelo: this.modelo,
      tokensEntrada: cuerpo?.usage?.input_tokens ?? 0,
      tokensSalida: cuerpo?.usage?.output_tokens ?? 0,
    };
    // El registro de consumo nunca debe romper la respuesta: si falla, solo se avisa en el log
    void this.prisma?.usoIA
      .create({ data: { origen: opciones.origen ?? 'otro', modelo: resultado.modelo, tokensEntrada: resultado.tokensEntrada, tokensSalida: resultado.tokensSalida } })
      .catch((e: unknown) => this.logger.warn(`No se pudo registrar el consumo de Claude: ${e instanceof Error ? e.message : e}`));
    return resultado;
  }
}
