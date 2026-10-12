import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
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
    return this.whatsapp.abrir(dto.clienteId);
  }

  // GET /api/v1/whatsapp/conversaciones/:id — mensajes; marca la conversación como leída
  @Get(':id')
  detalle(@Param('id') id: string) {
    return this.whatsapp.detalle(id);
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
