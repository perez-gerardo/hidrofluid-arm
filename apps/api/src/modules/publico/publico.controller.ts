import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { SolicitudWebDto } from './dto/solicitud-web.dto';
import { PublicoService } from './publico.service';

/**
 * Endpoints públicos (sin sesión) que usa la página web de Hidrofluid. Llevan límite de envíos por IP y
 * campo trampa contra robots; solo crean leads, nunca leen datos del sistema.
 */
@Controller('publico')
export class PublicoController {
  constructor(private readonly publico: PublicoService) {}

  // POST /api/v1/publico/solicitudes
  @Post('solicitudes')
  @HttpCode(201)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  solicitud(@Body() dto: SolicitudWebDto) {
    return this.publico.registrarSolicitud(dto);
  }
}
