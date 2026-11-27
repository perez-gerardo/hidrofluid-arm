import { Module } from '@nestjs/common';
import { CorreoController, CorreoOAuthController } from './correo.controller';
import { CorreoService } from './correo.service';

@Module({
  controllers: [CorreoController, CorreoOAuthController],
  providers: [CorreoService],
  exports: [CorreoService],
})
export class CorreoModule {}
