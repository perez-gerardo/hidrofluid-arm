import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';
import { QueryClienteDto } from './dto/query-cliente.dto';

// Campos seleccionados en todas las consultas (nunca devolver campos innecesarios)
const CLIENTE_SELECT = {
  id: true,
  tipoCliente: true,
  nombre: true,
  razonSocial: true,
  ruc: true,
  contactoPrincipal: true,
  telefono: true,
  email: true,
  direccion: true,
  notas: true,
  activo: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ClienteSelect;

@Injectable()
export class ClientesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async crear(dto: CreateClienteDto) {
    // Validar unicidad de RUC solo si se provee
    if (dto.ruc) {
      const existe = await this.prisma.cliente.findUnique({
        where: { ruc: dto.ruc },
      });
      if (existe) {
        throw new BadRequestException(`Ya existe un cliente con el RUC ${dto.ruc}`);
      }
    }

    const cliente = await this.prisma.cliente.create({
      data: dto,
      select: CLIENTE_SELECT,
    });

    this.eventEmitter.emit('cliente.creado', cliente);

    return cliente;
  }

  async listar(query: QueryClienteDto) {
    const { buscar, tipoCliente, activo = true, pagina = 1, limite = 20 } = query;

    const where: Prisma.ClienteWhereInput = {
      activo,
      ...(tipoCliente && { tipoCliente }),
      ...(buscar && {
        OR: [
          { nombre: { contains: buscar, mode: 'insensitive' } },
          { razonSocial: { contains: buscar, mode: 'insensitive' } },
          { ruc: { contains: buscar } },
          { email: { contains: buscar, mode: 'insensitive' } },
          { telefono: { contains: buscar } },
        ],
      }),
    };

    const [total, datos] = await this.prisma.$transaction([
      this.prisma.cliente.count({ where }),
      this.prisma.cliente.findMany({
        where,
        select: CLIENTE_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: (pagina - 1) * limite,
        take: limite,
      }),
    ]);

    return {
      datos,
      meta: {
        total,
        pagina,
        limite,
        totalPaginas: Math.ceil(total / limite),
      },
    };
  }

  async buscarPorId(id: string) {
    const cliente = await this.prisma.cliente.findUnique({
      where: { id },
      select: {
        ...CLIENTE_SELECT,
        // Incluir resumen de equipos y órdenes para la vista de detalle
        equipos: {
          where: { activo: true },
          select: { id: true, nombre: true, marca: true, modelo: true },
        },
        _count: {
          select: { ordenes: true, cotizaciones: true },
        },
      },
    });

    if (!cliente) {
      throw new NotFoundException(`Cliente con id ${id} no encontrado`);
    }

    return cliente;
  }

  async actualizar(id: string, dto: UpdateClienteDto) {
    await this.buscarPorId(id);

    // Verificar unicidad de RUC si se está actualizando
    if (dto.ruc) {
      const conMismoRuc = await this.prisma.cliente.findFirst({
        where: { ruc: dto.ruc, id: { not: id } },
      });
      if (conMismoRuc) {
        throw new BadRequestException(`Ya existe otro cliente con el RUC ${dto.ruc}`);
      }
    }

    return this.prisma.cliente.update({
      where: { id },
      data: dto,
      select: CLIENTE_SELECT,
    });
  }

  async desactivar(id: string) {
    await this.buscarPorId(id);

    return this.prisma.cliente.update({
      where: { id },
      data: { activo: false },
      select: CLIENTE_SELECT,
    });
  }
}
