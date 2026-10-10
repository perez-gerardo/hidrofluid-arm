import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { DashboardService } from './dashboard.service';
import { DashboardArmService } from './dashboard-arm.service';

@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly dashboardArmService: DashboardArmService,
  ) {}

  @Get('kpis')
  kpis(@Query('dias') dias?: string) {
    const rango = dias === '30' ? 30 : 7;
    return this.dashboardService.obtenerKpis(rango);
  }

  // GET /api/v1/dashboard/arm — indicadores comerciales reales del panel ARM
  @Get('arm')
  arm() {
    return this.dashboardArmService.obtener();
  }
}
