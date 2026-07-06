import { Module } from '@nestjs/common';
import { MetaController } from './meta.controller';
import { MetaGraphService } from './meta-graph.service';
import { MetaCredencialesService } from './meta-credenciales.service';
import { MetaPublicacionService } from './meta-publicacion.service';

// SecretCryptoService NO se declara aquí como provider: viene de AgentesModule, que es
// @Global() y ya lo exporta — declararlo de nuevo duplicaría la instancia.
@Module({
  controllers: [MetaController],
  providers: [MetaGraphService, MetaCredencialesService, MetaPublicacionService],
  exports: [MetaPublicacionService],
})
export class MetaModule {}
