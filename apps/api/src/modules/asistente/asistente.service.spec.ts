import { NotFoundException } from '@nestjs/common';
import { AsistenteService } from './asistente.service';

describe('AsistenteService (historial)', () => {
  const claude = { disponible: () => true, generar: jest.fn() };
  let prisma: {
    conversacionAsistente: { findFirst: jest.Mock; findMany: jest.Mock; create: jest.Mock; update: jest.Mock; deleteMany: jest.Mock };
    mensajeAsistente: { findMany: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
  };
  let servicio: AsistenteService;

  beforeEach(() => {
    claude.generar.mockReset();
    prisma = {
      conversacionAsistente: { findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
      mensajeAsistente: { findMany: jest.fn().mockResolvedValue([]), create: jest.fn() },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    servicio = new AsistenteService(prisma as never, claude as never);
    // El panorama del negocio no importa en estas pruebas
    jest.spyOn(servicio as never, 'panorama' as never).mockResolvedValue('datos' as never);
    jest.spyOn(servicio as never, 'fichas' as never).mockResolvedValue('' as never);
  });

  it('no deja continuar la conversación de otro usuario y no llama a Claude', async () => {
    prisma.conversacionAsistente.findFirst.mockResolvedValue(null);
    await expect(servicio.responder({ mensaje: 'Hola', conversacionId: 'ajena' }, 'u1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.conversacionAsistente.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'ajena', usuarioId: 'u1' } }));
    expect(claude.generar).not.toHaveBeenCalled();
  });

  it('sin conversación crea una nueva con la pregunta como título y guarda ambos turnos', async () => {
    claude.generar.mockResolvedValue({ texto: ' Respuesta ', modelo: 'm', tokensEntrada: 10, tokensSalida: 5 });
    prisma.conversacionAsistente.create.mockResolvedValue({ id: 'c1' });
    const r = await servicio.responder({ mensaje: '¿Qué hay pendiente hoy?' }, 'u1');
    expect(r).toEqual({ conversacionId: 'c1', respuesta: 'Respuesta', modelo: 'm' });
    expect(prisma.conversacionAsistente.create).toHaveBeenCalledWith(expect.objectContaining({ data: { usuarioId: 'u1', titulo: '¿Qué hay pendiente hoy?' } }));
    expect(prisma.mensajeAsistente.create).toHaveBeenCalledTimes(2);
    expect(claude.generar).toHaveBeenCalledWith(expect.objectContaining({ origen: 'asistente' }));
  });

  it('si Claude falla no guarda una pregunta sin respuesta', async () => {
    claude.generar.mockRejectedValue(new Error('sin red'));
    await expect(servicio.responder({ mensaje: 'Hola' }, 'u1')).rejects.toThrow('sin red');
    expect(prisma.conversacionAsistente.create).not.toHaveBeenCalled();
    expect(prisma.mensajeAsistente.create).not.toHaveBeenCalled();
  });

  it('borrar una conversación ajena responde que no existe', async () => {
    prisma.conversacionAsistente.deleteMany.mockResolvedValue({ count: 0 });
    await expect(servicio.borrar('ajena', 'u1')).rejects.toBeInstanceOf(NotFoundException);
  });
});
