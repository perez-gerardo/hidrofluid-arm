import { celularPeruano, numeroWhatsApp } from './whatsapp.service';

describe('Números de WhatsApp', () => {
  it('celularPeruano acepta el formato internacional y el local, y descarta lo que no es celular de Perú', () => {
    expect(celularPeruano('51987654321')).toBe('987654321');
    expect(celularPeruano('+51 987 654 321')).toBe('987654321');
    expect(celularPeruano('987654321')).toBe('987654321');
    expect(celularPeruano('51187654321')).toBeNull(); // fijo de Lima (empieza en 1)
    expect(celularPeruano('14155551234')).toBeNull(); // otro país
    expect(celularPeruano('')).toBeNull();
  });

  it('numeroWhatsApp usa el WhatsApp guardado y, si no hay, antepone 51 al celular', () => {
    expect(numeroWhatsApp({ whatsapp: '51911222333', telefono: '987654321' })).toBe('51911222333');
    expect(numeroWhatsApp({ whatsapp: null, telefono: '987654321' })).toBe('51987654321');
    expect(numeroWhatsApp({ whatsapp: null, telefono: null })).toBeNull();
  });
});
