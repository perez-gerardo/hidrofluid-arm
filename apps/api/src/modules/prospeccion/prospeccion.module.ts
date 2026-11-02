import { Module } from '@nestjs/common';
import { ProspeccionController } from './prospeccion.controller';
import { ProspeccionService } from './prospeccion.service';
import { OsmService } from './osm.service';

@Module({
  controllers: [ProspeccionController],
  providers: [ProspeccionService, OsmService],
  exports: [OsmService],
})
export class ProspeccionModule {}
