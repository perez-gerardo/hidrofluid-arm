import { montoEnLetras } from './numero-a-letras';

describe('Monto en letras (formato de comprobantes peruanos)', () => {
  it.each([
    [1817.2, 'PEN', 'MIL OCHOCIENTOS DIECISIETE CON 20/100 SOLES'],
    [630, 'PEN', 'SEISCIENTOS TREINTA CON 00/100 SOLES'],
    [100, 'PEN', 'CIEN CON 00/100 SOLES'],
    [21, 'PEN', 'VEINTIUNO CON 00/100 SOLES'],
    [480, 'USD', 'CUATROCIENTOS OCHENTA CON 00/100 DÓLARES AMERICANOS'],
    [21500.5, 'PEN', 'VEINTIUN MIL QUINIENTOS CON 50/100 SOLES'],
  ])('%s %s → %s', (monto, moneda, esperado) => {
    expect(montoEnLetras(monto, moneda)).toBe(esperado);
  });
});
