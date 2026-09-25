/**
 * Simulación de operación de Hidrofluid a través de la API REST real (sin enviar correos).
 *
 * Crea 4 empresas y 2 personas naturales (una con factura, otra con boleta) y recorre el
 * ciclo completo: cliente → cotización → enviada → aprobada/rechazada → orden de trabajo →
 * en proceso → completada, más actividades en el calendario y etapas del embudo.
 *
 * Los negocios son FICTICIOS pero con formato real: RUC con dígito verificador válido de
 * SUNAT, DNI de 8 dígitos, distritos y precios de Lima en soles.
 *
 * Uso:  node scripts/simulacion.mjs          (API en http://localhost:3001)
 *       API_URL=https://... node scripts/simulacion.mjs
 */

const API = `${process.env.API_URL ?? 'http://localhost:3001'}/api/v1`;
const ADMIN = { email: 'admin@hidrofluid.com', password: process.env.ADMIN_PASSWORD ?? 'Admin123!' };
const TECNICO = { email: 'tecnico@hidrofluid.com', password: 'Tecnico123!', nombre: 'Carlos', apellido: 'Quispe Huamán', telefono: '977665544', rol: 'TECNICO' };

let token = '';

// ─── Utilidades ────────────────────────────────────────────────────────────

/** Completa un RUC de 10 dígitos con su dígito verificador (algoritmo módulo 11 de SUNAT) */
function ruc(base10) {
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((acc, p, i) => acc + p * Number(base10[i]), 0);
  const resto = 11 - (suma % 11);
  return base10 + (resto === 10 ? 0 : resto === 11 ? 1 : resto);
}

function dias(n, hora = 9) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(hora, 0, 0, 0);
  return d.toISOString();
}

async function llamar(metodo, ruta, cuerpo, { esperarError = false } = {}) {
  const res = await fetch(`${API}${ruta}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok && !esperarError) {
    const m = Array.isArray(json.mensaje) ? json.mensaje.join('; ') : json.mensaje;
    throw new Error(`${metodo} ${ruta} → ${res.status}: ${m ?? JSON.stringify(json)}`);
  }
  return { ok: res.ok, status: res.status, datos: json.datos ?? json };
}

const paso = (texto) => console.log(`  ✓ ${texto}`);

// ─── Datos de la simulación ────────────────────────────────────────────────

const CLIENTES = [
  {
    clave: 'lavanderia',
    datos: {
      tipoCliente: 'EMPRESA', nombre: 'Lavandería Industrial Santa Rosa', razonSocial: 'Lavandería Industrial Santa Rosa S.A.C.',
      ruc: ruc('2060412837'), contactoPrincipal: 'Jorge Ramírez Soto', telefono: '987412563', email: 'jramirez@lavsantarosa.pe',
      direccion: 'Av. Nicolás Ayllón 4120, Ate', rubro: 'Lavandería industrial', distrito: 'Ate',
    },
  },
  {
    clave: 'transportes',
    datos: {
      tipoCliente: 'EMPRESA', nombre: 'Transportes Huancas', razonSocial: 'Transportes y Servicios Huancas E.I.R.L.',
      ruc: ruc('2060987412'), contactoPrincipal: 'Wilmer Huancas Torres', telefono: '954781236', email: 'operaciones@thuancas.pe',
      direccion: 'Jr. Los Cedros 285, Santa Anita', rubro: 'Transporte de pasajeros', distrito: 'Santa Anita',
    },
  },
  {
    clave: 'clinica',
    datos: {
      tipoCliente: 'EMPRESA', nombre: 'Clínica Dental Sonrisa Norte', razonSocial: 'Clínica Dental Sonrisa Norte S.A.C.',
      ruc: ruc('2061124598'), contactoPrincipal: 'Dra. Katherine Ñique', telefono: '945123874', email: 'administracion@sonrisanorte.pe',
      direccion: 'Av. Universitaria 7015, Los Olivos', rubro: 'Salud', distrito: 'Los Olivos',
    },
  },
  {
    clave: 'panificadora',
    datos: {
      tipoCliente: 'EMPRESA', nombre: 'Panificadora El Trigal', razonSocial: 'Panificadora El Trigal S.R.L.',
      ruc: ruc('2060753128'), contactoPrincipal: 'Alberto Mamani Quispe', telefono: '963258741', email: 'compras@eltrigal.pe',
      direccion: 'Av. Próceres de la Independencia 2350, San Juan de Lurigancho', rubro: 'Panadería', distrito: 'San Juan de Lurigancho',
    },
  },
  {
    // Persona natural con negocio: su RUC 10 contiene su DNI → puede pedir FACTURA
    clave: 'renzo',
    datos: {
      tipoCliente: 'PERSONA_NATURAL', nombre: 'Renzo Paredes Vilca', dni: '46218735', ruc: ruc('1046218735'),
      telefono: '912587634', email: 'renzo.carwash@gmail.com', direccion: 'Av. Los Ruiseñores 820, Santa Anita',
      rubro: 'Car wash (negocio propio)', distrito: 'Santa Anita',
    },
  },
  {
    // Persona natural sin RUC → solo BOLETA con su DNI
    clave: 'maria',
    datos: {
      tipoCliente: 'PERSONA_NATURAL', nombre: 'María Elena Chávez Rojas', dni: '41736925',
      telefono: '998124563', email: 'mariaelena.chavez@hotmail.com', direccion: 'Calle Las Magnolias 145, dpto 302, La Molina',
      rubro: 'Hogar', distrito: 'La Molina',
    },
  },
];

const COTIZACIONES = [
  {
    cliente: 'lavanderia', comprobante: 'FACTURA', metodoPago: 'tarjeta', flujo: 'COMPLETADA', prioridad: 'ALTA', etapa: 'CLIENTE',
    descripcion: 'Mantenimiento correctivo de lavadora industrial de 50 kg y bomba de agua caliente',
    items: [
      { concepto: 'Diagnóstico y desmontaje de lavadora industrial 50 kg', cantidad: 1, precioUnit: 280 },
      { concepto: 'Cambio de rodamientos y retén del tambor', cantidad: 1, precioUnit: 620 },
      { concepto: 'Mantenimiento de bomba centrífuga 2 HP', cantidad: 1, precioUnit: 350 },
      { concepto: 'Kit de rodamientos SKF (repuesto)', cantidad: 2, precioUnit: 145 },
    ],
    ot: {
      problema: 'La lavadora vibra y hace ruido metálico al centrifugar; la bomba de agua caliente pierde presión.',
      diagnostico: 'Rodamientos del tambor desgastados y retén con fuga. Impulsor de bomba con incrustaciones de sarro.',
      trabajo: 'Se reemplazaron rodamientos y retén del tambor, se limpió y descalcificó el impulsor de la bomba. Prueba de 2 ciclos completos sin vibración.',
      costo: 610,
    },
  },
  {
    cliente: 'transportes', comprobante: 'FACTURA', metodoPago: 'transferencia', moneda: 'USD', flujo: 'PENDIENTE', prioridad: 'MEDIA', etapa: 'CLIENTE',
    descripcion: 'Alquiler mensual de hidrolavadora industrial de agua caliente para lavado de flota',
    items: [
      { concepto: 'Alquiler hidrolavadora Kärcher HDS 8/18 agua caliente (1 mes)', cantidad: 1, precioUnit: 420 },
      { concepto: 'Instalación y capacitación al personal', cantidad: 1, precioUnit: 60 },
    ],
    ot: { problema: 'Instalar hidrolavadora en patio de maniobras y capacitar a 3 operarios.' },
  },
  {
    cliente: 'clinica', comprobante: 'FACTURA', metodoPago: 'efectivo', flujo: 'ENVIADA', etapa: 'CALIFICADO',
    descripcion: 'Mantenimiento preventivo de 3 equipos de aire acondicionado tipo split',
    items: [
      { concepto: 'Mantenimiento preventivo split 12 000 BTU (limpieza, presiones, drenaje)', cantidad: 2, precioUnit: 140 },
      { concepto: 'Mantenimiento preventivo split 24 000 BTU', cantidad: 1, precioUnit: 190 },
      { concepto: 'Recarga de gas refrigerante R410A (por equipo)', cantidad: 1, precioUnit: 180 },
    ],
  },
  {
    cliente: 'panificadora', comprobante: 'FACTURA', metodoPago: 'efectivo', flujo: 'RECHAZADA', etapa: 'PERDIDO',
    descripcion: 'Rebobinado de motor trifásico de amasadora de 7.5 HP',
    items: [
      { concepto: 'Rebobinado completo de motor trifásico 7.5 HP', cantidad: 1, precioUnit: 980 },
      { concepto: 'Cambio de rodamientos y balanceo', cantidad: 1, precioUnit: 220 },
    ],
  },
  {
    cliente: 'renzo', comprobante: 'FACTURA', metodoPago: 'yape', flujo: 'EN_PROCESO', prioridad: 'URGENTE', etapa: 'CLIENTE',
    descripcion: 'Reparación de hidrolavadora Kärcher HD 6/15 C sin presión',
    items: [
      { concepto: 'Diagnóstico en taller', cantidad: 1, precioUnit: 60 },
      { concepto: 'Kit de sellos de bomba de alta presión', cantidad: 1, precioUnit: 185 },
      { concepto: 'Mano de obra de reparación', cantidad: 1, precioUnit: 150 },
    ],
    ot: {
      problema: 'La hidrolavadora enciende pero no genera presión; el car wash está detenido.',
      diagnostico: 'Sellos de la bomba desgastados y válvula de descarga trabada.',
    },
  },
  {
    cliente: 'maria', comprobante: 'BOLETA', metodoPago: 'yape', flujo: 'COMPLETADA', prioridad: 'MEDIA', etapa: 'CLIENTE',
    descripcion: 'Instalación de aire acondicionado minisplit de 12 000 BTU en dormitorio',
    items: [
      { concepto: 'Instalación estándar minisplit 12 000 BTU (hasta 3 m de tubería)', cantidad: 1, precioUnit: 450 },
      { concepto: 'Metro adicional de tubería de cobre aislada', cantidad: 2, precioUnit: 55 },
      { concepto: 'Soporte metálico para condensadora', cantidad: 1, precioUnit: 70 },
    ],
    ot: {
      problema: 'Instalar equipo minisplit ya comprado por la clienta; condensadora en balcón.',
      diagnostico: 'Pared de ladrillo apta para soporte; tomacorriente dedicado disponible.',
      trabajo: 'Instalación completa con vacío de 20 minutos, prueba de fugas y funcionamiento en frío. Se entregó manual de uso.',
      costo: 310,
    },
  },
];

// ─── Ejecución ─────────────────────────────────────────────────────────────

async function main() {
  console.log(`\nSimulación Hidrofluid → ${API}\n`);

  const login = await llamar('POST', '/auth/login', ADMIN);
  token = login.datos.accessToken;
  paso(`Sesión iniciada como ${login.datos.usuario.nombre} (${login.datos.usuario.rol})`);

  // Técnico
  let tecnicos = (await llamar('GET', '/users/tecnicos')).datos;
  if (tecnicos.length === 0) {
    await llamar('POST', '/users', TECNICO);
    tecnicos = (await llamar('GET', '/users/tecnicos')).datos;
    paso(`Técnico creado: ${TECNICO.nombre} ${TECNICO.apellido} (${TECNICO.email} / ${TECNICO.password})`);
  } else {
    paso(`Técnico existente: ${tecnicos[0].nombre} ${tecnicos[0].apellido}`);
  }
  const tecnicoId = tecnicos[0].id;
  const adminId = login.datos.usuario.id;

  // Evitar duplicar la simulación
  const ya = (await llamar('GET', `/clientes?buscar=${encodeURIComponent('Lavandería Industrial Santa Rosa')}`)).datos.datos;
  if (ya.length > 0) {
    console.log('\n  La simulación ya fue ejecutada en esta base (Lavandería Industrial Santa Rosa existe). No se duplica.\n');
    return;
  }

  console.log('\n1) Clientes');
  const ids = {};
  for (const c of CLIENTES) {
    const { datos } = await llamar('POST', '/clientes', { ...c.datos, etapa: 'LEAD' });
    ids[c.clave] = datos.id;
    const doc = c.datos.ruc ? `RUC ${c.datos.ruc}` : `DNI ${c.datos.dni}`;
    paso(`${c.datos.nombre} · ${c.datos.tipoCliente === 'EMPRESA' ? 'Empresa' : 'Persona natural'} · ${doc}${c.datos.dni && c.datos.ruc ? ` · DNI ${c.datos.dni}` : ''}`);
  }

  console.log('\n2) Validaciones de negocio');
  const facturaSinRuc = await llamar('POST', '/cotizaciones', {
    clienteId: ids.maria, descripcion: 'Prueba', tipoComprobante: 'FACTURA',
    items: [{ concepto: 'x', cantidad: 1, precioUnit: 1 }], validaHasta: dias(15),
  }, { esperarError: true });
  paso(`Factura para persona sin RUC rechazada (${facturaSinRuc.status}): "${facturaSinRuc.datos.mensaje}"`);
  const rucFalso = await llamar('POST', '/clientes', {
    tipoCliente: 'EMPRESA', nombre: 'Empresa con RUC mal digitado', ruc: '20604128371', telefono: '900111222',
  }, { esperarError: true });
  paso(`RUC con dígito verificador incorrecto rechazado (${rucFalso.status}): "${rucFalso.datos.mensaje}"`);

  console.log('\n3) Cotizaciones y órdenes de trabajo (sin envío de correos)');
  const resumen = [];
  let offset = 0;
  for (const q of COTIZACIONES) {
    const { datos: cot } = await llamar('POST', '/cotizaciones', {
      clienteId: ids[q.cliente],
      descripcion: q.descripcion,
      items: q.items,
      moneda: q.moneda ?? 'PEN',
      metodoPago: q.metodoPago,
      tipoComprobante: q.comprobante,
      validaHasta: dias(15),
      notas: 'Precios incluyen mano de obra. Garantía de 90 días en el servicio.',
    });
    let estado = 'BORRADOR';
    let ot = null;

    await llamar('PATCH', `/cotizaciones/${cot.id}/enviar`); // solo cambia el estado, no manda email
    estado = 'ENVIADA';

    if (q.flujo === 'RECHAZADA') {
      await llamar('PATCH', `/cotizaciones/${cot.id}/rechazar`);
      estado = 'RECHAZADA';
    } else if (q.flujo !== 'ENVIADA') {
      await llamar('PATCH', `/cotizaciones/${cot.id}/aprobar`);
      const { datos: orden } = await llamar('POST', '/ordenes', {
        cotizacionId: cot.id,
        tecnicoId,
        prioridad: q.prioridad,
        problemaReportado: q.ot.problema,
        fechaInicio: q.flujo === 'PENDIENTE' ? dias(2, 8) : dias(-(3 - offset), 9),
      });
      ot = orden;
      estado = 'CONVERTIDA_OT';
      if (q.flujo === 'EN_PROCESO' || q.flujo === 'COMPLETADA') {
        await llamar('PATCH', `/ordenes/${orden.id}`, { estado: 'EN_PROCESO', diagnostico: q.ot.diagnostico });
      }
      if (q.flujo === 'COMPLETADA') {
        await llamar('PATCH', `/ordenes/${orden.id}`, { estado: 'COMPLETADA', trabajoRealizado: q.ot.trabajo, costoEjecutado: q.ot.costo });
      }
      offset += 1;
    }
    await llamar('PATCH', `/clientes/${ids[q.cliente]}/etapa`, { etapa: q.etapa });

    const simbolo = (q.moneda ?? 'PEN') === 'USD' ? 'US$' : 'S/';
    resumen.push({
      Cliente: CLIENTES.find((c) => c.clave === q.cliente).datos.nombre,
      Comprobante: cot.tipoComprobante,
      Cotización: cot.numero,
      Total: `${simbolo} ${Number(cot.total).toFixed(2)}${Number(cot.igv) > 0 ? ' (con IGV)' : ''}`,
      Estado: estado,
      OT: ot ? `${ot.numero} · ${q.flujo}` : '—',
    });
    paso(`${cot.numero} ${cot.tipoComprobante.toLowerCase()} para ${resumen.at(-1).Cliente} → ${estado}${ot ? ` → ${ot.numero} ${q.flujo}` : ''}`);
  }

  console.log('\n4) Calendario');
  const actividades = [
    { tipo: 'SEGUIMIENTO', titulo: 'Seguimiento a cotización de mantenimiento de 3 splits', clienteId: ids.clinica, inicio: dias(1, 11), responsableId: adminId },
    { tipo: 'VISITA', titulo: 'Visita técnica: revisar ducto de condensadora', clienteId: ids.clinica, inicio: dias(3, 15), responsableId: tecnicoId },
    { tipo: 'LLAMADA', titulo: 'Confirmar entrega de hidrolavadora reparada', clienteId: ids.renzo, inicio: dias(1, 16), responsableId: adminId },
    { tipo: 'REUNION', titulo: 'Propuesta de contrato anual de mantenimiento', clienteId: ids.lavanderia, inicio: dias(5, 10), responsableId: adminId },
    { tipo: 'LLAMADA', titulo: 'Encuesta de satisfacción post-instalación', clienteId: ids.maria, inicio: dias(2, 12), responsableId: adminId },
  ];
  for (const a of actividades) {
    await llamar('POST', '/actividades', a);
    paso(`${a.tipo.toLowerCase()} · ${a.titulo} · ${new Date(a.inicio).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' })}`);
  }

  console.log('\n5) Resultado');
  console.table(resumen);
  const embudo = (await llamar('GET', '/clientes/pipeline')).datos;
  console.log('  Embudo comercial:', embudo);
  console.log('\n  Ingresa a http://localhost:3000 para verlo en Clientes, Cotizaciones, Órdenes y Calendario.\n');
}

main().catch((e) => {
  console.error(`\n✗ ${e.message}\n`);
  process.exit(1);
});
