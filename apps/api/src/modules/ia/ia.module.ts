import { Module } from '@nestjs/common';
import { CloudinaryModule } from '@/modules/cloudinary/cloudinary.module';
import { PrismaModule } from '@/modules/prisma/prisma.module';
import { IaController } from './ia.controller';
import { IaService } from './ia.service';

@Module({
  imports: [PrismaModule, CloudinaryModule],
  controllers: [IaController],
  providers: [IaService],
  exports: [IaService],
})
export class IaModule {}
