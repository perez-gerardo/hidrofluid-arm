import { Module } from '@nestjs/common';
import { MetaController } from './meta.controller';
import { MetaGraphService } from './meta-graph.service';
import { MetaCredencialesService } from './meta-credenciales.service';
import { MetaMarketingService } from './meta-marketing.service';
import { MetaConversionesService } from './meta-conversiones.service';
import { MetaPublicacionesService } from './meta-publicaciones.service';

@Module({
  controllers: [MetaController],
  providers: [MetaGraphService, MetaCredencialesService, MetaMarketingService, MetaConversionesService, MetaPublicacionesService],
  exports: [MetaGraphService, MetaCredencialesService, MetaMarketingService, MetaConversionesService],
})
export class MetaModule {}
