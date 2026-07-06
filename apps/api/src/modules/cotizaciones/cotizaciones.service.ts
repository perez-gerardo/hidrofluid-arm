import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EstadoCotizacion, Prisma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CreateCotizacionDto, ItemCotizacionDto } from './dto/create-cotizacion.dto';
import { UpdateCotizacionDto } from './dto/update-cotizacion.dto';

const IGV = 0.18;

interface ItemCalculado extends ItemCotizacionDto {
  subtotal: number;
}

interface TotalesCalculados {
  items: ItemCalculado[];
  subtotal: number;
  igv: number;
  total: number;
}

// Calcula subtotal, IGV y total a partir de los ítems
function calcularTotales(items: ItemCotizacionDto[]): TotalesCalculados {
  const itemsCalculados = items.map((item) => ({
    ...item,
    subtotal: item.cantidad * item.precioUnit,
  }));

  const subtotal = itemsCalculados.reduce((acc, i) => acc + i.subtotal, 0);
  const igv = Math.round(subtotal * IGV * 100) / 100;
  const total = Math.round((subtotal + igv) * 100) / 100;

  return { items: itemsCalculados, subtotal, igv, total };
}


@Injectable()
export class CotizacionesService {
  constructor(private readonly prisma: PrismaService) {}

  async crear(dto: CreateCotizacionDto) {
    return this.prisma.$transaction(async (tx) => {
      const cliente = await tx.cliente.findUnique({ where: { id: dto.clienteId } });
      if (!cliente) throw new NotFoundException(`Cliente con id ${dto.clienteId} no encontrado`);

      const { items, subtotal, igv, total } = calcularTotales(dto.items);

      // Generar número dentro de la transacción NO basta: en READ COMMITTED (default de Postgres),
      // dos transacciones concurrentes pueden leer el mismo count() antes de que ninguna haga commit
      // (confirmado con un test E2E de 3 creaciones en paralelo). El advisory lock serializa la
      // generación del número para este año aunque las transacciones se solapen.
      const año = new Date().getFullYear();
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cotizacion-${año}`}))`;
      const count = await tx.cotizacion.count({ where: { numero: { startsWith: `COT-${año}-` } } });
      const numero = `COT-${año}-${String(count + 1).padStart(3, '0')}`;

      return tx.cotizacion.create({
        data: {
          numero,
          clienteId: dto.clienteId,
          descripcion: dto.descripcion,
          items: items as unknown as Prisma.InputJsonValue,
          subtotal,
          igv,
          total,
          moneda: dto.moneda ?? 'PEN',
          validaHasta: new Date(dto.validaHasta),
          notas: dto.notas,
        },
        include: {
          cliente: { select: { id: true, nombre: true, ruc: true } },
        },
      });
    });
  }

  async listar(clienteId?: string) {
    const where: Prisma.CotizacionWhereInput = clienteId ? { clienteId } : {};

    return this.prisma.cotizacion.findMany({
      where,
      include: {
        cliente: { select: { id: true, nombre: true, ruc: true } },
        // OT vinculada — permite mostrar el número de OT en cotizaciones convertidas
        orden: { select: { id: true, numero: true, estado: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async buscarPorId(id: string) {
    const cotizacion = await this.prisma.cotizacion.findUnique({
      where: { id },
      include: {
        cliente: {
          select: {
            id: true, nombre: true, razonSocial: true,
            ruc: true, telefono: true, email: true, direccion: true,
          },
        },
        orden: { select: { id: true, numero: true, estado: true } },
      },
    });

    if (!cotizacion) {
      throw new NotFoundException(`Cotización con id ${id} no encontrada`);
    }

    return cotizacion;
  }

  async actualizar(id: string, dto: UpdateCotizacionDto) {
    const cotizacion = await this.buscarPorId(id);

    // El cambio de estado solo se hace vía enviar()/aprobar()/rechazar() (cada uno valida
    // su propia transición de origen). Este PATCH genérico nunca escribe `estado` — si se
    // permitiera, una cotización podría saltar de BORRADOR a APROBADA sin pasar por ENVIADA.
    const { estado: _nuevoEstado, items: itemsDto, ...restoDto } = dto;
    const actualizandoDatos = Object.keys(restoDto).length > 0 || Boolean(itemsDto?.length);
    if (actualizandoDatos && cotizacion.estado !== EstadoCotizacion.BORRADOR) {
      throw new BadRequestException(
        'Solo se pueden editar cotizaciones en estado BORRADOR',
      );
    }

    const datosActualizacion: Prisma.CotizacionUpdateInput = { ...restoDto };

    // Si se actualizan los ítems, recalcular montos
    if (itemsDto && itemsDto.length > 0) {
      const { items, subtotal, igv, total } = calcularTotales(itemsDto);
      datosActualizacion.items = items as unknown as Prisma.InputJsonValue;
      datosActualizacion.subtotal = subtotal;
      datosActualizacion.igv = igv;
      datosActualizacion.total = total;
    }

    return this.prisma.cotizacion.update({
      where: { id },
      data: datosActualizacion,
      include: {
        cliente: { select: { id: true, nombre: true, ruc: true } },
      },
    });
  }

  // Transición de estado: BORRADOR → ENVIADA
  async enviar(id: string) {
    const cotizacion = await this.buscarPorId(id);
    if (cotizacion.estado !== EstadoCotizacion.BORRADOR) {
      throw new BadRequestException('Solo se pueden enviar cotizaciones en estado BORRADOR');
    }
    return this.prisma.cotizacion.update({
      where: { id },
      data: { estado: EstadoCotizacion.ENVIADA },
    });
  }

  // Transición de estado: ENVIADA → APROBADA
  async aprobar(id: string) {
    const cotizacion = await this.buscarPorId(id);
    if (cotizacion.estado !== EstadoCotizacion.ENVIADA) {
      throw new BadRequestException('Solo se pueden aprobar cotizaciones en estado ENVIADA');
    }
    return this.prisma.cotizacion.update({
      where: { id },
      data: { estado: EstadoCotizacion.APROBADA },
    });
  }

  // Transición de estado: ENVIADA → RECHAZADA
  async rechazar(id: string) {
    const cotizacion = await this.buscarPorId(id);
    if (cotizacion.estado !== EstadoCotizacion.ENVIADA) {
      throw new BadRequestException('Solo se pueden rechazar cotizaciones en estado ENVIADA');
    }
    return this.prisma.cotizacion.update({
      where: { id },
      data: { estado: EstadoCotizacion.RECHAZADA },
    });
  }
}
