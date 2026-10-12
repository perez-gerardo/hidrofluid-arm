import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { AgentesService } from './agentes.service';
import { AprobarPropuestaDto } from './dto/aprobar-propuesta.dto';

@Controller('agentes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class AgentesController {
  constructor(private readonly agentes: AgentesService) {}

  // POST /api/v1/agentes/ejecutar — los agentes revisan el negocio y dejan propuestas nuevas
  @Post('ejecutar')
  @HttpCode(HttpStatus.OK)
  ejecutar() {
    return this.agentes.ejecutar();
  }

  // GET /api/v1/agentes/propuestas — bandeja "Requiere tu decisión"
  @Get('propuestas')
  propuestas() {
    return this.agentes.pendientes();
  }

  // GET /api/v1/agentes/resumen — cifras y actividad reciente
  @Get('resumen')
  resumen() {
    return this.agentes.resumen();
  }

  @Post('propuestas/:id/aprobar')
  @HttpCode(HttpStatus.OK)
  aprobar(@Param('id') id: string, @Body() dto: AprobarPropuestaDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.agentes.aprobar(id, usuario, dto.texto);
  }

  @Post('propuestas/:id/rechazar')
  @HttpCode(HttpStatus.OK)
  rechazar(@Param('id') id: string, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.agentes.rechazar(id, usuario);
  }
}
