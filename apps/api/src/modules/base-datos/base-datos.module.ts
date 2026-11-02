import { Module } from '@nestjs/common';
import { BaseDatosController } from './base-datos.controller';
import { BaseDatosService } from './base-datos.service';

@Module({
  controllers: [BaseDatosController],
  providers: [BaseDatosService],
})
export class BaseDatosModule {}
