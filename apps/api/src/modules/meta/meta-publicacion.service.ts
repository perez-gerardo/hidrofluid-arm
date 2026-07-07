import { BadRequestException, Injectable } from '@nestjs/common';
import { EstadoAgente, Plataforma } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { MetaCredencialesService } from './meta-credenciales.service';
import { MetaGraphService } from './meta-graph.service';
import { MetaGraphError } from './errors/meta-graph.error';

export interface ContenidoAPublicar {
  id: string;
  imagenUrl: string;
  caption: string;
  plataforma: Plataforma[];
}

@Injectable()
export class MetaPublicacionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credenciales: MetaCredencialesService,
    private readonly metaGraph: MetaGraphService,
  ) {}

  /**
   * Publica un contenido en cada plataforma solicitada de forma independiente
   * (Promise.allSettled): un fallo en Instagram nunca revierte el éxito ya logrado en
   * Facebook. Omite plataformas que ya están en CONECTADO (evita duplicar el post en
   * Facebook si el usuario reintenta tras un fallo parcial).
   */
  async publicarContenido(contenido: ContenidoAPublicar) {
    const creds = await this.credenciales.obtenerCredencialesDescifradas();
    if (!creds) {
      throw new BadRequestException('Configura las credenciales de Meta en Agentes antes de publicar');
    }

    const existentes = await this.prisma.publicacionRedSocial.findMany({
      where: { contenidoId: contenido.id },
    });
    const yaPublicadas = new Set(
      existentes.filter((p) => p.estado === EstadoAgente.CONECTADO).map((p) => p.plataforma),
    );

    const plataformasAIntentar = contenido.plataforma.filter((p) => !yaPublicadas.has(p));

    await Promise.allSettled(
      plataformasAIntentar.map((plataforma) => this.publicarEnPlataforma(contenido, plataforma, creds)),
    );

    return this.prisma.publicacionRedSocial.findMany({ where: { contenidoId: contenido.id } });
  }

  private async publicarEnPlataforma(
    contenido: ContenidoAPublicar,
    plataforma: Plataforma,
    creds: { pageId: string; pageAccessToken: string; igBusinessAccountId: string | null },
  ) {
    const fila = await this.prisma.publicacionRedSocial.upsert({
      where: { contenidoId_plataforma: { contenidoId: contenido.id, plataforma } },
      create: { contenidoId: contenido.id, plataforma, estado: EstadoAgente.NO_CONFIGURADO, intentos: 1 },
      update: { intentos: { increment: 1 } },
    });

    if (plataforma === Plataforma.THREADS) {
      await this.prisma.publicacionRedSocial.update({
        where: { id: fila.id },
        data: { estado: EstadoAgente.ERROR, ultimoError: 'Threads no está conectado todavía' },
      });
      return;
    }

    try {
      const resultado =
        plataforma === Plataforma.FACEBOOK
          ? await this.metaGraph.publicarFotoFacebook(creds.pageId, creds.pageAccessToken, contenido.imagenUrl, contenido.caption)
          : await this.publicarInstagramConValidacion(contenido, creds);

      await this.prisma.publicacionRedSocial.update({
        where: { id: fila.id },
        data: {
          estado: EstadoAgente.CONECTADO,
          postId: resultado.postId,
          postUrl: resultado.postUrl,
          ultimoError: null,
          publicadoAt: new Date(),
        },
      });
    } catch (err) {
      const mensaje = err instanceof MetaGraphError ? err.message : err instanceof Error ? err.message : 'Error desconocido';
      await this.prisma.publicacionRedSocial.update({
        where: { id: fila.id },
        data: { estado: EstadoAgente.ERROR, ultimoError: mensaje },
      });
    }
  }

  /** Elimina en Meta todos los posts que estén CONECTADO. Best-effort: nunca lanza. */
  async eliminarPostsPublicados(publicaciones: { plataforma: Plataforma; postId: string | null; estado: string }[]) {
    const creds = await this.credenciales.obtenerCredencialesDescifradas().catch(() => null);
    if (!creds) return;

    const publicadas = publicaciones.filter((p) => p.estado === EstadoAgente.CONECTADO && p.postId);
    await Promise.allSettled(
      publicadas.map((p) => this.metaGraph.eliminarPost(p.postId!, creds.pageAccessToken)),
    );
  }

  private async publicarInstagramConValidacion(
    contenido: ContenidoAPublicar,
    creds: { pageAccessToken: string; igBusinessAccountId: string | null },
  ) {
    if (!creds.igBusinessAccountId) {
      throw new MetaGraphError('Configura el Instagram Business Account ID en Agentes antes de publicar en Instagram');
    }
    return this.metaGraph.publicarInstagram(creds.igBusinessAccountId, creds.pageAccessToken, contenido.imagenUrl, contenido.caption);
  }
}
