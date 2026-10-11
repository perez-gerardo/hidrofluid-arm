import { Prisma } from '@prisma/client';

const TABLAS = {
  COT: 'cotizaciones',
  OT: 'ordenes_trabajo',
} as const;

export type SerieNumeracion = keyof typeof TABLAS;

/**
 * Siguiente número correlativo del año: "COT-2026-007" → "COT-2026-008".
 *
 * Se toma el MAYOR correlativo ya usado, no la cantidad de filas: contar repetía un número en
 * cuanto se borraba una cotización intermedia (había 8, se borra la 004, `count + 1` daba 008 de
 * nuevo y la restricción única fallaba con un error 500).
 *
 * Debe llamarse dentro de una transacción: toma un lock de la serie y el año hasta el commit
 * para que dos creaciones simultáneas no lean el mismo máximo (READ COMMITTED no lo evita solo).
 */
export async function siguienteNumero(
  tx: Prisma.TransactionClient,
  serie: SerieNumeracion,
  año: number = new Date().getFullYear(),
): Promise<string> {
  const prefijo = `${serie}-${año}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${prefijo}))`;

  const filas = await tx.$queryRaw<{ maximo: number }[]>(
    Prisma.sql`SELECT COALESCE(MAX(CAST(SUBSTRING(numero FROM '[0-9]+$') AS INTEGER)), 0) AS maximo
               FROM ${Prisma.raw(TABLAS[serie])}
               WHERE numero LIKE ${`${prefijo}-%`}`,
  );

  const siguiente = Number(filas[0]?.maximo ?? 0) + 1;
  return `${prefijo}-${String(siguiente).padStart(3, '0')}`;
}
