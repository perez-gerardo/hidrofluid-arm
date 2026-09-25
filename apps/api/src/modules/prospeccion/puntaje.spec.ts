import { SEDE_HIDROFLUID, calcularPuntajeAjuste, distanciaKm, normalizarTelefono } from './puntaje';
import { obtenerRubro } from './rubros';

const lavadero = obtenerRubro('lavadero')!;
const grifo = obtenerRubro('grifo')!;

describe('Puntaje de ajuste de prospectos (reglas explicables)', () => {
  it('distancia: Santa Anita → Ate (~3.6 km) se calcula con haversine', () => {
    const km = distanciaKm(SEDE_HIDROFLUID, { lat: -12.0453, lng: -76.9290 });
    expect(km).toBeGreaterThan(3.3);
    expect(km).toBeLessThan(3.9);
  });

  it('negocio cercano, de rubro ALTA y con todos los datos de contacto llega al máximo de 50', () => {
    const { puntaje, razones } = calcularPuntajeAjuste(
      { lat: -12.045, lng: -76.93, telefono: '987654321', sitioWeb: 'https://x.pe', email: 'a@x.pe' },
      lavadero,
    );
    expect(puntaje).toBe(50);
    expect(razones.map((r) => r.regla)).toEqual(['rubro_objetivo', 'distancia_sede', 'tiene_telefono', 'tiene_web', 'tiene_email']);
  });

  it('rubro de prioridad MEDIA suma menos que uno de prioridad ALTA', () => {
    const base = { lat: -12.045, lng: -76.93, telefono: null, sitioWeb: null, email: null };
    expect(calcularPuntajeAjuste(base, grifo).puntaje).toBeLessThan(calcularPuntajeAjuste(base, lavadero).puntaje);
  });

  it('más de 20 km de la sede no suma puntos por distancia, y cada razón explica su detalle', () => {
    const lejos = { lat: -12.2, lng: -76.8, telefono: null, sitioWeb: null, email: null };
    const { razones } = calcularPuntajeAjuste(lejos, lavadero);
    const distancia = razones.find((r) => r.regla === 'distancia_sede')!;
    expect(distancia.puntos).toBe(0);
    expect(distancia.detalle).toMatch(/km de la sede/);
  });

  it('normaliza teléfonos peruanos: quita +51, espacios y toma el primero de una lista', () => {
    expect(normalizarTelefono('+51 987 654 321')).toBe('987654321');
    expect(normalizarTelefono('01 3365182; 999888777')).toBe('013365182');
    expect(normalizarTelefono('+51 1 3540275')).toBe('013540275');
    expect(normalizarTelefono('123')).toBeNull();
    expect(normalizarTelefono(undefined)).toBeNull();
  });
});
