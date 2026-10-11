import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AutorMensaje, DireccionMensaje } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { RegistrarMensajeDto } from './dto/whatsapp.dto';

/** Política de WhatsApp Business: tras el último mensaje del cliente se puede responder libremente 24 h */
const VENTANA_MS = 24 * 60 * 60 * 1000;

const CLIENTE_SELECT = {
  id: true,
  nombre: true,
  telefono: true,
  whatsapp: true,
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

@Injectable()
export class WhatsappService {
  constructor(private readonly prisma: PrismaService) {}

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
   * Guarda un mensaje en el historial. Con la WhatsApp Cloud API conectada, los entrantes llegarán por
   * webhook y los salientes se enviarán desde aquí; mientras tanto el asesor los registra a mano
   * (el envío lo hace desde su WhatsApp con el enlace wa.me).
   */
  async registrarMensaje(id: string, dto: RegistrarMensajeDto) {
    const conversacion = await this.prisma.conversacion.findUnique({ where: { id }, include: { cliente: true } });
    if (!conversacion) throw new NotFoundException('Conversación no encontrada');
    const contenido = dto.contenido.trim();
    if (!contenido) throw new BadRequestException('El mensaje no puede estar vacío.');

    const entrante = dto.direccion === DireccionMensaje.ENTRANTE;
    const ahora = new Date();
    const [mensaje] = await this.prisma.$transaction([
      this.prisma.mensaje.create({
        data: {
          conversacionId: id,
          direccion: dto.direccion,
          autor: entrante ? AutorMensaje.CONTACTO : AutorMensaje.HUMANO,
          contenido,
          estado: entrante ? 'received' : 'registered',
        },
      }),
      this.prisma.conversacion.update({
        where: { id },
        data: {
          ultimoMensajeAt: ahora,
          ...(entrante && { noLeidos: { increment: 1 }, ventanaHasta: new Date(ahora.getTime() + VENTANA_MS) }),
        },
      }),
      this.prisma.cliente.update({
        where: { id: conversacion.clienteId },
        data: entrante
          ? { ultimaRespuestaAt: ahora, primerContactoAt: conversacion.cliente.primerContactoAt ?? ahora }
          : { primerContactoAt: conversacion.cliente.primerContactoAt ?? ahora },
      }),
    ]);
    return mensaje;
  }
}
