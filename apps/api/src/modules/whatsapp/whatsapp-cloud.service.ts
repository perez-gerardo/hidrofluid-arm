import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { MetaCredencialesService } from '@/modules/meta/meta-credenciales.service';
import { MetaGraphService } from '@/modules/meta/meta-graph.service';

/** Cliente de la WhatsApp Cloud API: envío de texto y de plantillas aprobadas */
@Injectable()
export class WhatsappCloudService {
  constructor(
    private readonly credenciales: MetaCredencialesService,
    private readonly graph: MetaGraphService,
  ) {}

  /** ¿Hay número y token? Si no, la bandeja funciona en modo registro (enlace wa.me) */
  async configurado(): Promise<boolean> {
    const a = await this.credenciales.ajustes();
    return Boolean(a.phoneNumberId && a.tokenApi);
  }

  /** Texto libre: WhatsApp solo lo entrega si el cliente escribió en las últimas 24 h */
  async enviarTexto(para: string, texto: string): Promise<string> {
    return this.enviar(para, { type: 'text', text: { body: texto, preview_url: false } });
  }

  /** Plantilla aprobada por Meta: única forma de iniciar o retomar una conversación fuera de las 24 h */
  async enviarPlantilla(para: string, nombre: string, idioma: string, variables: string[]): Promise<string> {
    return this.enviar(para, {
      type: 'template',
      template: {
        name: nombre,
        language: { code: idioma },
        ...(variables.length > 0 && {
          components: [{ type: 'body', parameters: variables.map((texto) => ({ type: 'text', text: texto })) }],
        }),
      },
    });
  }

  /** Sube un archivo a WhatsApp y devuelve su id para enviarlo como documento o imagen */
  async subirArchivo(buffer: Buffer, mime: string, nombre: string): Promise<string> {
    const a = await this.credenciales.ajustes();
    if (!a.phoneNumberId || !a.tokenApi) throw new ServiceUnavailableException('WhatsApp Cloud API no está conectada: falta el número y el token en Configuración.');
    const r = await this.graph.subirArchivo<{ id?: string }>(`${a.phoneNumberId}/media`, a.tokenApi, { messaging_product: 'whatsapp', type: mime }, { buffer, mime, nombre });
    if (!r.id) throw new ServiceUnavailableException('WhatsApp no confirmó la subida del archivo.');
    return r.id;
  }

  async enviarDocumento(para: string, mediaId: string, nombre: string, texto?: string): Promise<string> {
    return this.enviar(para, { type: 'document', document: { id: mediaId, filename: nombre, ...(texto && { caption: texto }) } });
  }

  async enviarImagen(para: string, mediaId: string, texto?: string): Promise<string> {
    return this.enviar(para, { type: 'image', image: { id: mediaId, ...(texto && { caption: texto }) } });
  }

  /** Lista las plantillas de la cuenta (nombre, idioma, estado) para elegirlas en pantalla */
  async plantillas(): Promise<{ nombre: string; idioma: string; estado: string; cuerpo: string }[]> {
    const a = await this.credenciales.ajustes();
    if (!a.wabaId || !a.tokenApi) throw new ServiceUnavailableException('Falta el ID de la cuenta de WhatsApp Business (WABA) en Configuración.');
    const filas = await this.graph.listarTodo<{ name: string; language: string; status: string; components?: { type: string; text?: string }[] }>(
      `${a.wabaId}/message_templates`,
      a.tokenApi,
      { fields: 'name,language,status,components', limit: 100 },
    );
    return filas.map((f) => ({
      nombre: f.name,
      idioma: f.language,
      estado: f.status,
      cuerpo: f.components?.find((c) => c.type === 'BODY')?.text ?? '',
    }));
  }

  private async enviar(para: string, contenido: Record<string, unknown>): Promise<string> {
    const a = await this.credenciales.ajustes();
    if (!a.phoneNumberId || !a.tokenApi) {
      throw new ServiceUnavailableException('WhatsApp Cloud API no está conectada: falta el número y el token en Configuración.');
    }
    const r = await this.graph.solicitar<{ messages?: { id: string }[] }>('POST', `${a.phoneNumberId}/messages`, a.tokenApi, {}, {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      // Un número de teléfono va en `to`; el identificador de usuario de WhatsApp (nombre de usuario, sin número) en `recipient`
      ...(/^\d{8,15}$/.test(para) ? { to: para } : { recipient: para }),
      ...contenido,
    });
    const id = r.messages?.[0]?.id;
    if (!id) throw new ServiceUnavailableException('WhatsApp no confirmó el envío del mensaje.');
    return id;
  }
}
