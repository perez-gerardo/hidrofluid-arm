import {
  BrainCircuit,
  CalendarDays,
  Database,
  FileText,
  Globe,
  Kanban,
  LayoutDashboard,
  Mail,
  MapPinned,
  Megaphone,
  MessageCircle,
  Settings,
  UserCog,
  Users,
  Wand2,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { Rol } from '@/types/domain';

/** Pantallas hermanas de un módulo: se muestran como pestañas arriba (p. ej. Trabajos → Tablero / Mapa) */
export type NavTab = { href: string; label: string };
export type NavItem = {
  href: string;
  label: string;
  descripcion: string;
  icon: LucideIcon;
  roles: Rol[];
  tabs?: NavTab[];
};
export type NavSeccion = { id: string; titulo?: string; items: NavItem[] };

const GESTION: Rol[] = ['ADMIN', 'GERENTE'];
const TODOS: Rol[] = ['ADMIN', 'GERENTE', 'TECNICO'];

/**
 * WhatsApp queda fuera del menú hasta que Meta apruebe el número y las plantillas: el módulo y su
 * código siguen en el sistema y se vuelve a mostrar con NEXT_PUBLIC_MOSTRAR_WHATSAPP=1.
 */
const MOSTRAR_WHATSAPP = process.env.NEXT_PUBLIC_MOSTRAR_WHATSAPP === '1';

// Barra lateral: el recorrido del negocio de arriba abajo
// (encontrar empresas → convertirlas en clientes → venderles → hacer el trabajo → comunicarse).
export const SECCIONES: NavSeccion[] = [
  {
    id: 'general',
    items: [
      { href: '/dashboard', label: 'Inicio', descripcion: 'Resumen del negocio', icon: LayoutDashboard, roles: GESTION },
      {
        href: '/asistente',
        label: 'Cerebro',
        descripcion: 'Pregúntale lo que sea al sistema',
        icon: BrainCircuit,
        roles: GESTION,
        tabs: [
          { href: '/asistente', label: 'Conversación' },
          { href: '/agentes', label: 'Propuestas de los agentes' },
        ],
      },
    ],
  },
  {
    id: 'ventas',
    titulo: 'Ventas',
    items: [
      { href: '/prospeccion', label: 'Reclutamiento', descripcion: 'Empresas por zona en el mapa', icon: MapPinned, roles: GESTION },
      { href: '/leads', label: 'Leads', descripcion: 'Oportunidades en curso', icon: Kanban, roles: GESTION },
      {
        href: '/cartera',
        label: 'Clientes',
        descripcion: 'Clientes y su historial',
        icon: Users,
        roles: GESTION,
        tabs: [
          { href: '/cartera', label: 'Cartera' },
          { href: '/clientes', label: 'Todos los contactos' },
        ],
      },
      { href: '/cotizaciones', label: 'Cotizaciones', descripcion: 'Propuestas, PDF y aprobación', icon: FileText, roles: GESTION },
    ],
  },
  {
    id: 'marketing',
    titulo: 'Marketing',
    items: [
      { href: '/pagina-web', label: 'Página web', descripcion: 'Destacados y avisos de la web', icon: Globe, roles: GESTION },
      { href: '/imagenes', label: 'Estudio de imágenes', descripcion: 'Imágenes con IA para promociones', icon: Wand2, roles: GESTION },
      {
        href: '/campanas',
        label: 'Facebook y anuncios',
        descripcion: 'Publicaciones, campañas e inversión',
        icon: Megaphone,
        roles: GESTION,
        tabs: [
          { href: '/campanas', label: 'Publicaciones y campañas' },
          { href: '/meta-ads', label: 'Rendimiento' },
        ],
      },
    ],
  },
  {
    id: 'operacion',
    titulo: 'Operación',
    items: [
      {
        href: '/ordenes',
        label: 'Trabajos',
        descripcion: 'Servicios y fabricación en curso',
        icon: Wrench,
        roles: TODOS,
        tabs: [
          { href: '/ordenes', label: 'Tablero' },
          { href: '/obras', label: 'Mapa' },
        ],
      },
      { href: '/calendario', label: 'Calendario', descripcion: 'Visitas, llamadas y actividades', icon: CalendarDays, roles: TODOS },
    ],
  },
  {
    id: 'comunicacion',
    titulo: 'Comunicación',
    items: [
      { href: '/correo', label: 'Correo', descripcion: 'Bandejas de Zoho Mail', icon: Mail, roles: GESTION },
      ...(MOSTRAR_WHATSAPP
        ? [{ href: '/whatsapp', label: 'WhatsApp', descripcion: 'Conversaciones con clientes', icon: MessageCircle, roles: GESTION }]
        : []),
    ],
  },
];

// Abajo de la barra, separados del trabajo diario
export const SISTEMA: NavItem[] = [
  { href: '/staff', label: 'Usuarios', descripcion: 'Equipo y permisos', icon: UserCog, roles: GESTION },
  { href: '/configuracion', label: 'Configuración', descripcion: 'Empresa e integraciones', icon: Settings, roles: GESTION },
  { href: '/base-datos', label: 'Base de datos', descripcion: 'Todas las tablas y sus registros', icon: Database, roles: ['ADMIN'] },
];

export const estaActivo = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + '/');

/** Un módulo está activo si la ruta es la suya o la de alguna de sus pestañas */
export const itemActivo = (pathname: string, item: NavItem) =>
  estaActivo(pathname, item.href) || (item.tabs ?? []).some((t) => estaActivo(pathname, t.href));

/** Secciones y módulos que el rol puede ver (sin rol todavía, se muestra todo para no parpadear) */
export function seccionesPara(rol?: Rol): NavSeccion[] {
  return SECCIONES.map((s) => ({ ...s, items: rol ? s.items.filter((i) => i.roles.includes(rol)) : s.items })).filter(
    (s) => s.items.length > 0,
  );
}

export const sistemaPara = (rol?: Rol) => (rol ? SISTEMA.filter((i) => i.roles.includes(rol)) : SISTEMA);

/** Módulo de la pantalla actual (para el título y las pestañas de la barra superior) */
export function moduloActual(pathname: string, rol?: Rol): NavItem | undefined {
  const todos = [...seccionesPara(rol).flatMap((s) => s.items), ...sistemaPara(rol)];
  return todos.find((i) => itemActivo(pathname, i));
}
