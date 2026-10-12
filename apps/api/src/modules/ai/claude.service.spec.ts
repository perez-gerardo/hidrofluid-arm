import { ServiceUnavailableException } from '@nestjs/common';
import { ClaudeService } from './claude.service';

const respuesta = (estado: number, cuerpo: unknown) =>
  ({ ok: estado >= 200 && estado < 300, status: estado, json: () => Promise.resolve(cuerpo) }) as unknown as Response;

describe('ClaudeService', () => {
  const entorno: Record<string, string | undefined> = {};
  const config = { get: (clave: string) => entorno[clave] };
  const servicio = new ClaudeService(config as any);
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    entorno.ANTHROPIC_API_KEY = 'sk-ant-prueba';
    entorno.ANTHROPIC_MODEL = undefined;
    fetchSpy = jest.spyOn(global, 'fetch');
  });
  afterEach(() => fetchSpy.mockRestore());

  it('sin clave no está disponible y no llama a la red', async () => {
    entorno.ANTHROPIC_API_KEY = undefined;
    expect(servicio.disponible()).toBe(false);
    await expect(servicio.generar({ sistema: 's', usuario: 'u' })).rejects.toThrow(/ANTHROPIC_API_KEY/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('envía clave, versión y mensaje; devuelve texto y tokens', async () => {
    fetchSpy.mockResolvedValue(respuesta(200, { content: [{ type: 'text', text: ' Hola ' }, { type: 'tool_use' }], usage: { input_tokens: 11, output_tokens: 4 } }));
    const r = await servicio.generar({ sistema: 'Sé breve', usuario: 'Hola', maxTokens: 50, temperatura: 0 });
    expect(r).toEqual({ texto: 'Hola', modelo: 'claude-haiku-5-5', tokensEntrada: 11, tokensSalida: 4 });
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('sk-ant-prueba');
    expect(JSON.parse(init.body as string)).toMatchObject({ model: 'claude-haiku-5-5', max_tokens: 50, temperature: 0, system: 'Sé breve', messages: [{ role: 'user', content: 'Hola' }] });
  });

  it('usa el modelo configurado', async () => {
    entorno.ANTHROPIC_MODEL = 'claude-sonnet-5-5';
    fetchSpy.mockResolvedValue(respuesta(200, { content: [{ type: 'text', text: 'ok' }] }));
    expect((await servicio.generar({ sistema: 's', usuario: 'u' })).modelo).toBe('claude-sonnet-5-5');
  });

  it.each([
    [401, /rechazó la clave/],
    [429, /limitando/],
    [500, /error 500/],
  ])('traduce el error HTTP %i a un mensaje claro', async (estado, patron) => {
    fetchSpy.mockResolvedValue(respuesta(estado, { error: { message: 'x' } }));
    await expect(servicio.generar({ sistema: 's', usuario: 'u' })).rejects.toThrow(patron);
  });

  it('avisa cuando la cuenta no tiene créditos', async () => {
    fetchSpy.mockResolvedValue(respuesta(400, { error: { message: 'Your credit balance is too low' } }));
    await expect(servicio.generar({ sistema: 's', usuario: 'u' })).rejects.toThrow(/créditos/);
  });

  it('si no hay red, lanza un mensaje claro', async () => {
    fetchSpy.mockRejectedValue(new TypeError('fetch failed'));
    await expect(servicio.generar({ sistema: 's', usuario: 'u' })).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
