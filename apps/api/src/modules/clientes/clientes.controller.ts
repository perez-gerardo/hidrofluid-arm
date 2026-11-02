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
  UseGuards,
} from '@nestjs/common';
import { Rol } from '@prisma/client';
import { ClientesService } from './clientes.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';
import { QueryClienteDto } from './dto/query-cliente.dto';
import { CambiarEtapaDto } from './dto/cambiar-etapa.dto';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';

// Todos los endpoints requieren autenticación
// ADMIN y GERENTE tienen acceso completo
@Controller('clientes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class ClientesController {
  constructor(private readonly clientesService: ClientesService) {}

  // POST /api/v1/clientes
  @Post()
  crear(@Body() dto: CreateClienteDto) {
    return this.clientesService.crear(dto);
  }

  // GET /api/v1/clientes?buscar=...&tipoCliente=...&pagina=1&limite=20
  @Get()
  listar(@Query() query: QueryClienteDto) {
    return this.clientesService.listar(query);
  }

  // GET /api/v1/clientes/cartera — clientes reales con su historial (antes de :id)
  @Get('cartera')
  cartera() {
    return this.clientesService.cartera();
  }

  // GET /api/v1/clientes/pipeline — conteo por etapa del embudo comercial
  @Get('pipeline')
  pipeline() {
    return this.clientesService.pipeline();
  }

  // GET /api/v1/clientes/:id
  @Get(':id')
  buscarPorId(@Param('id') id: string) {
    return this.clientesService.buscarPorId(id);
  }

  // PATCH /api/v1/clientes/:id
  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: UpdateClienteDto) {
    return this.clientesService.actualizar(id, dto);
  }

  // PATCH /api/v1/clientes/:id/etapa — mover el contacto en el embudo
  @Patch(':id/etapa')
  cambiarEtapa(@Param('id') id: string, @Body() dto: CambiarEtapaDto) {
    return this.clientesService.cambiarEtapa(id, dto.etapa);
  }

  // DELETE /api/v1/clientes/:id — desactiva en lugar de borrar (soft delete)
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  desactivar(@Param('id') id: string) {
    return this.clientesService.desactivar(id);
  }
}
