import { Module } from '@nestjs/common';
import { CotizacionesController } from './cotizaciones.controller';
import { CotizacionesService } from './cotizaciones.service';
import { CotizacionDocxService } from './docx/cotizacion-docx.service';
import { CotizacionPdfService } from './pdf/cotizacion-pdf.service';

@Module({
  controllers: [CotizacionesController],
  providers: [CotizacionesService, CotizacionDocxService, CotizacionPdfService],
  exports: [CotizacionesService],
})
export class CotizacionesModule {}
