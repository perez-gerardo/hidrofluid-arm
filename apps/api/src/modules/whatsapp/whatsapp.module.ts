import { Module } from '@nestjs/common';
import { CotizacionesModule } from '@/modules/cotizaciones/cotizaciones.module';
import { MetaModule } from '@/modules/meta/meta.module';
import { WhatsappCloudService } from './whatsapp-cloud.service';
import { WhatsappController } from './whatsapp.controller';
import { WhatsappService } from './whatsapp.service';

@Module({
  imports: [MetaModule, CotizacionesModule],
  controllers: [WhatsappController],
  providers: [WhatsappService, WhatsappCloudService],
  exports: [WhatsappService, WhatsappCloudService],
})
export class WhatsappModule {}
