import { Prisma } from '@prisma/client';
import { siguienteNumero } from './numeracion';

function txConMaximo(maximo: number | null) {
  return {
    $executeRaw: jest.fn().mockResolvedValue(undefined),
    $queryRaw: jest.fn().mockResolvedValue(maximo === null ? [] : [{ maximo }]),
  } as unknown as Prisma.TransactionClient & { $executeRaw: jest.Mock; $queryRaw: jest.Mock };
}

describe('siguienteNumero', () => {
  it('empieza en 001 cuando todavía no hay números del año', async () => {
    expect(await siguienteNumero(txConMaximo(0), 'COT', 2026)).toBe('COT-2026-001');
  });

  it('también empieza en 001 si la consulta no devuelve filas', async () => {
    expect(await siguienteNumero(txConMaximo(null), 'OT', 2026)).toBe('OT-2026-001');
  });

  it('suma 1 al mayor correlativo usado, aunque haya huecos por cotizaciones borradas', async () => {
    // Había 001..008 y se borró la 004: quedan 7 filas pero el mayor es 8, el siguiente debe ser 009
    expect(await siguienteNumero(txConMaximo(8), 'COT', 2026)).toBe('COT-2026-009');
  });

  it('pasa de tres dígitos sin romper el formato', async () => {
    expect(await siguienteNumero(txConMaximo(999), 'COT', 2026)).toBe('COT-2026-1000');
  });

  it('toma el lock de la serie y el año antes de leer el máximo', async () => {
    const tx = txConMaximo(3);
    await siguienteNumero(tx, 'OT', 2026);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(tx.$queryRaw.mock.invocationCallOrder[0]);
  });

  it('cada serie consulta su propia tabla', async () => {
    const txCot = txConMaximo(1);
    const txOt = txConMaximo(1);
    await siguienteNumero(txCot, 'COT', 2026);
    await siguienteNumero(txOt, 'OT', 2026);
    expect(JSON.stringify(txCot.$queryRaw.mock.calls[0][0])).toContain('cotizaciones');
    expect(JSON.stringify(txOt.$queryRaw.mock.calls[0][0])).toContain('ordenes_trabajo');
  });
});
