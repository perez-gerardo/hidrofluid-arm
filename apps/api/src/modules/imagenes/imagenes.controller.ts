import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Rol } from '@prisma/client';
import type { Response } from 'express';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/common/decorators/current-user.decorator';
import type { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { ConectarHiggsfieldDto, EstimarImagenDto, GenerarImagenDto, RegistrarRecargaDto } from './dto/imagenes.dto';
import { ImagenesService } from './imagenes.service';

@Controller('imagenes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class ImagenesController {
  constructor(private readonly imagenes: ImagenesService) {}

  // GET /api/v1/imagenes/estado — conexión, saldo estimado, recargas y plantillas
  @Get('estado')
  estado() {
    return this.imagenes.estado();
  }

  @Get()
  listar() {
    return this.imagenes.listar();
  }

  // POST /api/v1/imagenes/estimar — costo de una imagen en ese formato (no cobra)
  @Post('estimar')
  @HttpCode(HttpStatus.OK)
  async estimar(@Body() dto: EstimarImagenDto) {
    return { usd: await this.imagenes.estimar(dto.formato) };
  }

  // POST /api/v1/imagenes — pide una imagen a Higgsfield (queda en cola)
  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  generar(@Body() dto: GenerarImagenDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.imagenes.generar(dto, usuario);
  }

  // GET /api/v1/imagenes/:id — estado actualizado (consulta al proveedor si sigue en proceso)
  @Get(':id')
  actualizar(@Param('id') id: string) {
    return this.imagenes.actualizar(id);
  }

  @Delete(':id')
  borrar(@Param('id') id: string) {
    return this.imagenes.borrar(id);
  }

  // Claves y recargas: solo el administrador
  @Post('conexion')
  @Roles(Rol.ADMIN)
  @HttpCode(HttpStatus.OK)
  conectar(@Body() dto: ConectarHiggsfieldDto) {
    return this.imagenes.conectar(dto.keyId, dto.keySecret);
  }

  @Delete('conexion/actual')
  @Roles(Rol.ADMIN)
  desconectar() {
    return this.imagenes.desconectar();
  }

  @Post('recargas')
  @Roles(Rol.ADMIN)
  registrarRecarga(@Body() dto: RegistrarRecargaDto, @CurrentUser() usuario: UsuarioAutenticado) {
    return this.imagenes.registrarRecarga(dto.montoUsd, dto.nota, usuario);
  }
}

/**
 * Archivo de la imagen. Es público a propósito: así se puede ver en el navegador con <img> y Meta puede
 * descargarla para publicarla. El id es un cuid imposible de adivinar y son imágenes de marketing, no datos privados.
 */
@Controller('imagenes')
export class ImagenesArchivoController {
  constructor(private readonly imagenes: ImagenesService) {}

  // No devuelve nada a propósito: si se retorna el objeto de Express, los interceptores globales intentan
  // serializarlo mientras se envía el archivo y la descarga queda cortada (ERR_CONTENT_LENGTH_MISMATCH)
  @Get(':id/archivo')
  async archivo(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const r = await this.imagenes.archivo(id);
    if ('redirigir' in r) {
      res.redirect(r.redirigir);
      return;
    }
    res.setHeader('Content-Type', r.mime);
    res.setHeader('Content-Length', String(r.datos.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.end(r.datos);
  }
}
