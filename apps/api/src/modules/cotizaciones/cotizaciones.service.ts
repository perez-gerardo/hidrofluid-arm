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

// Genera número correlativo formato COT-YYYY-NNN
async function generarNumero(prisma: PrismaService): Promise<string> {
  const año = new Date().getFullYear();
  const count = await prisma.cotizacion.count({
    where: { numero: { startsWith: `COT-${año}-` } },
  });
  const correlativo = String(count + 1).padStart(3, '0');
  return `COT-${año}-${correlativo}`;
}

@Injectable()
export class CotizacionesService {
  constructor(private readonly prisma: PrismaService) {}

  async crear(dto: CreateCotizacionDto) {
    // Verificar que el cliente existe
    const cliente = await this.prisma.cliente.findUnique({
      where: { id: dto.clienteId },
    });
    if (!cliente) {
      throw new NotFoundException(`Cliente con id ${dto.clienteId} no encontrado`);
    }

    const { items, subtotal, igv, total } = calcularTotales(dto.items);
    const numero = await generarNumero(this.prisma);

    return this.prisma.cotizacion.create({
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

    // Solo se puede editar una cotización en estado BORRADOR
    if (cotizacion.estado !== EstadoCotizacion.BORRADOR && !dto.estado) {
      throw new BadRequestException(
        'Solo se pueden editar cotizaciones en estado BORRADOR',
      );
    }

    // Construir el objeto de actualización sin el campo items (se maneja por separado)
    const { items: itemsDto, ...restoDto } = dto;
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
