import { BadRequestException, Injectable } from '@nestjs/common';
import { ClaudeService } from '@/modules/ai/claude.service';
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
    private readonly claude: ClaudeService,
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

  /** Publica una foto subida desde la computadora (sin tener que alojarla antes en internet) */
  async publicarFoto(mensaje: string, archivo: { buffer: Buffer; mimetype: string; originalname: string; size: number }): Promise<{ id: string; enlace: string }> {
    const { pageId, pageAccessToken } = await this.pagina();
    const texto = mensaje.trim();
    if (texto.length < 3) throw new BadRequestException('El texto debe tener al menos 3 caracteres.');
    if (texto.length > 2000) throw new BadRequestException('El texto puede tener hasta 2000 caracteres.');
    if (!/^image\/(jpeg|png|webp|gif)$/.test(archivo.mimetype)) throw new BadRequestException('La imagen debe ser JPG, PNG, WEBP o GIF.');
    const r = await this.graph.subirArchivo<{ id: string; post_id?: string }>(
      `${pageId}/photos`,
      pageAccessToken,
      { caption: texto, published: 'true' },
      { buffer: archivo.buffer, mime: archivo.mimetype, nombre: archivo.originalname || 'publicacion.jpg' },
      'source',
    );
    const id = r.post_id ?? r.id;
    return { id, enlace: `https://www.facebook.com/${id}` };
  }

  /** Borrador de publicación con Claude a partir de una idea corta (no publica nada) */
  async redactar(idea: string): Promise<{ texto: string }> {
    const r = await this.claude.generar({
      origen: 'facebook-redactar',
      maxTokens: 600,
      sistema: `Redactas publicaciones de Facebook e Instagram para HIDROFLUID SERVICE S.A.C. (Santa Anita, Lima): venta de equipos para taller (gatas, prensas, elevadores, hidrolavadoras, pistolas de impacto), mantenimiento y reparación de equipos hidráulicos, fabricación a medida y calibración de torquímetros.
Estilo: directo y comercial como las tiendas de equipos de taller en Perú; 3 a 6 líneas cortas; 2 a 4 emojis relevantes (🔧🔥📦📲✅); una línea de llamado a cotizar por WhatsApp con el enlace https://wa.me/51971537667; cierra con 3 a 5 hashtags (#Hidrofluid #EquiposParaTaller y otros del tema).
No inventes precios, descuentos, stock ni marcas que la idea no mencione. Escribe solo el texto de la publicación, sin comillas ni explicaciones.`,
      usuario: `Idea de la publicación: ${idea.trim().slice(0, 500)}`,
    });
    return { texto: r.texto };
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
