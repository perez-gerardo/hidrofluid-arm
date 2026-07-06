import { Module } from '@nestjs/common';
import { CotizacionesController } from './cotizaciones.controller';
import { CotizacionesService } from './cotizaciones.service';
import { CotizacionDocxService } from './docx/cotizacion-docx.service';

@Module({
  controllers: [CotizacionesController],
  providers: [CotizacionesService, CotizacionDocxService],
  exports: [CotizacionesService],
})
export class CotizacionesModule {}
