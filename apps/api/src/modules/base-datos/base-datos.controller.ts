import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { BaseDatosService } from './base-datos.service';

@Controller('base-datos')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class BaseDatosController {
  constructor(private readonly baseDatos: BaseDatosService) {}

  // GET /api/v1/base-datos — motor, tamaño y registros por tabla
  @Get()
  resumen() {
    return this.baseDatos.resumen();
  }

  // GET /api/v1/base-datos/tablas/:id?pagina=1&buscar=texto
  @Get('tablas/:id')
  tabla(@Param('id') id: string, @Query('pagina') pagina?: string, @Query('buscar') buscar?: string) {
    return this.baseDatos.tabla(id, Number(pagina) || 1, buscar);
  }
}
