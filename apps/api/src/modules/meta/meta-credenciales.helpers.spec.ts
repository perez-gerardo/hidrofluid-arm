import { conPrefijoAct } from './meta-credenciales.service';

describe('conPrefijoAct', () => {
  it('deja el ID de la cuenta publicitaria siempre con el prefijo act_', () => {
    expect(conPrefijoAct('1234567')).toBe('act_1234567');
    expect(conPrefijoAct('act_1234567')).toBe('act_1234567');
    expect(conPrefijoAct(' 12-34 567 ')).toBe('act_1234567');
  });
});
