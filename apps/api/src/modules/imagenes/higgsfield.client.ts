import { BadGatewayException, BadRequestException, ServiceUnavailableException } from '@nestjs/common';

export const API_HIGGSFIELD = 'https://api.higgsfield.ai';
/** Consola donde se crean las claves y se recarga el saldo (Billing) */
export const CONSOLA_HIGGSFIELD = 'https://console.higgsfield.ai';
const TIMEOUT_MS = 30_000;

export interface SolicitudHiggsfield {
  status: string;
  request_id: string;
  status_url?: string;
  cancel_url?: string;
}

export interface EstadoHiggsfield {
  status: 'queued' | 'in_progress' | 'completed' | 'failed' | 'nsfw' | 'canceled' | string;
  request_id: string;
  images?: { url: string }[];
  expires_at?: string;
  error?: string | { message?: string };
}

/** Cliente mínimo de la API de Higgsfield (generación de imágenes). Autenticación: `Authorization: Key id:secret` */
export class HiggsfieldClient {
  constructor(
    private readonly keyId: string,
    private readonly keySecret: string,
  ) {}

  private async llamar<T>(metodo: 'GET' | 'POST' | 'DELETE', ruta: string, cuerpo?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(ruta.startsWith('http') ? ruta : `${API_HIGGSFIELD}${ruta}`, {
        method: metodo,
        headers: {
          Authorization: `Key ${this.keyId}:${this.keySecret}`,
          Accept: 'application/json',
          ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }),
        },
        ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ServiceUnavailableException('No se pudo comunicar con Higgsfield. Revisa la conexión a internet.');
    }
    const datos = (await res.json().catch(() => null)) as (T & { detail?: unknown }) | null;
    if (res.ok) return datos as T;
    const detalle = typeof datos?.detail === 'string' ? datos.detail : JSON.stringify(datos?.detail ?? `error ${res.status}`).slice(0, 200);
    if (res.status === 401 || res.status === 403) throw new BadRequestException('Higgsfield rechazó la clave de API (revisa el ID y el secreto).');
    if (res.status === 402) throw new BadRequestException('La cuenta de Higgsfield no tiene saldo. Recarga en la consola (mínimo US$ 5).');
    if (res.status === 422 || res.status === 400) throw new BadRequestException(`Higgsfield no aceptó la solicitud: ${detalle}`);
    if (res.status === 429) throw new ServiceUnavailableException('Higgsfield está limitando las solicitudes. Espera un momento.');
    throw new BadGatewayException(`Higgsfield respondió con el error ${res.status}: ${detalle}`);
  }

  /** Costo estimado en dólares de una solicitud, sin ejecutarla ni cobrarla */
  async estimar(modelo: string, entrada: Record<string, unknown>): Promise<number> {
    const r = await this.llamar<{ usd?: string | number }>('POST', `/estimate/${modelo}`, entrada);
    const usd = Number(r?.usd);
    return Number.isFinite(usd) ? usd : 0;
  }

  generar(modelo: string, entrada: Record<string, unknown>): Promise<SolicitudHiggsfield> {
    return this.llamar<SolicitudHiggsfield>('POST', `/${modelo}`, entrada);
  }

  estado(requestId: string): Promise<EstadoHiggsfield> {
    return this.llamar<EstadoHiggsfield>('GET', `/requests/${encodeURIComponent(requestId)}/status`);
  }

  async borrar(requestId: string): Promise<void> {
    await this.llamar('DELETE', `/requests/${encodeURIComponent(requestId)}`).catch(() => undefined);
  }
}
