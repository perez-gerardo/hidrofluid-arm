import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EstadoAgente } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CredencialesService } from '@/common/credenciales/credenciales.service';
import type { UsuarioAutenticado } from '@/modules/auth/interfaces/jwt-payload.interface';
import { CONSOLA_HIGGSFIELD, HiggsfieldClient, type EstadoHiggsfield } from './higgsfield.client';
import type { GenerarImagenDto } from './dto/imagenes.dto';

const CLAVE = 'higgsfield';
const MAX_BYTES_GUARDADOS = 6 * 1024 * 1024;
const PENDIENTES = ['en_cola', 'generando'];

/** Plantillas de imagen pensadas para las promociones de Hidrofluid (el prompt final va en inglés) */
export const PLANTILLAS: Record<string, { nombre: string; base: string; necesitaEquipo?: boolean }> = {
  'fondo-taller': {
    nombre: 'Fondo de taller para promoción',
    base: 'Photorealistic modern automotive and hydraulic workshop interior, cinematic lighting, polished concrete floor, empty clean space in the center to place a product, deep navy blue and dark tones, shallow depth of field',
  },
  'producto-estudio': {
    nombre: 'Equipo en estudio',
    base: 'Professional studio product photograph of a {equipo}, centered on a seamless light grey background, soft shadows, sharp detail, premium catalog photography',
    necesitaEquipo: true,
  },
  'producto-taller': {
    nombre: 'Equipo en el taller',
    base: 'Photorealistic {equipo} standing in a modern clean workshop, dramatic cinematic lighting, premium advertising photography, wide composition with space for text on one side',
    necesitaEquipo: true,
  },
  servicio: {
    nombre: 'Técnico trabajando',
    base: 'Photorealistic technician in a navy blue work uniform servicing a {equipo} in an industrial workshop, natural light, documentary advertising style',
    necesitaEquipo: true,
  },
  libre: { nombre: 'Idea libre', base: '{idea}' },
};
const SIN_TEXTO = 'no text, no letters, no logos, no watermarks, no brand names';

/** Arma el prompt final a partir de la plantilla, el equipo y la idea del usuario (función pura) */
export function armarPrompt(plantilla: string, equipo?: string, idea?: string): string {
  const p = PLANTILLAS[plantilla];
  if (!p) throw new BadRequestException('Plantilla no válida');
  const eq = (equipo ?? '').trim();
  const id = (idea ?? '').trim();
  if (p.necesitaEquipo && !eq && !id) throw new BadRequestException('Elige un equipo o describe qué debe aparecer.');
  if (plantilla === 'libre' && id.length < 5) throw new BadRequestException('Describe la imagen con al menos 5 caracteres.');
  let texto = p.base.replace('{equipo}', eq || 'hydraulic workshop equipment').replace('{idea}', id);
  if (plantilla !== 'libre' && id) texto += `. Extra details: ${id}`;
  return `${texto}. ${SIN_TEXTO}.`.replace(/\s+/g, ' ').slice(0, 1500);
}

/** Saldo estimado: lo recargado menos lo gastado en imágenes que el proveedor cobra (función pura) */
export function calcularSaldo(recargadoUsd: number, gastadoUsd: number) {
  const disponible = Math.round((recargadoUsd - gastadoUsd) * 10000) / 10000;
  return { recargadoUsd, gastadoUsd: Math.round(gastadoUsd * 10000) / 10000, disponibleUsd: disponible };
}

const ESTADO_INTERNO: Record<string, string> = {
  queued: 'en_cola',
  in_progress: 'generando',
  completed: 'lista',
  failed: 'fallida',
  nsfw: 'fallida',
  canceled: 'fallida',
};

/**
 * Estudio de imágenes: genera imágenes para promociones con la API de Higgsfield, guarda una copia en la base
 * (las URLs del proveedor vencen a los 7 días) y lleva la cuenta del saldo, porque Higgsfield no lo informa por API.
 */
@Injectable()
export class ImagenesService {
  private readonly logger = new Logger(ImagenesService.name);
  private estimaciones = new Map<string, { usd: number; hasta: number }>();

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly credenciales: CredencialesService,
  ) {}

  get modelo() {
    return this.config.get<string>('HIGGSFIELD_MODELO')?.trim() || 'higgsfield-ai/soul/standard';
  }

  private async claves(): Promise<{ keyId: string; keySecret: string; origen: 'servidor' | 'sistema' } | null> {
    const env = this.config.get<string>('HF_CREDENTIALS')?.trim();
    if (env && env.includes(':')) {
      const [keyId, ...resto] = env.split(':');
      return { keyId, keySecret: resto.join(':'), origen: 'servidor' };
    }
    const guardada = await this.credenciales.leer<{ keyId?: string }>(CLAVE);
    if (guardada?.config.keyId && guardada.secretos.keySecret) {
      return { keyId: guardada.config.keyId, keySecret: guardada.secretos.keySecret, origen: 'sistema' };
    }
    return null;
  }

  private async cliente() {
    const c = await this.claves();
    if (!c) throw new BadRequestException('Conecta Higgsfield en el Estudio de imágenes (ID y secreto de la clave de API).');
    return new HiggsfieldClient(c.keyId, c.keySecret);
  }

  private entrada(prompt: string, formato: string) {
    return { prompt, aspect_ratio: formato, resolution: '2K', num_images: 1 };
  }

  async saldo() {
    const [recargas, gasto] = await Promise.all([
      this.prisma.recargaCredito.aggregate({ where: { proveedor: CLAVE }, _sum: { montoUsd: true } }),
      // Las fallidas no se cobran: solo cuentan las que están en proceso o listas
      this.prisma.imagenGenerada.aggregate({ where: { estado: { in: [...PENDIENTES, 'lista'] } }, _sum: { costoUsd: true } }),
    ]);
    return calcularSaldo(Number(recargas._sum.montoUsd ?? 0), Number(gasto._sum.costoUsd ?? 0));
  }

  async estado() {
    const c = await this.claves();
    const [saldo, recargas, mes] = await Promise.all([
      this.saldo(),
      this.prisma.recargaCredito.findMany({ orderBy: { createdAt: 'desc' }, take: 8, select: { id: true, montoUsd: true, nota: true, createdAt: true, usuario: { select: { nombre: true } } } }),
      this.prisma.imagenGenerada.count({ where: { estado: 'lista', createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } } }),
    ]);
    return {
      conectado: Boolean(c),
      origen: c?.origen ?? null,
      keyId: c ? this.credenciales.enmascarar(c.keyId) : null,
      modelo: this.modelo,
      consolaUrl: CONSOLA_HIGGSFIELD,
      saldo,
      imagenesEsteMes: mes,
      recargas,
      plantillas: Object.entries(PLANTILLAS).map(([id, p]) => ({ id, nombre: p.nombre, necesitaEquipo: Boolean(p.necesitaEquipo) })),
    };
  }

  async conectar(keyId: string, keySecret: string) {
    // Se prueba con una estimación: no genera nada ni cobra
    const cliente = new HiggsfieldClient(keyId.trim(), keySecret.trim());
    await cliente.estimar(this.modelo, this.entrada('test image of a workshop, no text', '1:1'));
    await this.credenciales.guardar(CLAVE, {
      config: { keyId: keyId.trim() },
      secretos: { keySecret: keySecret.trim() },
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

  /** Costo de una imagen en ese formato (se guarda una hora) */
  async estimar(formato: string): Promise<number> {
    const guardada = this.estimaciones.get(formato);
    if (guardada && guardada.hasta > Date.now()) return guardada.usd;
    const usd = await (await this.cliente()).estimar(this.modelo, this.entrada('product photo, no text', formato));
    this.estimaciones.set(formato, { usd, hasta: Date.now() + 3600_000 });
    return usd;
  }

  async generar(dto: GenerarImagenDto, usuario: UsuarioAutenticado) {
    const prompt = armarPrompt(dto.plantilla, dto.equipo, dto.idea);
    const cliente = await this.cliente();
    const costo = await this.estimar(dto.formato).catch(() => 0);
    const { disponibleUsd, recargadoUsd } = await this.saldo();
    // Con recargas registradas, se avisa antes de pedir algo que el saldo no cubre (Higgsfield dejaría la solicitud en espera)
    if (recargadoUsd > 0 && costo > 0 && disponibleUsd < costo) {
      throw new BadRequestException(`El saldo estimado (US$ ${disponibleUsd.toFixed(2)}) no alcanza para esta imagen (US$ ${costo.toFixed(3)}). Recarga en Higgsfield y registra la recarga.`);
    }
    const r = await cliente.generar(this.modelo, this.entrada(prompt, dto.formato));
    const imagen = await this.prisma.imagenGenerada.create({
      data: {
        prompt,
        plantilla: dto.plantilla,
        idea: dto.idea?.trim() || dto.equipo?.trim() || null,
        modelo: this.modelo,
        formato: dto.formato,
        estado: ESTADO_INTERNO[r.status] ?? 'en_cola',
        requestId: r.request_id,
        costoUsd: costo || null,
        usuarioId: usuario.id,
      },
      select: SELECCION,
    });
    this.logger.log(`Imagen solicitada a Higgsfield (${dto.formato}) por ${usuario.email}`);
    return aSalida(imagen);
  }

  async listar() {
    const filas = await this.prisma.imagenGenerada.findMany({ orderBy: { createdAt: 'desc' }, take: 48, select: SELECCION });
    return filas.map(aSalida);
  }

  /** Consulta al proveedor si la imagen sigue en proceso y, al terminar, guarda una copia */
  async actualizar(id: string) {
    const imagen = await this.prisma.imagenGenerada.findUnique({ where: { id }, select: { ...SELECCION, requestId: true } });
    if (!imagen) throw new NotFoundException('Imagen no encontrada');
    if (!PENDIENTES.includes(imagen.estado) || !imagen.requestId) return aSalida(imagen);

    const r: EstadoHiggsfield = await (await this.cliente()).estado(imagen.requestId);
    const estado = ESTADO_INTERNO[r.status] ?? imagen.estado;
    if (estado === 'lista') {
      const url = r.images?.[0]?.url ?? null;
      const copia = url ? await descargar(url) : null;
      const actualizada = await this.prisma.imagenGenerada.update({
        where: { id },
        data: {
          estado: url ? 'lista' : 'fallida',
          urlProveedor: url,
          expiraAt: r.expires_at ? new Date(r.expires_at) : null,
          ...(copia && { datos: copia.datos, mime: copia.mime }),
          ...(!url && { error: 'Higgsfield terminó sin devolver la imagen' }),
        },
        select: SELECCION,
      });
      return aSalida(actualizada);
    }
    if (estado === 'fallida') {
      const motivo = r.status === 'nsfw' ? 'Higgsfield rechazó la imagen por su contenido' : typeof r.error === 'string' ? r.error : r.error?.message ?? 'La generación falló';
      // Las fallidas no se cobran: el costo deja de contar en el saldo
      return aSalida(await this.prisma.imagenGenerada.update({ where: { id }, data: { estado: 'fallida', error: motivo.slice(0, 300) }, select: SELECCION }));
    }
    if (estado !== imagen.estado) return aSalida(await this.prisma.imagenGenerada.update({ where: { id }, data: { estado }, select: SELECCION }));
    return aSalida(imagen);
  }

  async archivo(id: string): Promise<{ datos: Buffer; mime: string } | { redirigir: string }> {
    const imagen = await this.prisma.imagenGenerada.findUnique({ where: { id }, select: { datos: true, mime: true, urlProveedor: true } });
    if (!imagen) throw new NotFoundException('Imagen no encontrada');
    if (imagen.datos) return { datos: Buffer.from(imagen.datos), mime: imagen.mime ?? 'image/png' };
    if (imagen.urlProveedor) return { redirigir: imagen.urlProveedor };
    throw new NotFoundException('La imagen todavía no está lista');
  }

  async borrar(id: string) {
    const imagen = await this.prisma.imagenGenerada.findUnique({ where: { id }, select: { requestId: true } });
    if (!imagen) throw new NotFoundException('Imagen no encontrada');
    await this.prisma.imagenGenerada.delete({ where: { id } });
    if (imagen.requestId) void this.cliente().then((c) => c.borrar(imagen.requestId as string)).catch(() => undefined);
    return { borrada: true };
  }

  async registrarRecarga(montoUsd: number, nota: string | undefined, usuario: UsuarioAutenticado) {
    await this.prisma.recargaCredito.create({ data: { proveedor: CLAVE, montoUsd, nota: nota?.trim() || null, usuarioId: usuario.id } });
    return this.estado();
  }
}

const SELECCION = {
  id: true,
  prompt: true,
  plantilla: true,
  idea: true,
  formato: true,
  estado: true,
  urlProveedor: true,
  expiraAt: true,
  mime: true,
  costoUsd: true,
  error: true,
  createdAt: true,
  usuario: { select: { nombre: true } },
} as const;

type FilaImagen = {
  id: string;
  prompt: string;
  plantilla: string | null;
  idea: string | null;
  formato: string;
  estado: string;
  urlProveedor: string | null;
  expiraAt: Date | null;
  mime: string | null;
  costoUsd: unknown;
  error: string | null;
  createdAt: Date;
  usuario: { nombre: string };
};

function aSalida(f: FilaImagen) {
  return {
    id: f.id,
    prompt: f.prompt,
    plantilla: f.plantilla,
    idea: f.idea,
    formato: f.formato,
    estado: f.estado,
    // La copia guardada se sirve desde el sistema; si no se pudo guardar, la del proveedor (vence)
    guardada: Boolean(f.mime),
    urlProveedor: f.urlProveedor,
    expiraAt: f.expiraAt,
    costoUsd: f.costoUsd == null ? null : Number(f.costoUsd),
    error: f.error,
    createdAt: f.createdAt,
    autor: f.usuario.nombre,
  };
}

async function descargar(url: string): Promise<{ datos: Buffer; mime: string } | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!res.ok) return null;
    const mime = (res.headers.get('content-type') ?? 'image/png').split(';')[0];
    if (!mime.startsWith('image/')) return null;
    const datos = Buffer.from(await res.arrayBuffer());
    return datos.length <= MAX_BYTES_GUARDADOS ? { datos, mime } : null;
  } catch {
    return null;
  }
}
