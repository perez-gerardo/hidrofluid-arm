import { CotizacionesService } from '@/modules/cotizaciones/cotizaciones.service';
import { CotizacionPdfService } from '@/modules/cotizaciones/pdf/cotizacion-pdf.service';
import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AutorMensaje, DireccionMensaje, EtapaComercial, OrigenContacto, Prisma, TipoCliente } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { ClaudeService } from '@/modules/ai/claude.service';
import { EnviarPlantillaDto, RegistrarMensajeDto } from './dto/whatsapp.dto';
import { WhatsappCloudService } from './whatsapp-cloud.service';

/** Política de WhatsApp Business: tras el último mensaje del cliente se puede responder libremente 24 h */
const VENTANA_MS = 24 * 60 * 60 * 1000;
const MENSAJES_PARA_CLAUDE = 12;

const CLIENTE_SELECT = {
  id: true,
  nombre: true,
  telefono: true,
  whatsapp: true,
  whatsappOptIn: true,
  etapa: true,
  puntaje: true,
  rubro: true,
  distrito: true,
  origen: true,
  campanaOrigen: { select: { nombre: true } },
} as const;

/** Número en formato internacional para wa.me: usa `whatsapp` o antepone 51 al celular de 9 dígitos */
export function numeroWhatsApp(c: { whatsapp: string | null; telefono: string | null }): string | null {
  const guardado = c.whatsapp ?? c.telefono ?? '';
  // Identificador de usuario de WhatsApp (el cliente usa nombre de usuario y no comparte su número)
  if (/[A-Za-z]/.test(guardado)) return guardado;
  const bruto = guardado.replace(/\D/g, '');
  if (!bruto) return null;
  return bruto.length === 9 ? `51${bruto}` : bruto;
}

/** Celular peruano de 9 dígitos a partir de un número internacional (51XXXXXXXXX), o null si no lo es */
export function celularPeruano(waId: string): string | null {
  const digitos = waId.replace(/\D/g, '');
  const local = digitos.length === 11 && digitos.startsWith('51') ? digitos.slice(2) : digitos;
  return /^9\d{8}$/.test(local) ? local : null;
}

export interface MensajeEntrante {
  waId: string;
  nombrePerfil?: string;
  waMessageId: string;
  tipo: string;
  contenido: string;
  fecha: Date;
  /** Anuncio "click to WhatsApp" que originó la conversación, si lo hubo */
  anuncio?: { titulo?: string; campanaOrigenId?: string | null };
}

const SISTEMA_ATENCION = `Eres el asistente de atención de HIDROFLUID SERVICE S.A.C., empresa de Lima (Santa Anita) dedicada al mantenimiento y reparación de equipos hidráulicos (gatas, prensas, bombas, transpaletas), hidrolavadoras y pistolas de impacto, calibración de torquímetros, y fabricación y venta de equipos para taller.
Redacta UNA respuesta de WhatsApp en español peruano: cordial, profesional y de máximo 3 frases.
No inventes precios, plazos ni garantías. Si preguntan por precio, ofrece coordinar una visita o diagnóstico y pide el distrito y el modelo del equipo.
Devuelve únicamente el texto del mensaje, sin comillas ni explicaciones.`;

const SISTEMA_INTENCION = `Analizas la última conversación de WhatsApp de un posible cliente de una empresa de servicios hidráulicos y de equipos para taller.
Responde SOLO con un JSON válido, sin texto adicional: {"intencion": <entero de 0 a 50: qué tan listo está para contratar>, "urgencia": "ALTA"|"MEDIA"|"BAJA", "resumen": "<una frase en español>"}.
50 = pide precio o visita ya; 25 = consulta general; 0 = sin interés o mensaje irrelevante.`;

const TIPOS_ARCHIVO = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_ARCHIVO_BYTES = 15 * 1024 * 1024;

/** Primera palabra del nombre, para saludar ("Carlos Quispe" → "Carlos") */
const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] || nombre;

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);
  private readonly colaPorNumero = new Map<string, Promise<unknown>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloud: WhatsappCloudService,
    private readonly claude: ClaudeService,
    private readonly cotizaciones: CotizacionesService,
    private readonly cotizacionPdf: CotizacionPdfService,
  ) {}

  /** Qué está conectado: define si la bandeja envía de verdad o solo registra */
  async estado() {
    return { nube: await this.cloud.configurado(), claude: this.claude.disponible() };
  }

  async listar() {
    const conversaciones = await this.prisma.conversacion.findMany({
      orderBy: { ultimoMensajeAt: 'desc' },
      include: {
        cliente: { select: CLIENTE_SELECT },
        mensajes: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    return conversaciones.map((c) => ({
      id: c.id,
      noLeidos: c.noLeidos,
      ultimoMensajeAt: c.ultimoMensajeAt,
      ventanaHasta: c.ventanaHasta,
      ultimo: c.mensajes[0] ? { contenido: c.mensajes[0].contenido, direccion: c.mensajes[0].direccion } : null,
      cliente: { ...c.cliente, numero: numeroWhatsApp(c.cliente), campana: c.cliente.campanaOrigen?.nombre ?? null },
    }));
  }

  /** Mensajes de una conversación; al abrirla se marcan como leídos */
  async detalle(id: string) {
    const conversacion = await this.prisma.conversacion.findUnique({
      where: { id },
      include: { cliente: { select: CLIENTE_SELECT }, mensajes: { orderBy: { createdAt: 'asc' } } },
    });
    if (!conversacion) throw new NotFoundException('Conversación no encontrada');
    if (conversacion.noLeidos > 0) {
      await this.prisma.conversacion.update({ where: { id }, data: { noLeidos: 0 } });
    }
    const { cliente, ...resto } = conversacion;
    return { ...resto, noLeidos: 0, cliente: { ...cliente, numero: numeroWhatsApp(cliente), campana: cliente.campanaOrigen?.nombre ?? null } };
  }

  /**
   * Abre la conversación de un cliente (una por cliente). Si es un chat nuevo y se pidió, envía la plantilla
   * de bienvenida: WhatsApp solo deja iniciar una conversación con una plantilla aprobada.
   */
  async abrir(clienteId: string, opciones: { bienvenida?: boolean; consentimiento?: boolean } = {}) {
    const cliente = await this.prisma.cliente.findUnique({ where: { id: clienteId }, include: { conversacion: true } });
    if (!cliente) throw new NotFoundException('Cliente no encontrado');
    if (!cliente.conversacion && !numeroWhatsApp(cliente)) {
      throw new BadRequestException('El cliente no tiene teléfono ni WhatsApp registrado.');
    }
    const conversacion = cliente.conversacion ?? (await this.prisma.conversacion.create({ data: { clienteId } }));
    if (!opciones.bienvenida) return conversacion;

    const mensajes = await this.prisma.mensaje.count({ where: { conversacionId: conversacion.id } });
    if (mensajes > 0 || !(await this.cloud.configurado())) return conversacion;
    if (!cliente.whatsappOptIn) {
      if (!opciones.consentimiento) {
        return { ...conversacion, bienvenida: { enviada: false, error: 'Confirma que el cliente aceptó recibir mensajes por WhatsApp para enviarle el saludo.' } };
      }
      await this.prisma.cliente.update({ where: { id: clienteId }, data: { whatsappOptIn: true, optInAt: new Date() } });
    }
    try {
      await this.enviarPlantilla(conversacion.id, {
        nombre: process.env.WHATSAPP_PLANTILLA_BIENVENIDA ?? 'bienvenida_hidrofluid',
        idioma: process.env.WHATSAPP_PLANTILLA_BIENVENIDA_IDIOMA ?? 'es',
        variables: [primerNombre(cliente.nombre)],
      });
      return { ...conversacion, bienvenida: { enviada: true } };
    } catch (error) {
      // El chat queda abierto aunque el saludo falle (número no permitido, plantilla en revisión…)
      const motivo = error instanceof Error ? error.message : 'No se pudo enviar el saludo.';
      return { ...conversacion, bienvenida: { enviada: false, error: motivo } };
    }
  }

  /**
   * Con la Cloud API conectada, un mensaje SALIENTE se envía de verdad (solo dentro de la ventana de
   * 24 h) y se guarda con el id de WhatsApp. Sin ella solo se registra: el asesor lo envía desde su
   * WhatsApp con el enlace wa.me. Los ENTRANTES se registran a mano en ese modo.
   */
  async registrarMensaje(id: string, dto: RegistrarMensajeDto, autor: AutorMensaje = AutorMensaje.HUMANO) {
    const conversacion = await this.buscarConCliente(id);
    const contenido = dto.contenido.trim();
    if (!contenido) throw new BadRequestException('El mensaje no puede estar vacío.');

    const entrante = dto.direccion === DireccionMensaje.ENTRANTE;
    if (entrante) {
      // Con la Cloud API conectada, un registro manual no es un mensaje real de WhatsApp: no abre la ventana de 24 h
      const abrirVentana = !(await this.cloud.configurado());
      return this.guardar(conversacion, { direccion: dto.direccion, autor: AutorMensaje.CONTACTO, contenido, estado: 'received', abrirVentana });
    }

    let waMessageId: string | undefined;
    let estado = 'registered';
    if (await this.cloud.configurado()) {
      this.exigirVentana(conversacion.ventanaHasta);
      const numero = numeroWhatsApp(conversacion.cliente) as string;
      waMessageId = await this.cloud.enviarTexto(numero, contenido);
      estado = 'sent';
    }
    return this.guardar(conversacion, { direccion: dto.direccion, autor, contenido, estado, waMessageId });
  }

  /** Envía una plantilla aprobada: permite escribir fuera de la ventana de 24 h (solo con la Cloud API) */
  async enviarPlantilla(id: string, dto: EnviarPlantillaDto) {
    if (!(await this.cloud.configurado())) {
      throw new ConflictException('Las plantillas solo se pueden enviar con la WhatsApp Cloud API conectada.');
    }
    const conversacion = await this.buscarConCliente(id);
    if (!conversacion.cliente.whatsappOptIn && !this.ventanaAbierta(conversacion.ventanaHasta)) {
      throw new ConflictException('El cliente no ha dado su consentimiento para recibir mensajes de WhatsApp.');
    }
    const variables = dto.variables ?? [];
    const waMessageId = await this.cloud.enviarPlantilla(numeroWhatsApp(conversacion.cliente) as string, dto.nombre, dto.idioma ?? 'es', variables);
    const detalle = variables.length ? `: ${variables.join(' · ')}` : '';
    return this.guardar(conversacion, {
      direccion: DireccionMensaje.SALIENTE,
      autor: AutorMensaje.HUMANO,
      tipo: 'template',
      contenido: `[Plantilla ${dto.nombre}]${detalle}`,
      estado: 'sent',
      waMessageId,
    });
  }

  /** Borra la conversación con todos sus mensajes; el cliente y sus cotizaciones no se tocan */
  async eliminar(id: string) {
    const conversacion = await this.prisma.conversacion.findUnique({ where: { id }, select: { id: true } });
    if (!conversacion) throw new NotFoundException('Conversación no encontrada');
    await this.prisma.conversacion.delete({ where: { id } });
    return { id };
  }

  plantillas() {
    return this.cloud.plantillas();
  }

  /** Envía un archivo (PDF o imagen) por WhatsApp; solo dentro de la ventana de 24 h, como el texto libre */
  async enviarArchivo(id: string, archivo: { buffer: Buffer; mimetype: string; originalname: string; size: number }, texto?: string) {
    if (!TIPOS_ARCHIVO.has(archivo.mimetype)) throw new BadRequestException('Solo se pueden enviar PDF, JPG o PNG.');
    if (archivo.size > MAX_ARCHIVO_BYTES) throw new BadRequestException('El archivo supera los 15 MB.');
    return this.enviarMedia(id, archivo.buffer, archivo.mimetype, archivo.originalname, texto?.trim() || undefined);
  }

  /** Genera el PDF de una cotización del cliente de la conversación y lo envía por WhatsApp */
  async enviarCotizacion(id: string, cotizacionId: string) {
    const conversacion = await this.buscarConCliente(id);
    const cotizacion = await this.cotizaciones.buscarPorId(cotizacionId);
    if (cotizacion.clienteId !== conversacion.clienteId) throw new BadRequestException('Esa cotización no es de este cliente.');
    const pdf = await this.cotizacionPdf.generar(this.cotizaciones.datosPdf(cotizacion));
    return this.enviarMedia(id, pdf, 'application/pdf', `Cotizacion-${cotizacion.numero}.pdf`, `Cotización ${cotizacion.numero}`);
  }

  private async enviarMedia(id: string, buffer: Buffer, mime: string, nombre: string, texto?: string) {
    if (!(await this.cloud.configurado())) throw new ConflictException('Enviar archivos requiere la WhatsApp Cloud API conectada.');
    const conversacion = await this.buscarConCliente(id);
    this.exigirVentana(conversacion.ventanaHasta);
    const numero = numeroWhatsApp(conversacion.cliente) as string;
    const mediaId = await this.cloud.subirArchivo(buffer, mime, nombre);
    const esImagen = mime.startsWith('image/');
    const waMessageId = esImagen ? await this.cloud.enviarImagen(numero, mediaId, texto) : await this.cloud.enviarDocumento(numero, mediaId, nombre, texto);
    return this.guardar(conversacion, {
      direccion: DireccionMensaje.SALIENTE,
      autor: AutorMensaje.HUMANO,
      tipo: esImagen ? 'image' : 'document',
      contenido: `${esImagen ? '[Imagen]' : '[Documento]'} ${nombre}${texto && !esImagen ? ` · ${texto}` : texto ? ` · ${texto}` : ''}`,
      estado: 'sent',
      waMessageId,
    });
  }

  /** Borrador de respuesta redactado por Claude a partir de la conversación (el asesor lo revisa) */
  async sugerirRespuesta(id: string): Promise<{ texto: string; modelo: string }> {
    const conversacion = await this.prisma.conversacion.findUnique({
      where: { id },
      include: { cliente: { select: CLIENTE_SELECT }, mensajes: { orderBy: { createdAt: 'desc' }, take: MENSAJES_PARA_CLAUDE } },
    });
    if (!conversacion) throw new NotFoundException('Conversación no encontrada');
    const r = await this.claude.generar({
      sistema: SISTEMA_ATENCION,
      usuario: this.armarHistorial(conversacion.cliente.nombre, conversacion.cliente.rubro, conversacion.mensajes.reverse()),
      origen: 'whatsapp-sugerencia',
      maxTokens: 250,
      temperatura: 0.4,
    });
    return { texto: r.texto, modelo: r.modelo };
  }

  /**
   * Mensaje que llega por el webhook de WhatsApp: crea al contacto si no existe y guarda el mensaje una sola vez.
   * Los mensajes de un mismo número se procesan de a uno: Meta a veces entrega dos veces el mismo evento a la
   * vez y, sin esto, ambas copias crearían un contacto duplicado (un solo proceso de API, igual que el SSE).
   */
  recibirMensaje(m: MensajeEntrante): Promise<{ guardado: boolean; clienteId: string }> {
    const anterior = this.colaPorNumero.get(m.waId) ?? Promise.resolve();
    const actual = anterior.catch(() => undefined).then(() => this.guardarEntrante(m));
    const marca = actual.catch(() => undefined);
    this.colaPorNumero.set(m.waId, marca);
    void marca.then(() => {
      if (this.colaPorNumero.get(m.waId) === marca) this.colaPorNumero.delete(m.waId);
    });
    return actual;
  }

  private async guardarEntrante(m: MensajeEntrante): Promise<{ guardado: boolean; clienteId: string }> {
    const repetido = await this.prisma.mensaje.findUnique({ where: { waMessageId: m.waMessageId }, include: { conversacion: true } });
    if (repetido) return { guardado: false, clienteId: repetido.conversacion.clienteId };

    const cliente = await this.buscarOCrearContacto(m);
    const conversacion = await this.prisma.conversacion.upsert({
      where: { clienteId: cliente.id },
      update: {},
      create: { clienteId: cliente.id },
      include: { cliente: true },
    });
    try {
      await this.guardar(conversacion, {
        direccion: DireccionMensaje.ENTRANTE,
        autor: AutorMensaje.CONTACTO,
        tipo: m.tipo,
        contenido: m.contenido,
        estado: 'received',
        waMessageId: m.waMessageId,
        fecha: m.fecha,
      });
    } catch (error) {
      // Dos entregas simultáneas del mismo mensaje: la segunda choca con el índice único y se ignora
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return { guardado: false, clienteId: cliente.id };
      throw error;
    }
    void this.calificarIntencion(conversacion.id, cliente.id);
    return { guardado: true, clienteId: cliente.id };
  }

  /** Aviso de entrega/lectura de WhatsApp para un mensaje que enviamos */
  async actualizarEstadoMensaje(waMessageId: string, estado: string): Promise<void> {
    await this.prisma.mensaje.updateMany({ where: { waMessageId }, data: { estado } });
  }

  /**
   * Claude lee la conversación y suma hasta 50 puntos de "intención" al puntaje del contacto (la otra mitad
   * viene de las reglas del GeoScraper). Nunca lanza: si Claude no está, el puntaje se queda como está.
   */
  async calificarIntencion(conversacionId: string, clienteId: string): Promise<void> {
    if (!this.claude.disponible()) return;
    try {
      const [mensajes, cliente] = await Promise.all([
        this.prisma.mensaje.findMany({ where: { conversacionId }, orderBy: { createdAt: 'desc' }, take: MENSAJES_PARA_CLAUDE }),
        this.prisma.cliente.findUnique({ where: { id: clienteId }, select: { nombre: true, rubro: true, puntajeRazones: true } }),
      ]);
      if (!cliente) return;
      const r = await this.claude.generar({
        sistema: SISTEMA_INTENCION,
        usuario: this.armarHistorial(cliente.nombre, cliente.rubro, mensajes.reverse()),
        origen: 'whatsapp-intencion',
        maxTokens: 200,
        temperatura: 0,
      });
      const analisis = this.leerJson(r.texto);
      if (!analisis) return;
      const intencion = Math.max(0, Math.min(50, Math.round(Number(analisis.intencion) || 0)));
      const previas = (Array.isArray(cliente.puntajeRazones) ? cliente.puntajeRazones : []) as { regla: string; puntos: number; detalle: string }[];
      const razones = [
        ...previas.filter((p) => p.regla !== 'intencion_ia'),
        { regla: 'intencion_ia', puntos: intencion, detalle: `${analisis.resumen ?? 'Intención según la conversación'} (urgencia ${analisis.urgencia ?? 'MEDIA'})` },
      ];
      const puntaje = Math.min(100, razones.reduce((suma, p) => suma + p.puntos, 0));
      await this.prisma.cliente.update({ where: { id: clienteId }, data: { puntaje, puntajeRazones: razones as unknown as Prisma.InputJsonValue } });
    } catch (error) {
      this.logger.warn(`No se pudo calificar la intención de ${clienteId}: ${error instanceof Error ? error.message : error}`);
    }
  }

  // ─── Internos ───────────────────────────────────────────────────────────

  private async buscarConCliente(id: string) {
    const conversacion = await this.prisma.conversacion.findUnique({ where: { id }, include: { cliente: true } });
    if (!conversacion) throw new NotFoundException('Conversación no encontrada');
    return conversacion;
  }

  private ventanaAbierta(ventanaHasta: Date | null): boolean {
    return !!ventanaHasta && ventanaHasta.getTime() > Date.now();
  }

  private exigirVentana(ventanaHasta: Date | null) {
    if (!this.ventanaAbierta(ventanaHasta)) {
      throw new ConflictException('Pasaron más de 24 h desde el último mensaje del cliente: WhatsApp solo permite enviar una plantilla aprobada.');
    }
  }

  private async guardar(
    conversacion: { id: string; clienteId: string; cliente: { primerContactoAt: Date | null } },
    m: {
      direccion: DireccionMensaje;
      autor: AutorMensaje;
      contenido: string;
      estado: string;
      tipo?: string;
      waMessageId?: string;
      fecha?: Date;
      /** Solo los mensajes reales de WhatsApp (webhook) abren la ventana; por defecto sí */
      abrirVentana?: boolean;
    },
  ) {
    const entrante = m.direccion === DireccionMensaje.ENTRANTE;
    const fecha = m.fecha ?? new Date();
    const primerContactoAt = conversacion.cliente.primerContactoAt ?? fecha;
    const [mensaje] = await this.prisma.$transaction([
      this.prisma.mensaje.create({
        data: {
          conversacionId: conversacion.id,
          direccion: m.direccion,
          autor: m.autor,
          tipo: m.tipo ?? 'text',
          contenido: m.contenido,
          estado: m.estado,
          waMessageId: m.waMessageId,
          createdAt: fecha,
        },
      }),
      this.prisma.conversacion.update({
        where: { id: conversacion.id },
        data: {
          ultimoMensajeAt: fecha,
          ...(entrante && { noLeidos: { increment: 1 }, ...(m.abrirVentana !== false && { ventanaHasta: new Date(fecha.getTime() + VENTANA_MS) }) }),
        },
      }),
      this.prisma.cliente.update({
        where: { id: conversacion.clienteId },
        data: entrante ? { ultimaRespuestaAt: fecha, primerContactoAt } : { primerContactoAt },
      }),
    ]);
    return mensaje;
  }

  private async buscarOCrearContacto(m: MensajeEntrante) {
    const celular = celularPeruano(m.waId);
    const existente = await this.prisma.cliente.findFirst({
      where: { OR: [{ whatsapp: m.waId }, ...(celular ? [{ telefono: celular }] : [])] },
    });
    if (existente) {
      // Quien escribe primero da su consentimiento para que le respondamos por WhatsApp
      if (!existente.whatsappOptIn || !existente.whatsapp) {
        return this.prisma.cliente.update({
          where: { id: existente.id },
          data: { whatsappOptIn: true, optInAt: existente.optInAt ?? new Date(), whatsapp: existente.whatsapp ?? m.waId },
        });
      }
      return existente;
    }
    return this.prisma.cliente.create({
      data: {
        tipoCliente: TipoCliente.PERSONA_NATURAL,
        // Un nombre de perfil sin letras ni números ("......") no sirve para identificar: se usa el número
        nombre: m.nombrePerfil && /[\p{L}\p{N}]/u.test(m.nombrePerfil) ? m.nombrePerfil.trim() : `+${m.waId}`,
        telefono: celular,
        whatsapp: m.waId,
        whatsappOptIn: true,
        optInAt: new Date(),
        origen: OrigenContacto.WHATSAPP,
        etapa: EtapaComercial.LEAD,
        primerContactoAt: m.fecha,
        ultimaRespuestaAt: m.fecha,
        campanaOrigenId: m.anuncio?.campanaOrigenId ?? null,
        notas: m.anuncio?.titulo ? `Llegó por el anuncio: ${m.anuncio.titulo}` : null,
      },
    });
  }

  private armarHistorial(nombre: string, rubro: string | null, mensajes: { direccion: DireccionMensaje; contenido: string }[]): string {
    const lineas = mensajes.map((x) => `${x.direccion === DireccionMensaje.ENTRANTE ? 'Cliente' : 'Hidrofluid'}: ${x.contenido}`);
    return `Cliente: ${nombre}${rubro ? ` (${rubro})` : ''}\nConversación (de la más antigua a la más reciente):\n${lineas.join('\n')}`;
  }

  /** Claude a veces envuelve el JSON en ```: se busca el primer objeto */
  private leerJson(texto: string): { intencion?: number; urgencia?: string; resumen?: string } | null {
    const inicio = texto.indexOf('{');
    const fin = texto.lastIndexOf('}');
    if (inicio < 0 || fin <= inicio) return null;
    try {
      return JSON.parse(texto.slice(inicio, fin + 1));
    } catch {
      return null;
    }
  }
}
