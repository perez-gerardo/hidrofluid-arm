import { mensajeErrorBrevo } from './cotizaciones.service';

describe('mensajeErrorBrevo', () => {
  it('clave inválida', () => {
    expect(mensajeErrorBrevo(401, { code: 'unauthorized', message: 'Key not found' })).toMatch(/clave de API/);
  });
  it('IP bloqueada', () => {
    expect(mensajeErrorBrevo(401, { code: 'unauthorized', message: 'We have detected you are using an unrecognised IP address' })).toMatch(/IP autorizadas/);
  });
  it('correo de destino inválido', () => {
    expect(mensajeErrorBrevo(400, { code: 'invalid_parameter', message: 'valid email required' })).toMatch(/correo del cliente/);
  });
  it('límite de envíos y error desconocido', () => {
    expect(mensajeErrorBrevo(402, { message: 'Account out of credit' })).toMatch(/límite/);
    expect(mensajeErrorBrevo(500, {})).toBe('Brevo no pudo enviar el correo (500).');
  });
});
