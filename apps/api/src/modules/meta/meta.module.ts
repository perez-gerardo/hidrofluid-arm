import { Module } from '@nestjs/common';
import { MetaController } from './meta.controller';
import { MetaGraphService } from './meta-graph.service';
import { MetaCredencialesService } from './meta-credenciales.service';

@Module({
  controllers: [MetaController],
  providers: [MetaGraphService, MetaCredencialesService],
  exports: [MetaGraphService, MetaCredencialesService],
})
export class MetaModule {}
