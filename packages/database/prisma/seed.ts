import {
  EstadoCotizacion,
  EstadoOT,
  EtapaComercial,
  OrigenContacto,
  PrismaClient,
  Rol,
  TipoActividad,
  TipoCliente,
  TipoComprobante,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const SALT_ROUNDS = 10;
const IGV = 0.18;

// Regla de negocio: el IGV (18%) solo se cobra cuando el cliente paga con tarjeta
function calcularTotales(items: { concepto: string; cantidad: number; precioUnit: number }[], metodoPago: string) {
  const itemsConSubtotal = items.map((item) => ({ ...item, subtotal: item.cantidad * item.precioUnit }));
  const subtotal = itemsConSubtotal.reduce((acc, item) => acc + item.subtotal, 0);
  const igv = metodoPago === 'tarjeta' ? Math.round(subtotal * IGV * 100) / 100 : 0;
  const total = Math.round((subtotal + igv) * 100) / 100;
  return { items: itemsConSubtotal, subtotal, igv, total };
}

async function crearUsuarios() {
  const cuentas = [
    { email: 'admin@hidrofluid.com', password: 'Admin123!', nombre: 'Gerardo', apellido: 'Perez', telefono: '999888777', rol: Rol.ADMIN },
    { email: 'gerente@hidrofluid.com', password: 'Gerente123!', nombre: 'Santiago', apellido: 'Salas', telefono: '988776655', rol: Rol.GERENTE },
    { email: 'tecnico@hidrofluid.com', password: 'Tecnico123!', nombre: 'Carlos', apellido: 'Quispe', telefono: '977665544', rol: Rol.TECNICO },
  ];

  const usuarios: Record<string, { id: string }> = {};
  for (const cuenta of cuentas) {
    const password = await bcrypt.hash(cuenta.password, SALT_ROUNDS);
    // update: { activo: true } en vez de {} — si alguien la desactivó probando el panel de
    // Personal/RRHH, volver a correr el seed debe devolver las 3 cuentas canónicas a un estado usable.
    const usuario = await prisma.user.upsert({
      where: { email: cuenta.email },
      update: { activo: true },
      create: {
        email: cuenta.email,
        password,
        nombre: cuenta.nombre,
        apellido: cuenta.apellido,
        telefono: cuenta.telefono,
        rol: cuenta.rol,
      },
    });
    usuarios[cuenta.email] = usuario;
    console.log(`✅ Usuario listo: ${usuario.email} (${cuenta.rol})`);
  }
  return usuarios;
}

async function crearDatosDeEjemplo(tecnicoId: string) {
  const yaHayClientes = await prisma.cliente.count();
  if (yaHayClientes > 0) {
    console.log('ℹ️  Ya existen clientes — se omite la creación de datos de ejemplo (correr seed no duplica datos reales).');
    return;
  }

  const año = new Date().getFullYear();

  const transportes = await prisma.cliente.create({
    data: {
      tipoCliente: TipoCliente.EMPRESA,
      nombre: 'Transportes San Cristóbal S.A.C.',
      razonSocial: 'TRANSPORTES SAN CRISTOBAL SOCIEDAD ANONIMA CERRADA',
      ruc: '20512345678',
      contactoPrincipal: 'Roberto Mendoza',
      telefono: '987001122',
      email: 'contacto@transportessancristobal.com',
      direccion: 'Av. Argentina 2451, Callao',
      notas: 'Flota de 12 camiones. Mantenimiento de equipos de taller cada 3 meses.',
    },
  });

  const metalicas = await prisma.cliente.create({
    data: {
      tipoCliente: TipoCliente.EMPRESA,
      nombre: 'Industrias Metálicas del Sur E.I.R.L.',
      razonSocial: 'INDUSTRIAS METALICAS DEL SUR E.I.R.L.',
      ruc: '20498765432',
      contactoPrincipal: 'Lucía Fernández',
      telefono: '956112233',
      email: 'administracion@imsur.com.pe',
      direccion: 'Jr. Los Forjadores 318, Villa El Salvador',
      notas: 'Cliente desde 2024. Tiene 4 motores trifásicos en planta.',
    },
  });

  const avicola = await prisma.cliente.create({
    data: {
      tipoCliente: TipoCliente.EMPRESA,
      nombre: 'Avícola San Fernando del Centro S.A.',
      razonSocial: 'AVICOLA SAN FERNANDO DEL CENTRO S.A.',
      ruc: '20455123987',
      contactoPrincipal: 'Patricia Lozano',
      telefono: '998877665',
      email: 'plozano@avicolacentro.pe',
      direccion: 'Carretera Central Km 18, Chaclacayo',
    },
  });

  const torres = await prisma.cliente.create({
    data: {
      tipoCliente: TipoCliente.PERSONA_NATURAL,
      nombre: 'Manuel Torres Aguilar',
      telefono: '945667788',
      email: 'manueltorres88@gmail.com',
      direccion: 'Calle Las Begonias 245, San Borja',
    },
  });

  // Cotización 1 — BORRADOR (recién creada, sin enviar)
  const t1 = calcularTotales([
    { concepto: 'Mantenimiento preventivo hidrolavadora Karcher HD 10/25', cantidad: 1, precioUnit: 280 },
    { concepto: 'Cambio de empaquetaduras y kit de válvulas', cantidad: 1, precioUnit: 145 },
  ], 'tarjeta');
  await prisma.cotizacion.create({
    data: {
      numero: `COT-${año}-001`,
      clienteId: transportes.id,
      descripcion: 'Mantenimiento preventivo de hidrolavadora Karcher HD 10/25 del taller',
      items: t1.items,
      subtotal: t1.subtotal,
      igv: t1.igv,
      total: t1.total,
      moneda: 'PEN',
      metodoPago: 'tarjeta',
      estado: EstadoCotizacion.BORRADOR,
      validaHasta: new Date(Date.now() + 15 * 86_400_000),
    },
  });

  // Cotización 2 — ENVIADA (esperando respuesta del cliente)
  const t2 = calcularTotales([
    { concepto: 'Rebobinado de motor trifásico WEG 15HP', cantidad: 1, precioUnit: 980 },
    { concepto: 'Cambio de rodajes y sellos', cantidad: 2, precioUnit: 85 },
  ], 'transferencia');
  await prisma.cotizacion.create({
    data: {
      numero: `COT-${año}-002`,
      clienteId: metalicas.id,
      descripcion: 'Reparación de motor trifásico WEG 15HP — rebobinado completo',
      items: t2.items,
      subtotal: t2.subtotal,
      igv: t2.igv,
      total: t2.total,
      moneda: 'PEN',
      metodoPago: 'transferencia',
      estado: EstadoCotizacion.ENVIADA,
      validaHasta: new Date(Date.now() + 10 * 86_400_000),
    },
  });

  // Cotización 3 — APROBADA pero todavía sin convertir a OT
  const t3 = calcularTotales([
    { concepto: 'Diagnóstico y cambio de pistola de alta presión', cantidad: 1, precioUnit: 95 },
  ], 'yape');
  await prisma.cotizacion.create({
    data: {
      numero: `COT-${año}-003`,
      clienteId: torres.id,
      descripcion: 'Servicio técnico de hidrolavadora doméstica',
      items: t3.items,
      subtotal: t3.subtotal,
      igv: t3.igv,
      total: t3.total,
      moneda: 'PEN',
      metodoPago: 'yape',
      // Persona natural sin RUC: solo puede recibir boleta (la factura exige RUC)
      tipoComprobante: TipoComprobante.BOLETA,
      estado: EstadoCotizacion.APROBADA,
      validaHasta: new Date(Date.now() + 5 * 86_400_000),
    },
  });

  // Cotización 4 — CONVERTIDA_OT (servicio ya en ejecución)
  const t4 = calcularTotales([
    { concepto: 'Mantenimiento correctivo de motor de extractor de planta', cantidad: 1, precioUnit: 620 },
    { concepto: 'Repuestos varios (rodajes, correas)', cantidad: 1, precioUnit: 210 },
  ], 'efectivo');
  const cot4 = await prisma.cotizacion.create({
    data: {
      numero: `COT-${año}-004`,
      clienteId: avicola.id,
      descripcion: 'Mantenimiento correctivo de motor de extractor de planta avícola',
      items: t4.items,
      subtotal: t4.subtotal,
      igv: t4.igv,
      total: t4.total,
      moneda: 'PEN',
      metodoPago: 'efectivo',
      estado: EstadoCotizacion.CONVERTIDA_OT,
      validaHasta: new Date(Date.now() - 2 * 86_400_000),
    },
  });

  // OT en curso, ligada a la cotización ya aprobada de Industrias Metálicas del Sur
  const t2cot = await prisma.cotizacion.update({
    where: { id: (await prisma.cotizacion.findFirstOrThrow({ where: { numero: `COT-${año}-002` } })).id },
    data: { estado: EstadoCotizacion.APROBADA },
  });
  await prisma.ordenTrabajo.create({
    data: {
      numero: `OT-${año}-001`,
      cotizacionId: t2cot.id,
      clienteId: metalicas.id,
      tecnicoId,
      estado: EstadoOT.EN_PROCESO,
      prioridad: 'ALTA',
      problemaReportado: 'Motor trifásico WEG 15HP no arranca, huele a quemado al intentar energizarlo',
      diagnostico: 'Bobinado dañado por sobrecarga térmica. Requiere rebobinado completo y cambio de rodajes.',
      fechaInicio: new Date(Date.now() - 1 * 86_400_000),
    },
  });
  // La cotización ya está en OT — refleja el estado real del flujo
  await prisma.cotizacion.update({ where: { id: t2cot.id }, data: { estado: EstadoCotizacion.CONVERTIDA_OT } });

  // OT ya completada, ligada a la cotización COT-004
  await prisma.ordenTrabajo.create({
    data: {
      numero: `OT-${año}-002`,
      cotizacionId: cot4.id,
      clienteId: avicola.id,
      tecnicoId,
      estado: EstadoOT.COMPLETADA,
      prioridad: 'MEDIA',
      problemaReportado: 'Motor del extractor de ventilación de la planta hace ruido excesivo y vibra',
      diagnostico: 'Rodajes desgastados y correa de transmisión floja, generando vibración y ruido.',
      trabajoRealizado: 'Se reemplazaron los rodajes del motor, se ajustó la tensión de la correa y se balanceó el conjunto. Prueba de funcionamiento de 30 minutos sin anomalías.',
      observaciones: 'Se recomienda revisión de lubricación cada 2 meses por el ambiente con polvo de la planta.',
      costoEjecutado: 540,
      fechaInicio: new Date(Date.now() - 4 * 86_400_000),
      fechaFin: new Date(Date.now() - 3 * 86_400_000),
    },
  });

  await crearPipelineDeEjemplo(tecnicoId);

  console.log('✅ Datos de ejemplo creados: 4 clientes, 4 cotizaciones (BORRADOR/ENVIADA/APROBADA/CONVERTIDA_OT), 2 OTs (EN_PROCESO/COMPLETADA), 3 prospectos, 1 lead y 2 actividades.');
}

// Prospectos como los que traería el geo-scraper (OpenStreetMap) y un lead que ya escribió.
async function crearPipelineDeEjemplo(responsableId: string) {
  const prospectos = [
    { osmId: 'demo/node/1', nombre: 'Lavadero El Rápido', rubro: 'lavadero de autos', distrito: 'Ate', lat: -12.0453, lng: -76.9312, puntaje: 45 },
    { osmId: 'demo/node/2', nombre: 'Taller Mecánico Los Andes', rubro: 'taller mecánico', distrito: 'Santa Anita', lat: -12.0431, lng: -76.9718, puntaje: 40 },
    { osmId: 'demo/way/3', nombre: 'Frigorífico Industrial Ceres', rubro: 'refrigeración industrial', distrito: 'Ate', lat: -12.0512, lng: -76.9485, puntaje: 50 },
  ];
  for (const p of prospectos) {
    await prisma.cliente.upsert({
      where: { osmId: p.osmId },
      update: {},
      create: {
        tipoCliente: TipoCliente.EMPRESA,
        nombre: p.nombre,
        rubro: p.rubro,
        distrito: p.distrito,
        lat: p.lat,
        lng: p.lng,
        osmId: p.osmId,
        etapa: EtapaComercial.PROSPECTO,
        origen: OrigenContacto.GEO,
        puntaje: p.puntaje,
        puntajeRazones: [{ regla: 'rubro_objetivo', puntos: 20, detalle: `Rubro "${p.rubro}" usa equipos que Hidrofluid atiende` }],
      },
    });
  }

  const lead = await prisma.cliente.create({
    data: {
      tipoCliente: TipoCliente.PERSONA_NATURAL,
      nombre: 'Rosa Huamán',
      telefono: '944556677',
      whatsapp: '51944556677',
      whatsappOptIn: true,
      optInAt: new Date(),
      rubro: 'lavadero de autos',
      distrito: 'La Molina',
      etapa: EtapaComercial.LEAD,
      origen: OrigenContacto.WHATSAPP,
      puntaje: 68,
      primerContactoAt: new Date(Date.now() - 2 * 3_600_000),
    },
  });

  const manana = new Date(Date.now() + 86_400_000);
  manana.setHours(10, 0, 0, 0);
  await prisma.actividad.createMany({
    data: [
      { tipo: TipoActividad.LLAMADA, titulo: 'Llamar para cotizar mantenimiento de hidrolavadora', clienteId: lead.id, responsableId, inicio: manana },
      { tipo: TipoActividad.VISITA, titulo: 'Visita técnica de diagnóstico', clienteId: lead.id, responsableId, inicio: new Date(manana.getTime() + 2 * 86_400_000) },
    ],
  });
}

async function main(): Promise<void> {
  console.log('🌱 Iniciando seed de la base de datos...');

  const usuarios = await crearUsuarios();
  await crearDatosDeEjemplo(usuarios['tecnico@hidrofluid.com'].id);

  console.log('\n🎉 Seed completado exitosamente!');
  console.log('\n📋 Credenciales de acceso:');
  console.log('  Admin:   admin@hidrofluid.com   / Admin123!');
  console.log('  Gerente: gerente@hidrofluid.com / Gerente123!');
  console.log('  Técnico: tecnico@hidrofluid.com / Tecnico123!');
}

main()
  .catch((error) => {
    console.error('❌ Error en el seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
