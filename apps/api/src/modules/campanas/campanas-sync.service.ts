import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { MetaCredencialesService } from '@/modules/meta/meta-credenciales.service';
import { CampanaMeta, MetaMarketingService } from '@/modules/meta/meta-marketing.service';

const DIAS_PRIMERA_SINCRONIZACION = 30;
const DIAS_SINCRONIZACION = 7;
const MINUTOS_ENTRE_SINCRONIZACIONES = 60;
const DIA_MS = 86_400_000;

/** Estado de Meta → estado que usa el sistema */
export function estadoDesdeMeta(estado: string): string {
  switch (estado) {
    case 'ACTIVE':
      return 'ACTIVA';
    case 'PAUSED':
    case 'CAMPAIGN_PAUSED':
      return 'PAUSADA';
    case 'ARCHIVED':
    case 'DELETED':
      return 'FINALIZADA';
    default:
      return 'PAUSADA';
  }
}

/** Objetivo de Meta (ODAX) → objetivo que usa el sistema */
export function objetivoDesdeMeta(objetivo?: string): string {
  switch (objetivo) {
    case 'OUTCOME_LEADS':
      return 'LEADS';
    case 'OUTCOME_SALES':
      return 'CONVERSIONES';
    case 'OUTCOME_AWARENESS':
    case 'OUTCOME_TRAFFIC':
      return 'BRANDING';
    default:
      return 'MENSAJES';
  }
}

export interface ResultadoSincronizacion {
  campanas: number;
  metricas: number;
  desde: string;
  hasta: string;
}

const isoDia = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Trae de Meta las campañas y sus métricas diarias y las guarda en la BD. Con el token puesto basta
 * llamar a sincronizar(); sin él lanza un mensaje claro y no toca nada.
 */
@Injectable()
export class CampanasSyncService {
  private readonly logger = new Logger(CampanasSyncService.name);
  private enCurso: Promise<ResultadoSincronizacion> | null = null;
  private ultimoIntento = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly credenciales: MetaCredencialesService,
    private readonly marketing: MetaMarketingService,
  ) {}

  /** Una sola sincronización a la vez: dos clics seguidos reutilizan la que ya está corriendo */
  sincronizar(): Promise<ResultadoSincronizacion> {
    if (!this.enCurso) {
      this.enCurso = this.ejecutar().finally(() => {
        this.enCurso = null;
      });
    }
    return this.enCurso;
  }

  /**
   * Render gratis se duerme y no hay cron: al abrir Campañas se sincroniza en segundo plano si la última
   * vez fue hace más de una hora. Nunca lanza.
   */
  async sincronizarSiHaceFalta(): Promise<void> {
    if (Date.now() - this.ultimoIntento < MINUTOS_ENTRE_SINCRONIZACIONES * 60_000) return;
    this.ultimoIntento = Date.now();
    try {
      const a = await this.credenciales.ajustes();
      if (!a.adAccountId || !a.tokenApi) return;
      await this.sincronizar();
    } catch (error) {
      this.logger.warn(`Sincronización automática con Meta fallida: ${error instanceof Error ? error.message : error}`);
    }
  }

  private async ejecutar(): Promise<ResultadoSincronizacion> {
    const a = await this.credenciales.ajustes();
    if (!a.adAccountId || !a.tokenApi) {
      throw new BadRequestException(
        'Meta aún no está conectado para anuncios: falta el ID de la cuenta publicitaria o el token en Configuración.',
      );
    }

    const ya = await this.prisma.campana.findFirst({ where: { plataforma: 'META', sincronizadaAt: { not: null } }, select: { id: true } });
    const hoy = new Date();
    const hasta = isoDia(hoy);
    const desde = isoDia(new Date(hoy.getTime() - (ya ? DIAS_SINCRONIZACION : DIAS_PRIMERA_SINCRONIZACION) * DIA_MS));

    const [campanasMeta, insights] = await Promise.all([
      this.marketing.listarCampanas(a.adAccountId, a.tokenApi),
      this.marketing.insightsDiarios(a.adAccountId, a.tokenApi, desde, hasta),
    ]);

    const ahora = new Date();
    const idPorExterno = new Map<string, string>();
    for (const c of campanasMeta) {
      const guardada = await this.guardarCampana(c, ahora);
      idPorExterno.set(c.id, guardada);
    }

    let metricas = 0;
    for (const i of insights) {
      const campanaId = idPorExterno.get(i.campanaId);
      if (!campanaId) continue;
      const fecha = new Date(`${i.fecha}T00:00:00.000Z`);
      const datos = {
        gasto: i.gasto,
        impresiones: i.impresiones,
        alcance: i.alcance,
        clics: i.clics,
        leads: i.leads,
        conversaciones: i.conversaciones,
      };
      await this.prisma.metricaDiaria.upsert({
        where: { entidadId_fecha: { entidadId: i.campanaId, fecha } },
        create: { campanaId, nivel: 'CAMPANA', entidadId: i.campanaId, fecha, ...datos },
        update: datos,
      });
      metricas += 1;
    }
    return { campanas: campanasMeta.length, metricas, desde, hasta };
  }

  private async guardarCampana(c: CampanaMeta, ahora: Date): Promise<string> {
    const estadoMeta = c.effective_status ?? c.status;
    const datos = {
      nombre: c.name,
      objetivo: objetivoDesdeMeta(c.objective),
      estado: estadoDesdeMeta(estadoMeta),
      // Meta entrega el presupuesto diario en céntimos y como texto; sin él (presupuesto en los conjuntos) se conserva el anterior
      ...(c.daily_budget && { presupuestoDiario: new Prisma.Decimal(c.daily_budget).div(100) }),
      // Meta devuelve una fecha en blanco (1969/1970) cuando la campaña aún no tiene inicio programado
      inicio: c.start_time && new Date(c.start_time).getFullYear() > 2000 ? new Date(c.start_time) : null,
      fin: c.stop_time ? new Date(c.stop_time) : null,
      sincronizadaAt: ahora,
    };
    const fila = await this.prisma.campana.upsert({
      where: { plataforma_externalId: { plataforma: 'META', externalId: c.id } },
      create: { plataforma: 'META', externalId: c.id, ...datos },
      update: datos,
    });
    return fila.id;
  }
}
