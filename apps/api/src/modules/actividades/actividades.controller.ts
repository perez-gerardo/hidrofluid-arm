import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { ActividadesService } from './actividades.service';
import { CreateActividadDto, MapaVisitasDto, RangoCalendarioDto, UpdateActividadDto } from './dto/actividad.dto';

// Todos los roles usan el calendario; un TECNICO solo ve y edita lo suyo (se valida en el servicio)
@Controller()
@UseGuards(JwtAuthGuard)
export class ActividadesController {
  constructor(private readonly actividades: ActividadesService) {}

  // GET /api/v1/calendario?desde=...&hasta=... — actividades + órdenes de trabajo
  @Get('calendario')
  calendario(@Query() rango: RangoCalendarioDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.actividades.calendario(rango.desde, rango.hasta, usuario);
  }

  // GET /api/v1/actividades/visitas/mapa?dias=30 — visitas técnicas con su ubicación (mapa de trabajos)
  @Get('actividades/visitas/mapa')
  @UseGuards(RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  mapaVisitas(@Query() q: MapaVisitasDto) {
    return this.actividades.mapaVisitas(q.dias);
  }

  // POST /api/v1/actividades
  @Post('actividades')
  crear(@Body() dto: CreateActividadDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.actividades.crear(dto, usuario);
  }

  // GET /api/v1/actividades/cliente/:clienteId — historial de contacto de un cliente
  @Get('actividades/cliente/:clienteId')
  @UseGuards(RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  porCliente(@Param('clienteId') clienteId: string) {
    return this.actividades.listarPorCliente(clienteId);
  }

  // PATCH /api/v1/actividades/:id — reprogramar o marcar como HECHA / CANCELADA
  @Patch('actividades/:id')
  actualizar(@Param('id') id: string, @Body() dto: UpdateActividadDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.actividades.actualizar(id, dto, usuario);
  }

  // DELETE /api/v1/actividades/:id
  @Delete('actividades/:id')
  @HttpCode(HttpStatus.OK)
  eliminar(@Param('id') id: string, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.actividades.eliminar(id, usuario);
  }
}
