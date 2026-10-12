import { Module } from '@nestjs/common';
import { MetaModule } from '@/modules/meta/meta.module';
import { WhatsappCloudService } from './whatsapp-cloud.service';
import { WhatsappController } from './whatsapp.controller';
import { WhatsappService } from './whatsapp.service';

@Module({
  imports: [MetaModule],
  controllers: [WhatsappController],
  providers: [WhatsappService, WhatsappCloudService],
  exports: [WhatsappService, WhatsappCloudService],
})
export class WhatsappModule {}
