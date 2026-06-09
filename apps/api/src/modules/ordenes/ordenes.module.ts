import { Module } from '@nestjs/common';
import { CloudinaryModule } from '@/modules/cloudinary/cloudinary.module';
import { OrdenesController } from './ordenes.controller';
import { OrdenesService } from './ordenes.service';

@Module({
  imports: [CloudinaryModule],
  controllers: [OrdenesController],
  providers: [OrdenesService],
  exports: [OrdenesService],
})
export class OrdenesModule {}
