import { Module } from '@nestjs/common';
import { ActividadesModule } from '@/modules/actividades/actividades.module';
import { AgentesController } from './agentes.controller';
import { AgentesService } from './agentes.service';

@Module({
  imports: [ActividadesModule],
  controllers: [AgentesController],
  providers: [AgentesService],
})
export class AgentesModule {}
