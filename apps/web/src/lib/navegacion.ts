import {
  Bot,
  Building2,
  CalendarDays,
  Database,
  ClipboardList,
  FileText,
  Kanban,
  LayoutDashboard,
  Map as IconoMapa,
  MapPinned,
  Megaphone,
  MessageCircle,
  Settings,
  TrendingUp,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Rol } from '@/types/domain';

export type NavItem = { href: string; label: string; descripcion: string; icon: LucideIcon; roles: Rol[] };
export type NavGrupo = { id: string; titulo: string; items: NavItem[] };

const GESTION: Rol[] = ['ADMIN', 'GERENTE'];
const TODOS: Rol[] = ['ADMIN', 'GERENTE', 'TECNICO'];

// Menú horizontal agrupado por los pilares del sistema ARM: captar → convertir → operar.
// Los grupos de un solo elemento se muestran como enlace directo; el resto abre un menú desplegable
// y, dentro de su pantalla, una fila de pestañas con sus módulos hermanos.
export const GRUPOS: NavGrupo[] = [
  { id: 'inicio', titulo: 'Dashboard', items: [
    { href: '/dashboard', label: 'Dashboard', descripcion: 'Resumen comercial y operativo', icon: LayoutDashboard, roles: GESTION },
  ] },
  { id: 'agentes', titulo: 'Agentes', items: [
    { href: '/agentes', label: 'Centro de Agentes', descripcion: 'Propuestas de la IA para aprobar', icon: Bot, roles: GESTION },
  ] },
  { id: 'captar', titulo: 'Captar', items: [
    { href: '/prospeccion', label: 'GeoScraper', descripcion: 'Prospectos por zona en el mapa', icon: MapPinned, roles: GESTION },
    { href: '/campanas', label: 'Campañas', descripcion: 'Campañas y publicaciones de la página', icon: Megaphone, roles: GESTION },
    { href: '/meta-ads', label: 'Meta Ads', descripcion: 'Rendimiento de los anuncios', icon: TrendingUp, roles: GESTION },
  ] },
  { id: 'convertir', titulo: 'Convertir', items: [
    { href: '/leads', label: 'Leads', descripcion: 'Pipeline de oportunidades', icon: Kanban, roles: GESTION },
    { href: '/whatsapp', label: 'WhatsApp', descripcion: 'Conversaciones con clientes', icon: MessageCircle, roles: GESTION },
    { href: '/clientes', label: 'Clientes', descripcion: 'CRM y embudo comercial', icon: Users, roles: GESTION },
    { href: '/cartera', label: 'Cartera', descripcion: 'Clientes reales y su historial', icon: Building2, roles: GESTION },
    { href: '/cotizaciones', label: 'Cotizaciones', descripcion: 'Propuestas, PDF y aprobación', icon: FileText, roles: GESTION },
  ] },
  { id: 'operar', titulo: 'Operar', items: [
    { href: '/ordenes', label: 'Órdenes de trabajo', descripcion: 'Servicios en taller y en planta', icon: ClipboardList, roles: TODOS },
    { href: '/obras', label: 'Mapa de obras', descripcion: 'Dónde se trabaja hoy y qué se fabrica', icon: IconoMapa, roles: GESTION },
    { href: '/calendario', label: 'Calendario', descripcion: 'Visitas, llamadas y actividades', icon: CalendarDays, roles: TODOS },
  ] },
];

// Van en el menú de la cuenta (avatar), no en la barra.
export const SISTEMA: NavItem[] = [
  { href: '/configuracion', label: 'Configuración', descripcion: 'Empresa e integraciones', icon: Settings, roles: GESTION },
  { href: '/staff', label: 'Usuarios', descripcion: 'Equipo y permisos', icon: UserCog, roles: GESTION },
  { href: '/base-datos', label: 'Base de datos', descripcion: 'Todas las tablas y sus registros', icon: Database, roles: GESTION },
];

export const estaActivo = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + '/');

/** Grupos y elementos que el rol puede ver (sin rol todavía, se muestra todo para no parpadear) */
export function gruposPara(rol?: Rol): NavGrupo[] {
  return GRUPOS.map((g) => ({ ...g, items: rol ? g.items.filter((i) => i.roles.includes(rol)) : g.items })).filter(
    (g) => g.items.length > 0,
  );
}

export const sistemaPara = (rol?: Rol) => (rol ? SISTEMA.filter((i) => i.roles.includes(rol)) : SISTEMA);
