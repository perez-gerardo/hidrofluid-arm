/**
 * Datos DEMO del sistema ARM (Agentic Relationship Management) de Hidrofluid.
 * Todo lo de este archivo se reemplaza por datos reales cuando se conecten:
 *  - Meta Marketing API (campañas y métricas)
 *  - WhatsApp Cloud API (conversaciones)
 *  - Claude API (agentes)
 * Montos en soles (S/). Empresa: servicios hidráulicos, eléctricos y de aire acondicionado en Lima.
 */

export type EstadoCampana = 'ACTIVA' | 'PAUSADA' | 'FINALIZADA' | 'BORRADOR';
export type Temperatura = 'HOT' | 'WARM' | 'COLD';

export interface Campana {
  id: string;
  nombre: string;
  plataforma: 'META' | 'GOOGLE' | 'TIKTOK';
  objetivo: 'LEADS' | 'MENSAJES' | 'CONVERSIONES' | 'BRANDING';
  presupuesto: number;
  gastado: number;
  estado: EstadoCampana;
  fechaInicio: string;
  impresiones: number;
  alcance: number;
  clics: number;
  leads: number;
  conversiones: number;
  ingresos: number;
}

export interface MetricaDia {
  fecha: string;
  etiqueta: string;
  gastado: number;
  impresiones: number;
  clics: number;
  leads: number;
}

export interface Mensaje {
  rol: 'CLIENTE' | 'BOT' | 'ASESOR';
  texto: string;
  hora: string;
}

export interface Conversacion {
  id: string;
  nombre: string;
  telefono: string;
  leadId: string | null;
  noLeidos: number;
  estado: 'ACTIVA' | 'ESCALADA' | 'CERRADA';
  scoreIA: number;
  temperatura: Temperatura;
  resumen: string;
  origen: string;
  mensajes: Mensaje[];
}

export interface Agente {
  id: string;
  nombre: string;
  rol: string;
  descripcion: string;
  color: string;
  estado: 'ACTIVO' | 'EN_ESPERA' | 'CONFIGURAR';
  accionesHoy: number;
  tasaAprobacion: number;
  observa: string;
  razona: string;
  actua: string;
  integracion: string;
}

export interface Propuesta {
  id: string;
  agenteId: string;
  titulo: string;
  contexto: string;
  evidencia: string;
  confianza: number;
  hace: string;
}

export interface EventoAgente {
  id: string;
  agenteId: string;
  texto: string;
  hace: string;
}

// ─── Utilidades ────────────────────────────────────────────────────────────

/** Pseudoaleatorio determinista: mismos datos en cada recarga (sin saltos al hidratar) */
function semilla(n: number) {
  const x = Math.sin(n * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export const soles = (n: number) =>
  `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

export const soles2 = (n: number) =>
  `S/ ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const compacto = (n: number) =>
  n >= 1000 ? `${(n / 1000).toLocaleString('es-PE', { maximumFractionDigits: 1 })}k` : String(n);

function diasAtras(n: number) {
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

// ─── Campañas (Meta Ads) ───────────────────────────────────────────────────

export const CAMPANAS: Campana[] = [
  { id: 'c1', nombre: 'Mantenimiento de aire acondicionado · Lima Este', plataforma: 'META', objetivo: 'MENSAJES', presupuesto: 1500, gastado: 1124, estado: 'ACTIVA', fechaInicio: '2026-09-01', impresiones: 148200, alcance: 61300, clics: 2961, leads: 138, conversiones: 31, ingresos: 9920 },
  { id: 'c2', nombre: 'Servicio técnico Karcher e hidrolavadoras', plataforma: 'META', objetivo: 'LEADS', presupuesto: 1200, gastado: 987, estado: 'ACTIVA', fechaInicio: '2026-09-03', impresiones: 102400, alcance: 44800, clics: 2150, leads: 96, conversiones: 22, ingresos: 8580 },
  { id: 'c3', nombre: 'Instalación de minisplit · Temporada verano', plataforma: 'META', objetivo: 'CONVERSIONES', presupuesto: 2000, gastado: 612, estado: 'ACTIVA', fechaInicio: '2026-09-15', impresiones: 71300, alcance: 38900, clics: 1204, leads: 57, conversiones: 11, ingresos: 7150 },
  { id: 'c4', nombre: 'Motores eléctricos trifásicos · Industrias', plataforma: 'META', objetivo: 'LEADS', presupuesto: 900, gastado: 900, estado: 'FINALIZADA', fechaInicio: '2026-08-01', impresiones: 64800, alcance: 30100, clics: 1037, leads: 41, conversiones: 9, ingresos: 6300 },
  { id: 'c5', nombre: 'Reactivación clientes · Mantenimiento preventivo', plataforma: 'META', objetivo: 'MENSAJES', presupuesto: 600, gastado: 318, estado: 'PAUSADA', fechaInicio: '2026-09-10', impresiones: 22900, alcance: 9800, clics: 481, leads: 19, conversiones: 6, ingresos: 2760 },
  { id: 'c6', nombre: 'Google · Reparación de bombas de agua', plataforma: 'GOOGLE', objetivo: 'LEADS', presupuesto: 800, gastado: 0, estado: 'BORRADOR', fechaInicio: '2026-10-01', impresiones: 0, alcance: 0, clics: 0, leads: 0, conversiones: 0, ingresos: 0 },
];

/** Métricas diarias de los últimos N días (suma de campañas activas) */
export function metricasDiarias(dias = 30): MetricaDia[] {
  return Array.from({ length: dias }, (_, i) => {
    const d = diasAtras(dias - 1 - i);
    const finDeSemana = d.getDay() === 0 || d.getDay() === 6 ? 0.78 : 1;
    const tendencia = 0.8 + (i / dias) * 0.4;
    const gastado = Math.round((88 + semilla(i) * 34) * tendencia * finDeSemana);
    const impresiones = Math.round(gastado * (118 + semilla(i + 50) * 22));
    const clics = Math.round(impresiones * (0.018 + semilla(i + 90) * 0.009));
    const leads = Math.max(3, Math.round(clics * (0.045 + semilla(i + 130) * 0.02)));
    return {
      fecha: d.toISOString().slice(0, 10),
      etiqueta: d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }),
      gastado,
      impresiones,
      clics,
      leads,
    };
  });
}

/** Rendimiento diario de una campaña concreta (vista detalle) */
export function metricasCampana(c: Campana, dias = 14): MetricaDia[] {
  const factor = c.gastado / Math.max(1, CAMPANAS.reduce((a, x) => a + x.gastado, 0));
  return metricasDiarias(dias).map((m, i) => ({
    ...m,
    gastado: Math.round(m.gastado * factor * 1.9 * (0.85 + semilla(i + c.id.length) * 0.3)),
    impresiones: Math.round(m.impresiones * factor * 1.9),
    clics: Math.round(m.clics * factor * 1.9),
    leads: Math.max(0, Math.round(m.leads * factor * 1.9)),
  }));
}

export const TEMPERATURA: Record<Temperatura, { etiqueta: string; clase: string }> = {
  HOT: { etiqueta: 'HOT', clase: 'bg-red-500/15 text-red-400' },
  WARM: { etiqueta: 'WARM', clase: 'bg-amber-500/15 text-amber-400' },
  COLD: { etiqueta: 'COLD', clase: 'bg-sky-500/15 text-sky-400' },
};

// ─── WhatsApp ──────────────────────────────────────────────────────────────

export const CONVERSACIONES: Conversacion[] = [
  {
    id: 'w1', nombre: 'Rosa Huamán', telefono: '+51 944 556 677', leadId: 'l1', noLeidos: 2, estado: 'ACTIVA', scoreIA: 86, temperatura: 'HOT',
    resumen: 'Hidrolavadora Karcher HD 6/15 no genera presión. Lavadero parado. Quiere visita hoy o mañana.', origen: 'Anuncio: Servicio técnico Karcher',
    mensajes: [
      { rol: 'CLIENTE', texto: 'Hola, vi su anuncio. Mi hidrolavadora Karcher no está botando presión', hora: '09:12' },
      { rol: 'BOT', texto: '¡Hola Rosa! Soy el asistente de Hidrofluid 👋 ¿Qué modelo es y desde cuándo presenta la falla?', hora: '09:12' },
      { rol: 'CLIENTE', texto: 'Es una HD 6/15. Desde ayer, tengo el lavadero parado', hora: '09:14' },
      { rol: 'BOT', texto: 'Entiendo, es urgente. Suele ser el sello de la bomba o las válvulas. Podemos ir a diagnosticar hoy en la tarde o mañana a las 9:00. ¿En qué distrito está?', hora: '09:14' },
      { rol: 'CLIENTE', texto: 'En Ate, cerca al óvalo Santa Anita. Mañana 9 está bien', hora: '09:16' },
      { rol: 'CLIENTE', texto: '¿Cuánto cuesta el diagnóstico?', hora: '09:16' },
    ],
  },
  {
    id: 'w2', nombre: 'Hotel Costa Verde', telefono: '+51 01 445 7788', leadId: 'l10', noLeidos: 0, estado: 'ESCALADA', scoreIA: 91, temperatura: 'HOT',
    resumen: '14 equipos de aire acondicionado + bombas. Pide contrato anual. Escalado al asesor por monto alto.', origen: 'Anuncio: Mantenimiento AA Lima Este',
    mensajes: [
      { rol: 'CLIENTE', texto: 'Buenos días, somos un hotel en Miraflores con 14 equipos de aire acondicionado', hora: 'Ayer 16:02' },
      { rol: 'BOT', texto: 'Buenos días. ¿Busca un mantenimiento puntual o un contrato de mantenimiento preventivo?', hora: 'Ayer 16:02' },
      { rol: 'CLIENTE', texto: 'Un contrato anual, también tenemos 2 bombas de agua', hora: 'Ayer 16:05' },
      { rol: 'BOT', texto: 'Perfecto. Por el tamaño del servicio le paso con un asesor para armar una propuesta a medida.', hora: 'Ayer 16:05' },
      { rol: 'ASESOR', texto: 'Hola, soy Gerardo de Hidrofluid. ¿Podemos hacer una visita de inventario el jueves?', hora: 'Ayer 16:20' },
      { rol: 'CLIENTE', texto: 'Sí, el jueves a las 10 am', hora: 'Ayer 16:31' },
    ],
  },
  {
    id: 'w3', nombre: 'Patricia Quispe', telefono: '+51 912 345 678', leadId: 'l7', noLeidos: 1, estado: 'ACTIVA', scoreIA: 58, temperatura: 'WARM',
    resumen: 'Instalación de minisplit 18 000 BTU en departamento. Compara precios.', origen: 'Anuncio: Instalación minisplit',
    mensajes: [
      { rol: 'CLIENTE', texto: '¿Cuánto cobran por instalar un minisplit de 18 mil BTU?', hora: '08:40' },
      { rol: 'BOT', texto: 'La instalación estándar (hasta 3 m de tubería) está desde S/ 450 incluyendo soporte y vacío. ¿El equipo ya lo tiene?', hora: '08:40' },
      { rol: 'CLIENTE', texto: 'Sí ya lo compré. Estoy viendo otras cotizaciones también', hora: '08:52' },
    ],
  },
  {
    id: 'w4', nombre: 'Ernesto Vílchez', telefono: '+51 947 852 369', leadId: 'l11', noLeidos: 0, estado: 'ACTIVA', scoreIA: 69, temperatura: 'WARM',
    resumen: 'Empresa de transportes, necesita hidrolavadora para lavar flota de 20 buses. Evalúa compra vs alquiler.', origen: 'Mensaje directo',
    mensajes: [
      { rol: 'CLIENTE', texto: 'Tienen hidrolavadoras en alquiler? Es para lavar buses', hora: 'Lun 11:20' },
      { rol: 'BOT', texto: 'Sí, alquilamos hidrolavadoras industriales de agua caliente. ¿Cuántas unidades lavaría al día?', hora: 'Lun 11:20' },
      { rol: 'CLIENTE', texto: 'Unos 20 buses por día', hora: 'Lun 11:24' },
      { rol: 'BOT', texto: 'Para ese volumen le recomiendo una de 200 bar con agua caliente. Le envío la cotización de alquiler mensual en unos minutos.', hora: 'Lun 11:25' },
    ],
  },
  {
    id: 'w5', nombre: 'Lucía Paredes', telefono: '+51 956 112 233', leadId: 'l3', noLeidos: 3, estado: 'ACTIVA', scoreIA: 64, temperatura: 'WARM',
    resumen: 'Mantenimiento de 2 splits en casa. Consulta por precio y disponibilidad sábado.', origen: 'Anuncio: Mantenimiento AA Lima Este',
    mensajes: [
      { rol: 'CLIENTE', texto: 'Hola! Quisiera mantenimiento para 2 aires', hora: '10:02' },
      { rol: 'CLIENTE', texto: 'Son de 12000', hora: '10:02' },
      { rol: 'CLIENTE', texto: 'Atienden sábados?', hora: '10:03' },
    ],
  },
  {
    id: 'w6', nombre: 'Minimarket Don Pepe', telefono: '+51 981 236 547', leadId: 'l12', noLeidos: 0, estado: 'CERRADA', scoreIA: 55, temperatura: 'WARM',
    resumen: 'Revisión de 3 congeladoras. Visita agendada para el viernes.', origen: 'Llamada del GeoScraper',
    mensajes: [
      { rol: 'ASESOR', texto: 'Hola, le escribimos de Hidrofluid como conversamos por teléfono. Le confirmo la visita del viernes 3 pm', hora: 'Mar 15:10' },
      { rol: 'CLIENTE', texto: 'Perfecto, gracias', hora: 'Mar 15:40' },
    ],
  },
];

// ─── Agentes ARM ───────────────────────────────────────────────────────────

export const AGENTES: Agente[] = [
  {
    id: 'calificacion', nombre: 'Agente de Calificación', rol: 'Filtra y entiende al prospecto', color: '#EF4444', estado: 'ACTIVO', accionesHoy: 23, tasaAprobacion: 94,
    descripcion: 'Lee cada conversación y formulario, extrae servicio, urgencia y presupuesto, y clasifica al lead como HOT, WARM o COLD.',
    observa: 'Mensajes de WhatsApp y formularios de Meta', razona: 'Urgencia, tipo de equipo, presupuesto y zona', actua: 'Asigna puntaje 0–100 y temperatura', integracion: 'Claude API · WhatsApp Cloud API',
  },
  {
    id: 'seguimiento', nombre: 'Agente de Seguimiento', rol: 'Mueve las cotizaciones', color: '#3B82F6', estado: 'ACTIVO', accionesHoy: 14, tasaAprobacion: 88,
    descripcion: 'Vigila cotizaciones enviadas sin respuesta y propone el mensaje de seguimiento adecuado para cada cliente.',
    observa: 'Cotizaciones en estado ENVIADA', razona: 'Días sin respuesta y monto de la cotización', actua: 'Redacta el seguimiento por WhatsApp o email', integracion: 'Claude API · Brevo',
  },
  {
    id: 'agenda', nombre: 'Agente de Agenda', rol: 'Reserva visitas e instalaciones', color: '#10B981', estado: 'ACTIVO', accionesHoy: 9, tasaAprobacion: 97,
    descripcion: 'Propone horarios según la disponibilidad de los técnicos y el distrito del cliente, y agenda la visita en el Calendario.',
    observa: 'Leads calificados y calendario de técnicos', razona: 'Cercanía, carga de trabajo y urgencia', actua: 'Crea la actividad y confirma por WhatsApp', integracion: 'Calendario (conectado) · WhatsApp',
  },
  {
    id: 'reactivacion', nombre: 'Agente de Reactivación', rol: 'Recupera clientes dormidos', color: '#A855F7', estado: 'ACTIVO', accionesHoy: 6, tasaAprobacion: 82,
    descripcion: 'Detecta clientes cuyo aire acondicionado o equipo ya necesita mantenimiento preventivo (cada 6 meses) y propone contactarlos.',
    observa: 'Historial de órdenes de trabajo y equipos', razona: 'Tiempo desde el último servicio', actua: 'Propone campaña de reactivación', integracion: 'Base de datos (conectada) · WhatsApp',
  },
  {
    id: 'meta', nombre: 'Agente de Meta Ads', rol: 'Gestiona campañas y presupuesto', color: '#06B6D4', estado: 'EN_ESPERA', accionesHoy: 4, tasaAprobacion: 75,
    descripcion: 'Revisa cada día el costo por lead y el ROAS real de cada campaña y propone pausar, escalar o redistribuir presupuesto.',
    observa: 'Insights diarios de Meta Ads + ventas reales', razona: 'CPL, CTR y ROAS por campaña', actua: 'Propone cambios de presupuesto', integracion: 'Meta Marketing API (por conectar)',
  },
  {
    id: 'asesor', nombre: 'Asesor humano', rol: 'Decide cuando hace falta', color: '#F59E0B', estado: 'ACTIVO', accionesHoy: 17, tasaAprobacion: 100,
    descripcion: 'Los agentes nunca ejecutan acciones sensibles solos: el asesor aprueba, edita o rechaza cada propuesta desde la bandeja.',
    observa: 'Bandeja "Requiere tu decisión"', razona: 'Criterio comercial', actua: 'Aprueba, edita o rechaza', integracion: 'Sistema ARM',
  },
];

export const PROPUESTAS: Propuesta[] = [
  { id: 'p1', agenteId: 'calificacion', titulo: 'Responder a Rosa Huamán con precio de diagnóstico y confirmar visita mañana 9:00', contexto: 'Lavadero El Rápido · Ate · Karcher HD 6/15 sin presión', evidencia: 'Conversación WhatsApp · 6 mensajes · menciona "lavadero parado"', confianza: 92, hace: 'hace 3 min' },
  { id: 'p2', agenteId: 'seguimiento', titulo: 'Enviar seguimiento a Gimnasio Power Fit por la cotización COT-2026-014 (S/ 11 400)', contexto: '5 días sin respuesta · decisor abrió el email 2 veces', evidencia: 'Historial de cotización y aperturas del correo', confianza: 81, hace: 'hace 18 min' },
  { id: 'p3', agenteId: 'meta', titulo: 'Pausar el anuncio "Minisplit — video 2" y pasar S/ 15/día al anuncio de mantenimiento AA', contexto: 'CPL S/ 24.10 vs S/ 8.15 del anuncio de mantenimiento', evidencia: 'Insights de los últimos 7 días (datos demo)', confianza: 77, hace: 'hace 1 h' },
  { id: 'p4', agenteId: 'reactivacion', titulo: 'Contactar a 12 clientes con mantenimiento de aire acondicionado vencido', contexto: 'Último servicio hace más de 6 meses · verano en 2 meses', evidencia: 'Órdenes de trabajo marzo–abril 2026', confianza: 86, hace: 'hace 2 h' },
];

export const EVENTOS_AGENTES: EventoAgente[] = [
  { id: 'e1', agenteId: 'calificacion', texto: 'Calificó a Lucía Paredes como WARM (64) · 2 splits, consulta disponibilidad', hace: 'ahora' },
  { id: 'e2', agenteId: 'agenda', texto: 'Agendó visita técnica en Clínica San Gabriel · jueves 10:00 con Carlos Q.', hace: '4 min' },
  { id: 'e3', agenteId: 'calificacion', texto: 'Detectó urgencia en conversación de Rosa Huamán → HOT (86)', hace: '6 min' },
  { id: 'e4', agenteId: 'seguimiento', texto: 'Recordó a Colegio San Martín el vencimiento de su cotización (3 días)', hace: '22 min' },
  { id: 'e5', agenteId: 'asesor', texto: 'Gerardo aprobó la propuesta de escalar Hotel Costa Verde a contrato anual', hace: '35 min' },
  { id: 'e6', agenteId: 'meta', texto: 'Sincronizó métricas de 3 campañas activas (demo)', hace: '1 h' },
  { id: 'e7', agenteId: 'reactivacion', texto: 'Encontró 12 clientes con mantenimiento preventivo vencido', hace: '2 h' },
];

export const NUEVOS_EVENTOS: Omit<EventoAgente, 'id' | 'hace'>[] = [
  { agenteId: 'calificacion', texto: 'Nuevo lead desde Meta Ads: Taller Santa Rosa → WARM (61)' },
  { agenteId: 'agenda', texto: 'Propuso 3 horarios para instalación de minisplit en Surco' },
  { agenteId: 'seguimiento', texto: 'Cotización COT-2026-011 abierta por el cliente · se sugiere llamar hoy' },
  { agenteId: 'meta', texto: 'CPL de "Mantenimiento AA" bajó a S/ 7.90 (-3%)' },
  { agenteId: 'calificacion', texto: 'Frigorífico Ceres respondió: interesado en contrato → sube a HOT (79)' },
  { agenteId: 'reactivacion', texto: 'Restaurante El Tambo: 6 meses desde su último mantenimiento' },
];
