import { BadGatewayException, BadRequestException, ServiceUnavailableException } from '@nestjs/common';

/** Centros de datos de Zoho: la cuenta de Hidrofluid está en EE. UU. (zoho.com) */
export const REGIONES_ZOHO = ['com', 'eu', 'in', 'com.au', 'jp'] as const;
export type RegionZoho = (typeof REGIONES_ZOHO)[number];

export const SCOPES_ZOHO = 'ZohoMail.messages.ALL,ZohoMail.folders.READ,ZohoMail.accounts.READ';

export const hostCuentas = (region: RegionZoho) => `https://accounts.zoho.${region}`;
export const hostCorreo = (region: RegionZoho) => `https://mail.zoho.${region}`;

const TIMEOUT_MS = 20_000;

export interface TokensZoho {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  api_domain?: string;
  error?: string;
}

/** Cambia un código (del botón «Conectar» o de un Self Client) o un refresh token por un access token */
export async function pedirToken(urlCuentas: string, parametros: Record<string, string>): Promise<TokensZoho> {
  const url = new URL(`${urlCuentas}/oauth/v2/token`);
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(parametros).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ServiceUnavailableException('No se pudo comunicar con Zoho. Revisa la conexión a internet.');
  }
  const datos = (await res.json().catch(() => ({}))) as TokensZoho;
  if (!res.ok || datos.error || !datos.access_token) {
    const codigo = datos.error ?? `error ${res.status}`;
    const explicacion: Record<string, string> = {
      invalid_code: 'el código venció o ya se usó (genera uno nuevo; dura pocos minutos)',
      invalid_client: 'el Client ID o el Client Secret no coinciden',
      invalid_client_secret: 'el Client Secret no es correcto',
      invalid_redirect_uri: 'la URL de retorno no está registrada en la consola de Zoho',
      access_denied: 'se canceló el permiso',
    };
    throw new BadRequestException(`Zoho no entregó el acceso: ${explicacion[codigo] ?? codigo}.`);
  }
  return datos;
}

/** Llamada a la API de Zoho Mail. Zoho responde { status: { code, description }, data } */
export async function llamarZoho<T>(
  metodo: 'GET' | 'POST' | 'PUT',
  url: string,
  token: string,
  cuerpo?: unknown,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: metodo,
      headers: {
        Authorization: `Zoho-oauthtoken ${token}`,
        Accept: 'application/json',
        ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }),
      },
      ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ServiceUnavailableException('No se pudo comunicar con Zoho Mail. Revisa la conexión a internet.');
  }
  const datos = (await res.json().catch(() => null)) as { status?: { code?: number; description?: string }; data?: T & { errorCode?: string; moreInfo?: string } } | null;
  if (!res.ok) {
    const detalle = datos?.data?.moreInfo ?? datos?.status?.description ?? `error ${res.status}`;
    if (res.status === 401) throw new BadRequestException('Zoho rechazó el acceso a esta bandeja. Vuelve a conectarla.');
    if (res.status === 404) throw new BadRequestException('Zoho no encontró ese correo o carpeta.');
    if (res.status === 400 || res.status === 403) throw new BadRequestException(`Zoho Mail: ${detalle}`);
    throw new BadGatewayException(`Zoho Mail respondió con el error ${res.status}: ${detalle}`);
  }
  return datos?.data as T;
}
