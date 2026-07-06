import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EstadoCotizacion, EstadoOT, Prisma, Rol, TipoImagen } from '@prisma/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CloudinaryService } from '@/modules/cloudinary/cloudinary.service';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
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
async function generarNumero(tx: Prisma.TransactionClient): Promise<string> {
  const año = new Date().getFullYear();
  // Advisory lock transaccional: el count()+create() dentro de una transacción NO es suficiente
  // bajo READ COMMITTED — dos OTs creadas en paralelo pueden leer el mismo count antes del commit
  // (confirmado con test E2E de concurrencia). Serializa la generación del número para este año.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`orden-${año}`}))`;
  const count = await tx.ordenTrabajo.count({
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
    // count() + create() del número correlativo va dentro de la misma transacción
    // que la creación de la OT, igual que en CotizacionesService — evita que dos OTs
    // concurrentes generen el mismo número (antes el conteo se hacía fuera de cualquier transacción).
    const orden = await this.prisma.$transaction(async (tx) => {
      // Verificar que la cotización existe y está APROBADA
      const cotizacion = await tx.cotizacion.findUnique({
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
      const otExistente = await tx.ordenTrabajo.findUnique({
        where: { cotizacionId: dto.cotizacionId },
      });

      if (otExistente) {
        throw new BadRequestException('Ya existe una OT para esta cotización');
      }

      // Verificar que el técnico existe
      const tecnico = await tx.user.findUnique({
        where: { id: dto.tecnicoId },
      });

      if (!tecnico) {
        throw new NotFoundException(`Técnico con id ${dto.tecnicoId} no encontrado`);
      }

      const numero = await generarNumero(tx);

      const creada = await tx.ordenTrabajo.create({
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
      await tx.cotizacion.update({
        where: { id: dto.cotizacionId },
        data: { estado: EstadoCotizacion.CONVERTIDA_OT },
      });

      return creada;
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

  async buscarPorId(id: string, usuario?: UsuarioAutenticado) {
    const orden = await this.prisma.ordenTrabajo.findUnique({
      where: { id },
      include: ORDEN_INCLUDE,
    });

    if (!orden) {
      throw new NotFoundException(`Orden de trabajo con id ${id} no encontrada`);
    }

    // TECNICO solo puede ver sus propias OTs
    if (usuario?.rol === Rol.TECNICO && orden.tecnicoId !== usuario.id) {
      throw new ForbiddenException('Solo puedes ver tus propias órdenes de trabajo');
    }

    return orden;
  }

  async actualizar(id: string, dto: UpdateOrdenDto, usuario?: UsuarioAutenticado) {
    const orden = await this.buscarPorId(id, usuario);

    // TECNICO: solo sus OTs, no puede cancelar, y no puede reasignarla a otro técnico ni fijar el
    // costo ejecutado (eso lo controla el administrador). PATCH /ordenes/:id sólo exige
    // JwtAuthGuard (cualquier rol autenticado) — esta validación es la única barrera real que lo
    // impide. El check de tecnicoId compara contra el valor actual (no solo "el campo viene en el
    // body") porque el modal de detalle del frontend siempre envía tecnicoId precargado con el
    // valor existente al guardar cualquier cambio — bloquear por sola presencia del campo le
    // impedía al técnico guardar su propio diagnóstico, trabajo realizado o cerrar la OT.
    if (usuario?.rol === Rol.TECNICO) {
      if (orden.tecnicoId !== usuario.id) {
        throw new ForbiddenException('Solo puedes modificar tus propias órdenes de trabajo');
      }
      if (dto.estado === EstadoOT.CANCELADA) {
        throw new ForbiddenException('Solo el administrador puede cancelar órdenes de trabajo');
      }
      if (dto.tecnicoId !== undefined && dto.tecnicoId !== orden.tecnicoId) {
        throw new ForbiddenException('No puedes reasignar la OT a otro técnico — eso lo controla el administrador');
      }
      if (dto.costoEjecutado !== undefined) {
        throw new ForbiddenException('No puedes fijar el costo ejecutado — eso lo controla el administrador');
      }
    }

    // Una OT ya cerrada (COMPLETADA o CANCELADA) es un estado terminal: reabrirla dejaría
    // fechaFin desfasada de la fecha real de cierre y falsearía el KPI de días de demora.
    if (
      dto.estado !== undefined &&
      dto.estado !== orden.estado &&
      (orden.estado === EstadoOT.COMPLETADA || orden.estado === EstadoOT.CANCELADA)
    ) {
      throw new BadRequestException('No se puede cambiar el estado de una OT ya completada o cancelada');
    }

    const datos: Prisma.OrdenTrabajoUpdateInput = { ...dto };

    // fechaFin SIEMPRE la fija el servidor cuando se completa, sin importar el rol — nunca se confía
    // en el valor enviado por el cliente, para que nadie (ni un admin distraído) pueda "adelantar" o
    // "atrasar" el cierre y maquillar el KPI de días de demora.
    if (dto.estado === EstadoOT.COMPLETADA) {
      datos.fechaFin = new Date();
    } else if (dto.fechaFin) {
      datos.fechaFin = new Date(dto.fechaFin);
    }

    const actualizada = await this.prisma.ordenTrabajo.update({
      where: { id },
      data: datos,
      include: ORDEN_INCLUDE,
    });

    if (dto.estado === EstadoOT.COMPLETADA) {
      this.eventEmitter.emit('ot.completada', {
        otId: actualizada.id,
        clienteId: actualizada.clienteId,
        tecnicoId: actualizada.tecnicoId,
      });
    }

    return actualizada;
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

  async subirImagen(id: string, file: Express.Multer.File, tipo: TipoImagen, usuario?: UsuarioAutenticado) {
    await this.buscarPorId(id, usuario);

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
