import { Module } from '@nestjs/common';
import { PrismaModule } from '@/modules/prisma/prisma.module';
import { IaController } from './ia.controller';
import { IaService } from './ia.service';

@Module({
  imports: [PrismaModule],
  controllers: [IaController],
  providers: [IaService],
  exports: [IaService],
})
export class IaModule {}
