import { BadRequestException } from '@nestjs/common';
import { MetaGraphService } from './meta-graph.service';
import { MetaCredencialesService } from './meta-credenciales.service';
import { MetaPublicacionesService } from './meta-publicaciones.service';

const json = (estado: number, cuerpo: unknown) =>
  ({ ok: estado >= 200 && estado < 300, status: estado, json: () => Promise.resolve(cuerpo) }) as unknown as Response;

describe('MetaPublicacionesService (Graph API simulada)', () => {
  let fetchSpy: jest.SpyInstance;
  const credenciales = { obtenerCredencialesDescifradas: jest.fn() };
  const claude = { generar: jest.fn() };
  let servicio: MetaPublicacionesService;

  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch');
    credenciales.obtenerCredencialesDescifradas.mockResolvedValue({ pageId: '123', pageAccessToken: 'TOKEN-SECRETO', igBusinessAccountId: null });
    servicio = new MetaPublicacionesService(new MetaGraphService(), credenciales as unknown as MetaCredencialesService, claude as never);
  });
  afterEach(() => {
    fetchSpy.mockRestore();
    jest.clearAllMocks();
  });

  const ultima = () => {
    const [url, init] = fetchSpy.mock.calls[fetchSpy.mock.calls.length - 1] as [URL, RequestInit];
    return { url, init, cuerpo: (init.body ? JSON.parse(String(init.body)) : {}) as Record<string, string> };
  };

  it('publica un texto en el feed de la página y devuelve el enlace', async () => {
    fetchSpy.mockResolvedValue(json(200, { id: '123_456' }));
    const r = await servicio.publicar({ mensaje: '  Mantenimiento de gatas hidráulicas  ' });
    const { url, init, cuerpo } = ultima();
    expect(String(url)).toContain('/123/feed');
    expect(String(url)).not.toContain('TOKEN-SECRETO');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer TOKEN-SECRETO');
    expect(cuerpo).toEqual({ message: 'Mantenimiento de gatas hidráulicas' });
    expect(r).toEqual({ id: '123_456', enlace: 'https://www.facebook.com/123_456' });
  });

  it('con imagen publica una foto con el texto de pie y usa el id de la publicación', async () => {
    fetchSpy.mockResolvedValue(json(200, { id: '999', post_id: '123_789' }));
    const r = await servicio.publicar({ mensaje: 'Pluma hidráulica de 5 ton', imagenUrl: 'https://ejemplo.com/pluma.jpg' });
    const { url, cuerpo } = ultima();
    expect(String(url)).toContain('/123/photos');
    expect(cuerpo).toEqual({ url: 'https://ejemplo.com/pluma.jpg', caption: 'Pluma hidráulica de 5 ton' });
    expect(r.id).toBe('123_789');
  });

  it('rechaza publicar si Meta no está conectado', async () => {
    credenciales.obtenerCredencialesDescifradas.mockResolvedValue(null);
    await expect(servicio.publicar({ mensaje: 'Hola' })).rejects.toBeInstanceOf(BadRequestException);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('traduce el error de Meta a un mensaje legible', async () => {
    fetchSpy.mockResolvedValue(json(400, { error: { message: 'Invalid OAuth access token', code: 190 } }));
    await expect(servicio.publicar({ mensaje: 'Hola' })).rejects.toThrow(/Token de acceso expirado/);
  });

  it('lista las últimas publicaciones con sus campos en español', async () => {
    fetchSpy.mockResolvedValue(
      json(200, { data: [{ id: '123_1', message: 'Hola', created_time: '2026-10-25T10:00:00+0000', permalink_url: 'https://fb.com/p/1' }, { id: '123_2', created_time: '2026-10-24T10:00:00+0000' }] }),
    );
    const filas = await servicio.listar(500);
    expect(String(ultima().url)).toContain('limit=25');
    expect(filas).toEqual([
      { id: '123_1', mensaje: 'Hola', fecha: '2026-10-25T10:00:00+0000', enlace: 'https://fb.com/p/1', imagen: null },
      { id: '123_2', mensaje: '', fecha: '2026-10-24T10:00:00+0000', enlace: null, imagen: null },
    ]);
  });

  it('sube una foto desde la computadora como multipart en el campo "source"', async () => {
    fetchSpy.mockResolvedValue(json(200, { id: '789', post_id: '123_789' }));
    const r = await servicio.publicarFoto('Gata de 20 ton en oferta', { buffer: Buffer.from('img'), mimetype: 'image/jpeg', originalname: 'gata.jpg', size: 3 });
    expect(r).toEqual({ id: '123_789', enlace: 'https://www.facebook.com/123_789' });
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/123/photos');
    const form = init.body as FormData;
    expect(form.get('caption')).toBe('Gata de 20 ton en oferta');
    expect(form.get('source')).toBeInstanceOf(Blob);
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer TOKEN-SECRETO');
  });

  it('rechaza archivos que no son imágenes', async () => {
    await expect(servicio.publicarFoto('Texto válido', { buffer: Buffer.from('x'), mimetype: 'application/pdf', originalname: 'a.pdf', size: 1 })).rejects.toBeInstanceOf(BadRequestException);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('redacta un borrador con Claude sin publicar nada', async () => {
    claude.generar.mockResolvedValue({ texto: '🔥 Gatas de 20 ton…', modelo: 'm', tokensEntrada: 1, tokensSalida: 1 });
    expect(await servicio.redactar('gatas de 20 toneladas')).toEqual({ texto: '🔥 Gatas de 20 ton…' });
    expect(claude.generar).toHaveBeenCalledWith(expect.objectContaining({ origen: 'facebook-redactar' }));
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
