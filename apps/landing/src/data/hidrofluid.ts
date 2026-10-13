/**
 * Todo el contenido de la landing en un solo lugar. Los datos de contacto y legales salen de la empresa
 * (los mismos que usa el sistema interno); los servicios y las respuestas describen cómo trabaja el sistema:
 * cotización en PDF, factura o boleta, IGV y formas de pago. Revisa los textos con la empresa antes de publicar.
 */

export const empresa = {
  nombre: 'Hidrofluid Service',
  razonSocial: 'HIDROFLUID SERVICE S.A.C.',
  ruc: '20556463680',
  direccion: 'Av. Colectora Mz C Lt 01, Urb. Sucre, Santa Anita, Lima',
  distrito: 'Santa Anita',
  ciudad: 'Lima',
  telefonos: ['946 897 942', '971 537 667'],
  /** Número que recibe los mensajes de WhatsApp de la landing (formato internacional, sin signos) */
  whatsapp: '51946897942',
  correo: 'hidrofluid@hotmail.com',
  rubro: 'Sistemas hidráulicos, eléctricos y aire acondicionado',
  /** Dirección de la plataforma interna (Render); el pie de página enlaza a su inicio de sesión */
  urlApp: process.env.PUBLIC_APP_URL ?? 'https://hidrofluid-web.onrender.com',
} as const;

export const mensajeWhatsApp = 'Hola, quiero pedir una cotización de servicio técnico.';

export const enlaceWhatsApp = (texto: string = mensajeWhatsApp) =>
  `https://wa.me/${empresa.whatsapp}?text=${encodeURIComponent(texto)}`;

export const navegacion = [
  { etiqueta: 'Cómo trabajamos', href: '#paseo' },
  { etiqueta: 'Servicios', href: '#servicios' },
  { etiqueta: 'Proceso', href: '#proceso' },
  { etiqueta: 'Preguntas', href: '#preguntas' },
  { etiqueta: 'Contacto', href: '#contacto' },
] as const;

export const hero = {
  titulo: 'Dejamos tus equipos funcionando para que tu negocio siga adelante',
  subtitulo:
    'Servicio técnico de aire acondicionado, hidrolavadoras, bombas y sistemas eléctricos para empresas y hogares de Lima. Te visitamos, te cotizamos por escrito y un técnico asignado hace el trabajo.',
  cta: 'Pedir cotización por WhatsApp',
  prueba: `${empresa.razonSocial} · RUC ${empresa.ruc} · ${empresa.distrito}, ${empresa.ciudad}`,
  foto: { src: '/photos/instalacion-aire.jpg', ancho: 590, alto: 332, alt: 'Dos técnicos de Hidrofluid instalando un equipo de aire acondicionado en una azotea' },
} as const;

/** Las tres paradas del paseo: cada una une una foto real con lo que Hidrofluid hace en ese frente */
export const paseo = [
  {
    clave: 'aire',
    etiqueta: 'Aire acondicionado',
    titulo: 'Instalamos y mantenemos equipos de aire acondicionado',
    texto:
      'Equipos minisplit e instalaciones con tubería de cobre. Medimos, instalamos, probamos el equipo y te dejamos explicado cada cuánto debe revisarse.',
    foto: { src: '/photos/instalacion-aire.jpg', ancho: 590, alto: 332, alt: 'Técnicos instalando un equipo de aire acondicionado con tubería de cobre en una azotea' },
    enfoque: '30% 50%',
  },
  {
    clave: 'equipos',
    etiqueta: 'Mantenimiento',
    titulo: 'Revisamos el equipo antes de que falle',
    texto:
      'Limpieza, revisión de presión, de conexiones y de partes con desgaste. Te decimos qué conviene cambiar y qué todavía puede seguir trabajando.',
    foto: { src: '/photos/equipos-lg.jpg', ancho: 468, alto: 590, alt: 'Dos equipos de aire acondicionado LG, unidades interiores y exteriores, listos para revisión' },
    enfoque: '50% 40%',
  },
  {
    clave: 'electrico',
    etiqueta: 'Sistemas eléctricos',
    titulo: 'Trabajamos tableros y conexiones con el equipo de protección completo',
    texto:
      'Revisión y mantenimiento de tableros eléctricos, motores y conexiones de tu local o planta. El técnico documenta lo que encuentra y lo que hizo.',
    foto: { src: '/photos/tablero-electrico.jpg', ancho: 590, alto: 443, alt: 'Técnico con casco y chaleco revisando un tablero eléctrico industrial' },
    enfoque: '50% 50%',
  },
] as const;

export const frase =
  'Un equipo detenido cuesta más que su reparación. Por eso llegamos, diagnosticamos y lo dejamos andando, con una cotización clara antes de empezar.';

export const servicios = [
  {
    icono: 'snowflake',
    titulo: 'Aire acondicionado',
    resultado: 'Un equipo limpio enfría mejor y falla menos.',
    detalle: 'Instalación de equipos minisplit, mantenimiento preventivo cada seis meses y reparación de fallas.',
  },
  {
    icono: 'drop',
    titulo: 'Hidrolavadoras y bombas',
    resultado: 'Tu negocio vuelve a trabajar con presión.',
    detalle: 'Reparación y mantenimiento de hidrolavadoras Kärcher y de bombas de agua, con diagnóstico de las piezas que conviene cambiar.',
  },
  {
    icono: 'gear-six',
    titulo: 'Motores y equipos industriales',
    resultado: 'Menos horas de máquina parada.',
    detalle: 'Rebobinado de motores trifásicos y mantenimiento correctivo de lavadoras industriales y sus bombas.',
  },
  {
    icono: 'lightning',
    titulo: 'Sistemas eléctricos',
    resultado: 'Conexiones seguras y revisadas.',
    detalle: 'Tableros, instalaciones y revisión de conexiones para locales comerciales, talleres y plantas.',
  },
] as const;

export const pasos = [
  {
    icono: 'whatsapp-logo',
    titulo: 'Nos cuentas qué pasa',
    texto: 'Por WhatsApp o por llamada. Dinos el equipo, tu distrito y, si puedes, envía una foto.',
  },
  {
    icono: 'file-text',
    titulo: 'Visitamos y cotizamos por escrito',
    texto: 'Vemos el equipo en el lugar y recibes una cotización en PDF, con factura si tienes RUC o boleta si usas tu DNI.',
  },
  {
    icono: 'wrench',
    titulo: 'Un técnico asignado hace el trabajo',
    texto: 'Tu servicio queda como orden de trabajo con un técnico responsable. Cuando termina, te lo confirmamos.',
  },
] as const;

export const preguntas = [
  {
    p: '¿Qué equipos atienden?',
    r: 'Aire acondicionado (minisplit), hidrolavadoras Kärcher, bombas de agua, motores trifásicos, lavadoras industriales y sistemas eléctricos. Si tu equipo no está en la lista, escríbenos y te decimos si podemos atenderlo.',
  },
  {
    p: '¿En qué zonas trabajan?',
    r: 'Estamos en Santa Anita, Lima. Escríbenos tu distrito y te confirmamos si llegamos y para cuándo.',
  },
  {
    p: '¿Cómo pido una cotización?',
    r: 'Por WhatsApp o por llamada. Después de ver el equipo te enviamos la cotización en PDF, con el detalle de lo que se hará y su precio.',
  },
  {
    p: '¿Emiten factura o boleta?',
    r: 'Sí. Emitimos factura cuando el cliente tiene RUC y boleta cuando se usa DNI. Ten tu número a mano al pedir la cotización.',
  },
  {
    p: '¿El precio incluye IGV?',
    r: 'La cotización muestra el total a pagar. El IGV de 18% se suma cuando el pago es con tarjeta; con efectivo, Yape, Plin o transferencia no se suma.',
  },
  {
    p: '¿Qué formas de pago aceptan?',
    r: 'Efectivo, Yape, Plin, transferencia bancaria y tarjeta.',
  },
  {
    p: '¿Cada cuánto conviene el mantenimiento del aire acondicionado?',
    r: 'Recomendamos una revisión preventiva cada seis meses, y antes del verano si el equipo trabaja todos los días.',
  },
  {
    p: '¿Hasta cuándo vale una cotización?',
    r: 'Cada cotización indica su fecha de vigencia. Si venció, la renovamos y confirmamos los precios.',
  },
] as const;

export const servicioOpciones = [
  'Aire acondicionado',
  'Hidrolavadora o bomba de agua',
  'Motor o equipo industrial',
  'Sistema eléctrico',
  'Otro equipo',
] as const;

export const seo = {
  titulo: 'Servicio técnico de aire acondicionado, hidrolavadoras y electricidad en Lima | Hidrofluid Service',
  descripcion:
    'Hidrofluid Service, en Santa Anita, Lima: instalación y mantenimiento de aire acondicionado, reparación de hidrolavadoras y bombas, motores trifásicos y sistemas eléctricos. Cotización por escrito con factura o boleta.',
} as const;
