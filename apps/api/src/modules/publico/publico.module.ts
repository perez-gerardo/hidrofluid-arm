import { Module } from '@nestjs/common';
import { TiempoRealModule } from '@/modules/tiempo-real/tiempo-real.module';
import { PublicoController } from './publico.controller';
import { PublicoService } from './publico.service';

@Module({
  imports: [TiempoRealModule],
  controllers: [PublicoController],
  providers: [PublicoService],
})
export class PublicoModule {}
