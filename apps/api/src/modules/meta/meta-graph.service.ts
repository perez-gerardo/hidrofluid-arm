import { Injectable, Logger } from '@nestjs/common';
import { MetaGraphError } from './errors/meta-graph.error';

const GRAPH_VERSION = 'v25.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

export interface ResultadoPublicacion {
  postId: string;
  postUrl: string;
}

/** Cliente HTTP puro de Meta Graph API — sin Prisma, sin conocer ContenidoMarketing */
@Injectable()
export class MetaGraphService {
  private readonly logger = new Logger(MetaGraphService.name);

  private async parsearOLanzarError(res: Response): Promise<any> {
    const cuerpo = await res.json().catch(() => null);
    if (!res.ok) throw MetaGraphError.desdeRespuesta(cuerpo);
    return cuerpo;
  }

  async publicarFotoFacebook(pageId: string, accessToken: string, imageUrl: string, caption: string): Promise<ResultadoPublicacion> {
    const res = await fetch(`${GRAPH_BASE}/${pageId}/photos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: imageUrl, caption, access_token: accessToken, published: true }),
    });
    const cuerpo = await this.parsearOLanzarError(res);
    const postId: string = cuerpo.post_id ?? cuerpo.id;
    return { postId, postUrl: `https://www.facebook.com/${postId}` };
  }

  async publicarInstagram(igUserId: string, accessToken: string, imageUrl: string, caption: string): Promise<ResultadoPublicacion> {
    // Paso 1: crear el media container
    const crear = await fetch(`${GRAPH_BASE}/${igUserId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image_url: imageUrl, caption, access_token: accessToken }),
    });
    const { id: creationId } = await this.parsearOLanzarError(crear);

    // Paso 2: esperar a que Instagram termine de procesar la imagen (status_code: IN_PROGRESS -> FINISHED)
    const MAX_INTENTOS = 10;
    const ESPERA_MS = 2000;
    let listo = false;
    for (let intento = 0; intento < MAX_INTENTOS; intento++) {
      const estadoRes = await fetch(`${GRAPH_BASE}/${creationId}?fields=status_code&access_token=${accessToken}`);
      const estado = await this.parsearOLanzarError(estadoRes);
      if (estado.status_code === 'FINISHED') {
        listo = true;
        break;
      }
      if (estado.status_code === 'ERROR') {
        throw new MetaGraphError('Instagram no pudo procesar la imagen (status_code: ERROR).');
      }
      await new Promise((resolve) => setTimeout(resolve, ESPERA_MS));
    }
    if (!listo) {
      throw new MetaGraphError('Instagram tardó demasiado en procesar la imagen, intenta de nuevo.');
    }

    // Paso 3: publicar el media container
    const publicar = await fetch(`${GRAPH_BASE}/${igUserId}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creation_id: creationId, access_token: accessToken }),
    });
    const { id: mediaId } = await this.parsearOLanzarError(publicar);

    // Paso 4: Graph API no devuelve el permalink en media_publish, hay que pedirlo aparte
    const permalinkRes = await fetch(`${GRAPH_BASE}/${mediaId}?fields=permalink&access_token=${accessToken}`);
    const { permalink } = await this.parsearOLanzarError(permalinkRes);

    return { postId: mediaId, postUrl: permalink ?? `https://www.instagram.com/p/${mediaId}` };
  }

  /** Elimina un post ya publicado. Nunca lanza — devuelve false si Meta rechazó. */
  async eliminarPost(postId: string, accessToken: string): Promise<boolean> {
    try {
      const res = await fetch(`${GRAPH_BASE}/${postId}?access_token=${accessToken}`, {
        method: 'DELETE',
      });
      const cuerpo = await res.json().catch(() => null);
      return res.ok && cuerpo?.success === true;
    } catch {
      return false;
    }
  }

  async verificarPagina(pageId: string, accessToken: string): Promise<{ nombre: string }> {
    const res = await fetch(`${GRAPH_BASE}/${pageId}?fields=name&access_token=${accessToken}`);
    const cuerpo = await this.parsearOLanzarError(res);
    return { nombre: cuerpo.name };
  }

  async verificarInstagram(igUserId: string, accessToken: string): Promise<{ username: string; name: string }> {
    const res = await fetch(`${GRAPH_BASE}/${igUserId}?fields=username,name,profile_picture_url&access_token=${accessToken}`);
    const cuerpo = await this.parsearOLanzarError(res);
    return { username: cuerpo.username, name: cuerpo.name };
  }
}
