import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { EstadoOT, Rol, TipoImagen } from '@prisma/client';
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

  // POST /api/v1/ordenes/:id/imagenes — subir foto a Cloudinary y registrar en DB
  // ADMIN/GERENTE suben a cualquier OT; TECNICO solo a las suyas (mismo guard que buscarPorId)
  @Post(':id/imagenes')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  subirImagen(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() usuario: UsuarioAutenticado,
    @Query('tipo') tipo?: TipoImagen,
  ) {
    return this.ordenesService.subirImagen(id, file, tipo ?? TipoImagen.EVIDENCIA_GENERAL, usuario);
  }

  // DELETE /api/v1/ordenes/:id/imagenes/:imagenId — eliminar imagen de OT y Cloudinary
  @Delete(':id/imagenes/:imagenId')
  @UseGuards(RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  eliminarImagen(
    @Param('id') id: string,
    @Param('imagenId') imagenId: string,
  ) {
    return this.ordenesService.eliminarImagen(id, imagenId);
  }
}
