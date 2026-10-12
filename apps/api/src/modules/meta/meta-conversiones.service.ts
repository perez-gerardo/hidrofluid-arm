import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { MetaCredencialesService } from './meta-credenciales.service';
import { MetaMarketingService } from './meta-marketing.service';

/**
 * Conversions API: cuando se aprueba una cotización de un contacto que llegó por un anuncio, se le
 * avisa a Meta de la venta. Sin credenciales o sin campaña de origen no hace nada.
 */
@Injectable()
export class MetaConversionesService {
  private readonly logger = new Logger(MetaConversionesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly credenciales: MetaCredencialesService,
    private readonly marketing: MetaMarketingService,
  ) {}

  /** Nunca lanza: reportar la venta no debe impedir aprobar la cotización. Devuelve si se envió. */
  async reportarCompra(cotizacionId: string): Promise<boolean> {
    try {
      const cotizacion = await this.prisma.cotizacion.findUnique({
        where: { id: cotizacionId },
        include: { cliente: { select: { email: true, telefono: true, whatsapp: true, campanaOrigenId: true } } },
      });
      if (!cotizacion || cotizacion.conversionEnviadaAt || !cotizacion.cliente.campanaOrigenId) return false;

      const ajustes = await this.credenciales.ajustes();
      if (!ajustes.datasetId || !ajustes.tokenApi) return false;

      const eventoId = `cotizacion-${cotizacion.id}`;
      await this.marketing.enviarCompra(ajustes.datasetId, ajustes.tokenApi, {
        eventoId,
        fecha: Math.floor(Date.now() / 1000),
        valor: Number(cotizacion.total),
        moneda: cotizacion.moneda,
        email: cotizacion.cliente.email,
        telefono: cotizacion.cliente.whatsapp ?? (cotizacion.cliente.telefono ? `51${cotizacion.cliente.telefono}` : null),
      });
      await this.prisma.cotizacion.update({
        where: { id: cotizacionId },
        data: { conversionEnviadaAt: new Date(), conversionEventId: eventoId },
      });
      return true;
    } catch (error) {
      this.logger.warn(`No se pudo reportar la venta ${cotizacionId} a Meta: ${error instanceof Error ? error.message : error}`);
      return false;
    }
  }
}
