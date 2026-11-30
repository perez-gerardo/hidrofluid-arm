/**
 * Rubros que compran a Hidrofluid: mantenimiento y reparación hidráulica, equipos para taller (gatas, prensas,
 * elevadores, pistolas de impacto), hidrolavadoras y calibración de torquímetros. Sin refrigeración ni aire
 * acondicionado: la empresa no da esos servicios. Cada rubro sabe cómo buscarse en OpenStreetMap:
 * - `overpass`: filtros de etiquetas OSM (fuente principal, más precisa)
 * - `nominatim`: frases de búsqueda + categorías aceptadas (respaldo si Overpass está caído)
 */
export type PrioridadRubro = 'ALTA' | 'MEDIA' | 'BAJA';

export interface Rubro {
  id: string;
  nombre: string;
  /** Por qué es cliente potencial de Hidrofluid — se muestra en el puntaje */
  motivo: string;
  prioridad: PrioridadRubro;
  /** Agrupa el selector: industria y logística vs. talleres y negocios automotrices */
  grupo: 'INDUSTRIAL' | 'COMERCIAL';
  overpass: string[];
  nominatim: { frases: string[]; categorias: string[] };
}

export const RUBROS: Rubro[] = [
  // ─── Talleres y negocios automotrices ───
  {
    id: 'lavadero',
    nombre: 'Lavaderos de autos',
    motivo: 'usan hidrolavadoras todo el día y necesitan mantenimiento y repuestos',
    prioridad: 'ALTA',
    grupo: 'COMERCIAL',
    overpass: ['["amenity"="car_wash"]'],
    nominatim: { frases: ['car wash', 'lavado de autos'], categorias: ['amenity=car_wash'] },
  },
  {
    id: 'taller',
    nombre: 'Talleres mecánicos',
    motivo: 'usan gatas, prensas, elevadores y pistolas de impacto',
    prioridad: 'ALTA',
    grupo: 'COMERCIAL',
    overpass: ['["shop"="car_repair"]', '["craft"="car_repair"]'],
    nominatim: { frases: ['car repair', 'taller mecanico'], categorias: ['shop=car_repair', 'craft=car_repair'] },
  },
  {
    id: 'llanteria',
    nombre: 'Llanterías',
    motivo: 'usan gatas hidráulicas, pistolas de impacto y torquímetros',
    prioridad: 'ALTA',
    grupo: 'COMERCIAL',
    overpass: ['["shop"="tyres"]'],
    nominatim: { frases: ['tyres', 'llanteria'], categorias: ['shop=tyres'] },
  },
  {
    id: 'concesionario',
    nombre: 'Concesionarios con taller',
    motivo: 'su taller de servicio usa elevadores, gatas y herramientas de torque calibradas',
    prioridad: 'ALTA',
    grupo: 'COMERCIAL',
    overpass: ['["shop"="car"]'],
    nominatim: { frases: ['car dealer', 'concesionario'], categorias: ['shop=car'] },
  },
  {
    id: 'motos',
    nombre: 'Tiendas y talleres de motos',
    motivo: 'usan elevadores de motos, gatas y herramientas de torque',
    prioridad: 'MEDIA',
    grupo: 'COMERCIAL',
    overpass: ['["shop"="motorcycle"]', '["shop"="motorcycle_repair"]'],
    nominatim: { frases: ['motorcycle', 'motos'], categorias: ['shop=motorcycle', 'shop=motorcycle_repair'] },
  },
  {
    id: 'grifo',
    nombre: 'Grifos y estaciones de servicio',
    motivo: 'tienen lavado, compresoras y elevadores',
    prioridad: 'MEDIA',
    grupo: 'COMERCIAL',
    overpass: ['["amenity"="fuel"]'],
    nominatim: { frases: ['fuel', 'gasolinera'], categorias: ['amenity=fuel'] },
  },
  {
    id: 'ferreteria',
    nombre: 'Ferreterías',
    motivo: 'pueden revender equipos para taller de Hidrofluid',
    prioridad: 'BAJA',
    grupo: 'COMERCIAL',
    overpass: ['["shop"="hardware"]', '["shop"="doityourself"]'],
    nominatim: { frases: ['ferreteria'], categorias: ['shop=hardware', 'shop=doityourself'] },
  },

  // ─── Industria y logística ───
  {
    id: 'industria',
    nombre: 'Industrias y fábricas',
    motivo: 'operan prensas, cilindros y sistemas hidráulicos y calibran torquímetros',
    prioridad: 'ALTA',
    grupo: 'INDUSTRIAL',
    overpass: ['["man_made"="works"]', '["landuse"="industrial"]', '["building"="industrial"]'],
    nominatim: {
      frases: ['fabrica', 'planta industrial', 'factory'],
      categorias: ['landuse=industrial', 'man_made=works', 'building=industrial', 'industrial=*'],
    },
  },
  {
    id: 'logistica',
    nombre: 'Almacenes y logística',
    motivo: 'usan montacargas, transpaletas y gatas hidráulicas',
    prioridad: 'MEDIA',
    grupo: 'INDUSTRIAL',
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
