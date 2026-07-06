import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { ActualizarMetaDto } from './dto/actualizar-meta.dto';
import { MetaCredencialesService } from './meta-credenciales.service';

@Controller('meta')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class MetaController {
  constructor(private readonly metaCredenciales: MetaCredencialesService) {}

  @Get('credenciales')
  obtener() {
    return this.metaCredenciales.obtener();
  }

  @Patch('credenciales')
  actualizar(@Body() dto: ActualizarMetaDto) {
    return this.metaCredenciales.actualizar(dto);
  }

  @Post('credenciales/probar')
  probar() {
    return this.metaCredenciales.probar();
  }
}
