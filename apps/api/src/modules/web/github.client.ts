import { BadGatewayException, BadRequestException, ServiceUnavailableException } from '@nestjs/common';

const API = 'https://api.github.com';
const TIMEOUT_MS = 15_000;

/** Cliente mínimo de la API REST de GitHub (contenidos, commits y checks de un repositorio) */
export class GithubClient {
  constructor(private readonly token: string | null) {}

  async solicitar<T>(metodo: 'GET' | 'PUT', ruta: string, cuerpo?: unknown): Promise<{ status: number; datos: T }> {
    let res: Response;
    try {
      res = await fetch(`${API}${ruta}`, {
        method: metodo,
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'hidrofluid-arm',
          ...(this.token && { Authorization: `Bearer ${this.token}` }),
          ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }),
        },
        ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ServiceUnavailableException('No se pudo comunicar con GitHub. Revisa la conexión a internet.');
    }
    const datos = (await res.json().catch(() => null)) as T & { message?: string };
    if (res.ok) return { status: res.status, datos };
    if (res.status === 404) return { status: 404, datos };
    const detalle = (datos as { message?: string } | null)?.message ?? `error ${res.status}`;
    if (res.status === 401) throw new BadRequestException('GitHub rechazó el token (vencido o revocado). Vuelve a conectarlo en Página web → Conexión.');
    if (res.status === 403 && /rate limit/i.test(detalle)) throw new ServiceUnavailableException('GitHub limitó las consultas por ahora. Conecta un token o espera unos minutos.');
    if (res.status === 403) throw new BadRequestException('El token de GitHub no tiene permiso de escritura sobre el repositorio de la web.');
    if (res.status === 409) throw new BadRequestException('La web cambió mientras editabas. Recarga la página y vuelve a publicar.');
    if (res.status === 422) throw new BadRequestException(`GitHub no aceptó el cambio: ${detalle}`);
    throw new BadGatewayException(`GitHub respondió con el error ${res.status}: ${detalle}`);
  }
}
