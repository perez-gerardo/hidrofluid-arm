import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, UseGuards } from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import type { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { ConectarGithubDto, PublicarVitrinaDto } from './dto/web.dto';
import { WebService } from './web.service';

@Controller('web')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class WebController {
  constructor(private readonly web: WebService) {}

  // GET /api/v1/web/estado — conexión con GitHub, vitrina publicada y último cambio del repositorio
  @Get('estado')
  estado() {
    return this.web.estado();
  }

  // GET /api/v1/web/productos — catálogo de la web (para elegir destacados)
  @Get('productos')
  productos() {
    return this.web.productos();
  }

  // PUT /api/v1/web/vitrina — publica destacados y aviso (commit en GitHub → Cloudflare despliega)
  @Put('vitrina')
  publicar(@Body() dto: PublicarVitrinaDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.web.publicar(dto, usuario);
  }

  // GET /api/v1/web/despliegue/:sha — avance del despliegue de ese commit
  @Get('despliegue/:sha')
  despliegue(@Param('sha') sha: string) {
    return this.web.despliegue(sha);
  }

  @Get('cambios')
  cambios() {
    return this.web.cambios();
  }

  @Get('solicitudes')
  solicitudes() {
    return this.web.solicitudes();
  }

  // El token de GitHub da permiso de escritura sobre la web: solo el administrador lo cambia
  @Post('conexion')
  @Roles(Rol.ADMIN)
  @HttpCode(HttpStatus.OK)
  conectar(@Body() dto: ConectarGithubDto) {
    return this.web.conectar(dto.token);
  }

  @Delete('conexion')
  @Roles(Rol.ADMIN)
  desconectar() {
    return this.web.desconectar();
  }
}
