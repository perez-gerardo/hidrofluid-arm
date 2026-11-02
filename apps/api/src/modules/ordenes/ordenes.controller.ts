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
  // GET /api/v1/ordenes/mapa — obras en curso y fabricaciones (antes de :id para que no lo capture)
  @Get('mapa')
  @UseGuards(RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  mapa() {
    return this.ordenesService.mapa();
  }

  @Get('mis-ordenes')
  misOrdenes(@CurrentUser() usuario: UsuarioAutenticado) {
    return this.ordenesService.misOrdenes(usuario.id);
  }

  // GET /api/v1/ordenes/:id — ADMIN/GERENTE ven cualquier OT; TECNICO solo las suyas
  @Get(':id')
  buscarPorId(
    @Param('id') id: string,
    @CurrentUser() usuario: UsuarioAutenticado,
  ) {
    return this.ordenesService.buscarPorId(id, usuario);
  }

  // PATCH /api/v1/ordenes/:id — ADMIN/GERENTE editan cualquier OT; TECNICO solo las suyas (sin CANCELAR)
  @Patch(':id')
  actualizar(
    @Param('id') id: string,
    @Body() dto: UpdateOrdenDto,
    @CurrentUser() usuario: UsuarioAutenticado,
  ) {
    return this.ordenesService.actualizar(id, dto, usuario);
  }
}
