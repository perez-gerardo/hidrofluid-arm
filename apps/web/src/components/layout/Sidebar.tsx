'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { PanelLeftClose, Pin, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { itemActivo, seccionesPara, sistemaPara, type NavItem } from '@/lib/navegacion';
import { useModulosActivos } from '@/lib/modulos-activos';
import type { Rol } from '@/types/domain';
import { useBarraLateral } from './barra-lateral';

/** Cuánto hay que deslizar el dedo hacia la izquierda para guardar el menú */
const DESLIZ_PARA_CERRAR = 60;

/**
 * Menú lateral del sistema. En escritorio puede quedar fijo o guardarse por completo; guardado (y siempre
 * en teléfono o tablet) se abre como cajón desde el botón de menú de la barra superior.
 */
export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const rol = (session?.user as { rol?: Rol } | undefined)?.rol;
  const { guardada, guardar, fijar, lista, cajonAbierto, cerrarCajon } = useBarraLateral();
  const inicioToque = useRef<number | null>(null);

  // Al cambiar de pantalla se cierra el cajón
  useEffect(() => {
    cerrarCajon();
  }, [pathname, cerrarCajon]);

  useEffect(() => {
    if (!cajonAbierto) return;
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && cerrarCajon();
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [cajonAbierto, cerrarCajon]);

  return (
    <>
      {/* Escritorio: menú fijo */}
      <aside
        className={cn(
          'barra-lateral fixed inset-y-0 left-0 z-50 hidden w-[248px] flex-col border-r border-border-subtle bg-bg-sidebar backdrop-blur-xl lg:flex',
          lista && 'transition-[transform,visibility] duration-300',
          guardada && 'invisible -translate-x-full',
        )}
        aria-label="Menú principal"
      >
        <Contenido pathname={pathname} rol={rol}>
          <BotonCabecera titulo="Guardar menú" onClick={guardar}>
            <PanelLeftClose className="h-[18px] w-[18px]" />
          </BotonCabecera>
        </Contenido>
      </aside>

      {/* Cajón: teléfono y tablet, y escritorio con el menú guardado */}
      <div className={cn('fixed inset-0 z-[70]', !guardada && 'lg:hidden', !cajonAbierto && 'pointer-events-none')}>
        <div
          className={cn('absolute inset-0 bg-black/60 transition-[opacity,visibility] duration-300', !cajonAbierto && 'invisible opacity-0')}
          onClick={cerrarCajon}
          aria-hidden
        />
        <aside
          className={cn(
            'barra-lateral absolute inset-y-0 left-0 flex w-[min(288px,85vw)] touch-pan-y flex-col rounded-r-3xl border-r border-border-subtle bg-bg-sidebar shadow-2xl backdrop-blur-xl transition-[transform,visibility] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]',
            !cajonAbierto && 'invisible -translate-x-full',
          )}
          onTouchStart={(e) => {
            inicioToque.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const fin = e.changedTouches[0]?.clientX;
            if (inicioToque.current !== null && fin !== undefined && inicioToque.current - fin > DESLIZ_PARA_CERRAR) cerrarCajon();
            inicioToque.current = null;
          }}
          aria-label="Menú principal"
        >
          <Contenido pathname={pathname} rol={rol} alElegir={cerrarCajon}>
            <BotonCabecera titulo="Dejar el menú fijo" onClick={fijar} className="hidden lg:flex">
              <Pin className="h-4 w-4" />
            </BotonCabecera>
            <BotonCabecera titulo="Cerrar menú" onClick={cerrarCajon}>
              <X className="h-[18px] w-[18px]" />
            </BotonCabecera>
          </Contenido>
        </aside>
      </div>
    </>
  );
}

function BotonCabecera({
  titulo,
  onClick,
  className,
  children,
}: {
  titulo: string;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={titulo}
      aria-label={titulo}
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary',
        className,
      )}
    >
      {children}
    </button>
  );
}

function Contenido({
  pathname,
  rol,
  alElegir,
  children,
}: {
  pathname: string;
  rol?: Rol;
  alElegir?: () => void;
  children: React.ReactNode;
}) {
  const activos = useModulosActivos();
  const secciones = seccionesPara(rol, activos);
  const sistema = sistemaPara(rol);
  const inicio = rol === 'TECNICO' ? '/ordenes' : '/dashboard';

  return (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border-subtle pl-5 pr-3">
        <Link href={inicio} aria-label="Ir al inicio" onClick={alElegir} className="min-w-0">
          <Image
            src="/hidrofluid-logo-recortado.png"
            alt="Hidrofluid"
            width={418}
            height={152}
            priority
            className="logo-adaptive h-8 w-auto object-contain"
          />
        </Link>
        <div className="flex items-center">{children}</div>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-3 py-3">
        {secciones.map((s) => (
          <div key={s.id}>
            {s.titulo && <p className="mb-1 px-2.5 text-xs font-medium text-text-secondary/70">{s.titulo}</p>}
            <div className="space-y-0.5">
              {s.items.map((item) => (
                <Enlace key={item.href} item={item} activo={itemActivo(pathname, item)} alElegir={alElegir} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {sistema.length > 0 && (
        <div className="shrink-0 space-y-0.5 border-t border-border-subtle px-3 py-2">
          {sistema.map((item) => (
            <Enlace key={item.href} item={item} activo={itemActivo(pathname, item)} alElegir={alElegir} />
          ))}
        </div>
      )}
    </>
  );
}

function Enlace({ item, activo, alElegir }: { item: NavItem; activo: boolean; alElegir?: () => void }) {
  return (
    <Link
      href={item.href}
      title={item.descripcion}
      aria-current={activo ? 'page' : undefined}
      onClick={alElegir}
      className={cn(
        'group flex h-9 items-center gap-3 rounded-lg px-2.5 text-sm transition-colors',
        activo ? 'font-semibold text-white shadow-md' : 'font-medium text-text-secondary hover:bg-white/5 hover:text-text-primary',
      )}
      style={activo ? { backgroundImage: 'var(--accent-gradient)' } : undefined}
    >
      <item.icon className={cn('h-[18px] w-[18px] shrink-0', !activo && 'opacity-75 group-hover:opacity-100')} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}
