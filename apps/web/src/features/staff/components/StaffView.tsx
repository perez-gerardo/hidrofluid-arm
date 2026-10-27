'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Award, Briefcase, ChevronRight, Eye, EyeOff, KeyRound, Loader2, Pencil, Plus, RefreshCw, ShieldCheck, UserCheck, UserX, Users, X } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import api, { cachedGet } from '@/lib/api';
import { mensajeDeError } from '@/lib/utils';
import { useTiempoReal } from '@/lib/tiempo-real';
import Paginacion, { usePaginacion } from '@/components/ui/Paginacion';
import type { Rol, User } from '@/types/domain';
import ModalEditarPerfil from './ModalEditarPerfil';

// ─── Helpers ────────────────────────────────────────────────────────────────

const ROL_CONFIG: Record<Rol, { label: string; descripcion: string; color: string; badge: string }> = {
  ADMIN: {
    label: 'Administrador',
    descripcion: 'Acceso total: usuarios, configuración y todo el sistema.',
    color: 'text-amber-400',
    badge: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  },
  GERENTE: {
    label: 'Gerente',
    descripcion: 'Gestiona prospectos, clientes, cotizaciones, OTs y calendario. Sin acceso a usuarios.',
    color: 'text-cyan-400',
    badge: 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20',
  },
  TECNICO: {
    label: 'Técnico',
    descripcion: 'Solo puede ver y actualizar las OTs que le asignen.',
    color: 'text-text-secondary',
    badge: 'bg-white/5 text-text-secondary border-border-subtle',
  },
};

function generarPasswordSegura(): string {
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '23456789';
  const azar = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const pick = (s: string) => s[azar(s.length)];
  const base = pick(upper) + pick(lower) + pick(lower) + pick(lower) + pick(digits) + pick(digits);
  return base.split('').sort(() => azar(3) - 1).join('') + pick(upper) + pick(digits);
}

const emailValido = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

// ─── Modal crear usuario ─────────────────────────────────────────────────────

type WorkerForm = { email: string; password: string; nombre: string; apellido: string; telefono: string; rol: Rol };

function ModalCrear({ onClose, onCreated }: { onClose: () => void; onCreated: (u: User) => void }) {
  const [form, setForm] = useState<WorkerForm>({
    email: '', password: generarPasswordSegura(), nombre: '', apellido: '', telefono: '', rol: 'TECNICO',
  });
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [creado, setCreado] = useState<{ user: User; password: string } | null>(null);

  const set = (k: keyof WorkerForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    setError('');
    if (!form.email || !form.nombre || !form.apellido || !form.password) {
      setError('Completa nombre, apellido, correo y contraseña.');
      return;
    }
    if (!emailValido(form.email)) { setError('Formato de correo inválido.'); return; }
    if (form.telefono && !/^9\d{8}$/.test(form.telefono)) { setError('El teléfono debe tener 9 dígitos y empezar con 9.'); return; }
    setSaving(true);
    try {
      const payload = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ''));
      const { data } = await api.post<User>('/api/v1/users', payload);
      setCreado({ user: data, password: form.password });
      onCreated(data);
    } catch (e: unknown) {
      setError(mensajeDeError(e, 'No se pudo crear el usuario. Revisa que el email sea único.'));
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent/60';

  if (creado) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
        <div className="relative z-10 w-full max-w-md rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <UserCheck className="h-6 w-6 text-green-400" />
            <h2 className="text-lg font-bold text-text-primary">Usuario creado</h2>
          </div>
          <p className="text-sm text-text-secondary">
            Comparte estas credenciales con <span className="font-semibold text-text-primary">{creado.user.nombre} {creado.user.apellido}</span>. La contraseña no se volverá a mostrar.
          </p>
          <div className="rounded-xl border border-border-subtle bg-bg-card p-4 space-y-2 font-mono text-sm">
            <div className="flex justify-between">
              <span className="text-text-secondary">Correo</span>
              <span className="text-text-primary">{creado.user.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Contraseña</span>
              <span className="text-accent font-bold">{creado.password}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Rol</span>
              <span className={ROL_CONFIG[creado.user.rol].color}>{ROL_CONFIG[creado.user.rol].label}</span>
            </div>
          </div>
          <button onClick={onClose} className="w-full rounded-xl bg-accent py-2 text-sm font-bold text-white hover:bg-accent-hover">
            Entendido, ya anoté las credenciales
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle p-5">
          <div>
            <h2 className="text-lg font-bold text-text-primary">Nuevo usuario</h2>
            <p className="mt-0.5 text-xs text-text-secondary">El sistema genera una contraseña segura. Compártela con el trabajador.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
        </div>

        <div className="space-y-3 p-5">
          <div className="grid grid-cols-2 gap-3">
            <input value={form.nombre} onChange={(e) => set('nombre', e.target.value)} placeholder="Nombre *" className={inputCls} />
            <input value={form.apellido} onChange={(e) => set('apellido', e.target.value)} placeholder="Apellido *" className={inputCls} />
          </div>
          <input type="email" value={form.email} onChange={(e) => set('email', e.target.value.trim())} placeholder="correo@empresa.com *" className={inputCls} />
          <div className="relative">
            <input
              type={showPwd ? 'text' : 'password'}
              value={form.password}
              onChange={(e) => set('password', e.target.value)}
              placeholder="Contraseña inicial *"
              className={`${inputCls} pr-20`}
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <button type="button" onClick={() => set('password', generarPasswordSegura())} className="rounded p-1 text-text-secondary hover:text-accent" title="Generar nueva">
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => setShowPwd(!showPwd)} className="rounded p-1 text-text-secondary hover:text-text-primary">
                {showPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <input
            inputMode="numeric" maxLength={9}
            value={form.telefono}
            onChange={(e) => set('telefono', e.target.value.replace(/\D/g, '').slice(0, 9))}
            placeholder="Celular (9 dígitos, empieza con 9; opcional)"
            className={inputCls}
          />

          {/* Selector de rol con descripción */}
          <div className="space-y-2">
            {(['TECNICO', 'GERENTE', 'ADMIN'] as Rol[]).map((r) => (
              <label key={r} className={`flex items-start gap-3 cursor-pointer rounded-xl border p-3 transition-colors ${form.rol === r ? 'border-accent/50 bg-accent/5' : 'border-border-subtle hover:bg-white/5'}`}>
                <input type="radio" name="rol" value={r} checked={form.rol === r} onChange={() => set('rol', r)} className="mt-0.5 accent-blue-500" />
                <div>
                  <span className={`text-sm font-semibold ${ROL_CONFIG[r].color}`}>{ROL_CONFIG[r].label}</span>
                  <p className="text-xs text-text-secondary mt-0.5">{ROL_CONFIG[r].descripcion}</p>
                </div>
              </label>
            ))}
          </div>

          {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

          <div className="flex justify-end gap-3 pt-1">
            <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
            <button onClick={save} disabled={saving} className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-50">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Crear usuario
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal cambiar contraseña ────────────────────────────────────────────────

function ModalPassword({ user, onClose }: { user: User; onClose: () => void }) {
  const [password, setPassword] = useState(generarPasswordSegura());
  const [showPwd, setShowPwd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await api.patch(`/api/v1/users/${user.id}/password`, { password });
      setDone(true);
    } catch {
      setError('No se pudo cambiar la contraseña.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-accent" />
            <h2 className="text-base font-bold text-text-primary">Cambiar contraseña</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
        </div>
        <p className="text-sm text-text-secondary">
          Restablecer la contraseña de <span className="font-semibold text-text-primary">{user.nombre} {user.apellido}</span>.
        </p>
        {done ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-border-subtle bg-bg-card p-4 font-mono text-sm">
              <div className="flex justify-between">
                <span className="text-text-secondary">Nueva contraseña</span>
                <span className="text-accent font-bold">{password}</span>
              </div>
            </div>
            <button onClick={onClose} className="w-full rounded-xl bg-accent py-2 text-sm font-bold text-white">Listo, ya la anoté</button>
          </div>
        ) : (
          <>
            <div className="relative">
              <input
                type={showPwd ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 pr-16 text-sm text-text-primary focus:outline-none focus:border-accent/60"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <button type="button" onClick={() => setPassword(generarPasswordSegura())} className="rounded p-1 text-text-secondary hover:text-accent">
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => setShowPwd(!showPwd)} className="rounded p-1 text-text-secondary hover:text-text-primary">
                  {showPwd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-red-400">{error}</p>}
            <div className="flex gap-3">
              <button onClick={onClose} className="flex-1 rounded-xl border border-border-subtle py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
              <button onClick={save} disabled={saving} className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-accent py-2 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-50">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Guardar
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Modal confirmación desactivar ───────────────────────────────────────────

function ModalConfirmDesactivar({ user, onConfirm, onClose }: { user: User; onConfirm: () => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm rounded-2xl border border-red-500/20 bg-bg-sidebar shadow-2xl p-5 space-y-4">
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-red-400" />
          <h2 className="text-base font-bold text-text-primary">Desactivar usuario</h2>
        </div>
        <p className="text-sm text-text-secondary">
          ¿Seguro que quieres desactivar a <span className="font-semibold text-text-primary">{user.nombre} {user.apellido}</span>?
          No podrá ingresar al sistema hasta que lo reactives.
        </p>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 rounded-xl border border-border-subtle py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
          <button onClick={onConfirm} className="flex-1 rounded-xl bg-red-500/20 border border-red-500/30 py-2 text-sm font-bold text-red-300 hover:bg-red-500/30">
            Sí, desactivar
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Tarjeta de usuario ──────────────────────────────────────────────────────

function UserCard({
  worker, puedeGestionar, selfId,
  onRoleChange, onEdit, onDeactivate, onReactivate, onChangePassword,
}: {
  worker: User; puedeGestionar: boolean; selfId?: string;
  onRoleChange: (u: User, r: Rol) => void;
  onEdit: (u: User) => void;
  onDeactivate: (u: User) => void;
  onReactivate: (u: User) => void;
  onChangePassword: (u: User) => void;
}) {
  const router = useRouter();
  const esMiCuenta = worker.id === selfId;
  const cfg = ROL_CONFIG[worker.rol];

  return (
    <div className={`glass-card overflow-hidden ${!worker.activo ? 'opacity-60' : ''}`}>
      <div className="h-16 bg-gradient-to-r from-accent/10 to-accent2/10 relative">
        <div className="absolute -bottom-8 left-5">
          <div className={`w-16 h-16 rounded-2xl border-4 border-bg-card flex items-center justify-center shadow-xl ${worker.activo ? 'bg-accent/10' : 'bg-white/5'}`}>
            <span className={`text-xl font-bold ${worker.activo ? 'text-accent' : 'text-text-secondary'}`}>
              {worker.nombre.charAt(0).toUpperCase()}
            </span>
          </div>
        </div>
        <div className="absolute right-3 top-3">
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${cfg.badge}`}>
            {worker.rol === 'ADMIN' && <ShieldCheck className="h-3 w-3" />}
            {cfg.label}
          </span>
        </div>
      </div>

      <div className="pt-10 p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-text-primary">{worker.nombre} {worker.apellido}</h3>
          <p className="text-xs text-text-secondary truncate">{worker.email}</p>
          {worker.telefono && <p className="text-xs text-text-secondary mt-0.5">{worker.telefono}</p>}
          {!worker.activo && (
            <span className="mt-1 inline-flex items-center gap-1 text-xs text-red-400">
              <UserX className="h-3 w-3" /> Inactivo
            </span>
          )}
          {worker.esPrincipal && (
            <span className="mt-1 mr-3 inline-flex items-center gap-1 text-xs text-amber-400">
              <ShieldCheck className="h-3 w-3" /> Administrador principal
            </span>
          )}
          {esMiCuenta && (
            <span className="mt-1 inline-flex items-center gap-1 text-xs text-accent">
              <Award className="h-3 w-3" /> Tu cuenta
            </span>
          )}
        </div>

        <div className="space-y-2">
          {/* Cambiar rol (solo el administrador principal, no sobre sí mismo) */}
          {puedeGestionar && !esMiCuenta && worker.activo && (
            <div className="space-y-1">
              <p className="text-xs text-text-secondary">Rol</p>
              <select
                value={worker.rol}
                onChange={(e) => onRoleChange(worker, e.target.value as Rol)}
                className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent/60"
              >
                {(['TECNICO', 'GERENTE', 'ADMIN'] as Rol[]).map((r) => (
                  <option key={r} value={r}>{ROL_CONFIG[r].label}</option>
                ))}
              </select>
            </div>
          )}

          {/* Ver OTs */}
          <button
            onClick={() => router.push(`/ordenes?tecnicoId=${worker.id}`)}
            className="w-full flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-border-subtle hover:bg-white/10 transition-all"
          >
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-text-secondary" />
              <span className="text-xs text-text-secondary">Ver OTs asignadas</span>
            </div>
            <ChevronRight className="w-4 h-4 text-text-secondary" />
          </button>

          {/* Acciones del administrador principal: sobre cualquier usuario y sobre su propia cuenta */}
          {puedeGestionar && (
            <div className="flex flex-wrap gap-2">
              {worker.activo ? (
                <>
                  <button
                    onClick={() => onEdit(worker)}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-border-subtle px-3 py-1.5 text-xs text-text-secondary hover:bg-white/5 hover:text-accent transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    onClick={() => onChangePassword(worker)}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-border-subtle px-3 py-1.5 text-xs text-text-secondary hover:bg-white/5 hover:text-accent transition-colors"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Contraseña
                  </button>
                  {!esMiCuenta && (
                    <button
                      onClick={() => onDeactivate(worker)}
                      className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-red-500/20 bg-red-500/5 px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/15 transition-colors"
                    >
                      <UserX className="h-3.5 w-3.5" />
                      Desactivar
                    </button>
                  )}
                </>
              ) : (
                <button
                  onClick={() => onReactivate(worker)}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-green-500/20 bg-green-500/5 px-3 py-1.5 text-xs text-green-400 hover:bg-green-500/15 transition-colors"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Reactivar
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Vista principal ─────────────────────────────────────────────────────────

interface StaffViewProps {
  initialWorkers?: User[];
}

export default function StaffView({ initialWorkers }: StaffViewProps) {
  const { data: session } = useSession();
  const esAdmin = (session?.user as { rol?: string })?.rol === 'ADMIN';
  const selfId = session?.user?.id as string | undefined;

  const [workers, setWorkers] = useState<User[]>(initialWorkers ?? []);
  const [loading, setLoading] = useState(!initialWorkers);
  const [message, setMessage] = useState<{ text: string; tipo: 'ok' | 'err' } | null>(null);
  const [tab, setTab] = useState<'activos' | 'inactivos'>('activos');

  const [showCrear, setShowCrear] = useState(false);
  const [confirmDesactivar, setConfirmDesactivar] = useState<User | null>(null);
  const [modalPassword, setModalPassword] = useState<User | null>(null);
  const [modalEditar, setModalEditar] = useState<User | null>(null);

  const notify = (text: string, tipo: 'ok' | 'err' = 'ok') => {
    setMessage({ text, tipo });
    setTimeout(() => setMessage(null), 5000);
  };

  const loadWorkers = useCallback(async (opciones?: { silencioso?: boolean }) => {
    if (!opciones?.silencioso) setLoading(true);
    try {
      const { data } = await cachedGet<User[]>('/api/v1/users', { ttlMs: 0 });
      setWorkers(data);
    } catch {
      notify('No se pudo cargar los usuarios.', 'err');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialWorkers) void loadWorkers();
  }, [initialWorkers, loadWorkers]);

  useTiempoReal(['users'], () => void loadWorkers({ silencioso: true }));

  const onRoleChange = async (worker: User, rol: Rol) => {
    try {
      const { data } = await api.patch<User>(`/api/v1/users/${worker.id}`, { rol });
      setWorkers((ws) => ws.map((w) => (w.id === worker.id ? data : w)));
      notify(`${worker.nombre} ahora es ${ROL_CONFIG[rol].label}.`);
    } catch (e: unknown) {
      notify(mensajeDeError(e, 'No se pudo cambiar el rol.'), 'err');
    }
  };

  const onDeactivate = async (worker: User) => {
    setConfirmDesactivar(null);
    try {
      await api.delete<User>(`/api/v1/users/${worker.id}`);
      setWorkers((ws) => ws.map((w) => (w.id === worker.id ? { ...w, activo: false } : w)));
      notify(`${worker.nombre} desactivado. Puedes reactivarlo en la pestaña "Inactivos".`);
    } catch (e: unknown) {
      notify(mensajeDeError(e, 'No se pudo desactivar.'), 'err');
    }
  };

  const onReactivate = async (worker: User) => {
    try {
      const { data } = await api.patch<User>(`/api/v1/users/${worker.id}/reactivar`);
      setWorkers((ws) => ws.map((w) => (w.id === worker.id ? data : w)));
      notify(`${worker.nombre} reactivado.`);
    } catch (err: unknown) {
      notify(mensajeDeError(err, 'No se pudo reactivar.'), 'err');
    }
  };

  // Solo el administrador principal (la cuenta ADMIN más antigua) gestiona usuarios; la API lo marca en el listado
  const puedeGestionar = workers.some((w) => w.id === selfId && w.esPrincipal);

  const onEdited = (u: User) => {
    setWorkers((ws) => ws.map((w) => (w.id === u.id ? { ...w, ...u } : w)));
    notify('Perfil actualizado.');
  };

  const activos = workers.filter((w) => w.activo);
  const inactivos = workers.filter((w) => !w.activo);
  const lista = tab === 'activos' ? activos : inactivos;
  const pag = usePaginacion(lista, tab);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-copper">Sistema · Accesos</p>
          <h1 className="mt-1 text-3xl font-bold text-text-primary tracking-tight">Usuarios</h1>
          <p className="text-text-secondary mt-1">
            Gestiona usuarios, roles y accesos al sistema.
          </p>
          {esAdmin && !loading && !puedeGestionar && (
            <p className="mt-1 text-xs text-amber-400">Solo el administrador principal puede crear, editar y desactivar usuarios.</p>
          )}
        </div>
        {puedeGestionar && (
          <button
            onClick={() => setShowCrear(true)}
            className="flex items-center gap-2 bg-accent hover:bg-accent-hover text-white px-4 py-2 rounded-xl transition-all font-bold text-sm"
          >
            <Plus className="w-4 h-4" />
            Nuevo usuario
          </button>
        )}
      </div>

      {/* Mensaje flash */}
      {message && (
        <p className={`rounded-xl border p-3 text-sm ${message.tipo === 'ok' ? 'border-accent/20 bg-accent/10 text-accent' : 'border-red-500/20 bg-red-500/10 text-red-300'}`}>
          {message.text}
        </p>
      )}

      {/* Tabs activos / inactivos */}
      <div className="flex gap-2 border-b border-border-subtle pb-0">
        {(['activos', 'inactivos'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`pb-2 px-1 text-sm font-medium border-b-2 -mb-px transition-colors ${tab === t ? 'border-accent text-accent' : 'border-transparent text-text-secondary hover:text-text-primary'}`}
          >
            {t === 'activos' ? `Activos (${activos.length})` : `Inactivos (${inactivos.length})`}
          </button>
        ))}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="glass-card p-16 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      ) : lista.length === 0 ? (
        <div className="glass-card p-16 flex flex-col items-center justify-center text-text-secondary">
          <Users className="w-12 h-12 mb-4 opacity-30" />
          <p className="text-sm">{tab === 'activos' ? 'Sin usuarios activos' : 'Sin usuarios inactivos'}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pag.visibles.map((w) => (
            <UserCard
              key={w.id}
              worker={w}
              puedeGestionar={puedeGestionar}
              selfId={selfId}
              onRoleChange={onRoleChange}
              onEdit={(u) => setModalEditar(u)}
              onDeactivate={(u) => setConfirmDesactivar(u)}
              onReactivate={onReactivate}
              onChangePassword={(u) => setModalPassword(u)}
            />
          ))}
        </div>
      )}

      {!loading && <Paginacion pagina={pag.pagina} totalPaginas={pag.totalPaginas} total={pag.total} onCambiar={pag.setPagina} etiqueta="usuarios" />}

      {/* Modals */}
      {showCrear && (
        <ModalCrear
          onClose={() => setShowCrear(false)}
          onCreated={(u) => { setWorkers((ws) => [u, ...ws]); setTab('activos'); }}
        />
      )}
      {confirmDesactivar && (
        <ModalConfirmDesactivar
          user={confirmDesactivar}
          onConfirm={() => onDeactivate(confirmDesactivar)}
          onClose={() => setConfirmDesactivar(null)}
        />
      )}
      {modalPassword && (
        <ModalPassword user={modalPassword} onClose={() => setModalPassword(null)} />
      )}
      {modalEditar && (
        <ModalEditarPerfil user={modalEditar} esMiCuenta={modalEditar.id === selfId} onSaved={onEdited} onClose={() => setModalEditar(null)} />
      )}
    </div>
  );
}
