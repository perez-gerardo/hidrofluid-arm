import { BadRequestException, Body, Controller, Get, Patch, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { ActualizarMetaDto } from './dto/actualizar-meta.dto';
import { PublicarPaginaDto, RedactarPublicacionDto } from './dto/publicar-pagina.dto';
import { MetaCredencialesService } from './meta-credenciales.service';
import { MetaPublicacionesService } from './meta-publicaciones.service';

@Controller('meta')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class MetaController {
  constructor(
    private readonly metaCredenciales: MetaCredencialesService,
    private readonly publicaciones: MetaPublicacionesService,
  ) {}

  // Muro de la página de Facebook conectada (ADMIN y GERENTE)
  @Get('publicaciones')
  listarPublicaciones() {
    return this.publicaciones.listar();
  }

  @Post('publicaciones')
  publicar(@Body() dto: PublicarPaginaDto) {
    return this.publicaciones.publicar(dto);
  }

  // POST /api/v1/meta/publicaciones/foto — multipart: imagen (archivo) + mensaje
  @Post('publicaciones/foto')
  @UseInterceptors(FileInterceptor('imagen', { limits: { fileSize: 8 * 1024 * 1024 } }))
  publicarFoto(
    @UploadedFile() imagen: { buffer: Buffer; mimetype: string; originalname: string; size: number } | undefined,
    @Body('mensaje') mensaje?: string,
  ) {
    if (!imagen) throw new BadRequestException('Adjunta una imagen (hasta 8 MB).');
    return this.publicaciones.publicarFoto(mensaje ?? '', imagen);
  }

  // POST /api/v1/meta/publicaciones/redactar — borrador con Claude a partir de una idea
  @Post('publicaciones/redactar')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  redactar(@Body() dto: RedactarPublicacionDto) {
    return this.publicaciones.redactar(dto.idea);
  }

  // Solo lectura (los secretos salen enmascarados): ADMIN y GERENTE
  @Get('credenciales')
  obtener() {
    return this.metaCredenciales.obtener();
  }

  // Cambiar el secreto de la app o el token de la página es solo del administrador:
  // un GERENTE podía reemplazarlos y dejar la integración con Meta apuntando a otra cuenta
  @Patch('credenciales')
  @Roles(Rol.ADMIN)
  actualizar(@Body() dto: ActualizarMetaDto) {
    return this.metaCredenciales.actualizar(dto);
  }

  @Post('credenciales/probar')
  @Roles(Rol.ADMIN)
  probar() {
    return this.metaCredenciales.probar();
  }
}
