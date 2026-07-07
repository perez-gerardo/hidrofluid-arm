import {
  Body,
  Controller,
  Delete,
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

  // POST /api/v1/cotizaciones/:id/enviar-email
  @Post(':id/enviar-email')
  @HttpCode(HttpStatus.OK)
  enviarPorEmail(@Param('id') id: string) {
    return this.cotizacionesService.enviarPorEmail(id);
  }

  // PATCH /api/v1/cotizaciones/:id/reabrir — RECHAZADA → BORRADOR
  @Patch(':id/reabrir')
  @HttpCode(HttpStatus.OK)
  reabrir(@Param('id') id: string) {
    return this.cotizacionesService.reabrir(id);
  }

  // DELETE /api/v1/cotizaciones/:id — solo RECHAZADA
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  eliminar(@Param('id') id: string) {
    return this.cotizacionesService.eliminar(id);
  }

  // GET /api/v1/cotizaciones/:id/docx
  @Get(':id/docx')
  async descargarDocx(@Param('id') id: string, @Res() res: Response) {
    const cotizacion = await this.cotizacionesService.buscarPorId(id);
    const buffer = this.cotizacionDocxService.generarDocx(
      this.cotizacionesService.mapearDatosDocumento(cotizacion),
    );

    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="cotizacion-${cotizacion.numero}.docx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  // GET /api/v1/cotizaciones/:id/pdf
  @Get(':id/pdf')
  async descargarPdf(@Param('id') id: string, @Res() res: Response) {
    const cotizacion = await this.cotizacionesService.buscarPorId(id);
    const buffer = this.cotizacionDocxService.generarPdf(
      this.cotizacionesService.mapearDatosDocumento(cotizacion),
    );

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="cotizacion-${cotizacion.numero}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
