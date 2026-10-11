import { ArgumentsHost, BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { HttpExceptionFilter } from './http-exception.filter';

function ejecutar(error: unknown) {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({ method: 'POST', url: '/api/v1/prueba' }),
    }),
  } as unknown as ArgumentsHost;
  new HttpExceptionFilter().catch(error, host);
  return { estado: status.mock.calls[0][0] as number, cuerpo: json.mock.calls[0][0] };
}

const errorPrisma = (code: string, meta?: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('fallo', { code, clientVersion: 'test', meta });

describe('HttpExceptionFilter', () => {
  beforeEach(() => jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('mantiene el formato de los errores HTTP de Nest', () => {
    const { estado, cuerpo } = ejecutar(new BadRequestException('Dato inválido'));
    expect(estado).toBe(400);
    expect(cuerpo).toMatchObject({ statusCode: 400, error: 'BadRequestException', mensaje: 'Dato inválido', path: '/api/v1/prueba' });
  });

  it('conserva la lista de mensajes del ValidationPipe', () => {
    const { cuerpo } = ejecutar(new BadRequestException(['telefono inválido', 'nombre requerido']));
    expect(cuerpo.mensaje).toEqual(['telefono inválido', 'nombre requerido']);
  });

  it('un duplicado de Prisma (P2002) responde 409 con "mensaje" en español, no un 500', () => {
    const { estado, cuerpo } = ejecutar(errorPrisma('P2002', { target: ['numero'] }));
    expect(estado).toBe(409);
    expect(cuerpo.mensaje).toBe('Ya existe un registro con el mismo numero');
  });

  it('un registro inexistente de Prisma (P2025) responde 404', () => {
    expect(ejecutar(errorPrisma('P2025')).estado).toBe(404);
  });

  it('una llave foránea de Prisma (P2003) responde 400', () => {
    expect(ejecutar(errorPrisma('P2003')).estado).toBe(400);
  });

  it('un JSON mal formado (error de body-parser) responde 400 y no 500', () => {
    const { estado, cuerpo } = ejecutar(Object.assign(new SyntaxError('Unexpected token'), { status: 400 }));
    expect(estado).toBe(400);
    expect(cuerpo.mensaje).toBe('Solicitud inválida');
  });

  it('un error desconocido responde 500 sin filtrar detalles internos', () => {
    const { estado, cuerpo } = ejecutar(new Error('conexión rechazada a postgres://usuario:clave@host'));
    expect(estado).toBe(500);
    expect(JSON.stringify(cuerpo)).not.toContain('postgres://');
    expect(cuerpo.mensaje).toContain('error interno');
  });

  it('una excepción que no es Error tampoco rompe el filtro', () => {
    expect(ejecutar('texto suelto').estado).toBe(500);
  });

  it('un NotFoundException sigue siendo 404', () => {
    expect(ejecutar(new NotFoundException('no está')).estado).toBe(404);
  });
});
