'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  CalendarClock,
  ChevronDown,
  FileText,
  Loader2,
  LogOut,
  Menu,
  SunMoon,
  UserRound,
  X,
} from 'lucide-react';
import { signOut, useSession } from 'next-auth/react';
import api, { cachedGet } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { cn, mensajeDeError } from '@/lib/utils';
import { estaActivo, gruposPara, sistemaPara, type NavGrupo } from '@/lib/navegacion';
import BuscadorGlobal from '@/components/layout/BuscadorGlobal';
import ThemeToggle from '@/components/layout/ThemeToggle';
import type { Rol } from '@/types/domain';

interface Pendiente {
  tipo: 'COTIZACION' | 'ACTIVIDAD';
  titulo: string;
  detalle: string;
  enlace: string;
}

type MenuAbierto = 'notificaciones' | 'apariencia' | 'cuenta' | `grupo:${string}` | null;

const ROL_LABEL: Record<string, string> = { ADMIN: 'Administrador', GERENTE: 'Gerente', TECNICO: 'Técnico' };

/** Cierra el menú abierto al hacer clic fuera de la barra o con Escape */
function useClicFuera(ref: React.RefObject<HTMLElement | null>, activo: boolean, cerrar: () => void) {
  useEffect(() => {
    if (!activo) return;
    const alPresionar = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) cerrar();
    };
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar();
    };
    document.addEventListener('mousedown', alPresionar);
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('mousedown', alPresionar);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [ref, activo, cerrar]);
}

// ─── Barra superior: logo, pilares del ARM con menú desplegable, buscador, avisos y cuenta ───

export default function Header() {
  const pathname = usePathname();
  const { data: session, status, update } = useSession();
  const barra = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<MenuAbierto>(null);
  const [cajon, setCajon] = useState(false);
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const [showProfile, setShowProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({ nombre: '', apellido: '', telefono: '' });
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const nombre = session?.user?.name ?? 'Usuario';
  const inicial = nombre.charAt(0).toUpperCase();
  const rol = (session?.user as { rol?: Rol })?.rol;
  const grupos = gruposPara(rol);
  const sistema = sistemaPara(rol);
  const grupoActual = grupos.find((g) => g.items.some((i) => estaActivo(pathname, i.href)));
  const inicio = rol === 'TECNICO' ? '/ordenes' : '/dashboard';

  const cerrar = useCallback(() => setMenu(null), []);
  useClicFuera(barra, menu !== null, cerrar);

  // Al cambiar de pantalla se cierra todo
  useEffect(() => {
    setMenu(null);
    setCajon(false);
  }, [pathname]);

  // Los pendientes (cotizaciones sin respuesta y actividades vencidas) los calcula el servidor para el
  // panel; el técnico no tiene acceso a ese endpoint y sus avisos son sus propias órdenes.
  const verPendientes = status === 'authenticated' && rol !== 'TECNICO';
  const cargarPendientes = useCallback(async () => {
    if (!verPendientes) return;
    try {
      const { data } = await cachedGet<{ pendientes: Pendiente[] }>('/api/v1/dashboard/arm', { ttlMs: 20_000 });
      setPendientes(data.pendientes);
    } catch {
      setPendientes([]);
    }
  }, [verPendientes]);

  useEffect(() => { void cargarPendientes(); }, [cargarPendientes]);
  useTiempoReal(['dashboard', 'cotizaciones', 'calendario', 'clientes'], () => void cargarPendientes());

  const alternar = (m: Exclude<MenuAbierto, null>) => setMenu((actual) => (actual === m ? null : m));

  const openProfile = () => {
    setMenu(null);
    setProfileError('');
    setProfileForm({
      nombre: session?.user?.nombre ?? session?.user?.name?.split(' ')[0] ?? '',
      apellido: session?.user?.apellido ?? session?.user?.name?.split(' ').slice(1).join(' ') ?? '',
      telefono: session?.user?.telefono ?? '',
    });
    setShowProfile(true);
  };

  const saveProfile = async () => {
    setProfileError('');
    const nombreLimpio = profileForm.nombre.trim();
    const apellidoLimpio = profileForm.apellido.trim();
    const telefonoLimpio = profileForm.telefono.replace(/\D/g, '').slice(0, 9);

    if (nombreLimpio.length < 2 || apellidoLimpio.length < 2) {
      setProfileError('Nombre y apellido deben tener al menos 2 caracteres.');
      return;
    }
    if (telefonoLimpio && !/^9\d{8}$/.test(telefonoLimpio)) {
      setProfileError('El teléfono peruano debe tener 9 dígitos y empezar con 9.');
      return;
    }

    setSavingProfile(true);
    try {
      const { data } = await api.patch('/api/v1/auth/perfil', {
        nombre: nombreLimpio,
        apellido: apellidoLimpio,
        telefono: telefonoLimpio || undefined,
      });
      await update({
        user: {
          nombre: data.nombre,
          apellido: data.apellido,
          telefono: data.telefono ?? null,
        },
      });
      setShowProfile(false);
    } catch (err: unknown) {
      setProfileError(mensajeDeError(err, 'No se pudo actualizar el perfil.'));
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <>
    <header className="sticky top-0 z-40 px-3 pt-3 md:px-6">
      <div ref={barra} className="mx-auto max-w-[1600px]">
        <div className="glass-bar flex h-16 items-center gap-2 rounded-2xl pl-3 pr-2 md:gap-3 md:pl-4">
          <Link href={inicio} className="flex shrink-0 items-center gap-2 pr-1" aria-label="Ir al inicio">
            <Image
              src="/hidrofluid-logo-recortado.png"
              alt="Hidrofluid"
              width={418}
              height={152}
              priority
              className="logo-adaptive h-8 w-auto object-contain"
            />
          </Link>

          <span className="mx-1 hidden h-6 w-px bg-border-subtle lg:block" />

          {/* Pilares */}
          <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
            {grupos.map((g) => (
              <ItemBarra
                key={g.id}
                grupo={g}
                pathname={pathname}
                abierto={menu === `grupo:${g.id}`}
                onAlternar={() => alternar(`grupo:${g.id}`)}
              />
            ))}
          </nav>

          <div className="ml-auto flex min-w-0 items-center gap-1.5 md:gap-2">
            <div className="hidden w-[min(28vw,340px)] md:block">
              <BuscadorGlobal rol={rol ?? '-'} />
            </div>

            {/* Avisos */}
            <div className="relative">
              <BotonIcono titulo="Notificaciones" activo={menu === 'notificaciones'} onClick={() => alternar('notificaciones')}>
                <Bell className="h-[18px] w-[18px]" />
                {pendientes.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-black">
                    {pendientes.length}
                  </span>
                )}
              </BotonIcono>
              {menu === 'notificaciones' && (
                <div className="glass-strong animar-menu absolute right-0 top-[52px] w-[calc(100vw-1.5rem)] max-w-sm rounded-2xl p-3">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <p className="text-sm font-semibold text-text-primary">Notificaciones</p>
                    <span className="text-[11px] text-text-secondary">{pendientes.length} pendientes</span>
                  </div>
                  <div className="max-h-[60vh] space-y-1.5 overflow-y-auto">
                    {pendientes.length === 0 ? (
                      <p className="rounded-xl bg-white/5 p-3 text-xs text-text-secondary">
                        {rol === 'TECNICO' ? 'Tus órdenes pendientes están en «Órdenes de trabajo».' : 'No hay nada pendiente: sin cotizaciones sin respuesta ni actividades vencidas.'}
                      </p>
                    ) : (
                      pendientes.map((p, i) => (
                        <Link key={i} href={p.enlace} className="flex gap-3 rounded-xl p-2.5 transition-colors hover:bg-white/5">
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
                            {p.tipo === 'COTIZACION' ? <FileText className="h-4 w-4" /> : <CalendarClock className="h-4 w-4" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[11px] font-semibold text-amber-400">
                              {p.tipo === 'COTIZACION' ? 'Seguimiento de cotización' : 'Actividad vencida'}
                            </span>
                            <span className="block truncate text-xs font-semibold text-text-primary">{p.titulo}</span>
                            <span className="block text-[11px] text-text-secondary">{p.detalle}</span>
                          </span>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Apariencia */}
            <div className="relative hidden sm:block">
              <BotonIcono titulo="Apariencia" activo={menu === 'apariencia'} onClick={() => alternar('apariencia')}>
                <SunMoon className="h-[18px] w-[18px]" />
              </BotonIcono>
              {menu === 'apariencia' && (
                <div className="glass-strong animar-menu absolute right-0 top-[52px] w-64 rounded-2xl p-4">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-text-secondary">Apariencia</p>
                  <ThemeToggle />
                </div>
              )}
            </div>

            {/* Cuenta */}
            <div className="relative">
              <button
                type="button"
                onClick={() => alternar('cuenta')}
                className={cn(
                  'flex items-center gap-2 rounded-full border border-transparent p-1 transition-colors hover:bg-white/5 sm:pr-3',
                  menu === 'cuenta' && 'border-border-subtle bg-white/5',
                )}
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white"
                  style={{ backgroundImage: 'var(--accent-gradient)' }}
                >
                  {inicial}
                </span>
                <span className="hidden text-left leading-tight xl:block">
                  <span className="block max-w-[140px] truncate text-sm font-semibold text-text-primary">{nombre}</span>
                  <span className="block text-[11px] text-text-secondary">{ROL_LABEL[rol ?? ''] ?? '—'}</span>
                </span>
                <ChevronDown className={cn('hidden h-3.5 w-3.5 text-text-secondary transition-transform sm:block', menu === 'cuenta' && 'rotate-180')} />
              </button>
              {menu === 'cuenta' && (
                <div className="glass-strong animar-menu absolute right-0 top-[52px] w-64 rounded-2xl p-2">
                  <div className="px-3 pb-2 pt-1.5">
                    <p className="truncate text-sm font-semibold text-text-primary">{nombre}</p>
                    <p className="truncate text-xs text-text-secondary">{session?.user?.email}</p>
                  </div>
                  <div className="my-1 h-px bg-border-subtle" />
                  <ItemMenu onClick={openProfile} icono={UserRound} texto="Mi perfil" />
                  {sistema.map((s) => (
                    <ItemMenu key={s.href} href={s.href} icono={s.icon} texto={s.label} activo={estaActivo(pathname, s.href)} />
                  ))}
                  <div className="my-1 h-px bg-border-subtle" />
                  <ItemMenu onClick={() => signOut({ callbackUrl: '/login' })} icono={LogOut} texto="Cerrar sesión" peligro />
                </div>
              )}
            </div>

            <BotonIcono titulo="Abrir menú" className="lg:hidden" onClick={() => setCajon(true)}>
              <Menu className="h-[18px] w-[18px]" />
            </BotonIcono>
          </div>
        </div>

        {/* Pestañas del pilar actual: saltar entre módulos hermanos sin abrir menús */}
        {grupoActual && grupoActual.items.length > 1 && (
          <nav aria-label={grupoActual.titulo} className="mt-2 flex justify-center">
            <div className="glass-strong flex max-w-full gap-1 overflow-x-auto rounded-full p-1">
              {grupoActual.items.map((item) => {
                const activo = estaActivo(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={activo ? 'page' : undefined}
                    className={cn(
                      'flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all',
                      activo ? 'nav-pill-active' : 'text-text-secondary hover:bg-white/5 hover:text-text-primary',
                    )}
                  >
                    <item.icon className="h-3.5 w-3.5" style={activo ? { color: 'var(--accent-primary)' } : undefined} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </header>

    {/* Menú de teléfono y tablet */}
    {cajon && (
      <div className="fixed inset-0 z-[70] lg:hidden">
        <div className="absolute inset-0 bg-black/60" onClick={() => setCajon(false)} />
        <div className="glass-bar animar-menu relative m-3 max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-3xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <Image src="/hidrofluid-logo-recortado.png" alt="Hidrofluid" width={418} height={152} className="logo-adaptive h-7 w-auto" />
            <BotonIcono titulo="Cerrar menú" onClick={() => setCajon(false)}>
              <X className="h-[18px] w-[18px]" />
            </BotonIcono>
          </div>
          <div className="mb-4 md:hidden">
            <BuscadorGlobal rol={rol ?? '-'} />
          </div>
          <div className="space-y-4">
            {seccionesCajon(grupos, sistema).map((g) => (
              <div key={g.id}>
                <p className="px-1 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-text-secondary">{g.titulo}</p>
                <div className="grid grid-cols-2 gap-2">
                  {g.items.map((item) => {
                    const activo = estaActivo(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          'flex items-center gap-2.5 rounded-2xl border border-border-subtle p-3 text-sm transition-colors',
                          activo ? 'nav-pill-active' : 'text-text-primary hover:bg-white/5',
                        )}
                      >
                        <item.icon className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 border-t border-border-subtle pt-4 sm:hidden">
            <ThemeToggle />
          </div>
        </div>
      </div>
    )}

    {showProfile && (
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60" onClick={() => setShowProfile(false)} />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-border-subtle bg-bg-sidebar shadow-2xl">
          <div className="flex items-center justify-between border-b border-border-subtle p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-copper/10 text-brand-copper">
                <UserRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-text-primary">Mi perfil</h2>
                <p className="text-xs text-text-secondary">Actualiza tu nombre y tu teléfono.</p>
              </div>
            </div>
            <button onClick={() => setShowProfile(false)} className="rounded-lg p-2 text-text-secondary hover:bg-white/5">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3 p-5">
            <input
              value={profileForm.nombre}
              onChange={(event) => setProfileForm((current) => ({ ...current, nombre: event.target.value }))}
              placeholder="Nombre"
              className="input-clean"
            />
            <input
              value={profileForm.apellido}
              onChange={(event) => setProfileForm((current) => ({ ...current, apellido: event.target.value }))}
              placeholder="Apellido"
              className="input-clean"
            />
            <input
              value={profileForm.telefono}
              onChange={(event) => setProfileForm((current) => ({ ...current, telefono: event.target.value.replace(/\D/g, '').slice(0, 9) }))}
              placeholder="Teléfono peruano"
              className="input-clean"
            />

            {profileError && (
              <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
                {profileError}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setShowProfile(false)} className="rounded-full border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">
                Cancelar
              </button>
              <button onClick={saveProfile} disabled={savingProfile} className="btn-accent disabled:opacity-50">
                {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                Guardar cambios
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  );
}

// En el cajón los grupos de un solo módulo (Dashboard, Agentes) se juntan en "General" para no dejar filas a medias
function seccionesCajon(grupos: NavGrupo[], sistema: NavGrupo['items']): NavGrupo[] {
  const sueltos = grupos.filter((g) => g.items.length === 1).flatMap((g) => g.items);
  const resto = grupos.filter((g) => g.items.length > 1);
  return [
    ...(sueltos.length ? [{ id: 'general', titulo: 'General', items: sueltos }] : []),
    ...resto,
    ...(sistema.length ? [{ id: 'sistema', titulo: 'Sistema', items: sistema }] : []),
  ];
}

// ─── Piezas de la barra ───

function ItemBarra({ grupo, pathname, abierto, onAlternar }: { grupo: NavGrupo; pathname: string; abierto: boolean; onAlternar: () => void }) {
  const activo = grupo.items.some((i) => estaActivo(pathname, i.href));
  const clase = cn(
    'flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-all',
    activo ? 'nav-pill-active' : 'text-text-secondary hover:bg-white/5 hover:text-text-primary',
    abierto && !activo && 'bg-white/5 text-text-primary',
  );

  // Un solo módulo: enlace directo
  if (grupo.items.length === 1) {
    const item = grupo.items[0];
    return (
      <Link href={item.href} className={clase} aria-current={activo ? 'page' : undefined}>
        <item.icon className="h-4 w-4" style={activo ? { color: 'var(--accent-primary)' } : undefined} />
        {grupo.titulo}
      </Link>
    );
  }

  return (
    <div className="relative">
      <button type="button" onClick={onAlternar} className={clase} aria-expanded={abierto}>
        {grupo.titulo}
        <ChevronDown className={cn('h-3.5 w-3.5 opacity-70 transition-transform', abierto && 'rotate-180')} />
      </button>
      {abierto && (
        <div className="glass-strong animar-menu absolute left-0 top-[52px] w-[340px] rounded-2xl p-2">
          <p className="px-3 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-text-secondary">{grupo.titulo}</p>
          {grupo.items.map((item) => {
            const actual = estaActivo(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn('flex items-center gap-3 rounded-xl p-2.5 transition-colors', actual ? 'bg-white/[0.06]' : 'hover:bg-white/5')}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle"
                  style={{ backgroundColor: 'var(--accent-primary-bg)', color: 'var(--accent-primary)' }}
                >
                  <item.icon className="h-[18px] w-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-text-primary">{item.label}</span>
                  <span className="block truncate text-xs text-text-secondary">{item.descripcion}</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BotonIcono({
  titulo,
  activo,
  onClick,
  className,
  children,
}: {
  titulo: string;
  activo?: boolean;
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
        'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border-subtle text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary',
        activo && 'bg-white/5 text-text-primary',
        className,
      )}
    >
      {children}
    </button>
  );
}

function ItemMenu({
  href,
  onClick,
  icono: Icono,
  texto,
  activo,
  peligro,
}: {
  href?: string;
  onClick?: () => void;
  icono: React.ComponentType<{ className?: string }>;
  texto: string;
  activo?: boolean;
  peligro?: boolean;
}) {
  const clase = cn(
    'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors',
    peligro ? 'text-text-secondary hover:bg-red-500/10 hover:text-red-400' : 'text-text-primary hover:bg-white/5',
    activo && 'bg-white/[0.06]',
  );
  const contenido = (
    <>
      <Icono className="h-4 w-4 shrink-0 opacity-80" />
      {texto}
    </>
  );
  return href ? (
    <Link href={href} className={clase}>{contenido}</Link>
  ) : (
    <button type="button" onClick={onClick} className={clase}>{contenido}</button>
  );
}
