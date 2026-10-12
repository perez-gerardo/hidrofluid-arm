import { Module } from '@nestjs/common';
import { MetaModule } from '@/modules/meta/meta.module';
import { TiempoRealModule } from '@/modules/tiempo-real/tiempo-real.module';
import { WhatsappModule } from '@/modules/whatsapp/whatsapp.module';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';

@Module({
  imports: [MetaModule, WhatsappModule, TiempoRealModule],
  controllers: [WebhooksController],
  providers: [WebhooksService],
})
export class WebhooksModule {}
