'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { ChevronsLeft, ChevronsRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { itemActivo, seccionesPara, sistemaPara, type NavItem } from '@/lib/navegacion';
import type { Rol } from '@/types/domain';
import { useBarraLateral } from './barra-lateral';

/**
 * Barra lateral del sistema. En escritorio queda fija a la izquierda (se puede angostar a solo íconos);
 * en teléfono y tablet se abre como cajón desde el botón de menú de la barra superior.
 */
export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const rol = (session?.user as { rol?: Rol } | undefined)?.rol;
  const { colapsada, alternarColapsada, cajonAbierto, cerrarCajon } = useBarraLateral();

  // Al cambiar de pantalla se cierra el cajón del teléfono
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
      {/* Escritorio */}
      <aside
        className={cn(
          'barra-lateral glass-bar fixed bottom-3 left-3 top-3 z-50 hidden flex-col rounded-[26px] transition-[width] duration-300 lg:flex',
          colapsada ? 'w-[76px]' : 'w-[252px]',
        )}
        aria-label="Menú principal"
      >
        <Contenido pathname={pathname} rol={rol} colapsada={colapsada} />
        <div className="border-t border-border-subtle p-2.5">
          <button
            type="button"
            onClick={alternarColapsada}
            className={cn(
              'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary',
              colapsada && 'justify-center px-0',
            )}
            title={colapsada ? 'Expandir menú' : 'Angostar menú'}
          >
            {colapsada ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!colapsada && 'Angostar menú'}
          </button>
        </div>
      </aside>

      {/* Teléfono y tablet */}
      {cajonAbierto && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={cerrarCajon} />
          <aside className="glass-bar animar-cajon absolute bottom-3 left-3 top-3 flex w-[min(300px,calc(100vw-1.5rem))] flex-col rounded-[26px]">
            <button
              type="button"
              onClick={cerrarCajon}
              aria-label="Cerrar menú"
              className="absolute right-3 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-border-subtle text-text-secondary hover:bg-white/5"
            >
              <X className="h-4 w-4" />
            </button>
            <Contenido pathname={pathname} rol={rol} colapsada={false} />
          </aside>
        </div>
      )}
    </>
  );
}

function Contenido({ pathname, rol, colapsada }: { pathname: string; rol?: Rol; colapsada: boolean }) {
  const secciones = seccionesPara(rol);
  const sistema = sistemaPara(rol);
  const inicio = rol === 'TECNICO' ? '/ordenes' : '/dashboard';

  return (
    <>
      <Link
        href={inicio}
        aria-label="Ir al inicio"
        className={cn('flex h-[68px] shrink-0 items-center', colapsada ? 'justify-center px-2' : 'px-5')}
      >
        {colapsada ? (
          <Image src="/hidrofluid-mark.png" alt="Hidrofluid" width={36} height={36} className="h-9 w-9 object-contain" priority />
        ) : (
          <Image
            src="/hidrofluid-logo-recortado.png"
            alt="Hidrofluid"
            width={418}
            height={152}
            priority
            className="logo-adaptive h-9 w-auto object-contain"
          />
        )}
      </Link>

      <nav className="flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-2.5 pb-4 pt-1">
        {secciones.map((s) => (
          <div key={s.id}>
            {s.titulo &&
              (colapsada ? (
                <div className="mx-auto mb-2 h-px w-6 bg-border-subtle" />
              ) : (
                <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-text-secondary/80">{s.titulo}</p>
              ))}
            <div className="space-y-0.5">
              {s.items.map((item) => (
                <Enlace key={item.href} item={item} activo={itemActivo(pathname, item)} colapsada={colapsada} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {sistema.length > 0 && (
        <div className="space-y-0.5 border-t border-border-subtle px-2.5 py-2.5">
          {sistema.map((item) => (
            <Enlace key={item.href} item={item} activo={itemActivo(pathname, item)} colapsada={colapsada} discreto />
          ))}
        </div>
      )}
    </>
  );
}

function Enlace({ item, activo, colapsada, discreto }: { item: NavItem; activo: boolean; colapsada: boolean; discreto?: boolean }) {
  return (
    <Link
      href={item.href}
      title={colapsada ? item.label : item.descripcion}
      aria-current={activo ? 'page' : undefined}
      className={cn(
        'group relative flex items-center gap-3 rounded-xl text-[13.5px] font-medium transition-all',
        colapsada ? 'mx-auto h-11 w-11 justify-center' : 'px-3 py-2',
        activo ? 'nav-pill-active' : 'text-text-secondary hover:bg-white/5 hover:text-text-primary',
        discreto && !activo && 'text-[13px]',
      )}
    >
      {activo && !colapsada && <span className="absolute -left-2.5 top-2 bottom-2 w-[3px] rounded-r-full" style={{ backgroundImage: 'var(--accent-gradient)' }} />}
      <item.icon
        className={cn('h-[18px] w-[18px] shrink-0 transition-colors', !activo && 'opacity-80 group-hover:opacity-100')}
        style={activo ? { color: 'var(--accent-primary)' } : undefined}
      />
      {!colapsada && <span className="truncate">{item.label}</span>}
    </Link>
  );
}
