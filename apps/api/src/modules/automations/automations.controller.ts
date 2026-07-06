import { Controller, Get, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { AutomationsService } from './automations.service';

@Controller('automatizaciones')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class AutomationsController {
  constructor(private readonly automationsService: AutomationsService) {}

  @Get('estado')
  obtenerEstado() {
    return this.automationsService.obtenerEstado();
  }
}
