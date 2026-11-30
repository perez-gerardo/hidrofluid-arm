import { Controller, Get, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { Roles } from '@/common/decorators/roles.decorator';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { IntegracionesService } from './integraciones.service';

@Controller('integraciones')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class IntegracionesController {
  constructor(private readonly integraciones: IntegracionesService) {}

  // GET /api/v1/integraciones — estado real de PostgreSQL, Brevo, Meta, WhatsApp y Claude
  @Get()
  estado() {
    return this.integraciones.estado();
  }

  // GET /api/v1/integraciones/modulos — qué módulos opcionales ya están conectados (para el menú)
  @Get('modulos')
  modulos() {
    return this.integraciones.modulosActivos();
  }
}
