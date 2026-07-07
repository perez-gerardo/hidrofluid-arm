import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '@/modules/prisma/prisma.service';

@Injectable()
export class AutomationsService {
  private readonly logger = new Logger(AutomationsService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private get headers() {
    const secret = this.config.get<string>('AUTOMATION_WEBHOOK_SECRET') || '';
    return {
      'Content-Type': 'application/json',
      'X-Automation-Secret': secret,
    };
  }

  private async sendWebhook(urlKey: string, payload: Record<string, unknown>) {
    const url = this.config.get<string>(urlKey);
    if (!url) {
      this.logger.warn(`No webhook URL configured for key: ${urlKey}`);
      return;
    }

    try {
      this.logger.log(`Sending webhook to ${urlKey} (${url})...`);
      const response = await fetch(url, {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      this.logger.log(`Successfully sent webhook to ${urlKey}`);
    } catch (error) {
      this.logger.error(`Failed to send webhook to ${urlKey}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  obtenerEstado() {
    const clienteCreadoUrl = this.config.get<string>('N8N_WEBHOOK_CLIENTE_CREADO') ?? '';
    const otCompletadaUrl = this.config.get<string>('N8N_WEBHOOK_OT_COMPLETADA') ?? '';
    const secretConfigurado = !!this.config.get<string>('AUTOMATION_WEBHOOK_SECRET');

    const esUrlReal = (url: string) =>
      !!url && url.length > 0 && !url.includes('tu-dominio') && url.startsWith('http');

    return {
      webhookSecretConfigurado: secretConfigurado,
      flujos: [
          {
            id: 'cliente_creado',
            titulo: 'Cliente nuevo → notificación de bienvenida',
            descripcion: 'Cuando se registra un cliente, n8n envía un email y/o WhatsApp de bienvenida con los datos de contacto de Hidrofluid.',
            categoria: 'n8n',
            activo: esUrlReal(clienteCreadoUrl),
            configurado: esUrlReal(clienteCreadoUrl),
            urlConfigurada: esUrlReal(clienteCreadoUrl),
            evento: 'cliente.creado',
          },
          {
            id: 'ot_completada',
            titulo: 'OT completada → notificación al cliente',
            descripcion: 'Al marcar una orden como COMPLETADA, n8n envía un mensaje al cliente con el resumen del trabajo realizado y el técnico que lo atendió.',
            categoria: 'n8n',
            activo: esUrlReal(otCompletadaUrl),
            configurado: esUrlReal(otCompletadaUrl),
            urlConfigurada: esUrlReal(otCompletadaUrl),
            evento: 'ot.completada',
          },
          {
            id: 'meta_publicacion',
            titulo: 'Contenido aprobado → publicar en redes sociales',
            descripcion: 'Al aprobar un contenido en el Banco de Contenido, el sistema lo publica directamente en Facebook e Instagram vía Meta Graph API (sin n8n). La publicación es directa dentro del servicio, no usa eventos.',
            categoria: 'meta',
            activo: true,
            configurado: true,
            urlConfigurada: true,
            evento: 'marketing.aprobar (directo)',
          },
          {
            id: 'cotizacion_a_ot',
            titulo: 'Cotización aprobada → crear OT automáticamente',
            descripcion: 'Al aprobar una cotización, el sistema crea la orden de trabajo y la vincula automáticamente. El técnico se asigna manualmente después.',
            categoria: 'interno',
            activo: true,
            configurado: true,
            urlConfigurada: true,
            evento: 'cotizacion.aprobada',
          },
        ],
    };
  }

  @OnEvent('cliente.creado')
  async handleClienteCreado(cliente: { id: string; nombre: string; tipoCliente: string; ruc?: string | null; contactoPrincipal?: string | null; telefono: string; email?: string | null; direccion?: string | null }) {
    this.logger.log(`Handling event cliente.creado for: ${cliente.nombre}`);
    await this.sendWebhook('N8N_WEBHOOK_CLIENTE_CREADO', {
      evento: 'cliente.creado',
      fecha: new Date().toISOString(),
      cliente: {
        id: cliente.id,
        nombre: cliente.nombre,
        tipoCliente: cliente.tipoCliente,
        ruc: cliente.ruc,
        contactoPrincipal: cliente.contactoPrincipal,
        telefono: cliente.telefono,
        email: cliente.email,
        direccion: cliente.direccion,
      },
    });
  }

  @OnEvent('ot.completada')
  async handleOtCompletada(payload: { otId: string; clienteId: string; tecnicoId: string }) {
    this.logger.log(`Handling event ot.completada for OT: ${payload.otId}`);

    try {
      // Obtener detalles completos de la orden para que n8n tenga todo lo necesario
      const orden = await this.prisma.ordenTrabajo.findUnique({
        where: { id: payload.otId },
        include: {
          cliente: {
            select: {
              nombre: true,
              email: true,
              telefono: true,
              contactoPrincipal: true,
            },
          },
          tecnico: {
            select: {
              nombre: true,
            },
          },
        },
      });

      if (!orden) {
        this.logger.error(`Order ${payload.otId} not found when triggering webhook`);
        return;
      }

      await this.sendWebhook('N8N_WEBHOOK_OT_COMPLETADA', {
        evento: 'ot.completada',
        fecha: new Date().toISOString(),
        orden: {
          id: orden.id,
          numero: orden.numero,
          estado: orden.estado,
          problemaReportado: orden.problemaReportado,
          diagnostico: orden.diagnostico,
          trabajoRealizado: orden.trabajoRealizado,
          observaciones: orden.observaciones,
          cliente: {
            id: payload.clienteId,
            nombre: orden.cliente.nombre,
            email: orden.cliente.email,
            telefono: orden.cliente.telefono,
            contactoPrincipal: orden.cliente.contactoPrincipal,
          },
          tecnico: {
            id: payload.tecnicoId,
            nombre: orden.tecnico?.nombre ?? 'No asignado',
          },
        },
      });
    } catch (error) {
      this.logger.error(`Error processing ot.completada event: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
