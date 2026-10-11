import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CampanasService } from './campanas.service';
import { CreateCampanaDto, RangoMetricasDto, RegistrarMetricaDto, UpdateCampanaDto } from './dto/campana.dto';

@Controller('campanas')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class CampanasController {
  constructor(private readonly campanas: CampanasService) {}

  // GET /api/v1/campanas — campañas con métricas del mes y ventas atribuidas
  @Get()
  listar() {
    return this.campanas.listar();
  }

  // GET /api/v1/campanas/rendimiento?dias=30 — campañas con sus métricas del periodo
  @Get('rendimiento')
  rendimiento(@Query() q: RangoMetricasDto) {
    return this.campanas.rendimiento(q.dias);
  }

  // GET /api/v1/campanas/metricas?dias=30 — serie diaria de todas las campañas
  @Get('metricas')
  serieGlobal(@Query() q: RangoMetricasDto) {
    return this.campanas.serieGlobal(q.dias);
  }

  // GET /api/v1/campanas/:id/metricas?dias=14
  @Get(':id/metricas')
  serie(@Param('id') id: string, @Query() q: RangoMetricasDto) {
    return this.campanas.serie(id, q.dias);
  }

  @Post()
  crear(@Body() dto: CreateCampanaDto) {
    return this.campanas.crear(dto);
  }

  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: UpdateCampanaDto) {
    return this.campanas.actualizar(id, dto);
  }

  // POST /api/v1/campanas/:id/metricas — carga o corrige las métricas de un día
  @Post(':id/metricas')
  @HttpCode(HttpStatus.OK)
  registrarMetrica(@Param('id') id: string, @Body() dto: RegistrarMetricaDto) {
    return this.campanas.registrarMetrica(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  eliminar(@Param('id') id: string) {
    return this.campanas.eliminar(id);
  }
}
