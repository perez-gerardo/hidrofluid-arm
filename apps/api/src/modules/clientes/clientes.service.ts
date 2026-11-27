import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EtapaComercial, Prisma, TipoCliente } from '@prisma/client';
import { rucValido } from '@/common/documentos';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CacheService } from '@/modules/cache/cache.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';
import { QueryClienteDto } from './dto/query-cliente.dto';

const CLIENTES_CACHE_TTL = 20; // segundos

// Campos seleccionados en todas las consultas (nunca devolver campos innecesarios)
const CLIENTE_SELECT = {
  id: true,
  tipoCliente: true,
  nombre: true,
  razonSocial: true,
  ruc: true,
  dni: true,
  contactoPrincipal: true,
  telefono: true,
  email: true,
  direccion: true,
  notas: true,
  activo: true,
  etapa: true,
  origen: true,
  rubro: true,
  distrito: true,
  lat: true,
  lng: true,
  sitioWeb: true,
  fotoUrl: true,
  whatsapp: true,
  whatsappOptIn: true,
  puntaje: true,
  puntajeRazones: true,
  primerContactoAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ClienteSelect;

@Injectable()
export class ClientesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async crear(dto: CreateClienteDto) {
    this.validarDocumentos(dto.tipoCliente, dto.ruc, dto.dni);

    // RUC y DNI son únicos. Si el cliente existe y está activo, es un duplicado; si fue desactivado,
    // se reactiva con los datos nuevos (antes quedaba atrapado: no aparecía en pantalla y tampoco
    // dejaba volver a registrarlo con el mismo documento).
    const documentos = [...(dto.ruc ? [{ ruc: dto.ruc }] : []), ...(dto.dni ? [{ dni: dto.dni }] : [])];
    const existente = documentos.length ? await this.prisma.cliente.findFirst({ where: { OR: documentos } }) : null;
    if (existente) {
      const documento = dto.ruc && existente.ruc === dto.ruc ? `el RUC ${dto.ruc}` : `el DNI ${dto.dni}`;
      if (existente.activo) throw new BadRequestException(`Ya existe un cliente con ${documento}`);
      const reactivado = await this.prisma.cliente.update({
        where: { id: existente.id },
        data: { ...dto, activo: true },
        select: CLIENTE_SELECT,
      });
      await this.invalidarCache();
      return reactivado;
    }

    const cliente = await this.prisma.cliente.create({
      data: dto,
      select: CLIENTE_SELECT,
    });

    await this.invalidarCache();
    return cliente;
  }

  async listar(query: QueryClienteDto) {
    const { buscar, tipoCliente, etapa, activo = true, pagina = 1, limite = 20 } = query;

    // Solo cachear la consulta por defecto (sin filtros de búsqueda) — la más frecuente
    const esQueryBase = !buscar && !tipoCliente && !etapa && pagina === 1;
    const clave = `clientes:lista:${activo}:${limite}`;
    if (esQueryBase) {
      const cacheado = await this.cache.obtener<{ datos: unknown[]; meta: unknown }>(clave);
      if (cacheado) return cacheado;
    }

    const where: Prisma.ClienteWhereInput = {
      activo,
      ...(tipoCliente && { tipoCliente }),
      ...(etapa && { etapa }),
      ...(buscar && {
        OR: [
          { nombre: { contains: buscar, mode: 'insensitive' } },
          { razonSocial: { contains: buscar, mode: 'insensitive' } },
          { contactoPrincipal: { contains: buscar, mode: 'insensitive' } },
          { ruc: { contains: buscar } },
          { dni: { contains: buscar } },
          { email: { contains: buscar, mode: 'insensitive' } },
          { telefono: { contains: buscar } },
          { rubro: { contains: buscar, mode: 'insensitive' } },
          { distrito: { contains: buscar, mode: 'insensitive' } },
        ],
      }),
    };

    const [total, datos] = await this.prisma.$transaction([
      this.prisma.cliente.count({ where }),
      this.prisma.cliente.findMany({
        where,
        select: CLIENTE_SELECT,
        orderBy: etapa && etapa !== EtapaComercial.CLIENTE ? [{ puntaje: 'desc' }, { createdAt: 'desc' }] : { createdAt: 'desc' },
        skip: (pagina - 1) * limite,
        take: limite,
      }),
    ]);

    const resultado = {
      datos,
      meta: {
        total,
        pagina,
        limite,
        totalPaginas: Math.ceil(total / limite),
      },
    };

    if (esQueryBase) await this.cache.guardar(clave, resultado, CLIENTES_CACHE_TTL);
    return resultado;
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
    const actual = await this.buscarPorId(id);
    this.validarDocumentos(
      dto.tipoCliente ?? actual.tipoCliente,
      dto.ruc !== undefined ? dto.ruc : actual.ruc,
      dto.dni !== undefined ? dto.dni : actual.dni,
    );
    if (dto.dni) {
      const conMismoDni = await this.prisma.cliente.findFirst({ where: { dni: dto.dni, id: { not: id } } });
      if (conMismoDni) throw new BadRequestException(`Ya existe otro cliente con el DNI ${dto.dni}`);
    }

    // Verificar unicidad de RUC si se está actualizando
    if (dto.ruc) {
      const conMismoRuc = await this.prisma.cliente.findFirst({
        where: { ruc: dto.ruc, id: { not: id } },
      });
      if (conMismoRuc) {
        throw new BadRequestException(`Ya existe otro cliente con el RUC ${dto.ruc}`);
      }
    }

    // Cambiar el teléfono cambia el número de WhatsApp: se mantiene sincronizado y se pide de nuevo el
    // consentimiento, porque el aceptado era para el número anterior. La ventana de 24 h también se cierra.
    const cambiaTelefono = dto.telefono !== undefined && dto.telefono !== actual.telefono;
    // Una foto o web vacía se guarda como «sin dato»
    const base = {
      ...dto,
      ...(dto.fotoUrl !== undefined && { fotoUrl: dto.fotoUrl.trim() || null }),
      ...(dto.sitioWeb !== undefined && { sitioWeb: dto.sitioWeb.trim() || null }),
    };
    const datos = cambiaTelefono
      ? { ...base, whatsapp: `51${dto.telefono}`, whatsappOptIn: false, optInAt: null }
      : base;

    const actualizado = await this.prisma.$transaction(async (tx) => {
      if (cambiaTelefono) await tx.conversacion.updateMany({ where: { clienteId: id }, data: { ventanaHasta: null } });
      return tx.cliente.update({ where: { id }, data: datos, select: CLIENTE_SELECT });
    });
    await this.invalidarCache();
    return actualizado;
  }

  async desactivar(id: string) {
    await this.buscarPorId(id);

    const actualizado = await this.prisma.cliente.update({
      where: { id },
      data: { activo: false },
      select: CLIENTE_SELECT,
    });
    await this.invalidarCache();
    return actualizado;
  }

  /** Cantidad de contactos activos por etapa del embudo comercial */
  /**
   * Cartera: los clientes reales de la empresa (etapa CLIENTE), con lo que se les ha cotizado, lo aprobado,
   * sus órdenes de trabajo y sus últimas cotizaciones. Se separa del embudo de prospectos y leads.
   */
  async cartera() {
    const clientes = await this.prisma.cliente.findMany({
      where: { activo: true, etapa: EtapaComercial.CLIENTE },
      select: {
        id: true, nombre: true, razonSocial: true, tipoCliente: true, ruc: true, dni: true, contactoPrincipal: true,
        telefono: true, email: true, direccion: true, distrito: true, rubro: true, origen: true, notas: true, createdAt: true,
        sitioWeb: true, fotoUrl: true, whatsapp: true,
        cotizaciones: {
          orderBy: { numero: 'desc' },
          select: { id: true, numero: true, descripcion: true, total: true, moneda: true, estado: true, createdAt: true },
        },
        ordenes: { select: { id: true, numero: true, estado: true, tipoTrabajo: true } },
      },
    });

    const APROBADAS = new Set<string>(['APROBADA', 'CONVERTIDA_OT']);
    return clientes
      .map(({ cotizaciones, ordenes, notas, ...c }) => {
        const enSoles = cotizaciones.filter((q) => q.moneda === 'PEN');
        const suma = (lista: typeof cotizaciones) => lista.reduce((t, q) => t + Number(q.total), 0);
        return {
          ...c,
          // Los que vienen de los documentos de la empresa (Drive) se marcan como cartera histórica
          importado: /importado|fuentes/i.test(notas ?? ''),
          cotizaciones: cotizaciones.length,
          cotizadoSoles: suma(enSoles),
          aprobadoSoles: suma(enSoles.filter((q) => APROBADAS.has(q.estado))),
          cotizadoDolares: suma(cotizaciones.filter((q) => q.moneda === 'USD')),
          ordenes: ordenes.length,
          ordenesActivas: ordenes.filter((o) => o.estado === 'PENDIENTE' || o.estado === 'EN_PROCESO').length,
          ultimas: cotizaciones.slice(0, 6).map((q) => ({ ...q, total: Number(q.total) })),
        };
      })
      .sort((a, b) => b.cotizadoSoles - a.cotizadoSoles);
  }

  async pipeline() {
    const grupos = await this.prisma.cliente.groupBy({
      by: ['etapa'],
      where: { activo: true },
      _count: { _all: true },
    });
    const conteo = Object.fromEntries(Object.values(EtapaComercial).map((e) => [e, 0])) as Record<EtapaComercial, number>;
    for (const g of grupos) conteo[g.etapa] = g._count._all;
    return conteo;
  }

  async cambiarEtapa(id: string, etapa: EtapaComercial) {
    const actual = await this.buscarPorId(id);
    const actualizado = await this.prisma.cliente.update({
      where: { id },
      data: {
        etapa,
        // El primer paso fuera de PROSPECTO marca el primer contacto (métrica de tiempo de respuesta)
        ...(actual.etapa === EtapaComercial.PROSPECTO && etapa !== EtapaComercial.PROSPECTO && !actual.primerContactoAt
          ? { primerContactoAt: new Date() }
          : {}),
      },
      select: CLIENTE_SELECT,
    });
    await this.invalidarCache();
    return actualizado;
  }

  /** RUC 20 para empresas, RUC 10 (opcional) y DNI para personas naturales, con dígito verificador de SUNAT */
  private validarDocumentos(tipo: TipoCliente, ruc?: string | null, dni?: string | null) {
    if (ruc && !rucValido(ruc)) {
      throw new BadRequestException(`El RUC ${ruc} no es válido (dígito verificador incorrecto)`);
    }
    if (tipo === TipoCliente.EMPRESA) {
      if (ruc && !ruc.startsWith('20')) throw new BadRequestException('El RUC de una empresa debe empezar con 20');
      if (dni) throw new BadRequestException('Una empresa se identifica con RUC, no con DNI');
    } else if (ruc && !ruc.startsWith('10')) {
      throw new BadRequestException('El RUC de una persona natural debe empezar con 10');
    }
  }

  private async invalidarCache() {
    await this.cache.eliminarPrefijo('clientes:');
  }
}
