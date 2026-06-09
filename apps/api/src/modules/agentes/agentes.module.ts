import { Global, Module } from '@nestjs/common';
import { SecretCryptoService } from '@/common/crypto/secret-crypto.service';
import { AgentesController } from './agentes.controller';
import { AgentesService } from './agentes.service';

@Global()
@Module({
  controllers: [AgentesController],
  providers: [SecretCryptoService, AgentesService],
  exports: [AgentesService, SecretCryptoService],
})
export class AgentesModule {}
