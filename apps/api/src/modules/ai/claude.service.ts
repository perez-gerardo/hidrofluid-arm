import { Injectable, Logger, Optional, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Anthropic from '@anthropic-ai/sdk';
import { PrismaService } from '@/modules/prisma/prisma.service';

const MODELO_POR_DEFECTO = 'claude-haiku-5-5';
const TIMEOUT_MS = 60_000;

export interface RespuestaClaude {
  texto: string;
  modelo: string;
  tokensEntrada: number;
  tokensSalida: number;
}

/**
 * Cliente de la Claude API con el SDK oficial (@anthropic-ai/sdk). Sin ANTHROPIC_API_KEY `disponible()` es
 * false y el resto del sistema sigue funcionando con reglas: ningún flujo depende de que Claude responda.
 */
@Injectable()
export class ClaudeService {
  private readonly logger = new Logger(ClaudeService.name);
  private clienteActual: { clave: string; cliente: Anthropic } | null = null;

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

  /** Cliente del SDK con la clave actual (se vuelve a crear si la clave cambia) */
  cliente(): Anthropic {
    const clave = this.config.get<string>('ANTHROPIC_API_KEY')?.trim();
    if (!clave) throw new ServiceUnavailableException('Claude no está conectado: falta ANTHROPIC_API_KEY en el servidor.');
    if (this.clienteActual?.clave !== clave) {
      this.clienteActual = { clave, cliente: this.crearCliente(clave) };
    }
    return this.clienteActual.cliente;
  }

  /** Separado para poder reemplazarlo en las pruebas */
  protected crearCliente(clave: string): Anthropic {
    return new Anthropic({ apiKey: clave, timeout: TIMEOUT_MS, maxRetries: 2 });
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
    const cliente = this.cliente();
    let respuesta: Anthropic.Message;
    try {
      respuesta = await cliente.messages.create({
        model: this.modelo,
        max_tokens: opciones.maxTokens ?? 400,
        system: opciones.sistema,
        messages: [{ role: 'user', content: opciones.usuario }],
      });
    } catch (error) {
      throw this.traducirError(error);
    }

    const texto = respuesta.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();
    const resultado = {
      texto,
      modelo: this.modelo,
      tokensEntrada: respuesta.usage?.input_tokens ?? 0,
      tokensSalida: respuesta.usage?.output_tokens ?? 0,
    };
    this.registrarUso(opciones.origen ?? 'otro', resultado.tokensEntrada, resultado.tokensSalida);
    return resultado;
  }

  /** Guarda el consumo de tokens. Nunca rompe la respuesta: si falla, solo se avisa en el log */
  registrarUso(origen: string, tokensEntrada: number, tokensSalida: number) {
    void this.prisma?.usoIA
      .create({ data: { origen, modelo: this.modelo, tokensEntrada, tokensSalida } })
      .catch((e: unknown) => this.logger.warn(`No se pudo registrar el consumo de Claude: ${e instanceof Error ? e.message : e}`));
  }

  /** Errores del SDK → mensajes claros en español (del más específico al más general) */
  traducirError(error: unknown): ServiceUnavailableException {
    if (error instanceof ServiceUnavailableException) return error;
    if (error instanceof Anthropic.AuthenticationError) return new ServiceUnavailableException('Claude rechazó la clave de API (incorrecta o revocada).');
    if (error instanceof Anthropic.RateLimitError) return new ServiceUnavailableException('Claude está limitando las peticiones. Espera un momento.');
    if (error instanceof Anthropic.PaymentRequiredError) return new ServiceUnavailableException('La cuenta de Claude no tiene créditos.');
    if (error instanceof Anthropic.BadRequestError) {
      this.logger.warn(`Claude respondió 400: ${error.message}`);
      if (/credit/i.test(error.message)) return new ServiceUnavailableException('La cuenta de Claude no tiene créditos.');
      return new ServiceUnavailableException('Claude no aceptó la consulta.');
    }
    if (error instanceof Anthropic.APIConnectionError) return new ServiceUnavailableException('No se pudo comunicar con Claude. Inténtalo de nuevo en un momento.');
    if (error instanceof Anthropic.APIError) {
      this.logger.warn(`Claude respondió ${error.status}: ${error.message}`);
      return new ServiceUnavailableException(`Claude respondió con el error ${error.status ?? 'desconocido'}.`);
    }
    this.logger.warn(`Error inesperado con Claude: ${error instanceof Error ? error.message : error}`);
    return new ServiceUnavailableException('No se pudo comunicar con Claude. Inténtalo de nuevo en un momento.');
  }
}
