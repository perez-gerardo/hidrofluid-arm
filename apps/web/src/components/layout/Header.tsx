'use client';

import { FormEvent, KeyboardEvent, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Loader2, Search, UserRound, X } from 'lucide-react';
import { useSession } from 'next-auth/react';
import api from '@/lib/api';

const rutasBusqueda = [
  { keys: ['cliente', 'clientes', 'crm', 'ruc'], href: '/clientes', label: 'Clientes' },
  { keys: ['orden', 'ot', 'trabajo', 'servicio'], href: '/ordenes', label: 'Ordenes de trabajo' },
  { keys: ['prospecto', 'prospeccion', 'mapa', 'geo', 'buscar negocios', 'lead'], href: '/prospeccion', label: 'Prospeccion' },
  { keys: ['calendario', 'agenda', 'visita', 'llamada', 'actividad'], href: '/calendario', label: 'Calendario' },
  { keys: ['tecnico', 'usuario', 'personal', 'staff'], href: '/staff', label: 'Usuarios' },
  { keys: ['agente', 'arm', 'ia', 'decision'], href: '/agentes', label: 'Centro de Agentes' },
  { keys: ['campana', 'campaña', 'anuncio', 'presupuesto'], href: '/campanas', label: 'Campanas' },
  { keys: ['meta', 'facebook', 'instagram', 'ads', 'ctr', 'cpc'], href: '/meta-ads', label: 'Meta Ads' },
  { keys: ['lead', 'pipeline', 'kanban', 'embudo'], href: '/leads', label: 'Leads' },
  { keys: ['whatsapp', 'chat', 'mensaje', 'conversacion'], href: '/whatsapp', label: 'WhatsApp' },
  { keys: ['configuracion', 'integracion', 'empresa', 'api'], href: '/configuracion', label: 'Configuracion' },
];

export default function Header() {
  const router = useRouter();
  const { data: session, update } = useSession();
  const [query, setQuery] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [searchMessage, setSearchMessage] = useState('');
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
    TECNICO: 'Tecnico',
  };

  const sugerencias = useMemo(() => {
    const texto = query.trim().toLowerCase();
    if (!texto) return [];
    return rutasBusqueda.filter((ruta) => ruta.keys.some((key) => key.includes(texto) || texto.includes(key)));
  }, [query]);

  const ejecutarBusqueda = () => {
    const texto = query.trim().toLowerCase();
    if (!texto) {
      setSearchMessage('Escribe que quieres buscar.');
      return;
    }
    const destino = rutasBusqueda.find((ruta) => ruta.keys.some((key) => key.includes(texto) || texto.includes(key)));
    if (destino) {
      router.push(destino.href);
      setSearchMessage(`Abriendo ${destino.label}.`);
    } else {
      router.push(`/clientes?buscar=${encodeURIComponent(query)}`);
      setSearchMessage('Buscando primero en clientes.');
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
    if (telefonoLimpio && !/^\d{9}$/.test(telefonoLimpio)) {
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
    } catch {
      setProfileError('No se pudo actualizar el perfil.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <>
    <header className="h-16 border-b border-border-subtle flex items-center justify-between px-8 bg-bg-main/75 backdrop-blur-sm sticky top-0 z-40">
      <div className="flex items-center gap-4 flex-1">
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
            placeholder="Buscar clientes, ordenes, tecnicos..."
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
          {(sugerencias.length > 0 || searchMessage) && (
            <div className="absolute left-0 right-0 top-12 rounded-xl border border-border-subtle bg-bg-sidebar p-2 shadow-xl">
              {searchMessage && <p className="px-3 py-2 text-xs text-brand-copper">{searchMessage}</p>}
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
            <span className="absolute top-2 right-2 w-2 h-2 bg-brand-verdigris rounded-full glow-verdigris" />
          </button>
          {showNotifications && (
            <div className="absolute right-0 top-12 w-80 rounded-2xl border border-border-subtle bg-bg-sidebar p-4 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-bold text-text-primary">Notificaciones</p>
                <button onClick={() => setShowNotifications(false)} className="rounded-lg p-1 text-text-secondary hover:bg-white/5">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-2">
                <p className="rounded-xl bg-white/5 p-3 text-xs text-text-secondary">Sin alertas criticas por ahora.</p>
                <p className="rounded-xl bg-brand-copper/10 p-3 text-xs text-brand-copper">Recuerda revisar cotizaciones pendientes antes de crear OTs.</p>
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
                <p className="text-xs text-text-secondary">Actualiza el nombre visible del administrador.</p>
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
