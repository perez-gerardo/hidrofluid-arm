import { BadRequestException, Injectable } from '@nestjs/common';
import { MetaGraphService } from './meta-graph.service';
import { MetaCredencialesService } from './meta-credenciales.service';
import { PublicarPaginaDto } from './dto/publicar-pagina.dto';

export interface PublicacionPagina {
  id: string;
  mensaje: string;
  fecha: string;
  enlace: string | null;
  imagen: string | null;
}

interface PostGraph {
  id: string;
  message?: string;
  created_time: string;
  permalink_url?: string;
  full_picture?: string;
}

/** Publica y lista el muro de la página de Facebook conectada; Meta es la fuente de verdad (no se duplica en la BD) */
@Injectable()
export class MetaPublicacionesService {
  constructor(
    private readonly graph: MetaGraphService,
    private readonly credenciales: MetaCredencialesService,
  ) {}

  private async pagina() {
    const c = await this.credenciales.obtenerCredencialesDescifradas();
    if (!c) throw new BadRequestException('Conecta la página de Facebook en Configuración (ID de la página y token) para publicar.');
    return c;
  }

  async publicar(dto: PublicarPaginaDto): Promise<{ id: string; enlace: string }> {
    const { pageId, pageAccessToken } = await this.pagina();
    const mensaje = dto.mensaje.trim();
    if (mensaje.length < 3) throw new BadRequestException('El texto debe tener al menos 3 caracteres.');

    // Con imagen sale como foto (el texto va de pie); sin imagen, como publicación de texto
    const r = dto.imagenUrl
      ? await this.graph.solicitar<{ id: string; post_id?: string }>('POST', `${pageId}/photos`, pageAccessToken, {}, { url: dto.imagenUrl, caption: mensaje })
      : await this.graph.solicitar<{ id: string; post_id?: string }>('POST', `${pageId}/feed`, pageAccessToken, {}, { message: mensaje });
    const id = r.post_id ?? r.id;
    return { id, enlace: `https://www.facebook.com/${id}` };
  }

  async listar(limite = 10): Promise<PublicacionPagina[]> {
    const { pageId, pageAccessToken } = await this.pagina();
    const r = await this.graph.solicitar<{ data: PostGraph[] }>('GET', `${pageId}/posts`, pageAccessToken, {
      fields: 'id,message,created_time,permalink_url,full_picture',
      limit: Math.min(Math.max(limite, 1), 25),
    });
    return r.data.map((p) => ({
      id: p.id,
      mensaje: p.message ?? '',
      fecha: p.created_time,
      enlace: p.permalink_url ?? null,
      imagen: p.full_picture ?? null,
    }));
  }
}
