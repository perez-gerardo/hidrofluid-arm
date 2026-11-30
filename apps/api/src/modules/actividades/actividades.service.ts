import { BadRequestException, ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { EstadoActividad, EtapaComercial, Prisma, Rol, TipoActividad } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { OsmService } from '@/modules/prospeccion/osm.service';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { CreateActividadDto, UpdateActividadDto } from './dto/actividad.dto';

const ACTIVIDAD_INCLUDE = {
  cliente: { select: { id: true, nombre: true } },
  responsable: { select: { id: true, nombre: true, apellido: true } },
} satisfies Prisma.ActividadInclude;

const MAX_DIAS_RANGO = 62;
/** Búsquedas en OpenStreetMap por cada carga del mapa de visitas (~1 s cada una) */
const MAX_CONSULTAS_OSM = 8;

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
  /** Lugar de la visita o del servicio (las órdenes en el taller no tienen) */
  direccion: string | null;
  enlace: string;
}

@Injectable()
export class ActividadesService {
  constructor(
    private readonly prisma: PrismaService,
    // Opcional para las pruebas sin red: sin él, las visitas sin coordenadas se listan sin punto en el mapa
    @Optional() private readonly osm?: OsmService,
  ) {}

  /** Visita técnica sin dirección: se toma la del cliente (dirección y distrito) */
  private async direccionDeVisita(tipo: TipoActividad | undefined, direccion: string | undefined, clienteId: string | undefined) {
    const escrita = direccion?.trim();
    if (escrita) return escrita;
    if (tipo !== TipoActividad.VISITA || !clienteId) return undefined;
    const c = await this.prisma.cliente.findUnique({ where: { id: clienteId }, select: { direccion: true, distrito: true } });
    return [c?.direccion, c?.distrito].filter(Boolean).join(', ') || undefined;
  }

  async crear(dto: CreateActividadDto, usuario: UsuarioAutenticado) {
    const responsableId = dto.responsableId ?? usuario.id;
    if (usuario.rol === Rol.TECNICO && responsableId !== usuario.id) {
      throw new ForbiddenException('Un técnico solo puede agendarse actividades a sí mismo');
    }
    this.validarFechas(dto.inicio, dto.fin);

    const direccion = await this.direccionDeVisita(dto.tipo, dto.direccion, dto.clienteId);
    const actividad = await this.prisma.actividad.create({
      data: { ...dto, direccion: direccion ?? null, responsableId, inicio: new Date(dto.inicio), fin: dto.fin ? new Date(dto.fin) : null },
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

    // Si cambia el lugar de la visita, sus coordenadas se vuelven a calcular al abrir el mapa
    const cambiaLugar = dto.direccion !== undefined && (dto.direccion.trim() || null) !== actual.direccion;
    return this.prisma.actividad.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.direccion !== undefined && { direccion: dto.direccion.trim() || null }),
        ...(cambiaLugar && { lat: null, lng: null }),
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

  /**
   * Visitas técnicas para el mapa de trabajos: las de los últimos y próximos N días (sin las canceladas).
   * Las direcciones sin coordenadas se buscan en OpenStreetMap en serie (1 consulta por segundo, con tope por
   * carga) y se guardan; si no se encuentran, se usa la ubicación del cliente.
   */
  async mapaVisitas(dias = 30, ahora = new Date()) {
    const rango = dias * 86_400_000;
    const encontradas = await this.prisma.actividad.findMany({
      where: {
        tipo: TipoActividad.VISITA,
        estado: { not: EstadoActividad.CANCELADA },
        inicio: { gte: new Date(ahora.getTime() - rango), lte: new Date(ahora.getTime() + rango) },
      },
      orderBy: { inicio: 'asc' },
      take: 150,
      select: {
        id: true, titulo: true, estado: true, inicio: true, notas: true, direccion: true, lat: true, lng: true,
        cliente: { select: { id: true, nombre: true, direccion: true, distrito: true, lat: true, lng: true } },
        responsable: { select: { nombre: true, apellido: true } },
      },
    });
    // Las visitas agendadas antes de guardar la dirección usan la del cliente (la misma regla que al crearlas)
    const visitas = encontradas.map((v) => ({
      ...v,
      direccion: v.direccion ?? ([v.cliente?.direccion, v.cliente?.distrito].filter(Boolean).join(', ') || null),
    }));

    // Nominatim admite 1 consulta por segundo: se pone un tope por carga y el resto se ubica en las siguientes
    let consultas = MAX_CONSULTAS_OSM;
    for (const v of visitas) {
      if (!this.osm || consultas <= 0) break;
      if (!v.direccion || (v.lat !== null && v.lng !== null)) continue;
      // La dirección completa, luego su último tramo (normalmente el distrito) y el distrito del cliente
      const lugares = [...new Set([v.direccion, v.direccion.split(',').pop()?.trim(), v.cliente?.distrito])].filter(
        (l): l is string => !!l,
      );
      let punto: { lat: number; lng: number } | null = null;
      let probados = 0;
      for (const lugar of lugares) {
        if (consultas <= 0) break;
        consultas--;
        probados++;
        try {
          punto = await this.osm.geocodificar(/lima|callao|per[uú]/i.test(lugar) ? lugar : `${lugar}, Lima, Perú`);
          break;
        } catch {
          // se prueba el siguiente lugar
        }
      }
      // Ningún lugar se encontró: se fija la ubicación del cliente para no volver a buscarla en cada carga
      if (!punto && probados === lugares.length && v.cliente?.lat != null && v.cliente.lng != null) {
        punto = { lat: Number(v.cliente.lat), lng: Number(v.cliente.lng) };
      }
      if (!punto) continue;
      await this.prisma.actividad.update({ where: { id: v.id }, data: { lat: punto.lat, lng: punto.lng } });
      Object.assign(v, { lat: new Prisma.Decimal(punto.lat), lng: new Prisma.Decimal(punto.lng) });
    }

    return visitas.map((v) => {
      const lat = v.lat ?? v.cliente?.lat ?? null;
      const lng = v.lng ?? v.cliente?.lng ?? null;
      return {
        id: v.id,
        titulo: v.titulo,
        estado: v.estado,
        inicio: v.inicio,
        notas: v.notas,
        direccion: v.direccion,
        lat: lat === null ? null : Number(lat),
        lng: lng === null ? null : Number(lng),
        pasada: v.inicio.getTime() < ahora.getTime(),
        cliente: v.cliente ? { id: v.cliente.id, nombre: v.cliente.nombre, distrito: v.cliente.distrito } : null,
        responsable: `${v.responsable.nombre} ${v.responsable.apellido}`.trim(),
      };
    });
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
          direccionServicio: true,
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
        direccion: a.direccion,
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
        direccion: o.direccionServicio,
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
