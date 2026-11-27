import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EstadoAgente, OrigenContacto, Prisma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CacheService } from '@/modules/cache/cache.service';
import { CredencialesService } from '@/common/credenciales/credenciales.service';
import type { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { GithubClient } from './github.client';
import type { PublicarVitrinaDto } from './dto/web.dto';

const RUTA_VITRINA = 'src/data/vitrina.json';
const CLAVE = 'github';

export interface Vitrina {
  destacados: string[];
  aviso: { activo: boolean; texto: string; enlace: string };
  actualizado: string | null;
  actualizadoPor: string | null;
}

export interface ProductoWeb {
  slug: string;
  nombre: string;
  categoria: string;
  imagen: string | null;
  detalle: string;
}

export type EstadoPaso = 'en_cola' | 'en_progreso' | 'exito' | 'fallo' | 'omitido';

const VITRINA_VACIA: Vitrina = { destacados: [], aviso: { activo: false, texto: '', enlace: '' }, actualizado: null, actualizadoPor: null };

interface ContenidoGithub {
  sha: string;
  content?: string;
  encoding?: string;
}
interface CommitGithub {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name: string; date: string } };
}
interface CheckRun {
  name: string;
  status: 'queued' | 'in_progress' | 'completed' | 'waiting' | 'requested' | 'pending';
  conclusion: string | null;
  html_url: string | null;
  details_url: string | null;
  started_at: string | null;
  completed_at: string | null;
}

/**
 * Módulo «Página web»: el sistema edita la vitrina de la landing (equipos destacados y aviso) con un commit
 * en GitHub; Cloudflare reconstruye el sitio y el workflow «Verificar sitio» lo valida. Aquí también se lee el
 * avance de ese despliegue y se guarda quién hizo cada cambio (tabla cambios_web).
 */
@Injectable()
export class WebService {
  private readonly logger = new Logger(WebService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly credenciales: CredencialesService,
  ) {}

  get repo() {
    return this.config.get<string>('GITHUB_LANDING_REPO')?.trim() || 'HidroFluid/landing-page-hidrofluid';
  }
  get rama() {
    return this.config.get<string>('GITHUB_LANDING_RAMA')?.trim() || 'main';
  }
  get sitio() {
    return (this.config.get<string>('LANDING_URL')?.trim() || 'https://hidrofluidservice.com').replace(/\/$/, '');
  }

  /** Token: primero el de la configuración del servidor (Render), luego el que se pegó en el sistema */
  private async token(): Promise<{ token: string | null; origen: 'servidor' | 'sistema' | null }> {
    const env = this.config.get<string>('GITHUB_LANDING_TOKEN')?.trim();
    if (env) return { token: env, origen: 'servidor' };
    const guardado = (await this.credenciales.leer(CLAVE))?.secretos.token;
    return guardado ? { token: guardado, origen: 'sistema' } : { token: null, origen: null };
  }

  private async cliente() {
    return new GithubClient((await this.token()).token);
  }

  // ─── Lectura ───

  private async leerVitrina(gh: GithubClient): Promise<{ vitrina: Vitrina; sha: string | null; accesible: boolean }> {
    const r = await gh.solicitar<ContenidoGithub>('GET', `/repos/${this.repo}/contents/${RUTA_VITRINA}?ref=${encodeURIComponent(this.rama)}`);
    if (r.status === 404) return { vitrina: VITRINA_VACIA, sha: null, accesible: false };
    try {
      const texto = Buffer.from(r.datos.content ?? '', 'base64').toString('utf8');
      return { vitrina: normalizarVitrina(JSON.parse(texto)), sha: r.datos.sha, accesible: true };
    } catch {
      return { vitrina: VITRINA_VACIA, sha: r.datos.sha, accesible: true };
    }
  }

  async estado() {
    const { token, origen } = await this.token();
    const gh = new GithubClient(token);
    const guardado = await this.credenciales.leer<{ login?: string }>(CLAVE);
    let error: string | null = null;
    let lectura: Awaited<ReturnType<WebService['leerVitrina']>> = { vitrina: VITRINA_VACIA, sha: null, accesible: false };
    let ultimoCommit: { sha: string; mensaje: string; autor: string; fecha: string; url: string } | null = null;
    try {
      lectura = await this.leerVitrina(gh);
      const commits = await gh.solicitar<CommitGithub[]>('GET', `/repos/${this.repo}/commits?sha=${encodeURIComponent(this.rama)}&per_page=1`);
      const c = commits.status === 200 ? commits.datos[0] : undefined;
      if (c) ultimoCommit = { sha: c.sha, mensaje: c.commit.message.split('\n')[0], autor: c.commit.author.name, fecha: c.commit.author.date, url: c.html_url };
    } catch (e) {
      error = e instanceof Error ? e.message : 'No se pudo leer el repositorio de la web';
    }
    if (!lectura.accesible && !error) {
      error = token
        ? `El token no puede leer ${this.repo} (revisa que tenga acceso a ese repositorio).`
        : `El repositorio ${this.repo} es privado: conecta un token de GitHub para leer y publicar.`;
    }
    return {
      conexion: {
        conectado: Boolean(token) && lectura.accesible,
        origen,
        usuario: guardado?.config.login ?? null,
        repo: this.repo,
        rama: this.rama,
        sitio: this.sitio,
        error,
      },
      vitrina: lectura.vitrina,
      sha: lectura.sha,
      ultimoCommit,
    };
  }

  /** Catálogo de la web, leído del índice público del buscador (/buscar.json). Se guarda 10 minutos. */
  async productos(): Promise<{ productos: ProductoWeb[]; categorias: { nombre: string; total: number }[] }> {
    const clave = 'web:productos';
    const cacheado = await this.cache.obtener<{ productos: ProductoWeb[]; categorias: { nombre: string; total: number }[] }>(clave);
    if (cacheado) return cacheado;

    let indice: { t: string; n: string; s: string; u: string; i?: string; k?: string }[];
    try {
      const res = await fetch(`${this.sitio}/buscar.json`, { signal: AbortSignal.timeout(12_000), headers: { 'User-Agent': 'hidrofluid-arm' } });
      if (!res.ok) throw new Error(String(res.status));
      indice = (await res.json()) as typeof indice;
    } catch {
      throw new BadRequestException(`No se pudo leer el catálogo de ${this.sitio}. Revisa que la web esté en línea.`);
    }
    const productos = indice
      .filter((i) => i.t === 'prod' && i.u.startsWith('/producto/'))
      .map((i) => ({
        slug: i.u.replace(/^\/producto\//, '').replace(/\/$/, ''),
        nombre: i.n,
        categoria: i.s || 'Otros',
        imagen: i.i ? new URL(i.i, this.sitio).href : null,
        detalle: (i.k ?? '').slice(0, 160),
      }));
    const conteo = new Map<string, number>();
    for (const p of productos) conteo.set(p.categoria, (conteo.get(p.categoria) ?? 0) + 1);
    const resultado = { productos, categorias: [...conteo.entries()].map(([nombre, total]) => ({ nombre, total })) };
    await this.cache.guardar(clave, resultado, 600);
    return resultado;
  }

  // ─── Publicar ───

  async publicar(dto: PublicarVitrinaDto, usuario: UsuarioAutenticado) {
    const { token } = await this.token();
    if (!token) throw new BadRequestException('Conecta GitHub en Página web → Conexión para poder publicar cambios.');
    const gh = new GithubClient(token);

    const destacados = [...new Set(dto.destacados)];
    // Los productos deben existir en la web; si el catálogo no se puede leer, el build igual ignora los que falten
    const catalogo = await this.productos().catch(() => null);
    if (catalogo) {
      const existentes = new Set(catalogo.productos.map((p) => p.slug));
      const faltan = destacados.filter((s) => !existentes.has(s));
      if (faltan.length) throw new BadRequestException(`Estos productos ya no están en la web: ${faltan.join(', ')}`);
    }
    const aviso = { activo: dto.aviso.activo, texto: dto.aviso.texto.trim(), enlace: dto.aviso.enlace.trim() };
    if (aviso.activo && !aviso.texto) throw new BadRequestException('Escribe el texto del aviso o apágalo.');

    const actual = await this.leerVitrina(gh);
    if (!actual.accesible) throw new BadRequestException(`El token no puede leer ${this.repo}.`);

    const autor = `${usuario.nombre} ${usuario.apellido}`.trim();
    const nueva: Vitrina = { destacados, aviso, actualizado: new Date().toISOString(), actualizadoPor: autor };
    const resumen = resumirCambio(actual.vitrina, nueva);
    if (!resumen.length) throw new BadRequestException('No hay cambios para publicar.');

    const mensaje = `web(vitrina): ${resumen.join(' · ')}${dto.nota?.trim() ? ` — ${dto.nota.trim()}` : ''}\n\nPublicado desde el sistema ARM de Hidrofluid por ${autor}.`;
    const r = await gh.solicitar<{ commit: { sha: string; html_url: string } }>('PUT', `/repos/${this.repo}/contents/${RUTA_VITRINA}`, {
      message: mensaje,
      content: Buffer.from(`${JSON.stringify(nueva, null, 2)}\n`, 'utf8').toString('base64'),
      branch: this.rama,
      ...(actual.sha && { sha: actual.sha }),
    });

    await this.prisma.cambioWeb.create({
      data: {
        sha: r.datos.commit.sha,
        mensaje: mensaje.split('\n')[0],
        contenido: nueva as unknown as Prisma.InputJsonValue,
        usuarioId: usuario.id,
      },
    });
    this.logger.log(`Vitrina publicada por ${usuario.email}: ${r.datos.commit.sha.slice(0, 7)}`);
    return { sha: r.datos.commit.sha, url: r.datos.commit.html_url, resumen };
  }

  /** Avance del despliegue de un commit: checks de GitHub (Cloudflare Workers Builds y el workflow «Verificar sitio») */
  async despliegue(sha: string) {
    if (!/^[0-9a-f]{7,40}$/i.test(sha)) throw new BadRequestException('Commit no válido');
    const gh = await this.cliente();
    const [checks, estados] = await Promise.all([
      gh.solicitar<{ check_runs: CheckRun[] }>('GET', `/repos/${this.repo}/commits/${sha}/check-runs?per_page=30`),
      gh.solicitar<{ statuses: { context: string; state: string; target_url: string | null; updated_at: string }[] }>(
        'GET',
        `/repos/${this.repo}/commits/${sha}/status`,
      ),
    ]);
    const pasos: { nombre: string; estado: EstadoPaso; url: string | null; inicio: string | null; fin: string | null }[] = [
      ...(checks.status === 200 ? checks.datos.check_runs : []).map((c) => ({
        nombre: c.name,
        estado: estadoCheck(c),
        url: c.details_url ?? c.html_url,
        inicio: c.started_at,
        fin: c.completed_at,
      })),
      ...(estados.status === 200 ? estados.datos.statuses : []).map((s) => ({
        nombre: s.context,
        estado: (s.state === 'success' ? 'exito' : s.state === 'pending' ? 'en_progreso' : 'fallo') as EstadoPaso,
        url: s.target_url,
        inicio: null,
        fin: s.updated_at,
      })),
    ];
    const estado: 'esperando' | 'en_progreso' | 'exito' | 'fallo' = pasos.length === 0
      ? 'esperando'
      : pasos.some((p) => p.estado === 'fallo')
        ? 'fallo'
        : pasos.some((p) => p.estado === 'en_cola' || p.estado === 'en_progreso')
          ? 'en_progreso'
          : 'exito';
    return { sha, estado, pasos, sitio: this.sitio };
  }

  async cambios() {
    const registros = await this.prisma.cambioWeb.findMany({
      orderBy: { createdAt: 'desc' },
      take: 15,
      select: { id: true, sha: true, mensaje: true, contenido: true, createdAt: true, usuario: { select: { nombre: true, apellido: true } } },
    });
    let commits: { sha: string; mensaje: string; autor: string; fecha: string; url: string }[] = [];
    try {
      const gh = await this.cliente();
      const r = await gh.solicitar<CommitGithub[]>('GET', `/repos/${this.repo}/commits?sha=${encodeURIComponent(this.rama)}&per_page=10`);
      if (r.status === 200) {
        commits = r.datos.map((c) => ({ sha: c.sha, mensaje: c.commit.message.split('\n')[0], autor: c.commit.author.name, fecha: c.commit.author.date, url: c.html_url }));
      }
    } catch {
      /* sin acceso a GitHub: se muestran solo los cambios registrados en el sistema */
    }
    return { registros, commits, repo: this.repo };
  }

  /** Solicitudes de cotización que llegaron por el formulario de la web */
  solicitudes() {
    return this.prisma.cliente.findMany({
      where: { origen: OrigenContacto.WEB },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, nombre: true, telefono: true, email: true, etapa: true, notas: true, createdAt: true },
    });
  }

  // ─── Conexión ───

  async conectar(token: string) {
    const gh = new GithubClient(token.trim());
    const repo = await gh.solicitar<{ full_name: string; private: boolean; permissions?: { push?: boolean } }>('GET', `/repos/${this.repo}`);
    if (repo.status === 404) throw new BadRequestException(`El token no tiene acceso a ${this.repo}. Dale acceso a ese repositorio.`);
    if (repo.datos.permissions && repo.datos.permissions.push === false) {
      throw new BadRequestException('El token puede leer el repositorio pero no escribir: dale el permiso «Contents: Read and write».');
    }
    const yo = await gh.solicitar<{ login: string }>('GET', '/user').catch(() => null);
    await this.credenciales.guardar(CLAVE, {
      config: { login: yo?.status === 200 ? yo.datos.login : null, repo: this.repo },
      secretos: { token: token.trim() },
      estado: EstadoAgente.CONECTADO,
      ultimoError: null,
      conectadoAt: new Date(),
    });
    return this.estado();
  }

  async desconectar() {
    await this.credenciales.borrar(CLAVE);
    return { desconectado: true };
  }
}

// ─── Utilidades puras (se prueban sin red) ───

export function normalizarVitrina(datos: unknown): Vitrina {
  const d = (datos ?? {}) as Partial<Vitrina>;
  const aviso = (d.aviso ?? {}) as Partial<Vitrina['aviso']>;
  return {
    destacados: Array.isArray(d.destacados) ? d.destacados.filter((s): s is string => typeof s === 'string') : [],
    aviso: { activo: aviso.activo === true, texto: typeof aviso.texto === 'string' ? aviso.texto : '', enlace: typeof aviso.enlace === 'string' ? aviso.enlace : '' },
    actualizado: typeof d.actualizado === 'string' ? d.actualizado : null,
    actualizadoPor: typeof d.actualizadoPor === 'string' ? d.actualizadoPor : null,
  };
}

/** Descripción corta del cambio para el mensaje del commit y el historial */
export function resumirCambio(antes: Vitrina, despues: Vitrina): string[] {
  const partes: string[] = [];
  const agregados = despues.destacados.filter((s) => !antes.destacados.includes(s));
  const quitados = antes.destacados.filter((s) => !despues.destacados.includes(s));
  if (agregados.length) partes.push(`${agregados.length} destacado${agregados.length === 1 ? '' : 's'} nuevo${agregados.length === 1 ? '' : 's'}`);
  if (quitados.length) partes.push(`${quitados.length} destacado${quitados.length === 1 ? '' : 's'} quitado${quitados.length === 1 ? '' : 's'}`);
  if (!agregados.length && !quitados.length && antes.destacados.join() !== despues.destacados.join()) partes.push('nuevo orden de destacados');
  const a = antes.aviso;
  const b = despues.aviso;
  if (!a.activo && b.activo) partes.push(`aviso activado: «${b.texto.slice(0, 60)}»`);
  else if (a.activo && !b.activo) partes.push('aviso apagado');
  else if (b.activo && (a.texto !== b.texto || a.enlace !== b.enlace)) partes.push(`aviso cambiado: «${b.texto.slice(0, 60)}»`);
  return partes;
}

function estadoCheck(c: CheckRun): EstadoPaso {
  if (c.status !== 'completed') return c.status === 'in_progress' ? 'en_progreso' : 'en_cola';
  if (c.conclusion === 'success' || c.conclusion === 'neutral') return 'exito';
  if (c.conclusion === 'skipped') return 'omitido';
  return 'fallo';
}
