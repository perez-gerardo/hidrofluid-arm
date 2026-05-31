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
  UseGuards,
} from '@nestjs/common';
import { Rol } from '@prisma/client';
import { CotizacionesService } from './cotizaciones.service';
import { CreateCotizacionDto } from './dto/create-cotizacion.dto';
import { UpdateCotizacionDto } from './dto/update-cotizacion.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';

@Controller('cotizaciones')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class CotizacionesController {
  constructor(private readonly cotizacionesService: CotizacionesService) {}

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
}
