import { ConfigService } from '@nestjs/config';
import { OsmService } from './osm.service';

const respuesta = (lista: object[]) => ({ ok: true, json: async () => lista }) as Response;

describe('OsmService.geocodificar', () => {
  const cache = { obtener: jest.fn().mockResolvedValue(null), guardar: jest.fn() };
  let servicio: OsmService;

  beforeEach(() => {
    servicio = new OsmService({ get: (_: string, def?: string) => def } as unknown as ConfigService, cache as never);
    (servicio as unknown as { ultimaLlamadaNominatim: number }).ultimaLlamadaNominatim = 0;
    jest.restoreAllMocks();
    cache.obtener.mockResolvedValue(null);
  });

  it('prefiere el resultado dentro de Lima Metropolitana (Surco no es el de Huarochirí)', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      respuesta([
        { lat: '-11.8678', lon: '-76.4576', display_name: 'Surco, Huarochirí, Lima, Perú' },
        { lat: '-12.1450', lon: '-76.9930', display_name: 'Santiago de Surco, Lima Metropolitana, Perú' },
      ]),
    );
    const r = await servicio.geocodificar('Surco, Lima');
    expect(r.nombre).toContain('Santiago de Surco');
    expect(r.lat).toBeCloseTo(-12.145, 2);
  });

  it('sin "Lima" en el texto se queda con el primer resultado', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      respuesta([
        { lat: '-16.40', lon: '-71.53', display_name: 'Arequipa, Perú' },
        { lat: '-12.04', lon: '-77.03', display_name: 'Lima, Perú' },
      ]),
    );
    const r = await servicio.geocodificar('Arequipa');
    expect(r.nombre).toBe('Arequipa, Perú');
  });
});
