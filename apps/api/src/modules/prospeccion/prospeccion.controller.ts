import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { ProspeccionService } from './prospeccion.service';
import { BuscarProspectosDto } from './dto/buscar-prospectos.dto';
import { ImportarProspectosDto } from './dto/importar-prospectos.dto';
import { EnviarPresentacionDto } from './dto/enviar-presentacion.dto';

@Controller('prospeccion')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class ProspeccionController {
  constructor(private readonly prospeccion: ProspeccionService) {}

  // GET /api/v1/prospeccion/rubros — tipos de negocio que se pueden buscar
  @Get('rubros')
  rubros() {
    return this.prospeccion.rubros();
  }

  // POST /api/v1/prospeccion/buscar — geo-scraper sobre OpenStreetMap.
  // Límite propio: las APIs públicas de OSM no admiten ráfagas.
  @Post('buscar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  buscar(@Body() dto: BuscarProspectosDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.prospeccion.buscar(dto, usuario.id);
  }

  // POST /api/v1/prospeccion/importar — pasa los negocios elegidos al CRM como PROSPECTO
  @Post('importar')
  importar(@Body() dto: ImportarProspectosDto) {
    return this.prospeccion.importar(dto);
  }

  // POST /api/v1/prospeccion/presentacion — correo de presentación con plantilla a los negocios elegidos
  @Post('presentacion')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  presentacion(@Body() dto: EnviarPresentacionDto) {
    return this.prospeccion.enviarPresentacion(dto);
  }

  // GET /api/v1/prospeccion/busquedas — últimas búsquedas
  @Get('busquedas')
  historial() {
    return this.prospeccion.historial();
  }
}
