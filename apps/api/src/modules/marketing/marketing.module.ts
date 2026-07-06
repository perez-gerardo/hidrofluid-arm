import { Module } from '@nestjs/common';
import { CloudinaryModule } from '@/modules/cloudinary/cloudinary.module';
import { MetaModule } from '@/modules/meta/meta.module';
import { MarketingController } from './marketing.controller';
import { MarketingService } from './marketing.service';

@Module({
  imports: [CloudinaryModule, MetaModule],
  controllers: [MarketingController],
  providers: [MarketingService],
  exports: [MarketingService],
})
export class MarketingModule {}
