'use client';

import { FormEvent, KeyboardEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CalendarClock, FileText, Loader2, Menu, Search, UserRound, X } from 'lucide-react';
import { useSession } from 'next-auth/react';
import api, { cachedGet } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { mensajeDeError } from '@/lib/utils';
import { useMenuMovil } from '@/components/layout/MenuMovil';

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const rutasBusqueda = [
  { keys: ['cliente', 'clientes', 'crm', 'ruc'], href: '/clientes', label: 'Clientes' },
  { keys: ['cotizacion', 'cotizaciones', 'presupuesto', 'factura', 'boleta'], href: '/cotizaciones', label: 'Cotizaciones' },
  { keys: ['orden', 'ordenes', 'ot', 'trabajo', 'servicio'], href: '/ordenes', label: 'Órdenes de trabajo' },
  { keys: ['prospecto', 'prospeccion', 'geoscraper', 'mapa', 'geo'], href: '/prospeccion', label: 'GeoScraper' },
  { keys: ['calendario', 'agenda', 'visita', 'llamada', 'actividad'], href: '/calendario', label: 'Calendario' },
  { keys: ['tecnico', 'usuario', 'usuarios', 'personal', 'staff'], href: '/staff', label: 'Usuarios' },
  { keys: ['agente', 'agentes', 'arm', 'decision'], href: '/agentes', label: 'Centro de Agentes' },
  { keys: ['campana', 'campanas', 'anuncio'], href: '/campanas', label: 'Campañas' },
  { keys: ['meta', 'facebook', 'instagram', 'ads', 'ctr', 'cpc'], href: '/meta-ads', label: 'Meta Ads' },
  { keys: ['lead', 'leads', 'pipeline', 'kanban', 'embudo'], href: '/leads', label: 'Leads' },
  { keys: ['whatsapp', 'chat', 'mensaje', 'conversacion'], href: '/whatsapp', label: 'WhatsApp' },
  { keys: ['configuracion', 'integracion', 'empresa'], href: '/configuracion', label: 'Configuración' },
];

/**
 * Módulos cuyo nombre o palabra clave EMPIEZA con lo escrito. Antes bastaba con que el texto
 * contuviera una palabra clave: escribir "Santiago" abría el Centro de Agentes por el "ia".
 */
function modulosQueCoinciden(texto: string) {
  const t = normalizar(texto);
  if (t.length < 2) return [];
  return rutasBusqueda.filter((r) => normalizar(r.label).startsWith(t) || r.keys.some((k) => k.startsWith(t)));
}

interface Pendiente {
  tipo: 'COTIZACION' | 'ACTIVIDAD';
  titulo: string;
  detalle: string;
  enlace: string;
}

export default function Header() {
  const router = useRouter();
  const { setAbierto: setCajonAbierto } = useMenuMovil();
  const { data: session, status, update } = useSession();
  const [query, setQuery] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const [profileForm, setProfileForm] = useState({
    nombre: '',
    apellido: '',
    telefono: '',
  });
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const nombre = session?.user?.name ?? 'Usuario';
  const inicial = nombre.charAt(0).toUpperCase();
  const rol = (session?.user as { rol?: string })?.rol ?? '-';

  const rolLabel: Record<string, string> = {
    ADMIN: 'Administrador',
    GERENTE: 'Gerente',
    TECNICO: 'Técnico',
  };

  const sugerencias = useMemo(() => modulosQueCoinciden(query), [query]);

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

  const ejecutarBusqueda = () => {
    const texto = query.trim();
    if (!texto) {
      setSearchMessage('Escribe qué quieres buscar.');
      return;
    }
    // Una palabra exacta de módulo (o una única coincidencia) abre ese módulo; cualquier otro texto
    // se busca como cliente, que es lo que promete el campo ("Buscar clientes, órdenes, técnicos…")
    const t = normalizar(texto);
    const exacto = rutasBusqueda.find((r) => normalizar(r.label) === t || r.keys.includes(t));
    const destino = exacto ?? (sugerencias.length === 1 ? sugerencias[0] : undefined);
    if (destino) {
      router.push(destino.href);
      setSearchMessage(`Abriendo ${destino.label}.`);
    } else {
      router.push(`/clientes?buscar=${encodeURIComponent(texto)}`);
      setSearchMessage(`Buscando «${texto}» en Clientes.`);
    }
  };

  const buscar = (event: FormEvent) => {
    event.preventDefault();
    ejecutarBusqueda();
  };

  const buscarConEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    ejecutarBusqueda();
  };

  const openProfile = () => {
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
    <header className="h-16 border-b border-border-subtle flex items-center justify-between gap-2 px-4 md:px-8 bg-bg-main/75 backdrop-blur-sm sticky top-0 z-30">
      <div className="flex items-center gap-2 md:gap-4 flex-1 min-w-0">
        <button type="button" onClick={() => setCajonAbierto(true)} title="Abrir menú" aria-label="Abrir menú" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle text-text-secondary hover:bg-white/5 md:hidden">
          <Menu className="h-4 w-4" />
        </button>
        <form onSubmit={buscar} className="relative max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
          <input
            type="text"
            value={query}
            onKeyDown={buscarConEnter}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchMessage('');
            }}
            placeholder="Buscar clientes, órdenes, técnicos…"
            className="w-full bg-white/5 border border-border-subtle rounded-xl py-2 pl-10 pr-10 text-sm focus:outline-none focus:border-brand-copper/50 transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchMessage('');
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-text-secondary hover:bg-white/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          {(query.trim().length >= 2 || searchMessage) && (
            <div className="absolute left-0 right-0 top-12 rounded-xl border border-border-subtle bg-bg-sidebar p-2 shadow-xl">
              {searchMessage && <p className="px-3 py-2 text-xs text-brand-copper">{searchMessage}</p>}
              {query.trim().length >= 2 && (
                <button
                  type="button"
                  onClick={ejecutarBusqueda}
                  className="block w-full rounded-lg px-3 py-2 text-left text-sm text-text-primary hover:bg-white/5"
                >
                  Buscar «{query.trim()}» en Clientes
                </button>
              )}
              {sugerencias.map((item) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => {
                    router.push(item.href);
                    setSearchMessage(`Abriendo ${item.label}.`);
                  }}
                  className="block w-full rounded-lg px-3 py-2 text-left text-sm text-text-secondary hover:bg-white/5"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </form>
      </div>

      <div className="flex items-center gap-6">
        <div className="relative">
          <button
            onClick={() => setShowNotifications((actual) => !actual)}
            className="relative p-2 text-text-secondary hover:text-text-primary transition-colors"
            title="Notificaciones"
          >
            <Bell className="w-5 h-5" />
            {pendientes.length > 0 && (
              <span className="absolute top-1.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-bg-main">
                {pendientes.length}
              </span>
            )}
          </button>
          {showNotifications && (
            <div className="absolute right-0 top-12 w-[calc(100vw-2rem)] max-w-80 rounded-2xl border border-border-subtle bg-bg-sidebar p-4 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-bold text-text-primary">Notificaciones</p>
                <button onClick={() => setShowNotifications(false)} className="rounded-lg p-1 text-text-secondary hover:bg-white/5">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2">
                {pendientes.length === 0 ? (
                  <p className="rounded-xl bg-white/5 p-3 text-xs text-text-secondary">
                    {rol === 'TECNICO' ? 'Tus órdenes pendientes están en «Órdenes de trabajo».' : 'No hay nada pendiente: sin cotizaciones sin respuesta ni actividades vencidas.'}
                  </p>
                ) : (
                  pendientes.map((p, i) => (
                    <Link
                      key={i}
                      href={p.enlace}
                      onClick={() => setShowNotifications(false)}
                      className="block rounded-xl bg-white/5 p-3 hover:bg-white/10"
                    >
                      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-400">
                        {p.tipo === 'COTIZACION' ? <FileText className="h-3 w-3" /> : <CalendarClock className="h-3 w-3" />}
                        {p.tipo === 'COTIZACION' ? 'Seguimiento de cotización' : 'Actividad vencida'}
                      </span>
                      <span className="mt-0.5 block text-xs font-semibold text-text-primary">{p.titulo}</span>
                      <span className="block text-[11px] text-text-secondary">{p.detalle}</span>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="h-8 w-[1px] bg-border-subtle" />

        <button type="button" onClick={openProfile} className="flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-white/5">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-text-primary">{nombre}</p>
            <p className="font-mono text-[10px] uppercase tracking-wider text-text-secondary">{rolLabel[rol] ?? rol}</p>
          </div>
          <div className="w-10 h-10 rounded-full border-2 border-brand-copper flex items-center justify-center bg-brand-copper/10">
            <span className="text-brand-copper font-bold text-sm">{inicial}</span>
          </div>
        </button>
      </div>

    </header>

    {showProfile && (
      <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowProfile(false)} />
        <div className="relative z-10 w-full max-w-md rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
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
              className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-brand-copper/50"
            />
            <input
              value={profileForm.apellido}
              onChange={(event) => setProfileForm((current) => ({ ...current, apellido: event.target.value }))}
              placeholder="Apellido"
              className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-brand-copper/50"
            />
            <input
              value={profileForm.telefono}
              onChange={(event) => setProfileForm((current) => ({ ...current, telefono: event.target.value.replace(/\D/g, '').slice(0, 9) }))}
              placeholder="Teléfono peruano"
              className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-brand-copper/50"
            />

            {profileError && (
              <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
                {profileError}
              </p>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button onClick={() => setShowProfile(false)} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">
                Cancelar
              </button>
              <button onClick={saveProfile} disabled={savingProfile} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-bg-main hover:bg-brand-copper-hover disabled:opacity-50">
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
