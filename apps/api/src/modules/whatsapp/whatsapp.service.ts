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
  const bruto = (c.whatsapp ?? c.telefono ?? '').replace(/\D/g, '');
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

const SISTEMA_ATENCION = `Eres el asistente de atención de HIDROFLUID SERVICE S.A.C., empresa de Lima (Santa Anita) que da mantenimiento, reparación e instalación de sistemas hidráulicos (hidrolavadoras, bombas), eléctricos y de aire acondicionado.
Redacta UNA respuesta de WhatsApp en español peruano: cordial, profesional y de máximo 3 frases.
No inventes precios, plazos ni garantías. Si preguntan por precio, ofrece coordinar una visita o diagnóstico y pide el distrito y el modelo del equipo.
Devuelve únicamente el texto del mensaje, sin comillas ni explicaciones.`;

const SISTEMA_INTENCION = `Analizas la última conversación de WhatsApp de un posible cliente de una empresa de servicios hidráulicos, eléctricos y de aire acondicionado.
Responde SOLO con un JSON válido, sin texto adicional: {"intencion": <entero de 0 a 50: qué tan listo está para contratar>, "urgencia": "ALTA"|"MEDIA"|"BAJA", "resumen": "<una frase en español>"}.
50 = pide precio o visita ya; 25 = consulta general; 0 = sin interés o mensaje irrelevante.`;

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);
  private readonly colaPorNumero = new Map<string, Promise<unknown>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloud: WhatsappCloudService,
    private readonly claude: ClaudeService,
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

  /** Abre la conversación de un cliente (una por cliente) */
  async abrir(clienteId: string) {
    const cliente = await this.prisma.cliente.findUnique({ where: { id: clienteId }, include: { conversacion: true } });
    if (!cliente) throw new NotFoundException('Cliente no encontrado');
    if (cliente.conversacion) return cliente.conversacion;
    if (!numeroWhatsApp(cliente)) throw new BadRequestException('El cliente no tiene teléfono ni WhatsApp registrado.');
    return this.prisma.conversacion.create({ data: { clienteId } });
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
    if (entrante) return this.guardar(conversacion, { direccion: dto.direccion, autor: AutorMensaje.CONTACTO, contenido, estado: 'received' });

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

  plantillas() {
    return this.cloud.plantillas();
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
          ...(entrante && { noLeidos: { increment: 1 }, ventanaHasta: new Date(fecha.getTime() + VENTANA_MS) }),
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
        nombre: m.nombrePerfil?.trim() || `+${m.waId}`,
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
