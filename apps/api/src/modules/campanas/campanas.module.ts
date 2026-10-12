import { Module } from '@nestjs/common';
import { MetaModule } from '@/modules/meta/meta.module';
import { CampanasController } from './campanas.controller';
import { CampanasService } from './campanas.service';
import { CampanasSyncService } from './campanas-sync.service';

@Module({
  imports: [MetaModule],
  controllers: [CampanasController],
  providers: [CampanasService, CampanasSyncService],
  exports: [CampanasService, CampanasSyncService],
})
export class CampanasModule {}
