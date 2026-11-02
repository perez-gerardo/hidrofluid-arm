import { Injectable, Logger } from '@nestjs/common';
import { EtapaComercial, OrigenContacto, TipoCliente } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { TiempoRealService } from '@/modules/tiempo-real/tiempo-real.service';
import { celularPeruano } from '@/modules/whatsapp/whatsapp.service';
import type { SolicitudWebDto } from './dto/solicitud-web.dto';

@Injectable()
export class PublicoService {
  private readonly logger = new Logger(PublicoService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tiempoReal: TiempoRealService,
  ) {}

  /**
   * Registra en el CRM la solicitud que llegó por la página web. Si el contacto ya existe (mismo celular o
   * correo) se le agrega la solicitud a sus notas; si no, entra como lead con origen WEB y el agente de
   * calificación propone llamarlo.
   */
  async registrarSolicitud(dto: SolicitudWebDto): Promise<{ recibido: true }> {
    // Robot: se responde igual que a una persona para no darle pistas
    if (dto.sitio?.trim()) return { recibido: true };

    const nombre = dto.nombre.trim();
    const empresa = dto.empresa?.trim() || null;
    const email = dto.correo?.trim().toLowerCase() || null;
    const digitos = dto.telefono.replace(/\D/g, '');
    const celular = celularPeruano(digitos.length === 9 ? `51${digitos}` : digitos);
    const telefono = celular ?? digitos;
    const fecha = new Date().toLocaleString('es-PE', { timeZone: 'America/Lima' });
    const detalle = `Solicitud web (${fecha}) · ${dto.tipo}: ${dto.mensaje.trim()}`;

    const existente = await this.prisma.cliente.findFirst({
      where: { OR: [{ telefono }, ...(email ? [{ email }] : [])] },
      select: { id: true, notas: true },
    });

    if (existente) {
      await this.prisma.cliente.update({
        where: { id: existente.id },
        data: { notas: [existente.notas, detalle].filter(Boolean).join('\n') },
      });
    } else {
      await this.prisma.cliente.create({
        data: {
          tipoCliente: empresa ? TipoCliente.EMPRESA : TipoCliente.PERSONA_NATURAL,
          nombre: empresa ?? nombre,
          razonSocial: empresa,
          contactoPrincipal: empresa ? nombre : null,
          telefono,
          whatsapp: celular ? `51${celular}` : null,
          email,
          origen: OrigenContacto.WEB,
          etapa: EtapaComercial.LEAD,
          notas: detalle,
        },
      });
    }

    this.logger.log(`Solicitud web de ${empresa ?? nombre} (${dto.tipo})${existente ? ' · contacto existente' : ''}`);
    await this.tiempoReal.publicar(['clientes', 'dashboard']);
    return { recibido: true };
  }
}
