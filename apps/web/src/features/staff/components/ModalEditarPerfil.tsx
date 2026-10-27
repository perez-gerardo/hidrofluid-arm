'use client';

import { useState } from 'react';
import { Loader2, Pencil, X } from 'lucide-react';
import api from '@/lib/api';
import { mensajeDeError } from '@/lib/utils';
import type { User } from '@/types/domain';

const emailValido = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const campo = 'w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent/60';

interface Props {
  user: User;
  esMiCuenta: boolean;
  onSaved: (u: User) => void;
  onClose: () => void;
}

/** Edita nombre, apellido, email y teléfono de un usuario; el administrador principal también edita su propio perfil */
export default function ModalEditarPerfil({ user, esMiCuenta, onSaved, onClose }: Props) {
  const [form, setForm] = useState({ nombre: user.nombre, apellido: user.apellido, email: user.email, telefono: user.telefono ?? '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (form.nombre.trim().length < 2 || form.apellido.trim().length < 2) return setError('Escribe el nombre y el apellido.');
    if (!emailValido(form.email.trim())) return setError('El email no es válido.');
    if (form.telefono.trim() && !/^9\d{8}$/.test(form.telefono.trim())) return setError('El teléfono debe tener 9 dígitos y empezar con 9.');
    setSaving(true);
    setError('');
    try {
      const { data } = await api.patch<User>(`/api/v1/users/${user.id}`, {
        nombre: form.nombre.trim(),
        apellido: form.apellido.trim(),
        email: form.email.trim(),
        ...(form.telefono.trim() && { telefono: form.telefono.trim() }),
      });
      onSaved(data);
      onClose();
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudo guardar el perfil.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Pencil className="h-5 w-5 text-accent" />
            <h2 className="text-base font-bold text-text-primary">{esMiCuenta ? 'Editar mi perfil' : 'Editar perfil'}</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs text-text-secondary">Nombre
            <input value={form.nombre} onChange={(e) => set('nombre', e.target.value)} className={campo} />
          </label>
          <label className="space-y-1 text-xs text-text-secondary">Apellido
            <input value={form.apellido} onChange={(e) => set('apellido', e.target.value)} className={campo} />
          </label>
        </div>
        <label className="block space-y-1 text-xs text-text-secondary">Email
          <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className={campo} />
        </label>
        <label className="block space-y-1 text-xs text-text-secondary">Teléfono
          <input value={form.telefono} onChange={(e) => set('telefono', e.target.value)} inputMode="numeric" maxLength={9} placeholder="9XXXXXXXX" className={campo} />
        </label>
        {esMiCuenta && form.email.trim() !== user.email && (
          <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-300">
            Con este email vas a iniciar sesión la próxima vez.
          </p>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 rounded-xl border border-border-subtle py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
          <button onClick={save} disabled={saving} className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-accent py-2 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-50">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
