import { ServiceUnavailableException } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { ClaudeService } from './claude.service';

/** Servicio con un cliente falso del SDK: las pruebas no salen a la red */
class ClaudeDePrueba extends ClaudeService {
  create = jest.fn();
  clavesUsadas: string[] = [];
  protected crearCliente(clave: string): Anthropic {
    this.clavesUsadas.push(clave);
    return { messages: { create: this.create } } as unknown as Anthropic;
  }
}

const errorApi = (Clase: new (...a: any[]) => Error, status: number, mensaje: string) =>
  new Clase(status, { type: 'error', error: { type: 'x', message: mensaje } }, mensaje, new Headers());

describe('ClaudeService', () => {
  const entorno: Record<string, string | undefined> = {};
  const config = { get: (clave: string) => entorno[clave] };
  let servicio: ClaudeDePrueba;

  beforeEach(() => {
    entorno.ANTHROPIC_API_KEY = 'sk-ant-prueba';
    entorno.ANTHROPIC_MODEL = undefined;
    servicio = new ClaudeDePrueba(config as any);
  });

  it('sin clave no está disponible y no crea el cliente', async () => {
    entorno.ANTHROPIC_API_KEY = undefined;
    expect(servicio.disponible()).toBe(false);
    await expect(servicio.generar({ sistema: 's', usuario: 'u' })).rejects.toThrow(/ANTHROPIC_API_KEY/);
    expect(servicio.clavesUsadas).toEqual([]);
  });

  it('envía modelo, sistema y mensaje; devuelve solo el texto y los tokens', async () => {
    servicio.create.mockResolvedValue({ content: [{ type: 'text', text: ' Hola ' }, { type: 'tool_use' }], usage: { input_tokens: 11, output_tokens: 4 } });
    const r = await servicio.generar({ sistema: 'Sé breve', usuario: 'Hola', maxTokens: 50, temperatura: 0 });
    expect(r).toEqual({ texto: 'Hola', modelo: 'claude-haiku-5-5', tokensEntrada: 11, tokensSalida: 4 });
    expect(servicio.clavesUsadas).toEqual(['sk-ant-prueba']);
    expect(servicio.create).toHaveBeenCalledWith({ model: 'claude-haiku-5-5', max_tokens: 50, system: 'Sé breve', messages: [{ role: 'user', content: 'Hola' }] });
  });

  it('usa el modelo configurado y reutiliza el cliente mientras la clave no cambie', async () => {
    entorno.ANTHROPIC_MODEL = 'claude-sonnet-5-5';
    servicio.create.mockResolvedValue({ content: [{ type: 'text', text: 'ok' }] });
    expect((await servicio.generar({ sistema: 's', usuario: 'u' })).modelo).toBe('claude-sonnet-5-5');
    await servicio.generar({ sistema: 's', usuario: 'u' });
    expect(servicio.clavesUsadas).toHaveLength(1);
    entorno.ANTHROPIC_API_KEY = 'sk-ant-otra';
    await servicio.generar({ sistema: 's', usuario: 'u' });
    expect(servicio.clavesUsadas).toEqual(['sk-ant-prueba', 'sk-ant-otra']);
  });

  it.each([
    [errorApi(Anthropic.AuthenticationError, 401, 'invalid x-api-key'), /rechazó la clave/],
    [errorApi(Anthropic.RateLimitError, 429, 'rate limited'), /limitando/],
    [errorApi(Anthropic.BadRequestError, 400, 'Your credit balance is too low'), /créditos/],
    [errorApi(Anthropic.InternalServerError, 500, 'boom'), /error 500/],
    [new Anthropic.APIConnectionError({ message: 'fetch failed' }), /No se pudo comunicar/],
  ])('traduce el error del SDK a un mensaje claro (%#)', async (error, patron) => {
    servicio.create.mockRejectedValue(error);
    const promesa = servicio.generar({ sistema: 's', usuario: 'u' });
    await expect(promesa).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(servicio.generar({ sistema: 's', usuario: 'u' })).rejects.toThrow(patron);
  });
});
