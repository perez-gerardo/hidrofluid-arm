import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { MetaGraphService } from './meta-graph.service';

export interface CampanaMeta {
  id: string;
  name: string;
  objective?: string;
  status: string;
  effective_status?: string;
  /** En la unidad menor de la moneda de la cuenta (céntimos), como texto */
  daily_budget?: string;
  start_time?: string;
  stop_time?: string;
}

export interface InsightDiario {
  campanaId: string;
  /** AAAA-MM-DD */
  fecha: string;
  gasto: number;
  impresiones: number;
  alcance: number;
  clics: number;
  leads: number;
  conversaciones: number;
}

interface FilaInsight {
  campaign_id: string;
  date_start: string;
  spend?: string;
  impressions?: string;
  reach?: string;
  clicks?: string;
  actions?: { action_type: string; value: string }[];
}

export interface LeadMeta {
  id: string;
  created_time?: string;
  campaign_id?: string;
  ad_id?: string;
  form_id?: string;
  field_data?: { name: string; values: string[] }[];
}

export interface EventoConversion {
  eventoId: string;
  /** Segundos desde epoch */
  fecha: number;
  valor: number;
  moneda: string;
  email?: string | null;
  telefono?: string | null;
}

/** Tipos de acción con los que Meta reporta un lead y una conversación iniciada */
const ACCIONES_LEAD = ['lead', 'onsite_conversion.lead_grouped', 'offsite_conversion.fb_pixel_lead'];
const ACCIONES_CONVERSACION = ['onsite_conversion.messaging_conversation_started_7d'];

const sha256 = (texto: string) => createHash('sha256').update(texto).digest('hex');

/** Acciones de la Marketing API que el sistema necesita (campañas, métricas, leads y ventas) */
@Injectable()
export class MetaMarketingService {
  constructor(private readonly graph: MetaGraphService) {}

  listarCampanas(adAccountId: string, token: string): Promise<CampanaMeta[]> {
    return this.graph.listarTodo<CampanaMeta>(`${adAccountId}/campaigns`, token, {
      fields: 'id,name,objective,status,effective_status,daily_budget,start_time,stop_time',
      limit: 100,
    });
  }

  /** Métricas por día y campaña entre dos fechas (AAAA-MM-DD, inclusive) */
  async insightsDiarios(adAccountId: string, token: string, desde: string, hasta: string): Promise<InsightDiario[]> {
    const filas = await this.graph.listarTodo<FilaInsight>(`${adAccountId}/insights`, token, {
      level: 'campaign',
      time_increment: 1,
      fields: 'campaign_id,spend,impressions,reach,clicks,actions',
      time_range: JSON.stringify({ since: desde, until: hasta }),
      limit: 500,
    });
    return filas.map((f) => ({
      campanaId: f.campaign_id,
      fecha: f.date_start,
      gasto: Number(f.spend ?? 0),
      impresiones: Number(f.impressions ?? 0),
      alcance: Number(f.reach ?? 0),
      clics: Number(f.clicks ?? 0),
      leads: this.sumarAcciones(f.actions, ACCIONES_LEAD),
      conversaciones: this.sumarAcciones(f.actions, ACCIONES_CONVERSACION),
    }));
  }

  /** Pausa, reactiva o archiva una campaña en Meta */
  async cambiarEstado(campanaId: string, token: string, estado: 'ACTIVE' | 'PAUSED' | 'ARCHIVED'): Promise<void> {
    await this.graph.solicitar('POST', campanaId, token, { status: estado });
  }

  /** Cambia el presupuesto diario de una campaña (presupuesto a nivel de campaña, en céntimos de la moneda de la cuenta) */
  async cambiarPresupuesto(campanaId: string, token: string, presupuestoDiarioCentimos: number): Promise<void> {
    await this.graph.solicitar('POST', campanaId, token, { daily_budget: presupuestoDiarioCentimos });
  }

  /**
   * Crea la campaña en Meta, siempre PAUSADA: los anuncios (imágenes, textos, públicos) se arman en el
   * Administrador de anuncios y ahí se activa. Devuelve el id que le asignó Meta.
   */
  async crearCampana(adAccountId: string, token: string, d: { nombre: string; objetivo: string; presupuestoDiarioCentimos: number }): Promise<string> {
    const r = await this.graph.solicitar<{ id: string }>('POST', `${adAccountId}/campaigns`, token, {
      name: d.nombre,
      objective: d.objetivo,
      status: 'PAUSED',
      special_ad_categories: '[]',
      daily_budget: d.presupuestoDiarioCentimos,
      bid_strategy: 'LOWEST_COST_WITHOUT_CAP',
    });
    return r.id;
  }

  /** Datos completos de un lead de formulario instantáneo (el webhook solo trae su id) */
  obtenerLead(leadgenId: string, token: string): Promise<LeadMeta> {
    return this.graph.solicitar<LeadMeta>('GET', leadgenId, token, { fields: 'id,created_time,campaign_id,ad_id,form_id,field_data' });
  }

  /**
   * Conversions API: avisa a Meta de una venta cerrada para que optimice los anuncios.
   * Correo y teléfono se envían con hash SHA-256, como exige Meta.
   */
  async enviarCompra(datasetId: string, token: string, e: EventoConversion): Promise<void> {
    const usuario: Record<string, string[]> = {};
    if (e.email) usuario.em = [sha256(e.email.trim().toLowerCase())];
    if (e.telefono) usuario.ph = [sha256(e.telefono.replace(/\D/g, ''))];
    await this.graph.solicitar('POST', `${datasetId}/events`, token, {}, {
      data: [
        {
          event_name: 'Purchase',
          event_time: e.fecha,
          event_id: e.eventoId,
          action_source: 'system_generated',
          user_data: usuario,
          custom_data: { currency: e.moneda, value: e.valor },
        },
      ],
    });
  }

  private sumarAcciones(acciones: FilaInsight['actions'], tipos: string[]): number {
    // Meta puede repetir el mismo lead bajo varios tipos de acción: se toma el mayor, no la suma
    const valores = (acciones ?? []).filter((a) => tipos.includes(a.action_type)).map((a) => Number(a.value) || 0);
    return valores.length ? Math.max(...valores) : 0;
  }
}
