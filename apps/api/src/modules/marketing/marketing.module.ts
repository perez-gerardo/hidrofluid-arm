import { Module } from '@nestjs/common';
import { CloudinaryModule } from '@/modules/cloudinary/cloudinary.module';
import { MarketingController } from './marketing.controller';
import { MarketingService } from './marketing.service';

@Module({
  imports: [CloudinaryModule],
  controllers: [MarketingController],
  providers: [MarketingService],
})
export class MarketingModule {}
