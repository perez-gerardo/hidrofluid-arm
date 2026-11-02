import { Global, Module } from '@nestjs/common';
import { ClaudeService } from './claude.service';
import { ConsumoIaService } from './consumo-ia.service';
import { IaController } from './ia.controller';

@Global()
@Module({
  controllers: [IaController],
  providers: [ClaudeService, ConsumoIaService],
  exports: [ClaudeService],
})
export class AiModule {}
