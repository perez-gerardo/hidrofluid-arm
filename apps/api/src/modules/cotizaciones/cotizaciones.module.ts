import { Module } from '@nestjs/common';
import { MetaModule } from '@/modules/meta/meta.module';
import { CotizacionesController } from './cotizaciones.controller';
import { CotizacionesService } from './cotizaciones.service';
import { CotizacionDocxService } from './docx/cotizacion-docx.service';
import { CotizacionPdfService } from './pdf/cotizacion-pdf.service';

@Module({
  imports: [MetaModule],
  controllers: [CotizacionesController],
  providers: [CotizacionesService, CotizacionDocxService, CotizacionPdfService],
  exports: [CotizacionesService, CotizacionPdfService],
})
export class CotizacionesModule {}
