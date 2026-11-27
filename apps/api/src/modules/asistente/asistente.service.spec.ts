import { NotFoundException } from '@nestjs/common';
import { AsistenteService } from './asistente.service';
import { crearHerramientas } from './asistente.herramientas';

describe('AsistenteService (historial)', () => {
  const claude = { disponible: () => true, modelo: 'claude-haiku-5-5' };
  let prisma: {
    conversacionAsistente: { findFirst: jest.Mock; findMany: jest.Mock; create: jest.Mock; update: jest.Mock; deleteMany: jest.Mock };
    mensajeAsistente: { findMany: jest.Mock; create: jest.Mock };
    $transaction: jest.Mock;
  };
  let servicio: AsistenteService;
  let ejecutar: jest.SpyInstance;

  beforeEach(() => {
    prisma = {
      conversacionAsistente: { findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), deleteMany: jest.fn() },
      mensajeAsistente: { findMany: jest.fn().mockResolvedValue([]), create: jest.fn() },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    servicio = new AsistenteService(prisma as never, claude as never, {} as never, {} as never, {} as never);
    // Claude no se llama en estas pruebas: se reemplaza el ciclo de herramientas
    ejecutar = jest.spyOn(servicio, 'ejecutar');
  });

  it('no deja continuar la conversación de otro usuario y no llama a Claude', async () => {
    prisma.conversacionAsistente.findFirst.mockResolvedValue(null);
    await expect(servicio.responder({ mensaje: 'Hola', conversacionId: 'ajena' }, 'u1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.conversacionAsistente.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'ajena', usuarioId: 'u1' } }));
    expect(ejecutar).not.toHaveBeenCalled();
  });

  it('sin conversación crea una nueva con la pregunta como título y guarda ambos turnos', async () => {
    ejecutar.mockResolvedValue({ texto: 'Respuesta', modelo: 'm', herramientas: ['trabajos'], tokensEntrada: 10, tokensSalida: 5 });
    prisma.conversacionAsistente.create.mockResolvedValue({ id: 'c1' });
    const r = await servicio.responder({ mensaje: '¿Qué hay pendiente hoy?' }, 'u1');
    expect(r).toEqual({ conversacionId: 'c1', respuesta: 'Respuesta', modelo: 'm', herramientas: ['trabajos'] });
    expect(prisma.conversacionAsistente.create).toHaveBeenCalledWith(expect.objectContaining({ data: { usuarioId: 'u1', titulo: '¿Qué hay pendiente hoy?' } }));
    expect(prisma.mensajeAsistente.create).toHaveBeenCalledTimes(2);
  });

  it('pasa el historial como turnos alternados que empiezan por el usuario', async () => {
    prisma.conversacionAsistente.findFirst.mockResolvedValue({ id: 'c1' });
    // findMany devuelve del más nuevo al más viejo; el primero (más viejo tras invertir) es del asistente y se descarta
    prisma.mensajeAsistente.findMany.mockResolvedValue([
      { rol: 'asistente', texto: 'R2' },
      { rol: 'usuario', texto: 'P2' },
      { rol: 'asistente', texto: 'R1-huérfana' },
    ]);
    ejecutar.mockResolvedValue({ texto: 'ok', modelo: 'm', herramientas: [], tokensEntrada: 1, tokensSalida: 1 });
    await servicio.responder({ mensaje: 'P3', conversacionId: 'c1' }, 'u1');
    const mensajes = ejecutar.mock.calls[0][0] as { role: string; content: string }[];
    expect(mensajes.map((m) => m.role)).toEqual(['user', 'assistant', 'user']);
    expect(mensajes[0].content).toBe('P2');
    expect(mensajes[2].content).toMatch(/P3$/);
  });

  it('si Claude falla no guarda una pregunta sin respuesta', async () => {
    ejecutar.mockRejectedValue(new Error('sin red'));
    await expect(servicio.responder({ mensaje: 'Hola' }, 'u1')).rejects.toThrow('sin red');
    expect(prisma.conversacionAsistente.create).not.toHaveBeenCalled();
    expect(prisma.mensajeAsistente.create).not.toHaveBeenCalled();
  });

  it('borrar una conversación ajena responde que no existe', async () => {
    prisma.conversacionAsistente.deleteMany.mockResolvedValue({ count: 0 });
    await expect(servicio.borrar('ajena', 'u1')).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('Herramientas del Cerebro', () => {
  const herramientas = crearHerramientas({
    prisma: {} as never,
    correo: { recientes: jest.fn().mockResolvedValue({ bandejas: [], correos: [] }) } as never,
    web: {} as never,
    campanas: { rendimiento: jest.fn().mockResolvedValue([]) } as never,
    panorama: async () => 'panorama',
  });
  // Las entradas de cada herramienta tienen tipos distintos: en la prueba se llama a run sin tipar
  const porNombre = (n: string) => herramientas.find((h) => h.name === n) as unknown as { run: (e: object) => Promise<string> };

  it('son de solo lectura y tienen nombres únicos', () => {
    const nombres = herramientas.map((h) => h.name);
    expect(new Set(nombres).size).toBe(nombres.length);
    expect(nombres.every((n) => !/crear|editar|enviar|borrar|aprobar/.test(n))).toBe(true);
  });

  it('avisan cuando el dato no existe en vez de inventarlo', async () => {
    expect(await porNombre('correos_recientes').run({})).toMatch(/no hay bandejas de Zoho conectadas/i);
    expect(await porNombre('campanas').run({})).toMatch(/No hay campañas/);
    expect(await porNombre('resumen_negocio').run({})).toBe('panorama');
  });
});
