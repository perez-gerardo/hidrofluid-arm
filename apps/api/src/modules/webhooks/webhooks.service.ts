import { Injectable, Logger } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { EtapaComercial, OrigenContacto, TipoCliente } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { MetaCredencialesService } from '@/modules/meta/meta-credenciales.service';
import { MetaGraphService } from '@/modules/meta/meta-graph.service';
import { MetaMarketingService } from '@/modules/meta/meta-marketing.service';
import { TiempoRealService } from '@/modules/tiempo-real/tiempo-real.service';
import { WhatsappService, celularPeruano } from '@/modules/whatsapp/whatsapp.service';

interface CambioWebhook {
  field: string;
  value: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export interface PayloadWebhook {
  object?: string;
  entry?: { id?: string; changes?: CambioWebhook[] }[];
}

/** Estados de entrega de WhatsApp que se guardan en el mensaje */
const ESTADOS_ENTREGA = new Set(['sent', 'delivered', 'read', 'failed']);

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);
  /** Leads que se están guardando ahora: una entrega duplicada simultánea no los crea dos veces */
  private readonly leadsEnCurso = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly credenciales: MetaCredencialesService,
    private readonly graph: MetaGraphService,
    private readonly marketing: MetaMarketingService,
    private readonly whatsapp: WhatsappService,
    private readonly tiempoReal: TiempoRealService,
  ) {}

  /** Handshake de suscripción: Meta manda el token que pusimos; si coincide, devolvemos su `challenge` */
  async verificarSuscripcion(modo?: string, token?: string, challenge?: string): Promise<string | null> {
    if (modo !== 'subscribe' || !token || !challenge) return null;
    const esperado = (await this.credenciales.ajustes()).webhookVerifyToken;
    return this.iguales(token, esperado) ? challenge : null;
  }

  /** Meta firma cada entrega con HMAC-SHA256 del cuerpo exacto usando el secreto de la app */
  async firmaValida(cuerpoCrudo: Buffer | undefined, cabecera?: string): Promise<boolean> {
    const { appSecret } = await this.credenciales.ajustes();
    if (!appSecret || !cuerpoCrudo || !cabecera?.startsWith('sha256=')) return false;
    const esperada = createHmac('sha256', appSecret).update(cuerpoCrudo).digest('hex');
    return this.iguales(cabecera.slice('sha256='.length), esperada);
  }

  /** Procesa una entrega ya autenticada. Un fallo en un evento no impide procesar los demás. */
  async procesar(payload: PayloadWebhook): Promise<void> {
    const cambios = (payload.entry ?? []).flatMap((e) => e.changes ?? []);
    const tocados = new Set<'whatsapp' | 'clientes' | 'dashboard' | 'campanas'>();

    for (const cambio of cambios) {
      try {
        if (payload.object === 'page' && cambio.field === 'leadgen') {
          if (await this.procesarLead(String(cambio.value.leadgen_id))) ['clientes', 'dashboard'].forEach((r) => tocados.add(r as 'clientes'));
        } else if (payload.object === 'whatsapp_business_account' && cambio.field === 'messages') {
          if (await this.procesarMensajesWhatsApp(cambio.value)) ['whatsapp', 'clientes', 'dashboard'].forEach((r) => tocados.add(r as 'whatsapp'));
        }
      } catch (error) {
        this.logger.error(`Evento ${payload.object}/${cambio.field} no procesado: ${error instanceof Error ? error.message : error}`);
      }
    }
    if (tocados.size > 0) await this.tiempoReal.publicar([...tocados]);
  }

  // ─── Leads de formularios instantáneos ──────────────────────────────────

  /** Devuelve true si se creó o actualizó un contacto */
  async procesarLead(leadgenId: string): Promise<boolean> {
    if (this.leadsEnCurso.has(leadgenId)) return false;
    this.leadsEnCurso.add(leadgenId);
    try {
      return await this.guardarLead(leadgenId);
    } finally {
      this.leadsEnCurso.delete(leadgenId);
    }
  }

  private async guardarLead(leadgenId: string): Promise<boolean> {
    const { tokenApi } = await this.credenciales.ajustes();
    if (!tokenApi) {
      this.logger.warn(`Llegó el lead ${leadgenId} pero no hay token de Meta para leerlo`);
      return false;
    }
    const marcador = `leadgen:${leadgenId}`;
    if (await this.prisma.cliente.findFirst({ where: { notas: { contains: marcador } }, select: { id: true } })) return false;

    const lead = await this.marketing.obtenerLead(leadgenId, tokenApi);
    const campos: Record<string, string> = {};
    for (const f of lead.field_data ?? []) campos[f.name.toLowerCase()] = (f.values?.[0] ?? '').trim();

    const persona = campos.full_name || [campos.first_name, campos.last_name].filter(Boolean).join(' ') || campos.nombre || '';
    const empresa = campos.company_name || campos.empresa || '';
    const email = campos.email || null;
    const celular = celularPeruano(campos.phone_number || campos.telefono || campos.celular || '');
    const campana = lead.campaign_id ? await this.prisma.campana.findFirst({ where: { externalId: lead.campaign_id }, select: { id: true } }) : null;

    const existente = await this.prisma.cliente.findFirst({
      where: { OR: [...(celular ? [{ telefono: celular }] : []), ...(email ? [{ email }] : [])] },
    });
    if (existente) {
      await this.prisma.cliente.update({
        where: { id: existente.id },
        data: {
          campanaOrigenId: existente.campanaOrigenId ?? campana?.id ?? null,
          notas: [existente.notas, `Volvió a dejar sus datos en un formulario de Meta (${marcador})`].filter(Boolean).join('\n'),
        },
      });
      return true;
    }

    await this.prisma.cliente.create({
      data: {
        tipoCliente: empresa ? TipoCliente.EMPRESA : TipoCliente.PERSONA_NATURAL,
        nombre: empresa || persona || (celular ? `Lead ${celular}` : 'Lead de Meta'),
        contactoPrincipal: empresa && persona ? persona : null,
        telefono: celular,
        whatsapp: celular ? `51${celular}` : null,
        email,
        origen: OrigenContacto.META_LEAD,
        etapa: EtapaComercial.LEAD,
        campanaOrigenId: campana?.id ?? null,
        notas: `Formulario de Meta${lead.form_id ? ` ${lead.form_id}` : ''} (${marcador})`,
      },
    });
    return true;
  }

  // ─── WhatsApp Cloud API ─────────────────────────────────────────────────

  /** Devuelve true si cambió algo (mensajes nuevos o estados de entrega) */
  private async procesarMensajesWhatsApp(valor: Record<string, any>): Promise<boolean> { // eslint-disable-line @typescript-eslint/no-explicit-any
    const { phoneNumberId } = await this.credenciales.ajustes();
    // Una misma app puede recibir eventos de varios números: solo se atiende el configurado
    if (phoneNumberId && valor.metadata?.phone_number_id && String(valor.metadata.phone_number_id) !== phoneNumberId) return false;

    let cambio = false;
    // Quien usa nombre de usuario puede no compartir su número: el contacto trae `user_id` en vez de `wa_id`
    const nombres = new Map<string, string>(
      (valor.contacts ?? []).flatMap((c: any) => [c.wa_id, c.user_id].filter(Boolean).map((id: string) => [String(id), c.profile?.name ?? ''] as [string, string])), // eslint-disable-line @typescript-eslint/no-explicit-any
    );

    for (const m of valor.messages ?? []) {
      const referral = m.referral as { headline?: string; source_id?: string } | undefined;
      const origen = m.from ?? m.from_user_id ?? m.user_id;
      if (!origen) {
        // Sin identificador no se puede crear ni buscar al contacto: se avisa en el registro y se ignora
        this.logger.warn(`Mensaje de WhatsApp sin remitente reconocible (campos: ${Object.keys(m).join(', ')})`);
        continue;
      }
      const r = await this.whatsapp.recibirMensaje({
        waId: String(origen),
        nombrePerfil: nombres.get(String(origen)),
        waMessageId: String(m.id),
        tipo: String(m.type ?? 'text'),
        contenido: this.contenidoDe(m),
        fecha: new Date(Number(m.timestamp) * 1000 || Date.now()),
        anuncio: referral ? { titulo: referral.headline, campanaOrigenId: await this.campanaDeAnuncio(referral.source_id) } : undefined,
      });
      cambio = cambio || r.guardado;
    }
    for (const s of valor.statuses ?? []) {
      if (ESTADOS_ENTREGA.has(s.status)) {
        await this.whatsapp.actualizarEstadoMensaje(String(s.id), String(s.status));
        cambio = true;
      }
    }
    return cambio;
  }

  private contenidoDe(m: Record<string, any>): string { // eslint-disable-line @typescript-eslint/no-explicit-any
    switch (m.type) {
      case 'text':
        return String(m.text?.body ?? '');
      case 'button':
        return String(m.button?.text ?? '[botón]');
      case 'interactive':
        return String(m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? '[respuesta]');
      case 'image':
        return m.image?.caption ? `[Imagen] ${m.image.caption}` : '[Imagen]';
      case 'document':
        return `[Documento] ${m.document?.filename ?? ''}`.trim();
      case 'audio':
        return '[Nota de voz]';
      case 'video':
        return '[Video]';
      case 'location':
        return '[Ubicación]';
      default:
        return `[${m.type ?? 'mensaje'}]`;
    }
  }

  /** Anuncio "click to WhatsApp" → campaña del sistema (consulta a Meta a qué campaña pertenece el anuncio) */
  private async campanaDeAnuncio(adId?: string): Promise<string | null> {
    if (!adId) return null;
    try {
      const { tokenApi } = await this.credenciales.ajustes();
      if (!tokenApi) return null;
      const anuncio = await this.graph.solicitar<{ campaign_id?: string }>('GET', adId, tokenApi, { fields: 'campaign_id' });
      if (!anuncio.campaign_id) return null;
      const campana = await this.prisma.campana.findFirst({ where: { externalId: anuncio.campaign_id }, select: { id: true } });
      return campana?.id ?? null;
    } catch {
      return null;
    }
  }

  private iguales(a: string, b: string): boolean {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && timingSafeEqual(x, y);
  }
}
