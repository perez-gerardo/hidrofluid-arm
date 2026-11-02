import { BadRequestException, Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard';
import { RolesGuard } from '@/common/guards/roles.guard';
import { Roles } from '@/common/decorators/roles.decorator';
import { WhatsappService } from './whatsapp.service';
import { AbrirConversacionDto, EnviarPlantillaDto, RegistrarMensajeDto } from './dto/whatsapp.dto';

@Controller('whatsapp/conversaciones')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)
export class WhatsappController {
  constructor(private readonly whatsapp: WhatsappService) {}

  // GET /api/v1/whatsapp/conversaciones — bandeja, la más reciente primero
  @Get()
  listar() {
    return this.whatsapp.listar();
  }

  // GET /api/v1/whatsapp/conversaciones/estado — qué está conectado (Cloud API, Claude)
  @Get('estado')
  estado() {
    return this.whatsapp.estado();
  }

  // GET /api/v1/whatsapp/conversaciones/plantillas — plantillas aprobadas de la cuenta
  @Get('plantillas')
  plantillas() {
    return this.whatsapp.plantillas();
  }

  // POST /api/v1/whatsapp/conversaciones — abre (o recupera) la conversación de un cliente
  @Post()
  @HttpCode(HttpStatus.OK)
  abrir(@Body() dto: AbrirConversacionDto) {
    return this.whatsapp.abrir(dto.clienteId, { bienvenida: dto.bienvenida, consentimiento: dto.consentimiento });
  }

  // GET /api/v1/whatsapp/conversaciones/:id — mensajes; marca la conversación como leída
  @Get(':id')
  detalle(@Param('id') id: string) {
    return this.whatsapp.detalle(id);
  }

  // POST /api/v1/whatsapp/conversaciones/:id/archivo — PDF, JPG o PNG (multipart, campo "archivo")
  @Post(':id/archivo')
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: 15 * 1024 * 1024 } }))
  enviarArchivo(@Param('id') id: string, @UploadedFile() archivo: { buffer: Buffer; mimetype: string; originalname: string; size: number } | undefined, @Body('texto') texto?: string) {
    if (!archivo) throw new BadRequestException('Adjunta un archivo.');
    return this.whatsapp.enviarArchivo(id, archivo, texto);
  }

  // POST /api/v1/whatsapp/conversaciones/:id/cotizacion — envía el PDF de una cotización del cliente
  @Post(':id/cotizacion')
  @HttpCode(HttpStatus.OK)
  enviarCotizacion(@Param('id') id: string, @Body('cotizacionId') cotizacionId: string) {
    return this.whatsapp.enviarCotizacion(id, cotizacionId);
  }

  // DELETE /api/v1/whatsapp/conversaciones/:id — borra el chat y sus mensajes (el cliente se conserva)
  @Delete(':id')
  eliminar(@Param('id') id: string) {
    return this.whatsapp.eliminar(id);
  }

  // POST /api/v1/whatsapp/conversaciones/:id/mensajes
  @Post(':id/mensajes')
  registrarMensaje(@Param('id') id: string, @Body() dto: RegistrarMensajeDto) {
    return this.whatsapp.registrarMensaje(id, dto);
  }

  // POST /api/v1/whatsapp/conversaciones/:id/plantilla
  @Post(':id/plantilla')
  enviarPlantilla(@Param('id') id: string, @Body() dto: EnviarPlantillaDto) {
    return this.whatsapp.enviarPlantilla(id, dto);
  }

  // POST /api/v1/whatsapp/conversaciones/:id/sugerencia — borrador de respuesta escrito por Claude
  @Post(':id/sugerencia')
  @HttpCode(HttpStatus.OK)
  sugerencia(@Param('id') id: string) {
    return this.whatsapp.sugerirRespuesta(id);
  }
}
