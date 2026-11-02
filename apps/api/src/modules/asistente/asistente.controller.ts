import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { MensajeAsistenteDto } from './dto/mensaje-asistente.dto';
import { AsistenteService } from './asistente.service';

/** Chat con el sistema: solo lectura y solo para administración y gerencia (ve cifras de toda la empresa) */
@Controller('asistente')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class AsistenteController {
  constructor(private readonly asistente: AsistenteService) {}

  // GET /api/v1/asistente/estado
  @Get('estado')
  estado() {
    return { disponible: this.asistente.disponible() };
  }

  // POST /api/v1/asistente/mensajes
  @Post('mensajes')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  mensaje(@Body() dto: MensajeAsistenteDto) {
    return this.asistente.responder(dto);
  }
}
