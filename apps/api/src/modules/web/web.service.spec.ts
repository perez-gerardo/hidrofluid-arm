import { normalizarVitrina, resumirCambio, type Vitrina } from './web.service';

const base: Vitrina = { destacados: ['gata-a', 'prensa-b'], aviso: { activo: false, texto: '', enlace: '' }, actualizado: null, actualizadoPor: null };

describe('WebService — utilidades de la vitrina', () => {
  it('normaliza un JSON incompleto o con tipos raros', () => {
    expect(normalizarVitrina({ destacados: ['a', 3, null], aviso: { activo: 'si', texto: 5 } })).toEqual({
      destacados: ['a'],
      aviso: { activo: false, texto: '', enlace: '' },
      actualizado: null,
      actualizadoPor: null,
    });
    expect(normalizarVitrina(null).destacados).toEqual([]);
  });

  it('resume destacados agregados y quitados', () => {
    expect(resumirCambio(base, { ...base, destacados: ['gata-a', 'elevador-c', 'pistola-d'] })).toEqual([
      '2 destacados nuevos',
      '1 destacado quitado',
    ]);
  });

  it('detecta solo un cambio de orden', () => {
    expect(resumirCambio(base, { ...base, destacados: ['prensa-b', 'gata-a'] })).toEqual(['nuevo orden de destacados']);
  });

  it('describe el aviso activado, cambiado y apagado', () => {
    const conAviso = { ...base, aviso: { activo: true, texto: '10% en mantenimiento', enlace: '/servicios/' } };
    expect(resumirCambio(base, conAviso)).toEqual(['aviso activado: «10% en mantenimiento»']);
    expect(resumirCambio(conAviso, { ...conAviso, aviso: { ...conAviso.aviso, texto: '15% en gatas' } })).toEqual(['aviso cambiado: «15% en gatas»']);
    expect(resumirCambio(conAviso, base)).toEqual(['aviso apagado']);
  });

  it('no inventa cambios cuando todo es igual', () => {
    expect(resumirCambio(base, { ...base })).toEqual([]);
  });
});
