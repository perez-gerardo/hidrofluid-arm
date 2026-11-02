import { Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheService } from '@/modules/cache/cache.service';
import { Rubro } from './rubros';

export interface Coordenadas {
  lat: number;
  lng: number;
  nombre: string;
}

/** Negocio tal como viene de OpenStreetMap, antes de puntuarlo */
export interface LugarOsm {
  osmId: string;
  nombre: string;
  lat: number;
  lng: number;
  direccion: string | null;
  distrito: string | null;
  telefono: string | null;
  sitioWeb: string | null;
  email: string | null;
}

export type FuenteOsm = 'OVERPASS' | 'NOMINATIM';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const MAX_RESULTADOS = 150;

/** Caja de Lima Metropolitana y el Callao: sirve para no confundir "Surco" con el Surco de Huarochirí */
const LIMA_METROPOLITANA = { latMin: -12.55, latMax: -11.7, lngMin: -77.2, lngMax: -76.65 };
const enLimaMetropolitana = (lat: number, lng: number) =>
  lat >= LIMA_METROPOLITANA.latMin && lat <= LIMA_METROPOLITANA.latMax && lng >= LIMA_METROPOLITANA.lngMin && lng <= LIMA_METROPOLITANA.lngMax;

type Tags = Record<string, string | undefined>;

interface ElementoOverpass {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Tags;
}

interface ResultadoNominatim {
  osm_type: 'node' | 'way' | 'relation';
  osm_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  category: string;
  type: string;
  address?: Tags;
  extratags?: Tags | null;
}

/**
 * Cliente de las APIs públicas y gratuitas de OpenStreetMap.
 * Política de uso de Nominatim: máximo 1 consulta por segundo, User-Agent identificable y
 * resultados guardados en caché — por eso el throttle y la caché de geocodificación.
 */
@Injectable()
export class OsmService {
  private readonly logger = new Logger(OsmService.name);
  private readonly userAgent: string;
  private ultimaLlamadaNominatim = 0;

  constructor(
    config: ConfigService,
    private readonly cache: CacheService,
  ) {
    const contacto = config.get<string>('OSM_CONTACT_EMAIL', 'hidrofluid@hotmail.com');
    this.userAgent = `HidrofluidServiceAI/1.0 (${contacto})`;
  }

  async geocodificar(ubicacion: string): Promise<Coordenadas> {
    const clave = `osm:geo:${ubicacion.trim().toLowerCase()}`;
    const cacheado = await this.cache.obtener<Coordenadas>(clave);
    if (cacheado) return cacheado;

    const resultados = await this.nominatim({ q: ubicacion, limit: '5' });
    if (resultados.length === 0) {
      throw new NotFoundException(`No se encontró la ubicación "${ubicacion}" en Perú. Prueba con distrito y ciudad, ej. "Ate, Lima".`);
    }
    // Si el usuario escribió "Lima", se prefiere el resultado que cae dentro de Lima Metropolitana
    const r = (/lima|callao/i.test(ubicacion) && resultados.find((x) => enLimaMetropolitana(Number(x.lat), Number(x.lon)))) || resultados[0];
    const coordenadas = { lat: Number(r.lat), lng: Number(r.lon), nombre: r.display_name };
    await this.cache.guardar(clave, coordenadas, 7 * 24 * 3600);
    return coordenadas;
  }

  /** Nombre legible de unas coordenadas (ej. las del GPS del navegador) */
  async nombreDeCoordenadas(lat: number, lng: number): Promise<string> {
    const clave = `osm:rev:${lat.toFixed(4)},${lng.toFixed(4)}`;
    const cacheado = await this.cache.obtener<string>(clave);
    if (cacheado) return cacheado;
    try {
      const espera = this.ultimaLlamadaNominatim + 1_100 - Date.now();
      if (espera > 0) await new Promise((r) => setTimeout(r, espera));
      this.ultimaLlamadaNominatim = Date.now();
      const url = `https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ lat: String(lat), lon: String(lng), format: 'jsonv2', zoom: '16' })}`;
      const res = await fetch(url, { headers: { 'User-Agent': this.userAgent, 'Accept-Language': 'es' }, signal: AbortSignal.timeout(10_000) });
      const cuerpo = (await res.json()) as { display_name?: string };
      const nombre = cuerpo.display_name ?? `Tu ubicación (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
      await this.cache.guardar(clave, nombre, 24 * 3600);
      return nombre;
    } catch {
      return `Tu ubicación (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    }
  }

  /** Busca negocios del rubro alrededor de un punto. Overpass primero; si falla o no trae nada, Nominatim. */
  async buscarNegocios(centro: { lat: number; lng: number }, radioMetros: number, rubro: Rubro): Promise<{ lugares: LugarOsm[]; fuente: FuenteOsm }> {
    try {
      const lugares = await this.buscarConOverpass(centro, radioMetros, rubro);
      if (lugares.length > 0) return { lugares, fuente: 'OVERPASS' };
      this.logger.warn('Overpass respondió sin resultados; se prueba Nominatim');
    } catch (error) {
      this.logger.warn(`Overpass no disponible (${(error as Error).message}); se usa Nominatim como respaldo`);
    }
    try {
      const lugares = await this.buscarConNominatim(centro, radioMetros, rubro);
      return { lugares, fuente: 'NOMINATIM' };
    } catch (error) {
      this.logger.error(`Nominatim también falló: ${(error as Error).message}`);
      throw new ServiceUnavailableException('Los servidores de OpenStreetMap no responden en este momento. Intenta de nuevo en unos minutos.');
    }
  }

  private async buscarConOverpass(centro: { lat: number; lng: number }, radioMetros: number, rubro: Rubro): Promise<LugarOsm[]> {
    const alrededor = `(around:${radioMetros},${centro.lat},${centro.lng})`;
    const consultas = rubro.overpass.map((filtro) => `nwr${filtro}["name"]${alrededor};`).join('');
    const query = `[out:json][timeout:20];(${consultas});out center tags ${MAX_RESULTADOS};`;

    const res = await fetch(OVERPASS_URL, {
      method: 'POST',
      headers: { 'User-Agent': this.userAgent, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const cuerpo = (await res.json()) as { elements: ElementoOverpass[] };

    return cuerpo.elements
      .map((e) => this.desdeOverpass(e))
      .filter((l): l is LugarOsm => l !== null);
  }

  private async buscarConNominatim(centro: { lat: number; lng: number }, radioMetros: number, rubro: Rubro): Promise<LugarOsm[]> {
    const dLat = radioMetros / 111_320;
    const dLng = radioMetros / (111_320 * Math.cos((centro.lat * Math.PI) / 180));
    const viewbox = [centro.lng - dLng, centro.lat + dLat, centro.lng + dLng, centro.lat - dLat].join(',');

    const porId = new Map<string, LugarOsm>();
    for (const frase of rubro.nominatim.frases) {
      const resultados = await this.nominatim({
        q: frase,
        limit: '40',
        viewbox,
        bounded: '1',
        extratags: '1',
        addressdetails: '1',
      });
      for (const r of resultados) {
        if (!this.categoriaAceptada(r, rubro.nominatim.categorias)) continue;
        const lugar = this.desdeNominatim(r);
        if (lugar) porId.set(lugar.osmId, lugar);
      }
    }
    return [...porId.values()];
  }

  private categoriaAceptada(r: ResultadoNominatim, categorias: string[]): boolean {
    return categorias.some((c) => {
      const [clave, valor] = c.split('=');
      return r.category === clave && (valor === '*' || r.type === valor);
    });
  }

  private async nominatim(params: Record<string, string>): Promise<ResultadoNominatim[]> {
    const espera = this.ultimaLlamadaNominatim + 1_100 - Date.now();
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    this.ultimaLlamadaNominatim = Date.now();

    const url = `${NOMINATIM_URL}?${new URLSearchParams({ format: 'jsonv2', countrycodes: 'pe', ...params })}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': this.userAgent, 'Accept-Language': 'es' },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new ServiceUnavailableException(`Nominatim respondió HTTP ${res.status}`);
    return (await res.json()) as ResultadoNominatim[];
  }

  private desdeOverpass(e: ElementoOverpass): LugarOsm | null {
    const lat = e.lat ?? e.center?.lat;
    const lng = e.lon ?? e.center?.lon;
    const t = e.tags ?? {};
    if (lat === undefined || lng === undefined || !t.name) return null;
    const calle = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
    return {
      osmId: `${e.type}/${e.id}`,
      nombre: t.name,
      lat,
      lng,
      direccion: calle || null,
      distrito: t['addr:district'] ?? t['addr:suburb'] ?? t['addr:city'] ?? null,
      telefono: t.phone ?? t['contact:phone'] ?? t.mobile ?? null,
      sitioWeb: t.website ?? t['contact:website'] ?? null,
      email: t.email ?? t['contact:email'] ?? null,
    };
  }

  private desdeNominatim(r: ResultadoNominatim): LugarOsm | null {
    const nombre = r.name?.trim();
    if (!nombre) return null;
    const a = r.address ?? {};
    const x = r.extratags ?? {};
    const calle = [a.road, a.house_number].filter(Boolean).join(' ');
    return {
      osmId: `${r.osm_type}/${r.osm_id}`,
      nombre,
      lat: Number(r.lat),
      lng: Number(r.lon),
      direccion: calle || null,
      distrito: a.suburb ?? a.city_district ?? a.city ?? null,
      telefono: x.phone ?? x['contact:phone'] ?? x.mobile ?? null,
      sitioWeb: x.website ?? x['contact:website'] ?? null,
      email: x.email ?? x['contact:email'] ?? null,
    };
  }
}
