import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EstadoCotizacion, EstadoOT, Prisma, TipoImagen } from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CloudinaryService } from '@/modules/cloudinary/cloudinary.service';
import { CreateOrdenDto } from './dto/create-orden.dto';
import { UpdateOrdenDto } from './dto/update-orden.dto';

// Relaciones incluidas en todas las consultas de OT
const ORDEN_INCLUDE = {
  cliente: { select: { id: true, nombre: true, telefono: true, email: true, direccion: true } },
  tecnico: { select: { id: true, nombre: true, apellido: true } },
  cotizacion: { select: { id: true, numero: true, total: true } },
  equipo: { select: { id: true, nombre: true, marca: true, modelo: true } },
  imagenes: { select: { id: true, url: true, tipo: true, nombre: true } },
  _count: { select: { imagenes: true, contenidos: true } },
} satisfies Prisma.OrdenTrabajoInclude;

// Genera número correlativo formato OT-YYYY-NNN
async function generarNumero(prisma: PrismaService): Promise<string> {
  const año = new Date().getFullYear();
  const count = await prisma.ordenTrabajo.count({
    where: { numero: { startsWith: `OT-${año}-` } },
  });
  const correlativo = String(count + 1).padStart(3, '0');
  return `OT-${año}-${correlativo}`;
}

@Injectable()
export class OrdenesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly cloudinary: CloudinaryService,
  ) {}

  async crear(dto: CreateOrdenDto) {
    // Verificar que la cotización existe y está APROBADA
    const cotizacion = await this.prisma.cotizacion.findUnique({
      where: { id: dto.cotizacionId },
    });

    if (!cotizacion) {
      throw new NotFoundException(`Cotización con id ${dto.cotizacionId} no encontrada`);
    }

    if (cotizacion.estado !== EstadoCotizacion.APROBADA) {
      throw new BadRequestException(
        'Solo se puede crear una OT a partir de una cotización APROBADA',
      );
    }

    // Verificar que no exista ya una OT para esta cotización
    const otExistente = await this.prisma.ordenTrabajo.findUnique({
      where: { cotizacionId: dto.cotizacionId },
    });

    if (otExistente) {
      throw new BadRequestException('Ya existe una OT para esta cotización');
    }

    // Verificar que el técnico existe
    const tecnico = await this.prisma.user.findUnique({
      where: { id: dto.tecnicoId },
    });

    if (!tecnico) {
      throw new NotFoundException(`Técnico con id ${dto.tecnicoId} no encontrado`);
    }

    const numero = await generarNumero(this.prisma);

    const orden = await this.prisma.ordenTrabajo.create({
      data: {
        numero,
        cotizacionId: dto.cotizacionId,
        clienteId: cotizacion.clienteId,
        tecnicoId: dto.tecnicoId,
        equipoId: dto.equipoId,
        prioridad: dto.prioridad,
        problemaReportado: dto.problemaReportado,
        tecnicosApoyo: dto.tecnicosApoyo,
        fechaInicio: new Date(dto.fechaInicio),
        observaciones: dto.observaciones,
      },
      include: ORDEN_INCLUDE,
    });

    // Marcar la cotización como convertida a OT
    await this.prisma.cotizacion.update({
      where: { id: dto.cotizacionId },
      data: { estado: EstadoCotizacion.CONVERTIDA_OT },
    });

    // Emitir evento para que otros módulos reaccionen (ej: email al técnico)
    this.eventEmitter.emit('ot.creada', { otId: orden.id, tecnicoId: orden.tecnicoId });

    return orden;
  }

  async listar(tecnicoId?: string, estado?: EstadoOT) {
    const where: Prisma.OrdenTrabajoWhereInput = {
      ...(tecnicoId && { tecnicoId }),
      ...(estado && { estado }),
    };

    return this.prisma.ordenTrabajo.findMany({
      where,
      include: ORDEN_INCLUDE,
      orderBy: [{ prioridad: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async buscarPorId(id: string) {
    const orden = await this.prisma.ordenTrabajo.findUnique({
      where: { id },
      include: ORDEN_INCLUDE,
    });

    if (!orden) {
      throw new NotFoundException(`Orden de trabajo con id ${id} no encontrada`);
    }

    return orden;
  }

  async actualizar(id: string, dto: UpdateOrdenDto) {
    await this.buscarPorId(id);

    const datos: Prisma.OrdenTrabajoUpdateInput = { ...dto };

    // Si se provee fechaFin como string, convertir a Date
    if (dto.fechaFin) {
      datos.fechaFin = new Date(dto.fechaFin);
    }

    const orden = await this.prisma.ordenTrabajo.update({
      where: { id },
      data: datos,
      include: ORDEN_INCLUDE,
    });

    // Emitir evento cuando la OT se completa (dispara email al cliente y generación de contenido IA)
    if (dto.estado === EstadoOT.COMPLETADA) {
      this.eventEmitter.emit('ot.completada', {
        otId: orden.id,
        clienteId: orden.clienteId,
        tecnicoId: orden.tecnicoId,
      });
    }

    return orden;
  }

  // Mis órdenes asignadas — endpoint para el técnico en la app mobile
  async misOrdenes(tecnicoId: string) {
    return this.prisma.ordenTrabajo.findMany({
      where: {
        tecnicoId,
        estado: { in: [EstadoOT.PENDIENTE, EstadoOT.EN_PROCESO] },
      },
      include: ORDEN_INCLUDE,
      orderBy: [{ prioridad: 'desc' }, { fechaInicio: 'asc' }],
    });
  }

  async subirImagen(id: string, file: Express.Multer.File, tipo: TipoImagen) {
    await this.buscarPorId(id);

    if (!file) {
      throw new BadRequestException('Se requiere un archivo de imagen');
    }

    const permitidos = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!permitidos.includes(file.mimetype)) {
      throw new BadRequestException('Formato de imagen no soportado. Usa JPG, PNG o WebP');
    }

    const { url, publicId } = await this.cloudinary.subirImagen(
      file.buffer,
      file.mimetype,
      `hidrofluid/ordenes/${id}`,
    );

    return this.prisma.imagen.create({
      data: {
        ordenId: id,
        url,
        publicId,
        tipo,
        nombre: file.originalname,
      },
    });
  }

  async eliminarImagen(ordenId: string, imagenId: string) {
    const imagen = await this.prisma.imagen.findUnique({
      where: { id: imagenId },
    });

    if (!imagen || imagen.ordenId !== ordenId) {
      throw new NotFoundException('Imagen no encontrada en esta orden de trabajo');
    }

    await this.cloudinary.eliminarImagen(imagen.publicId);

    return this.prisma.imagen.delete({ where: { id: imagenId } });
  }
}
