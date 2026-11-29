import { Module } from '@nestjs/common';
import { ImagenesArchivoController, ImagenesController } from './imagenes.controller';
import { ImagenesService } from './imagenes.service';

@Module({
  // El controlador del archivo va primero: su ruta ':id/archivo' no debe quedar tapada por ':id'
  controllers: [ImagenesArchivoController, ImagenesController],
  providers: [ImagenesService],
  exports: [ImagenesService],
})
export class ImagenesModule {}
