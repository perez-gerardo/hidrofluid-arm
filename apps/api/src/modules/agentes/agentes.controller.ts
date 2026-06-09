import { Body, Controller, Get, Param, ParseEnumPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { Rol, TipoProveedorIa } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { ActualizarAgenteDto } from './dto/actualizar-agente.dto';
import { AgentesService } from './agentes.service';

@Controller('agentes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class AgentesController {
  constructor(private readonly agentesService: AgentesService) {}

  @Get()
  listar() {
    return this.agentesService.listar();
  }

  @Patch(':tipo')
  @Roles(Rol.ADMIN, Rol.GERENTE)
  actualizar(@Param('tipo', new ParseEnumPipe(TipoProveedorIa)) tipo: TipoProveedorIa, @Body() dto: ActualizarAgenteDto) {
    return this.agentesService.actualizar(tipo, dto);
  }

  @Post(':tipo/probar')
  probar(@Param('tipo', new ParseEnumPipe(TipoProveedorIa)) tipo: TipoProveedorIa) {
    return this.agentesService.probar(tipo);
  }
}
