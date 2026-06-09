import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { EstadoContenido, Plataforma, Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { CreateContenidoDto } from './dto/create-contenido.dto';
import { PublishCallbackDto } from './dto/publish-callback.dto';
import { UpdateContenidoDto } from './dto/update-contenido.dto';
import { MarketingService } from './marketing.service';

@Controller('marketing')
export class MarketingController {
  constructor(private readonly marketingService: MarketingService) {}

  @Post('upload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 100 * 1024 * 1024 } }))
  subirArchivo(
    @UploadedFile() file: Express.Multer.File,
    @Body('titulo') titulo?: string,
    @Body('plataforma') plataforma?: Plataforma,
  ) {
    return this.marketingService.subirArchivo(file, titulo, plataforma ?? 'AMBOS');
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  listar(@Query('estado') estado?: EstadoContenido) {
    return this.marketingService.listar(estado);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  crear(@Body() dto: CreateContenidoDto) {
    return this.marketingService.crearManual(dto);
  }

  @Post('desde-orden/:ordenId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  prepararDesdeOrden(@Param('ordenId') ordenId: string) {
    return this.marketingService.prepararDesdeOrden(ordenId);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  buscarPorId(@Param('id') id: string) {
    return this.marketingService.buscarPorId(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  actualizar(@Param('id') id: string, @Body() dto: UpdateContenidoDto) {
    return this.marketingService.actualizar(id, dto);
  }

  @Patch(':id/aprobar')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  aprobar(@Param('id') id: string) {
    return this.marketingService.aprobar(id);
  }

  @Patch(':id/rechazar')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  rechazar(@Param('id') id: string) {
    return this.marketingService.rechazar(id);
  }

  @Patch(':id/publicar')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  publicar(@Param('id') id: string) {
    return this.marketingService.publicar(id);
  }

  @Get(':id/n8n-payload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMIN, Rol.GERENTE)
  payloadN8n(@Param('id') id: string) {
    return this.marketingService.payloadN8n(id);
  }

  @Post('publication-callback')
  confirmarPublicado(
    @Body() dto: PublishCallbackDto,
    @Headers('x-automation-secret') secret?: string,
  ) {
    return this.marketingService.confirmarPublicado(dto, secret);
  }
}
