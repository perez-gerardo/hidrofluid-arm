import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EtapaComercial, Prisma, Rol } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { CreateActividadDto, UpdateActividadDto } from './dto/actividad.dto';

const ACTIVIDAD_INCLUDE = {
  cliente: { select: { id: true, nombre: true } },
  responsable: { select: { id: true, nombre: true, apellido: true } },
} satisfies Prisma.ActividadInclude;

const MAX_DIAS_RANGO = 62;

export interface EventoCalendario {
  id: string;
  origen: 'ACTIVIDAD' | 'ORDEN';
  tipo: string;
  titulo: string;
  inicio: Date;
  fin: Date | null;
  estado: string;
  clienteNombre: string | null;
  responsable: string | null;
  enlace: string;
}

@Injectable()
export class ActividadesService {
  constructor(private readonly prisma: PrismaService) {}

  async crear(dto: CreateActividadDto, usuario: UsuarioAutenticado) {
    const responsableId = dto.responsableId ?? usuario.id;
    if (usuario.rol === Rol.TECNICO && responsableId !== usuario.id) {
      throw new ForbiddenException('Un técnico solo puede agendarse actividades a sí mismo');
    }
    this.validarFechas(dto.inicio, dto.fin);

    const actividad = await this.prisma.actividad.create({
      data: { ...dto, responsableId, inicio: new Date(dto.inicio), fin: dto.fin ? new Date(dto.fin) : null },
      include: ACTIVIDAD_INCLUDE,
    });

    // Agendar algo con un prospecto significa que ya hubo contacto: pasa a LEAD
    if (dto.clienteId) {
      await this.prisma.cliente.updateMany({
        where: { id: dto.clienteId, etapa: EtapaComercial.PROSPECTO },
        data: { etapa: EtapaComercial.LEAD, primerContactoAt: new Date() },
      });
    }
    return actividad;
  }

  async actualizar(id: string, dto: UpdateActividadDto, usuario: UsuarioAutenticado) {
    const actual = await this.prisma.actividad.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException('Actividad no encontrada');
    if (usuario.rol === Rol.TECNICO && actual.responsableId !== usuario.id) {
      throw new ForbiddenException('No puedes modificar actividades de otro usuario');
    }
    if (usuario.rol === Rol.TECNICO && dto.responsableId && dto.responsableId !== usuario.id) {
      throw new ForbiddenException('Un técnico no puede reasignar actividades');
    }
    this.validarFechas(dto.inicio ?? actual.inicio.toISOString(), dto.fin ?? actual.fin?.toISOString());

    return this.prisma.actividad.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.inicio && { inicio: new Date(dto.inicio) }),
        ...(dto.fin && { fin: new Date(dto.fin) }),
      },
      include: ACTIVIDAD_INCLUDE,
    });
  }

  async eliminar(id: string, usuario: UsuarioAutenticado) {
    const actual = await this.prisma.actividad.findUnique({ where: { id } });
    if (!actual) throw new NotFoundException('Actividad no encontrada');
    if (usuario.rol === Rol.TECNICO && actual.responsableId !== usuario.id) {
      throw new ForbiddenException('No puedes eliminar actividades de otro usuario');
    }
    await this.prisma.actividad.delete({ where: { id } });
    return { eliminada: true };
  }

  listarPorCliente(clienteId: string) {
    return this.prisma.actividad.findMany({
      where: { clienteId },
      include: ACTIVIDAD_INCLUDE,
      orderBy: { inicio: 'desc' },
    });
  }

  /** Calendario unificado: actividades comerciales + órdenes de trabajo del rango pedido */
  async calendario(desde: string, hasta: string, usuario: UsuarioAutenticado): Promise<EventoCalendario[]> {
    const inicio = new Date(desde);
    const fin = new Date(hasta);
    if (fin <= inicio) throw new BadRequestException('"hasta" debe ser posterior a "desde"');
    if (fin.getTime() - inicio.getTime() > MAX_DIAS_RANGO * 86_400_000) {
      throw new BadRequestException(`El rango máximo del calendario es de ${MAX_DIAS_RANGO} días`);
    }

    const soloPropias = usuario.rol === Rol.TECNICO;
    const [actividades, ordenes] = await Promise.all([
      this.prisma.actividad.findMany({
        where: { inicio: { gte: inicio, lt: fin }, ...(soloPropias && { responsableId: usuario.id }) },
        include: ACTIVIDAD_INCLUDE,
      }),
      this.prisma.ordenTrabajo.findMany({
        where: {
          fechaInicio: { gte: inicio, lt: fin },
          estado: { not: 'CANCELADA' },
          ...(soloPropias && { tecnicoId: usuario.id }),
        },
        select: {
          id: true,
          numero: true,
          problemaReportado: true,
          estado: true,
          fechaInicio: true,
          fechaFin: true,
          cliente: { select: { nombre: true } },
          tecnico: { select: { nombre: true, apellido: true } },
        },
      }),
    ]);

    const eventos: EventoCalendario[] = [
      ...actividades.map((a) => ({
        id: a.id,
        origen: 'ACTIVIDAD' as const,
        tipo: a.tipo,
        titulo: a.titulo,
        inicio: a.inicio,
        fin: a.fin,
        estado: a.estado,
        clienteNombre: a.cliente?.nombre ?? null,
        responsable: `${a.responsable.nombre} ${a.responsable.apellido}`,
        enlace: a.clienteId ? `/clientes?id=${a.clienteId}` : '/calendario',
      })),
      ...ordenes.map((o) => ({
        id: o.id,
        origen: 'ORDEN' as const,
        tipo: 'ORDEN',
        titulo: `${o.numero} · ${o.problemaReportado}`,
        inicio: o.fechaInicio,
        fin: o.fechaFin,
        estado: o.estado,
        clienteNombre: o.cliente.nombre,
        responsable: `${o.tecnico.nombre} ${o.tecnico.apellido}`,
        enlace: '/ordenes',
      })),
    ];
    return eventos.sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
  }

  private validarFechas(inicio: string, fin?: string | null) {
    if (fin && new Date(fin) < new Date(inicio)) {
      throw new BadRequestException('La fecha de fin no puede ser anterior a la de inicio');
    }
  }
}
