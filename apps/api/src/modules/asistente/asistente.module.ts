import { Module } from '@nestjs/common';
import { CorreoModule } from '@/modules/correo/correo.module';
import { WebModule } from '@/modules/web/web.module';
import { CampanasModule } from '@/modules/campanas/campanas.module';
import { AsistenteController } from './asistente.controller';
import { AsistenteService } from './asistente.service';

@Module({
  imports: [CorreoModule, WebModule, CampanasModule],
  controllers: [AsistenteController],
  providers: [AsistenteService],
})
export class AsistenteModule {}
