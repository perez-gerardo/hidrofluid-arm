import { BadRequestException } from '@nestjs/common';
import { armarPrompt, calcularSaldo, PLANTILLAS } from './imagenes.service';

describe('Estudio de imágenes — utilidades', () => {
  it('arma el prompt de un equipo sin texto ni logos', () => {
    const p = armarPrompt('producto-estudio', 'gata hidráulica de 20 toneladas');
    expect(p).toContain('gata hidráulica de 20 toneladas');
    expect(p).toMatch(/no text, no letters, no logos/);
  });

  it('agrega la idea como detalle extra en las plantillas', () => {
    expect(armarPrompt('fondo-taller', undefined, 'luces rojas')).toContain('Extra details: luces rojas');
  });

  it('exige equipo o idea donde hace falta y una idea en la plantilla libre', () => {
    expect(() => armarPrompt('producto-taller')).toThrow(BadRequestException);
    expect(() => armarPrompt('libre', undefined, 'abc')).toThrow(BadRequestException);
    expect(() => armarPrompt('no-existe', 'x')).toThrow(BadRequestException);
    expect(armarPrompt('libre', undefined, 'prensa hidráulica azul en un taller')).toContain('prensa hidráulica azul');
  });

  it('todas las plantillas tienen nombre', () => {
    expect(Object.values(PLANTILLAS).every((p) => p.nombre.length > 3)).toBe(true);
  });

  it('calcula el saldo estimado con 4 decimales', () => {
    expect(calcularSaldo(10, 0.094 * 3)).toEqual({ recargadoUsd: 10, gastadoUsd: 0.282, disponibleUsd: 9.718 });
    expect(calcularSaldo(0, 0).disponibleUsd).toBe(0);
  });
});
