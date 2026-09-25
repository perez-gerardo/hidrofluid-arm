import { dniValido, rucValido } from './documentos';

describe('Validación de documentos peruanos', () => {
  it('acepta el RUC real de Hidrofluid (20556463680) por su dígito verificador', () => {
    expect(rucValido('20556463680')).toBe(true);
  });

  it('rechaza un RUC con el dígito verificador alterado', () => {
    expect(rucValido('20556463681')).toBe(false);
  });

  it('rechaza RUC con prefijo inválido o longitud distinta de 11', () => {
    expect(rucValido('30556463680')).toBe(false);
    expect(rucValido('2055646368')).toBe(false);
  });

  it('DNI: exactamente 8 dígitos', () => {
    expect(dniValido('45871236')).toBe(true);
    expect(dniValido('4587123')).toBe(false);
    expect(dniValido('4587123A')).toBe(false);
  });
});
