import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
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

  // GET /api/v1/asistente/conversaciones — historial del usuario (las 30 más recientes)
  @Get('conversaciones')
  conversaciones(@CurrentUser() usuario: UsuarioAutenticado) {
    return this.asistente.conversaciones(usuario.id);
  }

  @Get('conversaciones/:id')
  conversacion(@Param('id') id: string, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.asistente.conversacion(id, usuario.id);
  }

  @Delete('conversaciones/:id')
  borrar(@Param('id') id: string, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.asistente.borrar(id, usuario.id);
  }

  // POST /api/v1/asistente/mensajes — pregunta nueva o continuación de una conversación
  @Post('mensajes')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  mensaje(@Body() dto: MensajeAsistenteDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.asistente.responder(dto, usuario.id);
  }
}
