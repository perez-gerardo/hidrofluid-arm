import { Global, Module } from '@nestjs/common';
import { CredencialesService } from './credenciales.service';

/** Almacén cifrado de conexiones externas (Zoho Mail, GitHub de la web). Global como CryptoModule. */
@Global()
@Module({
  providers: [CredencialesService],
  exports: [CredencialesService],
})
export class CredencialesModule {}
