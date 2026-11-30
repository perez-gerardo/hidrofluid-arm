import { Module } from '@nestjs/common';
import { ActividadesController } from './actividades.controller';
import { ActividadesService } from './actividades.service';
import { ProspeccionModule } from '@/modules/prospeccion/prospeccion.module';

@Module({
  // OpenStreetMap ubica las direcciones de las visitas técnicas
  imports: [ProspeccionModule],
  controllers: [ActividadesController],
  providers: [ActividadesService],
  exports: [ActividadesService],
})
export class ActividadesModule {}
