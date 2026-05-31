import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { EstadoOT, Rol } from '@prisma/client';
import { OrdenesService } from './ordenes.service';
import { CreateOrdenDto } from './dto/create-orden.dto';
import { UpdateOrdenDto } from './dto/update-orden.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';

@Controller('ordenes')
@UseGuards(JwtAuthGuard)
export class OrdenesController {
  constructor(private readonly ordenesService: OrdenesService) {}

  // POST /api/v1/ordenes — solo ADMIN y GERENTE crean OTs
  @Post()
  @UseGuards(RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  crear(@Body() dto: CreateOrdenDto) {
    return this.ordenesService.crear(dto);
  }

  // GET /api/v1/ordenes?tecnicoId=...&estado=...
  @Get()
  @UseGuards(RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  listar(
    @Query('tecnicoId') tecnicoId?: string,
    @Query('estado') estado?: EstadoOT,
  ) {
    return this.ordenesService.listar(tecnicoId, estado);
  }

  // GET /api/v1/ordenes/mis-ordenes — técnico ve sus OTs asignadas (app mobile)
  @Get('mis-ordenes')
  misOrdenes(@CurrentUser() usuario: UsuarioAutenticado) {
    return this.ordenesService.misOrdenes(usuario.id);
  }

  // GET /api/v1/ordenes/:id — todos los autenticados pueden ver el detalle
  @Get(':id')
  buscarPorId(@Param('id') id: string) {
    return this.ordenesService.buscarPorId(id);
  }

  // PATCH /api/v1/ordenes/:id — actualizar estado, diagnóstico, trabajo realizado
  @Patch(':id')
  actualizar(
    @Param('id') id: string,
    @Body() dto: UpdateOrdenDto,
  ) {
    return this.ordenesService.actualizar(id, dto);
  }
}
