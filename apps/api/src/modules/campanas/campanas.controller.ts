import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CampanasService } from './campanas.service';
import { CampanasSyncService } from './campanas-sync.service';
import { CreateCampanaDto, RangoMetricasDto, RegistrarMetricaDto, UpdateCampanaDto } from './dto/campana.dto';

@Controller('campanas')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class CampanasController {
  constructor(
    private readonly campanas: CampanasService,
    private readonly sync: CampanasSyncService,
  ) {}

  // GET /api/v1/campanas — campañas con métricas del mes y ventas atribuidas
  @Get()
  listar() {
    void this.sync.sincronizarSiHaceFalta(); // en segundo plano; no hace nada sin Meta conectado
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

  // POST /api/v1/campanas/sincronizar — trae campañas y métricas de Meta
  @Post('sincronizar')
  @HttpCode(HttpStatus.OK)
  sincronizar() {
    return this.sync.sincronizar();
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

  // POST /api/v1/campanas/:id/publicar — crea la campaña local en Meta (queda pausada allá)
  @Post(':id/publicar')
  @HttpCode(HttpStatus.OK)
  publicar(@Param('id') id: string) {
    return this.campanas.publicarEnMeta(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  eliminar(@Param('id') id: string) {
    return this.campanas.eliminar(id);
  }
}
