/**
 * Datos de DEMOSTRACIÓN para el mapa de obras: convierte algunas cotizaciones importadas del Drive en órdenes
 * de trabajo (servicios en planta y fabricaciones en el taller). Solo para la base local de presentación.
 *
 * Las direcciones de los servicios son de ejemplo (a nivel de distrito) y cada OT lleva la marca [demo-obras]
 * en sus observaciones, para poder quitarlas todas sin tocar nada más.
 *
 * Uso:  node scripts/demo-obras.mjs            crea las OT de ejemplo (idempotente)
 *       node scripts/demo-obras.mjs --borrar   las elimina y devuelve las cotizaciones a su estado anterior
 */
import { createRequire } from 'node:module';

const require = createRequire(new URL('../apps/api/package.json', import.meta.url));
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const MARCA = '[demo-obras]';
const DIA = 24 * 3600 * 1000;

// cotización → cómo se ve la OT de ejemplo
const OBRAS = [
  { cotizacion: 'COT-2026-030', estado: 'EN_PROCESO', prioridad: 'ALTA', tipo: 'SERVICIO', direccion: 'Ate, Lima', diasAtras: 1 },
  { cotizacion: 'COT-2025-007', estado: 'PENDIENTE', prioridad: 'MEDIA', tipo: 'SERVICIO', direccion: 'Callao, Lima', diasAtras: 0 },
  { cotizacion: 'COT-2026-037', estado: 'EN_PROCESO', prioridad: 'MEDIA', tipo: 'SERVICIO', direccion: 'Lurín, Lima', diasAtras: 2 },
  { cotizacion: 'COT-2026-039', estado: 'PENDIENTE', prioridad: 'BAJA', tipo: 'SERVICIO', direccion: null, diasAtras: 0 },
  { cotizacion: 'COT-2026-022', estado: 'EN_PROCESO', prioridad: 'ALTA', tipo: 'FABRICACION', direccion: null, diasAtras: 6 },
  { cotizacion: 'COT-2026-011', estado: 'PENDIENTE', prioridad: 'MEDIA', tipo: 'FABRICACION', direccion: null, diasAtras: 0 },
  { cotizacion: 'COT-2023-011', estado: 'EN_PROCESO', prioridad: 'URGENTE', tipo: 'FABRICACION', direccion: null, diasAtras: 9 },
];

async function siguienteNumeroOT() {
  const anio = new Date().getFullYear();
  const ultimas = await prisma.ordenTrabajo.findMany({ where: { numero: { startsWith: `OT-${anio}-` } }, select: { numero: true } });
  const max = ultimas.reduce((m, o) => Math.max(m, Number(o.numero.split('-')[2]) || 0), 0);
  return `OT-${anio}-${String(max + 1).padStart(3, '0')}`;
}

async function borrar() {
  const ots = await prisma.ordenTrabajo.findMany({ where: { observaciones: { contains: MARCA } }, select: { id: true, numero: true, cotizacionId: true, observaciones: true } });
  for (const ot of ots) {
    const anterior = /estado anterior: (\w+)/.exec(ot.observaciones ?? '')?.[1] ?? 'VENCIDA';
    await prisma.$transaction([
      prisma.ordenTrabajo.delete({ where: { id: ot.id } }),
      prisma.cotizacion.update({ where: { id: ot.cotizacionId }, data: { estado: anterior } }),
    ]);
    console.log(`Eliminada ${ot.numero}`);
  }
  console.log(`${ots.length} OT de demostración eliminadas.`);
}

async function crear() {
  const tecnico = await prisma.user.findFirst({ where: { rol: 'TECNICO', activo: true }, orderBy: { createdAt: 'asc' } });
  if (!tecnico) throw new Error('No hay técnicos activos');

  for (const o of OBRAS) {
    const cot = await prisma.cotizacion.findUnique({ where: { numero: o.cotizacion }, include: { orden: true, cliente: { select: { nombre: true } } } });
    if (!cot) { console.log(`- ${o.cotizacion}: no existe, se omite`); continue; }
    if (cot.orden) { console.log(`- ${o.cotizacion}: ya tiene ${cot.orden.numero}`); continue; }
    const numero = await siguienteNumeroOT();
    await prisma.$transaction([
      prisma.ordenTrabajo.create({
        data: {
          numero,
          cotizacionId: cot.id,
          clienteId: cot.clienteId,
          tecnicoId: tecnico.id,
          estado: o.estado,
          prioridad: o.prioridad,
          tipoTrabajo: o.tipo,
          direccionServicio: o.direccion,
          problemaReportado: cot.descripcion ?? 'Servicio según cotización',
          fechaInicio: new Date(Date.now() - o.diasAtras * DIA),
          observaciones: `${MARCA} Dato de demostración (estado anterior: ${cot.estado})`,
        },
      }),
      prisma.cotizacion.update({ where: { id: cot.id }, data: { estado: 'CONVERTIDA_OT' } }),
    ]);
    console.log(`+ ${numero} · ${o.tipo === 'FABRICACION' ? 'Fabricación' : 'Servicio'} · ${cot.cliente.nombre} · ${cot.descripcion}`);
  }
}

try {
  if (process.argv.includes('--borrar')) await borrar();
  else await crear();
} finally {
  await prisma.$disconnect();
}
