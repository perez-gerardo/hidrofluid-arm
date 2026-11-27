import { Injectable } from '@nestjs/common';
import { MetaGraphError } from './errors/meta-graph.error';

// Meta publica una versión nueva cada ~6 meses y mantiene cada una ~2 años. Los cambios de la v26
// (29-jul-2026) aplican a todas las versiones desde el 27-oct-2026: revisar antes de esa fecha.
const GRAPH_VERSION = 'v25.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;
const TIMEOUT_MS = 20_000;

export type ParametrosGraph = Record<string, string | number | boolean | undefined>;

/** Cliente HTTP puro de Meta Graph API: no usa Prisma ni conoce el dominio del sistema */
@Injectable()
export class MetaGraphService {
  private async parsearOLanzarError<T>(res: Response): Promise<T> {
    const cuerpo = await res.json().catch(() => null);
    if (!res.ok) throw MetaGraphError.desdeRespuesta(cuerpo);
    return cuerpo as T;
  }

  /**
   * Llamada genérica a Graph API. El token viaja en el header Authorization (no en la URL, para que no
   * quede en registros). `ruta` puede ser un id ("act_123/campaigns") o una URL completa de paginación.
   */
  async solicitar<T>(
    metodo: 'GET' | 'POST',
    ruta: string,
    token: string,
    parametros: ParametrosGraph = {},
    cuerpo?: unknown,
  ): Promise<T> {
    const url = ruta.startsWith('http') ? new URL(ruta) : new URL(`${GRAPH_BASE}/${ruta.replace(/^\//, '')}`);
    for (const [clave, valor] of Object.entries(parametros)) {
      if (valor !== undefined) url.searchParams.set(clave, String(valor));
    }
    let res: Response;
    try {
      res = await fetch(url, {
        method: metodo,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }),
        },
        ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new MetaGraphError('No se pudo comunicar con Meta. Revisa la conexión a internet e inténtalo de nuevo.');
    }
    return this.parsearOLanzarError<T>(res);
  }

  /** Sube un archivo (multipart) a Graph API, por ejemplo a `{phone-number-id}/media` de WhatsApp */
  async subirArchivo<T>(
    ruta: string,
    token: string,
    campos: Record<string, string>,
    archivo: { buffer: Buffer; mime: string; nombre: string },
    /** WhatsApp lo espera como "file"; las fotos de una página de Facebook, como "source" */
    campoArchivo = 'file',
  ): Promise<T> {
    const form = new FormData();
    for (const [k, v] of Object.entries(campos)) form.append(k, v);
    form.append(campoArchivo, new Blob([new Uint8Array(archivo.buffer)], { type: archivo.mime }), archivo.nombre);
    let res: Response;
    try {
      res = await fetch(`${GRAPH_BASE}/${ruta.replace(/^\//, '')}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
        signal: AbortSignal.timeout(TIMEOUT_MS * 3),
      });
    } catch {
      throw new MetaGraphError('No se pudo subir el archivo a Meta. Revisa la conexión a internet e inténtalo de nuevo.');
    }
    return this.parsearOLanzarError<T>(res);
  }

  /** Recorre todas las páginas de una lista de Graph API (campo `paging.next`) */
  async listarTodo<T>(ruta: string, token: string, parametros: ParametrosGraph = {}, maxPaginas = 20): Promise<T[]> {
    const filas: T[] = [];
    let siguiente: string | undefined = ruta;
    let primera = true;
    for (let i = 0; i < maxPaginas && siguiente; i++) {
      const pagina: { data: T[]; paging?: { next?: string } } = await this.solicitar('GET', siguiente, token, primera ? parametros : {});
      filas.push(...pagina.data);
      siguiente = pagina.paging?.next;
      primera = false;
    }
    return filas;
  }

  async verificarPagina(pageId: string, accessToken: string): Promise<{ nombre: string }> {
    const cuerpo = await this.solicitar<{ name: string }>('GET', pageId, accessToken, { fields: 'name' });
    return { nombre: cuerpo.name };
  }

  async verificarInstagram(igUserId: string, accessToken: string): Promise<{ username: string; name: string }> {
    const cuerpo = await this.solicitar<{ username: string; name: string }>('GET', igUserId, accessToken, {
      fields: 'username,name,profile_picture_url',
    });
    return { username: cuerpo.username, name: cuerpo.name };
  }

  async verificarCuentaPublicitaria(adAccountId: string, token: string): Promise<{ nombre: string; moneda: string }> {
    const c = await this.solicitar<{ name: string; currency: string }>('GET', adAccountId, token, { fields: 'name,currency,account_status' });
    return { nombre: c.name, moneda: c.currency };
  }

  async verificarNumeroWhatsApp(phoneNumberId: string, token: string): Promise<{ numero: string; nombre: string }> {
    const c = await this.solicitar<{ display_phone_number: string; verified_name: string }>('GET', phoneNumberId, token, {
      fields: 'display_phone_number,verified_name',
    });
    return { numero: c.display_phone_number, nombre: c.verified_name };
  }
}
