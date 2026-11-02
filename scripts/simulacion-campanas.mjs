/**
 * Simulación del retorno de una campaña (ARM) a través de la API REST real.
 *
 * Crea una campaña LOCAL (no se publica en Meta), le carga siete días de métricas, registra tres contactos
 * que llegaron por ese anuncio, les emite cotizaciones y aprueba dos. Al final muestra el gasto, el costo por
 * lead y el retorno por cada sol invertido que calcula el sistema.
 *
 * Uso:  node scripts/simulacion-campanas.mjs          (API en http://localhost:3001, BD local)
 */
import { createRequire } from 'node:module';

const require = createRequire(new URL('../apps/api/package.json', import.meta.url));
const { PrismaClient } = require('@prisma/client');

const API = `${process.env.API_URL ?? 'http://localhost:3001'}/api/v1`;
const ADMIN = { email: 'admin@hidrofluid.com', password: process.env.ADMIN_PASSWORD ?? 'Admin123!' };
const prisma = new PrismaClient();
let token = '';

function ruc(base10) {
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((acc, p, i) => acc + p * Number(base10[i]), 0);
  const resto = 11 - (suma % 11);
  return base10 + (resto === 10 ? 0 : resto === 11 ? 1 : resto);
}

async function llamar(metodo, ruta, cuerpo) {
  const res = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = Array.isArray(json.mensaje) ? json.mensaje.join('; ') : json.mensaje;
    throw new Error(`${metodo} ${ruta} → ${res.status}: ${m ?? JSON.stringify(json)}`);
  }
  return json.datos ?? json;
}

const paso = (t) => console.log(`  ✓ ${t}`);
const fechaHace = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

const CONTACTOS = [
  { nombre: 'Hotel Costa Sur', ruc: '2060731845', telefono: '991204567', rubro: 'Hotelería', distrito: 'Chorrillos',
    item: { concepto: 'Mantenimiento de bomba de piscina y filtros', cantidad: 1, precioUnit: 780 }, aprobar: true },
  { nombre: 'Panadería La Espiga', ruc: '2060559312', telefono: '992318450', rubro: 'Alimentos', distrito: 'Surco',
    item: { concepto: 'Revisión de hidroneumático y presostato', cantidad: 1, precioUnit: 430 }, aprobar: true },
  { nombre: 'Taller Mecánico Rivas', ruc: '2060287461', telefono: '993456120', rubro: 'Automotriz', distrito: 'Ate',
    item: { concepto: 'Alquiler de hidrolavadora (1 semana)', cantidad: 1, precioUnit: 150 }, aprobar: false },
];

async function main() {
  console.log('\nSimulación de retorno de campaña (campaña local, sin tocar Meta)');
  token = (await llamar('POST', '/auth/login', ADMIN)).accessToken;
  paso('Sesión iniciada como administrador');

  // Permite repetir la simulación: borra lo que dejó una ejecución anterior
  const previas = await prisma.campana.findMany({ where: { nombre: { startsWith: 'Simulación ·' } }, select: { id: true } });
  const ids = previas.map((c) => c.id);
  const antiguos = await prisma.cliente.findMany({
    where: { OR: [{ campanaOrigenId: { in: ids } }, { nombre: { in: CONTACTOS.map((c) => c.nombre) } }] }, select: { id: true },
  });
  const idsCli = antiguos.map((c) => c.id);
  await prisma.cotizacion.deleteMany({ where: { clienteId: { in: idsCli } } });
  await prisma.cliente.deleteMany({ where: { id: { in: idsCli } } });
  await prisma.metricaDiaria.deleteMany({ where: { campanaId: { in: ids } } });
  await prisma.campana.deleteMany({ where: { id: { in: ids } } });

  const nombre = `Simulación · WhatsApp mantenimiento ${fechaHace(0)}`;
  const camp = await llamar('POST', '/campanas', {
    nombre, plataforma: 'META', objetivo: 'MENSAJES', presupuestoMensual: 600, inicio: fechaHace(7),
  });
  paso(`Campaña local creada: ${camp.nombre}`);

  // Siete días de métricas (gasto en soles, 20 soles diarios aprox.)
  const dias = [
    [18.5, 1900, 1400, 41, 2], [21.2, 2100, 1550, 49, 3], [19.8, 2000, 1480, 44, 2], [22.4, 2300, 1700, 55, 4],
    [20.1, 2050, 1500, 46, 3], [17.9, 1800, 1320, 38, 2], [20.9, 2150, 1590, 50, 3],
  ];
  for (let i = 0; i < dias.length; i++) {
    const [gasto, impresiones, alcance, clics, leads] = dias[i];
    await llamar('POST', `/campanas/${camp.id}/metricas`, {
      fecha: fechaHace(dias.length - i), gasto, impresiones, alcance, clics, leads, conversaciones: leads,
    });
  }
  paso(`Métricas de ${dias.length} días cargadas`);

  console.log('\nContactos que llegaron por el anuncio');
  for (const c of CONTACTOS) {
    const cliente = await llamar('POST', '/clientes', {
      tipoCliente: 'EMPRESA', nombre: c.nombre, razonSocial: `${c.nombre} S.A.C.`, ruc: ruc(c.ruc),
      telefono: c.telefono, rubro: c.rubro, distrito: c.distrito,
    });
    // En producción esto lo hace el webhook de Meta; aquí se atribuye directamente en la BD
    await prisma.cliente.update({ where: { id: cliente.id }, data: { campanaOrigenId: camp.id, origen: 'WHATSAPP' } });
    paso(`${c.nombre} atribuido a la campaña`);

    const cot = await llamar('POST', '/cotizaciones', {
      clienteId: cliente.id, descripcion: `Servicio solicitado por WhatsApp · ${c.rubro}`, items: [c.item], moneda: 'PEN',
      metodoPago: 'transferencia', tipoComprobante: 'FACTURA', validaHasta: new Date(Date.now() + 15 * 86_400_000).toISOString(),
    });
    await llamar('PATCH', `/cotizaciones/${cot.id}/enviar`);
    if (c.aprobar) {
      await llamar('PATCH', `/cotizaciones/${cot.id}/aprobar`);
      paso(`Cotización ${cot.numero} aprobada · S/ ${(c.item.cantidad * c.item.precioUnit).toFixed(2)}`);
    } else {
      paso(`Cotización ${cot.numero} enviada, queda pendiente de respuesta`);
    }
  }

  console.log('\nResultado calculado por el sistema');
  const rend = await llamar('GET', '/campanas/rendimiento');
  const lista = Array.isArray(rend) ? rend : rend.campanas ?? rend.items ?? [];
  const mia = lista.find((r) => (r.nombre ?? r.campana?.nombre) === nombre) ?? lista[0];
  console.log(JSON.stringify(mia, null, 2));
}

main()
  .catch((e) => { console.error('\n✗ ' + e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
