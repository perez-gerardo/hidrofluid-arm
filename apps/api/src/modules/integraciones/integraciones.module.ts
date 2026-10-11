import { Module } from '@nestjs/common';
import { MetaModule } from '@/modules/meta/meta.module';
import { IntegracionesController } from './integraciones.controller';
import { IntegracionesService } from './integraciones.service';

@Module({
  imports: [MetaModule],
  controllers: [IntegracionesController],
  providers: [IntegracionesService],
})
export class IntegracionesModule {}
