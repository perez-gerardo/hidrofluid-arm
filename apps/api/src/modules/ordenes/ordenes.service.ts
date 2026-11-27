import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EstadoCotizacion, EstadoOT, Prisma, Rol, TipoTrabajo } from '@prisma/client';
import { siguienteNumero } from '@/common/numeracion';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { OsmService } from '@/modules/prospeccion/osm.service';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { CreateOrdenDto } from './dto/create-orden.dto';
import { UpdateOrdenDto } from './dto/update-orden.dto';

// Relaciones incluidas en todas las consultas de OT
const ORDEN_INCLUDE = {
  cliente: { select: { id: true, nombre: true, telefono: true, email: true, direccion: true, sitioWeb: true, fotoUrl: true } },
  tecnico: { select: { id: true, nombre: true, apellido: true } },
  cotizacion: { select: { id: true, numero: true, total: true } },
  equipo: { select: { id: true, nombre: true, marca: true, modelo: true } },
} satisfies Prisma.OrdenTrabajoInclude;

@Injectable()
export class OrdenesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly osm: OsmService,
  ) {}

  /** El técnico asignado tiene que existir y estar activo (antes se podía asignar una cuenta desactivada) */
  private async validarTecnico(tecnicoId: string, db: Pick<PrismaService, 'user'> = this.prisma) {
    const tecnico = await db.user.findUnique({ where: { id: tecnicoId } });
    if (!tecnico) throw new NotFoundException(`Técnico con id ${tecnicoId} no encontrado`);
    if (!tecnico.activo) throw new BadRequestException('El técnico seleccionado está desactivado');
  }

  /**
   * Mapa de obras: órdenes pendientes o en proceso (y las cerradas en los últimos 15 días). Los servicios con
   * dirección se ubican en el mapa; los que no tienen dirección se hacen en el taller. Las coordenadas que
   * faltan se calculan con OpenStreetMap (Nominatim) y se guardan, así cada dirección se busca una sola vez.
   */
  async mapa(ahora = new Date()) {
    const hace15Dias = new Date(ahora.getTime() - 15 * 24 * 3600 * 1000);
    const ordenes = await this.prisma.ordenTrabajo.findMany({
      where: {
        OR: [
          { estado: { in: [EstadoOT.PENDIENTE, EstadoOT.EN_PROCESO] } },
          { estado: EstadoOT.COMPLETADA, fechaFin: { gte: hace15Dias } },
        ],
      },
      orderBy: [{ estado: 'asc' }, { fechaInicio: 'desc' }],
      take: 100,
      select: {
        id: true, numero: true, estado: true, prioridad: true, tipoTrabajo: true, problemaReportado: true,
        direccionServicio: true, lat: true, lng: true, fechaInicio: true, fechaFin: true, tecnicosApoyo: true,
        cliente: { select: { id: true, nombre: true, distrito: true, lat: true, lng: true } },
        tecnico: { select: { nombre: true, apellido: true } },
        cotizacion: { select: { numero: true, total: true, descripcion: true } },
      },
    });

    // Geocodificar en serie (Nominatim pide máximo 1 consulta por segundo); las fallidas quedan sin punto
    for (const o of ordenes) {
      if (o.tipoTrabajo !== TipoTrabajo.SERVICIO || !o.direccionServicio || (o.lat !== null && o.lng !== null)) continue;
      // Si OpenStreetMap no conoce la calle exacta, se ubica al menos en el distrito (lo que va tras la última coma)
      const distrito = o.direccionServicio.split(',').pop()?.trim();
      const candidatos = [o.direccionServicio, ...(distrito && distrito !== o.direccionServicio ? [distrito] : [])];
      for (const lugar of candidatos) {
        try {
          const punto = await this.osm.geocodificar(/lima|per[uú]/i.test(lugar) ? lugar : `${lugar}, Lima, Perú`);
          await this.prisma.ordenTrabajo.update({ where: { id: o.id }, data: { lat: punto.lat, lng: punto.lng } });
          Object.assign(o, { lat: new Prisma.Decimal(punto.lat), lng: new Prisma.Decimal(punto.lng) });
          break;
        } catch {
          // se prueba el siguiente; si ninguno funciona, la OT se lista sin punto en el mapa
        }
      }
    }

    return ordenes.map((o) => {
      const lat = o.lat ?? o.cliente.lat;
      const lng = o.lng ?? o.cliente.lng;
      return {
        ...o,
        lat: lat === null ? null : Number(lat),
        lng: lng === null ? null : Number(lng),
        enTaller: o.tipoTrabajo === TipoTrabajo.FABRICACION || !o.direccionServicio,
        cliente: { id: o.cliente.id, nombre: o.cliente.nombre, distrito: o.cliente.distrito },
        cotizacion: { ...o.cotizacion, total: Number(o.cotizacion.total) },
      };
    });
  }

  async crear(dto: CreateOrdenDto) {
    // El número se genera dentro de la misma transacción que la OT (ver common/numeracion.ts)
    return this.prisma.$transaction(async (tx) => {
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

      await this.validarTecnico(dto.tecnicoId, tx);

      const numero = await siguienteNumero(tx, 'OT');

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
          // Sin tipo explícito, una cotización que habla de fabricar se toma como fabricación
          tipoTrabajo: dto.tipoTrabajo ?? (/fabrica/i.test(`${dto.problemaReportado} ${cotizacion.descripcion ?? ''}`) ? TipoTrabajo.FABRICACION : TipoTrabajo.SERVICIO),
          direccionServicio: dto.direccionServicio?.trim() || null,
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

    // Reasignar a otro técnico (solo ADMIN/GERENTE llegan hasta aquí): el nuevo debe existir y estar activo
    if (dto.tecnicoId !== undefined && dto.tecnicoId !== orden.tecnicoId) {
      await this.validarTecnico(dto.tecnicoId);
    }

    const { fechaFin, direccionServicio, ...resto } = dto;
    const datos: Prisma.OrdenTrabajoUpdateInput = { ...resto };

    // Cambiar el lugar borra las coordenadas: el mapa de obras vuelve a calcularlas con OpenStreetMap
    if (direccionServicio !== undefined) {
      const nueva = direccionServicio.trim() || null;
      if (nueva !== orden.direccionServicio) Object.assign(datos, { direccionServicio: nueva, lat: null, lng: null });
    }

    // fechaFin la fija el servidor en el momento en que la OT pasa a COMPLETADA — nunca se confía en el
    // valor del cliente, para que nadie pueda "adelantar" o "atrasar" el cierre y maquillar el KPI de días
    // de demora. Solo en la transición: volver a guardar una OT ya completada no debe mover la fecha de cierre
    // (antes, apretar "Completar" otra vez la reiniciaba a "ahora"). Un técnico nunca fija fechas a mano.
    const completando = dto.estado === EstadoOT.COMPLETADA && orden.estado !== EstadoOT.COMPLETADA;
    if (completando) {
      datos.fechaFin = new Date();
    } else if (fechaFin && usuario?.rol !== Rol.TECNICO) {
      datos.fechaFin = new Date(fechaFin);
    }

    return this.prisma.ordenTrabajo.update({
      where: { id },
      data: datos,
      include: ORDEN_INCLUDE,
    });
  }

  // Órdenes pendientes o en proceso del técnico autenticado (pantalla "Órdenes de trabajo" del técnico)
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
}
