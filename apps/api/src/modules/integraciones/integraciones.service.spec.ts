import { IntegracionesService } from './integraciones.service';

const respuesta = (estado: number, cuerpo: unknown = {}) =>
  ({ ok: estado >= 200 && estado < 300, status: estado, json: () => Promise.resolve(cuerpo) }) as unknown as Response;

describe('IntegracionesService — estado real de cada servicio', () => {
  const entornoOriginal = { ...process.env };
  const prisma = { $queryRaw: jest.fn() };
  const cache = { obtener: jest.fn(), guardar: jest.fn() };
  const sinAjustes = { pageId: null, pageAccessToken: null, igBusinessAccountId: null, adAccountId: null, tokenApi: null, wabaId: null, phoneNumberId: null, appSecret: null, webhookVerifyToken: 'v', datasetId: null };
  const metaCredenciales = { ajustes: jest.fn() };
  const metaGraph = { verificarPagina: jest.fn(), verificarCuentaPublicitaria: jest.fn(), verificarNumeroWhatsApp: jest.fn() };
  const claude = { disponible: jest.fn(), modelo: 'claude-haiku-5-5' };
  let servicio: IntegracionesService;
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...entornoOriginal };
    delete process.env.BREVO_API_KEY;
    delete process.env.META_APP_ID;
    delete process.env.META_APP_SECRET;
    delete process.env.ANTHROPIC_API_KEY;
    cache.obtener.mockResolvedValue(null);
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    metaCredenciales.ajustes.mockResolvedValue(sinAjustes);
    claude.disponible.mockImplementation(() => Boolean(process.env.ANTHROPIC_API_KEY));
    fetchSpy = jest.spyOn(global, 'fetch');
    servicio = new IntegracionesService(prisma as any, cache as any, metaCredenciales as any, metaGraph as any, claude as any);
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    process.env = entornoOriginal;
  });

  describe('Brevo', () => {
    it('sin clave configurada queda pendiente y no llama a Brevo', async () => {
      const r = await servicio.brevo();
      expect(r.estado).toBe('PENDIENTE');
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('con una clave válida queda conectado', async () => {
      process.env.BREVO_API_KEY = 'xkeysib-prueba';
      fetchSpy.mockResolvedValue(respuesta(200, { email: 'cuenta@brevo.com' }));
      expect((await servicio.brevo()).estado).toBe('CONECTADO');
    });

    it('detecta el bloqueo por IP desconocida y dice cómo resolverlo (lo que impedía enviar correos)', async () => {
      process.env.BREVO_API_KEY = 'xkeysib-prueba';
      fetchSpy.mockResolvedValue(respuesta(401, { message: 'We have detected you are using an unrecognised IP address 38.25.84.63.', code: 'unauthorized' }));
      const r = await servicio.brevo();
      expect(r.estado).toBe('ERROR');
      expect(r.detalle).toMatch(/IP autorizadas/);
    });

    it('una clave revocada se distingue del bloqueo por IP', async () => {
      process.env.BREVO_API_KEY = 'xkeysib-revocada';
      fetchSpy.mockResolvedValue(respuesta(401, { message: 'Key not found' }));
      const r = await servicio.brevo();
      expect(r.estado).toBe('ERROR');
      expect(r.detalle).toMatch(/clave/i);
      expect(r.detalle).not.toMatch(/IP/);
    });

    it('si Brevo no responde, queda en error en vez de romper la pantalla', async () => {
      process.env.BREVO_API_KEY = 'xkeysib-prueba';
      fetchSpy.mockRejectedValue(new Error('timeout'));
      expect((await servicio.brevo()).estado).toBe('ERROR');
    });
  });

  describe('Meta', () => {
    it('sin app ni token: pendiente y pide crear la app', async () => {
      const r = await servicio.meta();
      expect(r).toMatchObject({ estado: 'PENDIENTE' });
      expect(r.detalle).toMatch(/crear la app/);
    });

    it('con la app configurada pero sin token de página: pendiente y dice que falta el token', async () => {
      process.env.META_APP_ID = '123';
      process.env.META_APP_SECRET = 'secreto';
      const r = await servicio.meta();
      expect(r.estado).toBe('PENDIENTE');
      expect(r.detalle).toMatch(/falta el token/);
    });

    it('con token que funciona: conectado y muestra el nombre de la página', async () => {
      metaCredenciales.ajustes.mockResolvedValue({ ...sinAjustes, pageId: 'p1', pageAccessToken: 't' });
      metaGraph.verificarPagina.mockResolvedValue({ nombre: 'Hidrofluid Service' });
      const r = await servicio.meta();
      expect(r.estado).toBe('CONECTADO');
      expect(r.detalle).toContain('Hidrofluid Service');
    });

    it('con un token vencido: error con el mensaje de Meta', async () => {
      metaCredenciales.ajustes.mockResolvedValue({ ...sinAjustes, pageId: 'p1', pageAccessToken: 'viejo' });
      metaGraph.verificarPagina.mockRejectedValue(new Error('Token de acceso expirado o inválido.'));
      const r = await servicio.meta();
      expect(r.estado).toBe('ERROR');
      expect(r.detalle).toMatch(/expirado/);
    });
  });

  describe('Meta: cuenta publicitaria', () => {
    it('con cuenta publicitaria y token: conectado y muestra la cuenta y su moneda', async () => {
      metaCredenciales.ajustes.mockResolvedValue({ ...sinAjustes, adAccountId: 'act_1', tokenApi: 't' });
      metaGraph.verificarCuentaPublicitaria.mockResolvedValue({ nombre: 'Hidrofluid Ads', moneda: 'PEN' });
      const r = await servicio.meta();
      expect(r.estado).toBe('CONECTADO');
      expect(r.detalle).toMatch(/Hidrofluid Ads.*PEN/);
    });
  });

  describe('WhatsApp', () => {
    it('sin número ni token: pendiente', async () => {
      expect((await servicio.whatsapp()).estado).toBe('PENDIENTE');
    });

    it('con número y token válidos: conectado con el número', async () => {
      metaCredenciales.ajustes.mockResolvedValue({ ...sinAjustes, phoneNumberId: '999', tokenApi: 't', appSecret: 's' });
      metaGraph.verificarNumeroWhatsApp.mockResolvedValue({ numero: '+51 946 897 942', nombre: 'Hidrofluid' });
      const r = await servicio.whatsapp();
      expect(r.estado).toBe('CONECTADO');
      expect(r.detalle).toContain('946 897 942');
      expect(r.detalle).not.toMatch(/secreto/);
    });

    it('avisa si falta el secreto de la app (sin él no se pueden recibir mensajes)', async () => {
      metaCredenciales.ajustes.mockResolvedValue({ ...sinAjustes, phoneNumberId: '999', tokenApi: 't' });
      metaGraph.verificarNumeroWhatsApp.mockResolvedValue({ numero: '+51 1', nombre: 'H' });
      expect((await servicio.whatsapp()).detalle).toMatch(/secreto/);
    });

    it('con token rechazado: error con el mensaje de Meta', async () => {
      metaCredenciales.ajustes.mockResolvedValue({ ...sinAjustes, phoneNumberId: '999', tokenApi: 'malo' });
      metaGraph.verificarNumeroWhatsApp.mockRejectedValue(new Error('Token de acceso expirado o inválido.'));
      const r = await servicio.whatsapp();
      expect(r.estado).toBe('ERROR');
      expect(r.detalle).toMatch(/expirado/);
    });
  });

  describe('Claude', () => {
    it('con clave válida: conectado; con clave rechazada: error', async () => {
      process.env.ANTHROPIC_API_KEY = 'sk-ant-prueba';
      fetchSpy.mockResolvedValueOnce(respuesta(200, { data: [] }));
      expect((await servicio.claude()).estado).toBe('CONECTADO');
      fetchSpy.mockResolvedValueOnce(respuesta(401, {}));
      const r = await servicio.claude();
      expect(r.estado).toBe('ERROR');
      expect(r.detalle).toMatch(/clave/i);
    });
  });

  describe('estado()', () => {
    it('devuelve las 6 integraciones y las guarda en caché', async () => {
      const lista = await servicio.estado();
      expect(lista.map((i) => i.id)).toEqual(['postgres', 'osm', 'brevo', 'meta', 'whatsapp', 'claude']);
      expect(cache.guardar).toHaveBeenCalledWith('integraciones:estado', lista, 60);
    });

    it('si hay un resultado en caché no vuelve a consultar los servicios externos', async () => {
      cache.obtener.mockResolvedValue([{ id: 'postgres', estado: 'CONECTADO', detalle: 'ok' }]);
      await servicio.estado();
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('PostgreSQL caído se reporta como error', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('conexión rechazada'));
      const lista = await servicio.estado();
      expect(lista.find((i) => i.id === 'postgres')?.estado).toBe('ERROR');
    });

    it('Claude queda pendiente sin clave y conectado con clave', async () => {
      expect((await servicio.estado()).find((i) => i.id === 'claude')?.estado).toBe('PENDIENTE');
      process.env.ANTHROPIC_API_KEY = 'sk-ant-prueba';
      fetchSpy.mockResolvedValue(respuesta(200, { data: [] }));
      cache.obtener.mockResolvedValue(null);
      expect((await servicio.estado()).find((i) => i.id === 'claude')?.estado).toBe('CONECTADO');
    });
  });
});
