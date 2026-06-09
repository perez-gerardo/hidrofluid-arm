import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EstadoContenido, EstadoOT, Plataforma, Prisma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CloudinaryService } from '@/modules/cloudinary/cloudinary.service';
import { CreateContenidoDto } from './dto/create-contenido.dto';
import { UpdateContenidoDto } from './dto/update-contenido.dto';
import { PublishCallbackDto } from './dto/publish-callback.dto';

const CONTENIDO_INCLUDE = {
  orden: {
    select: {
      id: true,
      numero: true,
      estado: true,
      problemaReportado: true,
      diagnostico: true,
      trabajoRealizado: true,
      observaciones: true,
      cliente: { select: { id: true, nombre: true } },
      imagenes: { select: { id: true, url: true, tipo: true, nombre: true }, orderBy: { createdAt: 'asc' } },
    },
  },
} satisfies Prisma.ContenidoMarketingInclude;

@Injectable()
export class MarketingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async listar(estado?: EstadoContenido) {
    return this.prisma.contenidoMarketing.findMany({
      where: estado ? { estado } : {},
      include: CONTENIDO_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  async buscarPorId(id: string) {
    const contenido = await this.prisma.contenidoMarketing.findUnique({
      where: { id },
      include: CONTENIDO_INCLUDE,
    });

    if (!contenido) {
      throw new NotFoundException(`Contenido de marketing con id ${id} no encontrado`);
    }

    return contenido;
  }

  async crearManual(dto: CreateContenidoDto) {
    await this.validarOrdenSiExiste(dto.ordenId);
    this.validarContenidoBase(dto.texto, dto.hashtags);

    return this.prisma.contenidoMarketing.create({
      data: {
        ordenId: dto.ordenId,
        titulo: dto.titulo.trim(),
        texto: dto.texto.trim(),
        hashtags: this.normalizarHashtags(dto.hashtags),
        imagenUrl: dto.imagenUrl,
        plataforma: dto.plataforma,
        estado: EstadoContenido.BORRADOR,
      },
      include: CONTENIDO_INCLUDE,
    });
  }

  async prepararDesdeOrden(ordenId: string) {
    const orden = await this.prisma.ordenTrabajo.findUnique({
      where: { id: ordenId },
      include: {
        cliente: { select: { nombre: true } },
        imagenes: { select: { url: true, tipo: true }, orderBy: { createdAt: 'asc' } },
      },
    });

    if (!orden) {
      throw new NotFoundException(`Orden de trabajo con id ${ordenId} no encontrada`);
    }

    if (orden.estado !== EstadoOT.COMPLETADA) {
      throw new BadRequestException('Solo se prepara contenido comercial desde OTs COMPLETADAS');
    }

    if (!orden.trabajoRealizado?.trim()) {
      throw new BadRequestException('La OT debe tener trabajo realizado antes de generar contenido');
    }

    const existente = await this.prisma.contenidoMarketing.findFirst({
      where: { ordenId: orden.id, estado: { in: [EstadoContenido.BORRADOR, EstadoContenido.APROBADO, EstadoContenido.PUBLICADO] } },
    });

    if (existente) {
      return this.buscarPorId(existente.id);
    }

    return this.prisma.contenidoMarketing.create({
      data: {
        ordenId: orden.id,
        titulo: `Servicio tecnico finalizado - ${orden.numero}`,
        texto: this.crearCaptionOperativo(orden),
        hashtags: ['#Hidrofluid', '#ServicioTecnico', '#MantenimientoIndustrial', '#Peru'],
        imagenUrl: orden.imagenes[0]?.url,
        plataforma: 'AMBOS',
        estado: EstadoContenido.BORRADOR,
      },
      include: CONTENIDO_INCLUDE,
    });
  }

  async actualizar(id: string, dto: UpdateContenidoDto) {
    const actual = await this.buscarPorId(id);
    if (actual.estado !== EstadoContenido.BORRADOR) {
      throw new BadRequestException('Solo se puede editar contenido en estado BORRADOR');
    }

    if (dto.texto || dto.hashtags) {
      this.validarContenidoBase(dto.texto ?? actual.texto, dto.hashtags ?? actual.hashtags);
    }

    return this.prisma.contenidoMarketing.update({
      where: { id },
      data: {
        titulo: dto.titulo?.trim(),
        texto: dto.texto?.trim(),
        hashtags: dto.hashtags ? this.normalizarHashtags(dto.hashtags) : undefined,
        imagenUrl: dto.imagenUrl,
        plataforma: dto.plataforma,
      },
      include: CONTENIDO_INCLUDE,
    });
  }

  async publicar(id: string) {
    const contenido = await this.buscarPorId(id);
    if (contenido.estado !== EstadoContenido.APROBADO) {
      throw new BadRequestException('Solo contenido APROBADO puede publicarse');
    }

    // Publicación directa (demo) — cuando Meta Graph API esté configurada, n8n usará payloadN8n
    return this.prisma.contenidoMarketing.update({
      where: { id },
      data: {
        estado: EstadoContenido.PUBLICADO,
        publicadoAt: new Date(),
        postUrl: contenido.imagenUrl ?? undefined,
      },
      include: CONTENIDO_INCLUDE,
    });
  }

  async subirArchivo(
    file: Express.Multer.File,
    titulo?: string,
    plataforma: Plataforma = 'AMBOS',
  ) {
    if (!file) {
      throw new BadRequestException('Archivo requerido');
    }

    const buffer = file.buffer ?? (file.path ? await import('fs').then((fs) => fs.readFileSync(file.path)) : null);
    if (!buffer?.length) {
      throw new BadRequestException('No se pudo leer el archivo');
    }

    const media = await this.cloudinary.subirMedia(buffer, file.mimetype);

    const esVideo = media.tipo === 'VIDEO';
    const tituloFinal = titulo?.trim() || (esVideo ? 'Video subido al banco' : 'Imagen subida al banco');
    const textoBase = esVideo
      ? 'Material audiovisual cargado por el equipo comercial de HIDROFLUID SERVICE S.A.C. Listo para revisión y publicación en redes sociales.'
      : 'Material visual cargado por el equipo comercial de HIDROFLUID SERVICE S.A.C. Listo para revisión y publicación en redes sociales.';

    return this.prisma.contenidoMarketing.create({
      data: {
        titulo: tituloFinal,
        texto: textoBase,
        hashtags: ['#Hidrofluid', '#ServicioTecnico', '#Peru'],
        imagenUrl: media.url,
        plataforma,
        estado: EstadoContenido.BORRADOR,
      },
      include: CONTENIDO_INCLUDE,
    });
  }

  async aprobar(id: string) {
    const contenido = await this.buscarPorId(id);
    if (contenido.estado !== EstadoContenido.BORRADOR) {
      throw new BadRequestException('Solo se puede aprobar contenido en BORRADOR');
    }

    this.validarContenidoBase(contenido.texto, contenido.hashtags);

    return this.prisma.contenidoMarketing.update({
      where: { id },
      data: { estado: EstadoContenido.APROBADO },
      include: CONTENIDO_INCLUDE,
    });
  }

  async rechazar(id: string) {
    const contenido = await this.buscarPorId(id);
    if (contenido.estado === EstadoContenido.PUBLICADO) {
      throw new BadRequestException('No se puede rechazar contenido ya publicado');
    }

    return this.prisma.contenidoMarketing.update({
      where: { id },
      data: { estado: EstadoContenido.RECHAZADO },
      include: CONTENIDO_INCLUDE,
    });
  }

  async payloadN8n(id: string) {
    const contenido = await this.buscarPorId(id);
    if (contenido.estado !== EstadoContenido.APROBADO) {
      throw new BadRequestException('Solo contenido APROBADO puede enviarse a automatizacion');
    }

    return {
      contenidoId: contenido.id,
      titulo: contenido.titulo,
      caption: contenido.texto,
      hashtags: contenido.hashtags,
      imagenUrl: contenido.imagenUrl,
      plataforma: contenido.plataforma,
      orden: contenido.orden ? {
        id: contenido.orden.id,
        numero: contenido.orden.numero,
        cliente: contenido.orden.cliente.nombre,
        problemaReportado: contenido.orden.problemaReportado,
        diagnostico: contenido.orden.diagnostico,
        trabajoRealizado: contenido.orden.trabajoRealizado,
        imagenes: contenido.orden.imagenes,
      } : null,
      callback: {
        metodo: 'POST',
        url: '/api/v1/marketing/publication-callback',
        requiereHeader: 'X-Automation-Secret',
      },
    };
  }

  async confirmarPublicado(dto: PublishCallbackDto, secret?: string) {
    const expectedSecret = process.env.AUTOMATION_WEBHOOK_SECRET;
    if (expectedSecret && secret !== expectedSecret) {
      throw new UnauthorizedException('Webhook de automatizacion no autorizado');
    }

    const contenido = await this.buscarPorId(dto.contenidoId);
    if (contenido.estado !== EstadoContenido.APROBADO) {
      throw new BadRequestException('Solo contenido APROBADO puede marcarse como PUBLICADO');
    }

    return this.prisma.contenidoMarketing.update({
      where: { id: dto.contenidoId },
      data: {
        estado: EstadoContenido.PUBLICADO,
        publicadoAt: new Date(),
        postId: dto.postId,
        postUrl: dto.postUrl,
      },
      include: CONTENIDO_INCLUDE,
    });
  }

  @OnEvent('ot.completada')
  async onOrdenCompletada(payload: { otId: string }) {
    try {
      await this.prepararDesdeOrden(payload.otId);
    } catch {
      // La automatizacion no debe romper el cierre operativo de la OT.
    }
  }

  private async validarOrdenSiExiste(ordenId?: string) {
    if (!ordenId) return;

    const orden = await this.prisma.ordenTrabajo.findUnique({ where: { id: ordenId } });
    if (!orden) {
      throw new NotFoundException(`Orden de trabajo con id ${ordenId} no encontrada`);
    }
    if (orden.estado !== EstadoOT.COMPLETADA) {
      throw new BadRequestException('El contenido ligado a una OT requiere una OT COMPLETADA');
    }
  }

  private validarContenidoBase(texto: string, hashtags: string[]) {
    if (texto.trim().length < 20) {
      throw new BadRequestException('El texto comercial debe tener al menos 20 caracteres');
    }
    if (hashtags.length === 0 || hashtags.length > 12) {
      throw new BadRequestException('Debe tener entre 1 y 12 hashtags');
    }
  }

  private normalizarHashtags(hashtags: string[]) {
    return [...new Set(hashtags
      .map((tag) => tag.trim())
      .filter(Boolean)
      .map((tag) => tag.startsWith('#') ? tag : `#${tag}`))]
      .slice(0, 12);
  }

  private crearCaptionOperativo(orden: {
    cliente: { nombre: string };
    trabajoRealizado: string | null;
    diagnostico: string | null;
    observaciones: string | null;
  }) {
    const partes = [
      `Trabajo tecnico realizado por HIDROFLUID SERVICE S.A.C. para ${orden.cliente.nombre}.`,
      orden.diagnostico ? `Diagnostico: ${orden.diagnostico}.` : null,
      `Servicio ejecutado: ${orden.trabajoRealizado}.`,
      orden.observaciones ? `Observaciones: ${orden.observaciones}.` : null,
      'Atencion especializada en mantenimiento, reparacion y soporte tecnico industrial.',
    ].filter(Boolean);

    return partes.join('\n\n');
  }
}
