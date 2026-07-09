import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EstadoContenido, EstadoOT, Plataforma, Prisma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CloudinaryService } from '@/modules/cloudinary/cloudinary.service';
import { MetaPublicacionService } from '@/modules/meta/meta-publicacion.service';
import { RedisCacheService } from '@/modules/cache/redis-cache.service';
import { CreateContenidoDto } from './dto/create-contenido.dto';
import { UpdateContenidoDto } from './dto/update-contenido.dto';

const MARKETING_CACHE_TTL = 25; // segundos

const CONTENIDO_INCLUDE = {
  orden: {
    select: {
      id: true,
      numero: true,
      estado: true,
      problemaReportado: true,
      diagnostico: true,
      trabajoRealizado: true,
      observaciones: true,
      cliente: { select: { id: true, nombre: true } },
      imagenes: { select: { id: true, url: true, tipo: true, nombre: true }, orderBy: { createdAt: 'asc' } },
    },
  },
  publicaciones: true,
} satisfies Prisma.ContenidoMarketingInclude;

@Injectable()
export class MarketingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinary: CloudinaryService,
    private readonly metaPublicacion: MetaPublicacionService,
    private readonly cache: RedisCacheService,
  ) {}

  async listar(estado?: EstadoContenido) {
    const clave = `marketing:lista:${estado ?? 'todos'}`;
    const cacheado = await this.cache.obtener<Awaited<ReturnType<typeof this.prisma.contenidoMarketing.findMany>>>(clave);
    if (cacheado) return cacheado;

    const datos = await this.prisma.contenidoMarketing.findMany({
      where: estado ? { estado } : {},
      include: CONTENIDO_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    await this.cache.guardar(clave, datos, MARKETING_CACHE_TTL);
    return datos;
  }

  async buscarPorId(id: string) {
    const contenido = await this.prisma.contenidoMarketing.findUnique({
      where: { id },
      include: CONTENIDO_INCLUDE,
    });

    if (!contenido) {
      throw new NotFoundException(`Contenido de marketing con id ${id} no encontrado`);
    }

    return contenido;
  }

  async listarAssetsCloudinary(limit = 80) {
    return this.cloudinary.listarImagenes(limit);
  }

  async crearManual(dto: CreateContenidoDto) {
    await this.validarOrdenSiExiste(dto.ordenId);
    this.validarContenidoBase(dto.texto, dto.hashtags);

    const nuevo = await this.prisma.contenidoMarketing.create({
      data: {
        ordenId: dto.ordenId,
        titulo: dto.titulo.trim(),
        texto: dto.texto.trim(),
        hashtags: this.normalizarHashtags(dto.hashtags),
        imagenUrl: dto.imagenUrl,
        plataforma: dto.plataforma,
        estado: EstadoContenido.BORRADOR,
      },
      include: CONTENIDO_INCLUDE,
    });
    await this.invalidarCache();
    return nuevo;
  }

  async prepararDesdeOrden(ordenId: string) {
    // El listener de 'ot.completada' (más abajo) llama a este mismo método de forma asíncrona
    // justo cuando se cierra la OT. Si un admin pide el borrador "a mano" en ese mismo instante,
    // un simple "buscar si existe, si no crear" puede correr dos veces en paralelo y duplicar el
    // contenido (confirmado con un test E2E). El advisory lock por ordenId serializa ambas rutas.
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`contenido-orden-${ordenId}`}))`;

      const orden = await tx.ordenTrabajo.findUnique({
        where: { id: ordenId },
        include: {
          cliente: { select: { nombre: true } },
          imagenes: { select: { url: true, tipo: true }, orderBy: { createdAt: 'asc' } },
        },
      });

      if (!orden) {
        throw new NotFoundException(`Orden de trabajo con id ${ordenId} no encontrada`);
      }

      if (orden.estado !== EstadoOT.COMPLETADA) {
        throw new BadRequestException('Solo se prepara contenido comercial desde OTs COMPLETADAS');
      }

      if (!orden.trabajoRealizado?.trim()) {
        throw new BadRequestException('La OT debe tener trabajo realizado antes de generar contenido');
      }

      const existente = await tx.contenidoMarketing.findFirst({
        where: { ordenId: orden.id, estado: { in: [EstadoContenido.BORRADOR, EstadoContenido.APROBADO, EstadoContenido.PUBLICADO] } },
      });

      if (existente) {
        return tx.contenidoMarketing.findUniqueOrThrow({ where: { id: existente.id }, include: CONTENIDO_INCLUDE });
      }

      return tx.contenidoMarketing.create({
        data: {
          ordenId: orden.id,
          titulo: `Servicio tecnico finalizado - ${orden.numero}`,
          texto: this.crearCaptionOperativo(orden),
          hashtags: ['#Hidrofluid', '#ServicioTecnico', '#MantenimientoIndustrial', '#Peru'],
          imagenUrl: orden.imagenes[0]?.url,
          plataforma: ['FACEBOOK', 'INSTAGRAM'],
          estado: EstadoContenido.BORRADOR,
        },
        include: CONTENIDO_INCLUDE,
      });
    });
  }

  async actualizar(id: string, dto: UpdateContenidoDto) {
    const actual = await this.buscarPorId(id);
    if (actual.estado !== EstadoContenido.BORRADOR) {
      throw new BadRequestException('Solo se puede editar contenido en estado BORRADOR');
    }

    if (dto.texto || dto.hashtags) {
      this.validarContenidoBase(dto.texto ?? actual.texto, dto.hashtags ?? actual.hashtags);
    }

    const actualizado = await this.prisma.contenidoMarketing.update({
      where: { id },
      data: {
        titulo: dto.titulo?.trim(),
        texto: dto.texto?.trim(),
        hashtags: dto.hashtags ? this.normalizarHashtags(dto.hashtags) : undefined,
        imagenUrl: dto.imagenUrl,
        plataforma: dto.plataforma,
      },
      include: CONTENIDO_INCLUDE,
    });
    await this.invalidarCache();
    return actualizado;
  }

  /** Botón manual "Publicar en redes" — sirve para reintentar cuando el intento automático
   * de aprobar() falló (sin credenciales, sin imagen, error de Meta, etc). */
  async publicar(id: string) {
    const contenido = await this.buscarPorId(id);
    if (contenido.estado !== EstadoContenido.APROBADO) {
      throw new BadRequestException('Solo contenido APROBADO puede publicarse');
    }

    const resultado = await this.intentarPublicarEnMeta(contenido);
    if (!resultado.exito) {
      throw new BadRequestException(resultado.mensaje);
    }

    return this.buscarPorId(id);
  }

  /** Centraliza la llamada real a Meta — la usan aprobar() (automático) y publicar() (manual,
   * para reintentar). Nunca lanza: devuelve { exito, mensaje } para que el caller decida si
   * eso es un error duro (publicar()) o algo recuperable que deja el contenido en APROBADO
   * (aprobar()). El caption SIEMPRE incluye el texto/descripción real + los hashtags reales
   * del contenido — nunca un texto genérico. */
  private async intentarPublicarEnMeta(contenido: {
    id: string;
    imagenUrl: string | null;
    texto: string;
    hashtags: string[];
    plataforma: Plataforma[];
  }): Promise<{ exito: boolean; mensaje?: string }> {
    if (!contenido.imagenUrl) {
      return { exito: false, mensaje: 'El contenido necesita una imagen pública para publicarse en Meta' };
    }

    try {
      const publicaciones = await this.metaPublicacion.publicarContenido({
        id: contenido.id,
        imagenUrl: contenido.imagenUrl,
        caption: this.armarCaptionConHashtags(contenido.texto, contenido.hashtags),
        plataforma: contenido.plataforma,
      });

      const huboExito = publicaciones.some((p) => p.estado === 'CONECTADO');
      if (!huboExito) {
        const errores = publicaciones.map((p) => `${p.plataforma}: ${p.ultimoError ?? 'error desconocido'}`).join(' / ');
        return { exito: false, mensaje: `No se pudo publicar en ninguna plataforma. ${errores}` };
      }

      await this.prisma.contenidoMarketing.update({
        where: { id: contenido.id },
        data: { estado: EstadoContenido.PUBLICADO, publicadoAt: new Date() },
      });
      return { exito: true };
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'Error desconocido al publicar en Meta';
      return { exito: false, mensaje };
    }
  }

  async subirArchivo(
    file: Express.Multer.File,
    titulo?: string,
    plataforma: Plataforma[] = ['FACEBOOK', 'INSTAGRAM'],
  ) {
    if (!file) {
      throw new BadRequestException('Archivo requerido');
    }

    const buffer = file.buffer ?? (file.path ? await import('fs').then((fs) => fs.readFileSync(file.path)) : null);
    if (!buffer?.length) {
      throw new BadRequestException('No se pudo leer el archivo');
    }

    const media = await this.cloudinary.subirMedia(buffer, file.mimetype);

    const esVideo = media.tipo === 'VIDEO';
    const tituloFinal = titulo?.trim() || (esVideo ? 'Video subido al banco' : 'Imagen subida al banco');
    const textoBase = esVideo
      ? 'Material audiovisual cargado por el equipo comercial de HIDROFLUID SERVICE S.A.C. Listo para revisión y publicación en redes sociales.'
      : 'Material visual cargado por el equipo comercial de HIDROFLUID SERVICE S.A.C. Listo para revisión y publicación en redes sociales.';

    const nuevo = await this.prisma.contenidoMarketing.create({
      data: {
        titulo: tituloFinal,
        texto: textoBase,
        hashtags: ['#Hidrofluid', '#ServicioTecnico', '#Peru'],
        imagenUrl: media.url,
        plataforma,
        estado: EstadoContenido.BORRADOR,
      },
      include: CONTENIDO_INCLUDE,
    });
    await this.invalidarCache();
    return nuevo;
  }

  /** Aprobar y publicar son un solo paso: en cuanto se aprueba, se intenta publicar de
   * inmediato en Meta. Si el intento falla (sin credenciales, sin imagen, error de la API),
   * el contenido se queda en APROBADO — nunca se pierde el trabajo de aprobación — y el botón
   * "Publicar en redes" del frontend (ya condicionado a estado === APROBADO) sirve como
   * reintento manual sin tener que volver a aprobar nada. */
  async aprobar(id: string) {
    const contenido = await this.buscarPorId(id);
    if (contenido.estado !== EstadoContenido.BORRADOR) {
      throw new BadRequestException('Solo se puede aprobar contenido en BORRADOR');
    }

    this.validarContenidoBase(contenido.texto, contenido.hashtags);

    await this.prisma.contenidoMarketing.update({
      where: { id },
      data: { estado: EstadoContenido.APROBADO },
    });

    await this.intentarPublicarEnMeta(contenido);
    await this.invalidarCache();
    return this.buscarPorId(id);
  }

  async rechazar(id: string) {
    // Rechazar = eliminar permanentemente (no queda rastro en la BD ni en redes)
    await this.eliminar(id);
    return { eliminado: true, mensaje: 'Publicacion rechazada y eliminada permanentemente.' };
  }

  async eliminar(id: string) {
    const contenido = await this.buscarPorId(id);

    // Si había posts reales en Meta, eliminarlos antes de borrar el registro
    if (contenido.publicaciones && contenido.publicaciones.length > 0) {
      await this.metaPublicacion.eliminarPostsPublicados(contenido.publicaciones);
    }

    await this.prisma.contenidoMarketing.delete({ where: { id } });
    await this.invalidarCache();
    return { eliminado: true, mensaje: 'Publicacion eliminada permanentemente.' };
  }

  private async invalidarCache() {
    const claves = ['marketing:lista:todos', ...Object.values(EstadoContenido).map((e) => `marketing:lista:${e}`)];
    await this.cache.eliminar(...claves);
  }

  @OnEvent('ot.completada')
  async onOrdenCompletada(payload: { otId: string }) {
    try {
      await this.prepararDesdeOrden(payload.otId);
    } catch {
      // La automatizacion no debe romper el cierre operativo de la OT.
    }
  }

  private async validarOrdenSiExiste(ordenId?: string) {
    if (!ordenId) return;

    const orden = await this.prisma.ordenTrabajo.findUnique({ where: { id: ordenId } });
    if (!orden) {
      throw new NotFoundException(`Orden de trabajo con id ${ordenId} no encontrada`);
    }
    if (orden.estado !== EstadoOT.COMPLETADA) {
      throw new BadRequestException('El contenido ligado a una OT requiere una OT COMPLETADA');
    }
  }

  private validarContenidoBase(texto: string, hashtags: string[]) {
    if (texto.trim().length < 20) {
      throw new BadRequestException('El texto comercial debe tener al menos 20 caracteres');
    }
    if (hashtags.length === 0 || hashtags.length > 25) {
      throw new BadRequestException('Debe tener entre 1 y 25 hashtags');
    }
  }

  private normalizarHashtags(hashtags: string[]) {
    return [...new Set(hashtags
      .map((tag) => tag.trim())
      .filter(Boolean)
      .map((tag) => tag.startsWith('#') ? tag : `#${tag}`))]
      .slice(0, 25);
  }

  private crearCaptionOperativo(orden: {
    cliente: { nombre: string };
    trabajoRealizado: string | null;
    diagnostico: string | null;
    observaciones: string | null;
  }) {
    const partes = [
      `Trabajo tecnico realizado por HIDROFLUID SERVICE S.A.C. para ${orden.cliente.nombre}.`,
      orden.diagnostico ? `Diagnostico: ${orden.diagnostico}.` : null,
      `Servicio ejecutado: ${orden.trabajoRealizado}.`,
      orden.observaciones ? `Observaciones: ${orden.observaciones}.` : null,
      'Atencion especializada en mantenimiento, reparacion y soporte tecnico industrial.',
    ].filter(Boolean);

    return partes.join('\n\n');
  }

  /** Meta Graph API no separa texto de hashtags — hay que concatenarlos en un solo caption */
  private armarCaptionConHashtags(texto: string, hashtags: string[]) {
    return `${texto}\n\n${hashtags.join(' ')}`;
  }
}
