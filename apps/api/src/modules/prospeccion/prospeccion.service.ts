import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EtapaComercial, OrigenContacto, Prisma, TipoCliente } from '@prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import { CacheService } from '@/modules/cache/cache.service';
import { OsmService } from './osm.service';
import { RUBROS, obtenerRubro } from './rubros';
import { RazonPuntaje, SEDE_HIDROFLUID, calcularPuntajeAjuste, distanciaKm, normalizarTelefono } from './puntaje';
import { BuscarProspectosDto } from './dto/buscar-prospectos.dto';
import { EnviarPresentacionDto } from './dto/enviar-presentacion.dto';
import { htmlCorreoMarca, parrafosHtml } from '@/common/correo/marca';
import { enviarCorreoBrevo } from '@/common/correo/brevo';
import { ImportarProspectosDto } from './dto/importar-prospectos.dto';

export interface NegocioEncontrado {
  osmId: string;
  nombre: string;
  rubro: string;
  lat: number;
  lng: number;
  direccion: string | null;
  distrito: string | null;
  telefono: string | null;
  sitioWeb: string | null;
  email: string | null;
  /** Distancia al punto buscado (tu ubicación o la dirección escrita) */
  distanciaKm: number;
  /** Distancia a la sede de Hidrofluid (usada en el puntaje) */
  distanciaSedeKm: number;
  puntaje: number;
  razones: RazonPuntaje[];
  yaEnCrm: boolean;
}

@Injectable()
export class ProspeccionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly osm: OsmService,
    private readonly cache: CacheService,
  ) {}

  rubros() {
    return RUBROS.map(({ id, nombre, motivo, prioridad, grupo }) => ({ id, nombre, motivo, prioridad, grupo }));
  }

  async buscar(dto: BuscarProspectosDto, usuarioId: string) {
    const rubro = obtenerRubro(dto.rubro)!;
    const radioMetros = (dto.radioKm ?? 3) * 1000;
    const porGps = dto.lat !== undefined && dto.lng !== undefined;
    const centro = porGps
      ? { lat: dto.lat!, lng: dto.lng!, nombre: await this.osm.nombreDeCoordenadas(dto.lat!, dto.lng!) }
      : await this.osm.geocodificar(dto.ubicacion!);
    const { lugares: encontrados, fuente } = await this.osm.buscarNegocios(centro, radioMetros, rubro);
    // El respaldo de Nominatim busca en un cuadrado: se descarta lo que cae fuera del círculo
    const lugares = encontrados.filter((l) => distanciaKm(centro, l) * 1000 <= radioMetros);

    const enCrm = await this.prisma.cliente.findMany({
      where: { osmId: { in: lugares.map((l) => l.osmId) } },
      select: { osmId: true },
    });
    const idsEnCrm = new Set(enCrm.map((c) => c.osmId));

    const negocios: NegocioEncontrado[] = lugares
      .map((l) => {
        const telefono = normalizarTelefono(l.telefono);
        const { puntaje, razones } = calcularPuntajeAjuste({ ...l, telefono }, rubro);
        return {
          ...l,
          telefono,
          rubro: rubro.nombre,
          distanciaKm: Math.round(distanciaKm(centro, l) * 10) / 10,
          distanciaSedeKm: Math.round(distanciaKm(SEDE_HIDROFLUID, l) * 10) / 10,
          puntaje,
          razones,
          yaEnCrm: idsEnCrm.has(l.osmId),
        };
      })
      .sort((a, b) => (porGps ? a.distanciaKm - b.distanciaKm : b.puntaje - a.puntaje || a.distanciaKm - b.distanciaKm));

    const busqueda = await this.prisma.busquedaGeo.create({
      data: {
        ubicacion: centro.nombre,
        rubro: rubro.id,
        lat: centro.lat,
        lng: centro.lng,
        radioMetros,
        proveedor: fuente,
        total: negocios.length,
        resultados: negocios as unknown as Prisma.InputJsonValue,
        creadoPorId: usuarioId,
      },
    });

    return {
      busquedaId: busqueda.id,
      ubicacion: centro.nombre,
      porGps,
      centro: { lat: centro.lat, lng: centro.lng },
      radioMetros,
      fuente,
      negocios,
    };
  }

  /** Pasa al CRM, como PROSPECTO, los negocios elegidos de una búsqueda ya guardada */
  async importar(dto: ImportarProspectosDto) {
    const busqueda = await this.prisma.busquedaGeo.findUnique({ where: { id: dto.busquedaId } });
    if (!busqueda) throw new NotFoundException('Búsqueda no encontrada');

    // Se importa desde lo que guardó el servidor, no desde lo que envía el navegador
    const elegidos = (busqueda.resultados as unknown as NegocioEncontrado[]).filter((n) => dto.osmIds.includes(n.osmId));

    const { count } = await this.prisma.cliente.createMany({
      data: elegidos.map((n) => ({
        tipoCliente: TipoCliente.EMPRESA,
        nombre: n.nombre,
        telefono: n.telefono,
        email: n.email,
        direccion: n.direccion,
        sitioWeb: n.sitioWeb,
        rubro: n.rubro,
        distrito: n.distrito,
        lat: n.lat,
        lng: n.lng,
        osmId: n.osmId,
        etapa: EtapaComercial.PROSPECTO,
        origen: OrigenContacto.GEO,
        puntaje: n.puntaje,
        puntajeRazones: n.razones as unknown as Prisma.InputJsonValue,
      })),
      skipDuplicates: true,
    });

    await this.cache.eliminarPrefijo('clientes:');
    return { importados: count, omitidos: elegidos.length - count };
  }

  historial() {
    return this.prisma.busquedaGeo.findMany({
      select: { id: true, ubicacion: true, rubro: true, radioMetros: true, proveedor: true, total: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  /**
   * Correo de presentación a los negocios elegidos que tienen correo público. Se envía uno por uno ({negocio} se
   * reemplaza por su nombre) y, si el negocio ya está en el CRM, queda anotado en su ficha.
   */
  async enviarPresentacion(dto: EnviarPresentacionDto) {
    const logger = new Logger('Presentacion');
    const unicos = [...new Map(dto.destinatarios.map((d) => [d.email.trim().toLowerCase(), d])).values()];
    const resultado: { email: string; ok: boolean; error?: string }[] = [];
    for (const d of unicos) {
      const email = d.email.trim().toLowerCase();
      try {
        await enviarCorreoBrevo({
          para: email,
          nombre: d.nombre,
          asunto: dto.asunto.replaceAll('{negocio}', d.nombre),
          html: htmlCorreoMarca({ cuerpoHtml: parrafosHtml(dto.mensaje.replaceAll('{negocio}', d.nombre)), banner: true, pieBaja: true }),
        });
        const cliente = await this.prisma.cliente.findFirst({ where: { email }, select: { id: true, notas: true } });
        if (cliente) {
          const nota = `Presentación por correo enviada (${new Date().toLocaleDateString('es-PE', { timeZone: 'America/Lima' })}): ${dto.asunto}`;
          await this.prisma.cliente.update({ where: { id: cliente.id }, data: { notas: [cliente.notas, nota].filter(Boolean).join('\n') } });
        }
        resultado.push({ email, ok: true });
      } catch (e) {
        logger.warn(`No se pudo enviar la presentación a ${email}: ${e instanceof Error ? e.message : e}`);
        resultado.push({ email, ok: false, error: e instanceof Error ? e.message : 'Error desconocido' });
      }
    }
    return { enviados: resultado.filter((r) => r.ok).length, fallidos: resultado.filter((r) => !r.ok) };
  }
}
