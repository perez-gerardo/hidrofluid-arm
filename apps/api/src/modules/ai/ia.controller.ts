import { Controller, Get, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { ConsumoIaService } from './consumo-ia.service';

@Controller('ia')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class IaController {
  constructor(private readonly consumo: ConsumoIaService) {}

  // GET /api/v1/ia/consumo — tokens, costo estimado y saldo del crédito de Claude
  @Get('consumo')
  resumen() {
    return this.consumo.resumen();
  }
}
