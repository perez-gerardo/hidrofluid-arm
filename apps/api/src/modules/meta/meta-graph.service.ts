import { Injectable } from '@nestjs/common';
import { MetaGraphError } from './errors/meta-graph.error';

// Meta publica una versión nueva cada ~6 meses y mantiene cada una ~2 años. Los cambios de la v26
// (29-jul-2026) aplican a todas las versiones desde el 27-oct-2026: revisar antes de esa fecha.
const GRAPH_VERSION = 'v25.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

/** Cliente HTTP puro de Meta Graph API: no usa Prisma ni conoce el dominio del sistema */
@Injectable()
export class MetaGraphService {
  private async parsearOLanzarError<T>(res: Response): Promise<T> {
    const cuerpo = await res.json().catch(() => null);
    if (!res.ok) throw MetaGraphError.desdeRespuesta(cuerpo);
    return cuerpo as T;
  }

  async verificarPagina(pageId: string, accessToken: string): Promise<{ nombre: string }> {
    const res = await fetch(`${GRAPH_BASE}/${pageId}?fields=name&access_token=${accessToken}`);
    const cuerpo = await this.parsearOLanzarError<{ name: string }>(res);
    return { nombre: cuerpo.name };
  }

  async verificarInstagram(igUserId: string, accessToken: string): Promise<{ username: string; name: string }> {
    const res = await fetch(`${GRAPH_BASE}/${igUserId}?fields=username,name,profile_picture_url&access_token=${accessToken}`);
    const cuerpo = await this.parsearOLanzarError<{ username: string; name: string }>(res);
    return { username: cuerpo.username, name: cuerpo.name };
  }
}
