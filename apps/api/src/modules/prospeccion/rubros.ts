/**
 * Rubros que compran los servicios de Hidrofluid (hidrolavadoras, motores eléctricos,
 * sistemas hidráulicos, refrigeración). Cada rubro sabe cómo buscarse en OpenStreetMap:
 * - `overpass`: filtros de etiquetas OSM (fuente principal, más precisa)
 * - `nominatim`: frases de búsqueda + categorías aceptadas (respaldo si Overpass está caído)
 */
export type PrioridadRubro = 'ALTA' | 'MEDIA';

export interface Rubro {
  id: string;
  nombre: string;
  /** Por qué es cliente potencial de Hidrofluid — se muestra en el puntaje */
  motivo: string;
  prioridad: PrioridadRubro;
  overpass: string[];
  nominatim: { frases: string[]; categorias: string[] };
}

export const RUBROS: Rubro[] = [
  {
    id: 'lavadero',
    nombre: 'Lavaderos de autos',
    motivo: 'usan hidrolavadoras Karcher todo el día',
    prioridad: 'ALTA',
    overpass: ['["amenity"="car_wash"]'],
    nominatim: { frases: ['car wash', 'lavado de autos'], categorias: ['amenity=car_wash'] },
  },
  {
    id: 'taller',
    nombre: 'Talleres mecánicos',
    motivo: 'tienen compresores, elevadores hidráulicos y motores',
    prioridad: 'ALTA',
    overpass: ['["shop"="car_repair"]', '["craft"="car_repair"]'],
    nominatim: { frases: ['car repair', 'taller mecanico'], categorias: ['shop=car_repair', 'craft=car_repair'] },
  },
  {
    id: 'industria',
    nombre: 'Industrias y fábricas',
    motivo: 'operan motores trifásicos y sistemas hidráulicos',
    prioridad: 'ALTA',
    overpass: ['["man_made"="works"]', '["landuse"="industrial"]', '["building"="industrial"]'],
    nominatim: {
      frases: ['fabrica', 'planta industrial', 'factory'],
      categorias: ['landuse=industrial', 'man_made=works', 'building=industrial', 'industrial=*'],
    },
  },
  {
    id: 'grifo',
    nombre: 'Grifos y estaciones de servicio',
    motivo: 'tienen lavado, compresoras y bombas',
    prioridad: 'MEDIA',
    overpass: ['["amenity"="fuel"]'],
    nominatim: { frases: ['fuel', 'gasolinera'], categorias: ['amenity=fuel'] },
  },
  {
    id: 'salud',
    nombre: 'Clínicas y hospitales',
    motivo: 'necesitan refrigeración y bombas en mantenimiento preventivo',
    prioridad: 'MEDIA',
    overpass: ['["amenity"="hospital"]', '["amenity"="clinic"]'],
    nominatim: { frases: ['hospital', 'clinica'], categorias: ['amenity=hospital', 'amenity=clinic'] },
  },
  {
    id: 'logistica',
    nombre: 'Almacenes y logística',
    motivo: 'usan montacargas y equipos hidráulicos',
    prioridad: 'MEDIA',
    overpass: ['["building"="warehouse"]', '["office"="logistics"]', '["industrial"="warehouse"]'],
    nominatim: {
      frases: ['almacen', 'deposito', 'logistica'],
      categorias: ['building=warehouse', 'office=logistics', 'industrial=warehouse', 'landuse=industrial'],
    },
  },
];

export const RUBROS_IDS = RUBROS.map((r) => r.id);

export function obtenerRubro(id: string): Rubro | undefined {
  return RUBROS.find((r) => r.id === id);
}
