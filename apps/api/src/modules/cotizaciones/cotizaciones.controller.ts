import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { Rol } from '@prisma/client';
import { CotizacionesService } from './cotizaciones.service';
import { CreateCotizacionDto } from './dto/create-cotizacion.dto';
import { UpdateCotizacionDto } from './dto/update-cotizacion.dto';
import { CotizacionDocxService } from './docx/cotizacion-docx.service';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';

@Controller('cotizaciones')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class CotizacionesController {
  constructor(
    private readonly cotizacionesService: CotizacionesService,
    private readonly cotizacionDocxService: CotizacionDocxService,
  ) {}

  // POST /api/v1/cotizaciones
  @Post()
  crear(@Body() dto: CreateCotizacionDto) {
    return this.cotizacionesService.crear(dto);
  }

  // GET /api/v1/cotizaciones?clienteId=...
  @Get()
  listar(@Query('clienteId') clienteId?: string) {
    return this.cotizacionesService.listar(clienteId);
  }

  // GET /api/v1/cotizaciones/:id
  @Get(':id')
  buscarPorId(@Param('id') id: string) {
    return this.cotizacionesService.buscarPorId(id);
  }

  // PATCH /api/v1/cotizaciones/:id
  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: UpdateCotizacionDto) {
    return this.cotizacionesService.actualizar(id, dto);
  }

  // PATCH /api/v1/cotizaciones/:id/enviar
  @Patch(':id/enviar')
  @HttpCode(HttpStatus.OK)
  enviar(@Param('id') id: string) {
    return this.cotizacionesService.enviar(id);
  }

  // PATCH /api/v1/cotizaciones/:id/aprobar
  @Patch(':id/aprobar')
  @HttpCode(HttpStatus.OK)
  aprobar(@Param('id') id: string) {
    return this.cotizacionesService.aprobar(id);
  }

  // PATCH /api/v1/cotizaciones/:id/rechazar
  @Patch(':id/rechazar')
  @HttpCode(HttpStatus.OK)
  rechazar(@Param('id') id: string) {
    return this.cotizacionesService.rechazar(id);
  }

  // GET /api/v1/cotizaciones/:id/docx — descarga el Word generado con la plantilla de la empresa
  @Get(':id/docx')
  async descargarDocx(@Param('id') id: string, @Res() res: Response) {
    const cotizacion = await this.cotizacionesService.buscarPorId(id);
    const buffer = this.cotizacionDocxService.generarDocx(this.mapearDatosDocumento(cotizacion));

    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="cotizacion-${cotizacion.numero}.docx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // GET /api/v1/cotizaciones/:id/pdf — descarga el PDF generado desde la plantilla Word
  @Get(':id/pdf')
  async descargarPdf(@Param('id') id: string, @Res() res: Response) {
    const cotizacion = await this.cotizacionesService.buscarPorId(id);
    const buffer = this.cotizacionDocxService.generarPdf(this.mapearDatosDocumento(cotizacion));

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="cotizacion-${cotizacion.numero}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  private mapearDatosDocumento(cotizacion: Awaited<ReturnType<CotizacionesService['buscarPorId']>>) {
    const cliente = cotizacion.cliente as {
      nombre: string; razonSocial?: string | null; ruc?: string | null;
      telefono: string; email?: string | null; direccion?: string | null;
    };

    return {
      numero: cotizacion.numero,
      descripcion: cotizacion.descripcion,
      items: cotizacion.items as unknown as Array<{
        concepto: string; cantidad: number; precioUnit: number; subtotal: number;
      }>,
      subtotal: cotizacion.subtotal.toNumber(),
      igv: cotizacion.igv.toNumber(),
      total: cotizacion.total.toNumber(),
      moneda: cotizacion.moneda ?? 'PEN',
      validaHasta: cotizacion.validaHasta,
      notas: cotizacion.notas,
      cliente: {
        nombre: cliente.nombre,
        razonSocial: cliente.razonSocial,
        ruc: cliente.ruc,
        telefono: cliente.telefono,
        email: cliente.email,
        direccion: cliente.direccion,
      },
    };
  }
}
