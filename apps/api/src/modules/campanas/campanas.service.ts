import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { EstadoCotizacion, Prisma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { MetaCredencialesService } from '@/modules/meta/meta-credenciales.service';
import { MetaGraphService } from '@/modules/meta/meta-graph.service';
import { MetaMarketingService } from '@/modules/meta/meta-marketing.service';
import { CreateCampanaDto, ESTADOS_CAMPANA, RegistrarMetricaDto, UpdateCampanaDto } from './dto/campana.dto';

const DIAS_POR_MES = 30;
const APROBADAS: EstadoCotizacion[] = [EstadoCotizacion.APROBADA, EstadoCotizacion.CONVERTIDA_OT];
const PREFIJO_LOCAL = 'LOCAL-';
const ESTADO_META: Partial<Record<(typeof ESTADOS_CAMPANA)[number], 'ACTIVE' | 'PAUSED' | 'ARCHIVED'>> = {
  ACTIVA: 'ACTIVE',
  PAUSADA: 'PAUSED',
  FINALIZADA: 'ARCHIVED',
};
const OBJETIVO_META: Record<string, string> = {
  MENSAJES: 'OUTCOME_ENGAGEMENT',
  LEADS: 'OUTCOME_LEADS',
  CONVERSIONES: 'OUTCOME_SALES',
  BRANDING: 'OUTCOME_AWARENESS',
};

export interface CampanaResumen {
  id: string;
  nombre: string;
  plataforma: string;
  objetivo: string;
  estado: string;
  presupuesto: number;
  fechaInicio: string | null;
  fechaFin: string | null;
  /** true si la creamos aquí; false si viene sincronizada desde la plataforma */
  local: boolean;
  gastado: number;
  impresiones: number;
  alcance: number;
  clics: number;
  leads: number;
  /** Contactos del CRM que llegaron por esta campaña */
  contactos: number;
  /** Cotizaciones aprobadas de esos contactos este mes (PEN) */
  ingresos: number;
}

export interface MetricaDia {
  fecha: string;
  gastado: number;
  impresiones: number;
  clics: number;
  leads: number;
}

const aNumero = (d: Prisma.Decimal | number | null | undefined) => (d == null ? 0 : Number(d));
const redondear2 = (n: number) => Math.round(n * 100) / 100;
const aFecha = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
const isoDia = (d: Date) => d.toISOString().slice(0, 10);
const esLocal = (externalId: string) => externalId.startsWith(PREFIJO_LOCAL);

function inicioDeMes(ahora = new Date()) {
  return new Date(Date.UTC(ahora.getFullYear(), ahora.getMonth(), 1));
}

@Injectable()
export class CampanasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credenciales: MetaCredencialesService,
    private readonly marketing: MetaMarketingService,
    private readonly graph: MetaGraphService,
  ) {}

  /** Campañas con sus métricas del mes en curso y las ventas del CRM atribuidas a cada una */
  async listar(desde: Date = inicioDeMes()): Promise<CampanaResumen[]> {
    const [campanas, metricas, contactos, ventas] = await Promise.all([
      this.prisma.campana.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.metricaDiaria.groupBy({
        by: ['campanaId'],
        where: { nivel: 'CAMPANA', fecha: { gte: desde } },
        _sum: { gasto: true, impresiones: true, alcance: true, clics: true, leads: true },
      }),
      this.prisma.cliente.groupBy({
        by: ['campanaOrigenId'],
        where: { campanaOrigenId: { not: null } },
        _count: { _all: true },
      }),
      this.prisma.cotizacion.findMany({
        where: { estado: { in: APROBADAS }, moneda: 'PEN', cliente: { campanaOrigenId: { not: null } }, createdAt: { gte: desde } },
        select: { total: true, cliente: { select: { campanaOrigenId: true } } },
      }),
    ]);

    const porMetrica = new Map(metricas.map((m) => [m.campanaId, m._sum]));
    const porContactos = new Map(contactos.map((c) => [c.campanaOrigenId, c._count._all]));
    const ingresos = new Map<string, number>();
    for (const v of ventas) {
      const id = v.cliente.campanaOrigenId as string;
      ingresos.set(id, (ingresos.get(id) ?? 0) + aNumero(v.total));
    }

    return campanas.map((c) => {
      const m = porMetrica.get(c.id);
      return {
        id: c.id,
        nombre: c.nombre,
        plataforma: c.plataforma,
        objetivo: c.objetivo ?? 'MENSAJES',
        estado: c.estado,
        presupuesto: redondear2(aNumero(c.presupuestoDiario) * DIAS_POR_MES),
        fechaInicio: c.inicio ? isoDia(c.inicio) : null,
        fechaFin: c.fin ? isoDia(c.fin) : null,
        local: esLocal(c.externalId),
        gastado: redondear2(aNumero(m?.gasto)),
        impresiones: m?.impresiones ?? 0,
        alcance: m?.alcance ?? 0,
        clics: m?.clics ?? 0,
        leads: m?.leads ?? 0,
        contactos: porContactos.get(c.id) ?? 0,
        ingresos: redondear2(ingresos.get(c.id) ?? 0),
      };
    });
  }

  /** Igual que listar(), pero sobre los últimos N días (pantalla Meta Ads) */
  rendimiento(dias = 30): Promise<CampanaResumen[]> {
    const hoy = aFecha(isoDia(new Date()));
    return this.listar(new Date(hoy.getTime() - (dias - 1) * 86_400_000));
  }

  async crear(dto: CreateCampanaDto) {
    this.validarFechas(dto.inicio, dto.fin);
    const creada = await this.prisma.campana.create({
      data: {
        plataforma: dto.plataforma ?? 'META',
        externalId: `${PREFIJO_LOCAL}${randomUUID()}`,
        nombre: dto.nombre.trim(),
        objetivo: dto.objetivo,
        estado: 'BORRADOR',
        presupuestoDiario: redondear2(dto.presupuestoMensual / DIAS_POR_MES),
        inicio: aFecha(dto.inicio),
        fin: dto.fin ? aFecha(dto.fin) : null,
      },
    });
    return this.obtenerResumen(creada.id);
  }

  async actualizar(id: string, dto: UpdateCampanaDto) {
    const actual = await this.buscar(id);
    this.validarFechas(
      dto.inicio ?? (actual.inicio ? isoDia(actual.inicio) : undefined),
      dto.fin ?? (actual.fin ? isoDia(actual.fin) : undefined),
    );
    if (!esLocal(actual.externalId) && (dto.plataforma || dto.objetivo)) {
      throw new BadRequestException('Esta campaña viene de la plataforma; su objetivo se cambia allá y se sincroniza.');
    }
    // Invertir desde el sistema: en una campaña de Meta el presupuesto se cambia primero allá y solo si Meta lo acepta se guarda aquí
    if (!esLocal(actual.externalId) && dto.presupuestoMensual != null) {
      if (actual.plataforma !== 'META') throw new BadRequestException('Solo se puede cambiar desde aquí el presupuesto de campañas de Meta.');
      const a = await this.credenciales.ajustes();
      if (!a.tokenApi) throw new BadRequestException('Conecta Meta en Configuración para cambiar el presupuesto de esta campaña.');
      await this.marketing.cambiarPresupuesto(actual.externalId, a.tokenApi, Math.round((dto.presupuestoMensual / DIAS_POR_MES) * 100));
    }
    if (dto.estado !== undefined && dto.estado !== actual.estado) await this.cambiarEstado(id, dto.estado);
    await this.prisma.campana.update({
      where: { id },
      data: {
        ...(dto.nombre !== undefined && { nombre: dto.nombre.trim() }),
        ...(dto.plataforma !== undefined && { plataforma: dto.plataforma }),
        ...(dto.objetivo !== undefined && { objetivo: dto.objetivo }),
        ...(dto.presupuestoMensual !== undefined && { presupuestoDiario: redondear2(dto.presupuestoMensual / DIAS_POR_MES) }),
        ...(dto.inicio !== undefined && { inicio: aFecha(dto.inicio) }),
        ...(dto.fin !== undefined && { fin: aFecha(dto.fin) }),
      },
    });
    return this.obtenerResumen(id);
  }

  /**
   * Cambia el estado. En una campaña de Meta primero se pausa/activa allá y solo si Meta acepta se
   * guarda aquí, para que el sistema nunca diga "pausada" mientras sigue gastando.
   */
  async cambiarEstado(id: string, estado: (typeof ESTADOS_CAMPANA)[number]) {
    const c = await this.buscar(id);
    if (!esLocal(c.externalId) && c.plataforma === 'META') {
      const destino = ESTADO_META[estado];
      if (!destino) throw new BadRequestException('Una campaña de Meta solo puede estar activa, pausada o finalizada.');
      const a = await this.credenciales.ajustes();
      if (!a.tokenApi) throw new BadRequestException('Conecta Meta en Configuración para cambiar el estado de esta campaña.');
      await this.marketing.cambiarEstado(c.externalId, a.tokenApi, destino);
    }
    await this.prisma.campana.update({ where: { id }, data: { estado } });
    return this.obtenerResumen(id);
  }

  /** Crea en Meta una campaña local (queda pausada allá) y desde entonces se sincroniza con ella */
  async publicarEnMeta(id: string) {
    const c = await this.buscar(id);
    if (!esLocal(c.externalId)) throw new ConflictException('Esta campaña ya está en Meta.');
    if (c.plataforma !== 'META') throw new BadRequestException('Solo se pueden publicar campañas de Meta.');
    const a = await this.credenciales.ajustes();
    if (!a.adAccountId || !a.tokenApi) {
      throw new BadRequestException('Conecta Meta en Configuración (cuenta publicitaria y token) para publicar campañas.');
    }
    const cuenta = await this.graph.verificarCuentaPublicitaria(a.adAccountId, a.tokenApi);
    if (cuenta.moneda !== c.moneda) {
      throw new BadRequestException(`La cuenta publicitaria cobra en ${cuenta.moneda} y la campaña está en ${c.moneda}.`);
    }
    const externalId = await this.marketing.crearCampana(a.adAccountId, a.tokenApi, {
      nombre: c.nombre,
      objetivo: OBJETIVO_META[c.objetivo ?? 'MENSAJES'] ?? 'OUTCOME_ENGAGEMENT',
      presupuestoDiarioCentimos: Math.round(aNumero(c.presupuestoDiario) * 100),
    });
    // Las métricas ya cargadas a mano pasan a colgar del id real de Meta
    await this.prisma.$transaction([
      this.prisma.metricaDiaria.updateMany({ where: { campanaId: id }, data: { entidadId: externalId } }),
      this.prisma.campana.update({ where: { id }, data: { externalId, estado: 'PAUSADA', sincronizadaAt: new Date() } }),
    ]);
    return this.obtenerResumen(id);
  }

  /** Solo se borran campañas locales sin métricas ni contactos; el resto se finaliza */
  async eliminar(id: string) {
    const c = await this.buscar(id);
    if (!esLocal(c.externalId)) {
      throw new ConflictException('Una campaña sincronizada no se borra; márcala como finalizada.');
    }
    const [metricas, contactos] = await Promise.all([
      this.prisma.metricaDiaria.count({ where: { campanaId: id } }),
      this.prisma.cliente.count({ where: { campanaOrigenId: id } }),
    ]);
    if (metricas > 0 || contactos > 0) {
      throw new ConflictException('La campaña ya tiene métricas o contactos; márcala como finalizada para conservar el historial.');
    }
    await this.prisma.campana.delete({ where: { id } });
    return { id };
  }

  /** Carga o corrige las métricas de un día (una fila por campaña y día) */
  async registrarMetrica(id: string, dto: RegistrarMetricaDto) {
    const c = await this.buscar(id);
    const fecha = aFecha(dto.fecha);
    if (fecha.getTime() > Date.now() + 86_400_000) throw new BadRequestException('No se pueden cargar métricas de fechas futuras.');
    if (dto.clics > dto.impresiones) throw new BadRequestException('Los clics no pueden superar las impresiones.');
    if (dto.alcance > dto.impresiones) throw new BadRequestException('El alcance no puede superar las impresiones.');
    const datos = {
      gasto: dto.gasto,
      impresiones: dto.impresiones,
      alcance: dto.alcance,
      clics: dto.clics,
      leads: dto.leads,
      conversaciones: dto.conversaciones ?? 0,
    };
    await this.prisma.metricaDiaria.upsert({
      where: { entidadId_fecha: { entidadId: c.externalId, fecha } },
      create: { campanaId: id, nivel: 'CAMPANA', entidadId: c.externalId, fecha, ...datos },
      update: datos,
    });
    return this.obtenerResumen(id);
  }

  /** Serie diaria de una campaña, con los días sin datos en cero */
  async serie(id: string, dias = 14): Promise<MetricaDia[]> {
    await this.buscar(id);
    return this.rellenar(await this.filas({ campanaId: id, nivel: 'CAMPANA' }, dias), dias);
  }

  /** Serie diaria sumando todas las campañas */
  async serieGlobal(dias = 30): Promise<MetricaDia[]> {
    return this.rellenar(await this.filas({ nivel: 'CAMPANA' }, dias), dias);
  }

  private async filas(where: Prisma.MetricaDiariaWhereInput, dias: number) {
    const hoy = aFecha(isoDia(new Date()));
    const desde = new Date(hoy.getTime() - (dias - 1) * 86_400_000);
    return this.prisma.metricaDiaria.groupBy({
      by: ['fecha'],
      where: { ...where, fecha: { gte: desde } },
      _sum: { gasto: true, impresiones: true, clics: true, leads: true },
    });
  }

  private rellenar(filas: Awaited<ReturnType<CampanasService['filas']>>, dias: number): MetricaDia[] {
    const mapa = new Map(filas.map((f) => [isoDia(f.fecha), f._sum]));
    const hoy = aFecha(isoDia(new Date()));
    return Array.from({ length: dias }, (_, i) => {
      const dia = isoDia(new Date(hoy.getTime() - (dias - 1 - i) * 86_400_000));
      const s = mapa.get(dia);
      return {
        fecha: dia,
        gastado: redondear2(aNumero(s?.gasto)),
        impresiones: s?.impresiones ?? 0,
        clics: s?.clics ?? 0,
        leads: s?.leads ?? 0,
      };
    });
  }

  private async buscar(id: string) {
    const c = await this.prisma.campana.findUnique({ where: { id } });
    if (!c) throw new NotFoundException('Campaña no encontrada');
    return c;
  }

  private async obtenerResumen(id: string) {
    const todas = await this.listar();
    return todas.find((c) => c.id === id) as CampanaResumen;
  }

  private validarFechas(inicio?: string, fin?: string) {
    if (inicio && fin && aFecha(fin).getTime() < aFecha(inicio).getTime()) {
      throw new BadRequestException('La fecha de fin no puede ser anterior a la de inicio.');
    }
  }
}
