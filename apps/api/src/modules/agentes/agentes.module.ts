import { Module } from '@nestjs/common';
import { ActividadesModule } from '@/modules/actividades/actividades.module';
import { CampanasModule } from '@/modules/campanas/campanas.module';
import { WhatsappModule } from '@/modules/whatsapp/whatsapp.module';
import { AgentesController } from './agentes.controller';
import { AgentesService } from './agentes.service';

@Module({
  imports: [ActividadesModule, CampanasModule, WhatsappModule],
  controllers: [AgentesController],
  providers: [AgentesService],
})
export class AgentesModule {}
