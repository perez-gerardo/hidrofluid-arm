import { createHash } from 'node:crypto';
import { MetaGraphService } from './meta-graph.service';
import { MetaMarketingService } from './meta-marketing.service';

const json = (estado: number, cuerpo: unknown) =>
  ({ ok: estado >= 200 && estado < 300, status: estado, json: () => Promise.resolve(cuerpo) }) as unknown as Response;

describe('MetaMarketingService (Graph API simulada)', () => {
  let fetchSpy: jest.SpyInstance;
  let marketing: MetaMarketingService;

  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch');
    marketing = new MetaMarketingService(new MetaGraphService());
  });
  afterEach(() => fetchSpy.mockRestore());

  const ultimaLlamada = () => {
    const [url, init] = fetchSpy.mock.calls[fetchSpy.mock.calls.length - 1] as [URL, RequestInit];
    return { url, init };
  };

  it('envía el token en el header Authorization y nunca en la URL', async () => {
    fetchSpy.mockResolvedValue(json(200, { data: [] }));
    await marketing.listarCampanas('act_1', 'TOKEN-SECRETO');
    const { url, init } = ultimaLlamada();
    expect(String(url)).not.toContain('TOKEN-SECRETO');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer TOKEN-SECRETO');
  });

  it('recorre todas las páginas de campañas', async () => {
    fetchSpy
      .mockResolvedValueOnce(json(200, { data: [{ id: '1', name: 'A', status: 'ACTIVE' }], paging: { next: 'https://graph.facebook.com/v25.0/act_1/campaigns?after=x' } }))
      .mockResolvedValueOnce(json(200, { data: [{ id: '2', name: 'B', status: 'PAUSED' }] }));
    const campanas = await marketing.listarCampanas('act_1', 't');
    expect(campanas.map((c) => c.id)).toEqual(['1', '2']);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('convierte los insights diarios: números, leads y conversaciones (toma el mayor, no la suma de tipos repetidos)', async () => {
    fetchSpy.mockResolvedValue(
      json(200, {
        data: [
          {
            campaign_id: '10',
            date_start: '2026-10-09',
            spend: '45.30',
            impressions: '3200',
            reach: '2100',
            clicks: '80',
            actions: [
              { action_type: 'lead', value: '5' },
              { action_type: 'onsite_conversion.lead_grouped', value: '5' },
              { action_type: 'onsite_conversion.messaging_conversation_started_7d', value: '9' },
              { action_type: 'link_click', value: '80' },
            ],
          },
          { campaign_id: '11', date_start: '2026-10-09' },
        ],
      }),
    );
    const filas = await marketing.insightsDiarios('act_1', 't', '2026-10-01', '2026-10-09');
    expect(filas[0]).toEqual({ campanaId: '10', fecha: '2026-10-09', gasto: 45.3, impresiones: 3200, alcance: 2100, clics: 80, leads: 5, conversaciones: 9 });
    expect(filas[1]).toMatchObject({ gasto: 0, leads: 0, conversaciones: 0 });
    const { url } = ultimaLlamada();
    expect(url.searchParams.get('time_increment')).toBe('1');
    expect(JSON.parse(url.searchParams.get('time_range') as string)).toEqual({ since: '2026-10-01', until: '2026-10-09' });
  });

  it('pausa una campaña con POST y status=PAUSED', async () => {
    fetchSpy.mockResolvedValue(json(200, { success: true }));
    await marketing.cambiarEstado('123', 't', 'PAUSED');
    const { url, init } = ultimaLlamada();
    expect(init.method).toBe('POST');
    expect(url.pathname).toMatch(/\/123$/);
    expect(url.searchParams.get('status')).toBe('PAUSED');
  });

  it('crea la campaña siempre pausada y devuelve el id de Meta', async () => {
    fetchSpy.mockResolvedValue(json(200, { id: '777' }));
    const id = await marketing.crearCampana('act_1', 't', { nombre: 'Prueba', objetivo: 'OUTCOME_LEADS', presupuestoDiarioCentimos: 3000 });
    expect(id).toBe('777');
    const { url } = ultimaLlamada();
    expect(url.searchParams.get('status')).toBe('PAUSED');
    expect(url.searchParams.get('daily_budget')).toBe('3000');
  });

  it('la Conversions API envía correo y teléfono con hash SHA-256, sin datos en claro', async () => {
    fetchSpy.mockResolvedValue(json(200, { events_received: 1 }));
    await marketing.enviarCompra('DATASET', 't', { eventoId: 'cotizacion-1', fecha: 1_760_000_000, valor: 350, moneda: 'PEN', email: ' Cliente@Correo.COM ', telefono: '+51 987 654 321' });
    const { init } = ultimaLlamada();
    const cuerpo = JSON.parse(init.body as string).data[0];
    expect(cuerpo).toMatchObject({ event_name: 'Purchase', event_id: 'cotizacion-1', custom_data: { currency: 'PEN', value: 350 } });
    expect(cuerpo.user_data.em[0]).toBe(createHash('sha256').update('cliente@correo.com').digest('hex'));
    expect(cuerpo.user_data.ph[0]).toBe(createHash('sha256').update('51987654321').digest('hex'));
    expect(init.body).not.toContain('cliente@correo.com');
  });

  it('traduce los errores de Meta a mensajes en español', async () => {
    fetchSpy.mockResolvedValue(json(400, { error: { message: 'x', code: 190 } }));
    await expect(marketing.listarCampanas('act_1', 'viejo')).rejects.toThrow(/expirado o inválido/);
  });

  it('si no hay conexión, lanza un mensaje claro en vez de un error técnico', async () => {
    fetchSpy.mockRejectedValue(new TypeError('fetch failed'));
    await expect(marketing.listarCampanas('act_1', 't')).rejects.toThrow(/No se pudo comunicar con Meta/);
  });
});
