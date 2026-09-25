/**
 * Rubros que compran los servicios de Hidrofluid (hidrolavadoras, motores eléctricos,
 * sistemas hidráulicos, refrigeración). Cada rubro sabe cómo buscarse en OpenStreetMap:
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
  /** Agrupa el selector: rubros industriales vs. negocios en general */
  grupo: 'INDUSTRIAL' | 'COMERCIAL';
  overpass: string[];
  nominatim: { frases: string[]; categorias: string[] };
}

export const RUBROS: Rubro[] = [
  {
    id: 'lavadero',
    nombre: 'Lavaderos de autos',
    motivo: 'usan hidrolavadoras Karcher todo el día',
    prioridad: 'ALTA',
    grupo: 'INDUSTRIAL',
    overpass: ['["amenity"="car_wash"]'],
    nominatim: { frases: ['car wash', 'lavado de autos'], categorias: ['amenity=car_wash'] },
  },
  {
    id: 'taller',
    nombre: 'Talleres mecánicos',
    motivo: 'tienen compresores, elevadores hidráulicos y motores',
    prioridad: 'ALTA',
    grupo: 'INDUSTRIAL',
    overpass: ['["shop"="car_repair"]', '["craft"="car_repair"]'],
    nominatim: { frases: ['car repair', 'taller mecanico'], categorias: ['shop=car_repair', 'craft=car_repair'] },
  },
  {
    id: 'industria',
    nombre: 'Industrias y fábricas',
    motivo: 'operan motores trifásicos y sistemas hidráulicos',
    prioridad: 'ALTA',
    grupo: 'INDUSTRIAL',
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
    grupo: 'INDUSTRIAL',
    overpass: ['["amenity"="fuel"]'],
    nominatim: { frases: ['fuel', 'gasolinera'], categorias: ['amenity=fuel'] },
  },
  {
    id: 'salud',
    nombre: 'Clínicas y hospitales',
    motivo: 'necesitan refrigeración y bombas en mantenimiento preventivo',
    prioridad: 'MEDIA',
    grupo: 'INDUSTRIAL',
    overpass: ['["amenity"="hospital"]', '["amenity"="clinic"]'],
    nominatim: { frases: ['hospital', 'clinica'], categorias: ['amenity=hospital', 'amenity=clinic'] },
  },
  {
    id: 'logistica',
    nombre: 'Almacenes y logística',
    motivo: 'usan montacargas y equipos hidráulicos',
    prioridad: 'MEDIA',
    grupo: 'INDUSTRIAL',
    overpass: ['["building"="warehouse"]', '["office"="logistics"]', '["industrial"="warehouse"]'],
    nominatim: {
      frases: ['almacen', 'deposito', 'logistica'],
      categorias: ['building=warehouse', 'office=logistics', 'industrial=warehouse', 'landuse=industrial'],
    },
  },

  // ─── Negocios en general: detectar lo que hay cerca (ej. restaurantes a 3 km) ───
  {
    id: 'restaurante',
    nombre: 'Restaurantes',
    motivo: 'tienen refrigeración, campanas extractoras y bombas de agua',
    prioridad: 'MEDIA',
    grupo: 'COMERCIAL',
    overpass: ['["amenity"="restaurant"]', '["amenity"="fast_food"]'],
    nominatim: { frases: ['restaurant', 'restaurante'], categorias: ['amenity=restaurant', 'amenity=fast_food'] },
  },
  {
    id: 'cafeteria',
    nombre: 'Cafeterías',
    motivo: 'usan cafeteras y refrigeración',
    prioridad: 'BAJA',
    grupo: 'COMERCIAL',
    overpass: ['["amenity"="cafe"]'],
    nominatim: { frases: ['cafe', 'cafeteria'], categorias: ['amenity=cafe'] },
  },
  {
    id: 'panaderia',
    nombre: 'Panaderías',
    motivo: 'operan hornos, amasadoras y motores eléctricos',
    prioridad: 'MEDIA',
    grupo: 'COMERCIAL',
    overpass: ['["shop"="bakery"]'],
    nominatim: { frases: ['bakery', 'panaderia'], categorias: ['shop=bakery'] },
  },
  {
    id: 'supermercado',
    nombre: 'Supermercados y minimarkets',
    motivo: 'dependen de refrigeración industrial',
    prioridad: 'MEDIA',
    grupo: 'COMERCIAL',
    overpass: ['["shop"="supermarket"]', '["shop"="convenience"]'],
    nominatim: { frases: ['supermarket', 'supermercado'], categorias: ['shop=supermarket', 'shop=convenience'] },
  },
  {
    id: 'hotel',
    nombre: 'Hoteles y hostales',
    motivo: 'tienen bombas de agua, calentadores y aire acondicionado',
    prioridad: 'MEDIA',
    grupo: 'COMERCIAL',
    overpass: ['["tourism"="hotel"]', '["tourism"="hostel"]', '["tourism"="guest_house"]'],
    nominatim: { frases: ['hotel', 'hostal'], categorias: ['tourism=hotel', 'tourism=hostel', 'tourism=guest_house'] },
  },
  {
    id: 'gimnasio',
    nombre: 'Gimnasios',
    motivo: 'usan bombas de agua, aire acondicionado y equipos con motor',
    prioridad: 'BAJA',
    grupo: 'COMERCIAL',
    overpass: ['["leisure"="fitness_centre"]', '["leisure"="sports_centre"]'],
    nominatim: { frases: ['gym', 'gimnasio', 'fitness'], categorias: ['leisure=fitness_centre', 'leisure=sports_centre'] },
  },
  {
    id: 'farmacia',
    nombre: 'Farmacias',
    motivo: 'refrigeran medicamentos',
    prioridad: 'BAJA',
    grupo: 'COMERCIAL',
    overpass: ['["amenity"="pharmacy"]'],
    nominatim: { frases: ['pharmacy', 'farmacia'], categorias: ['amenity=pharmacy'] },
  },
  {
    id: 'colegio',
    nombre: 'Colegios',
    motivo: 'tienen sistemas de bombeo y cisternas',
    prioridad: 'BAJA',
    grupo: 'COMERCIAL',
    overpass: ['["amenity"="school"]'],
    nominatim: { frases: ['school', 'colegio'], categorias: ['amenity=school'] },
  },
  {
    id: 'ferreteria',
    nombre: 'Ferreterías',
    motivo: 'pueden revender lubricantes y EPP de Hidrofluid',
    prioridad: 'BAJA',
    grupo: 'COMERCIAL',
    overpass: ['["shop"="hardware"]', '["shop"="doityourself"]'],
    nominatim: { frases: ['ferreteria'], categorias: ['shop=hardware', 'shop=doityourself'] },
  },
];

export const RUBROS_IDS = RUBROS.map((r) => r.id);

export function obtenerRubro(id: string): Rubro | undefined {
  return RUBROS.find((r) => r.id === id);
}
