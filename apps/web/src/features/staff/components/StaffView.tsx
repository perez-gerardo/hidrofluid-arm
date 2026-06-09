'use client';

import { useCallback, useEffect, useState } from 'react';
import { Award, Briefcase, Camera, ChevronRight, Loader2, Plus, Upload, Users, X } from 'lucide-react';
import { useSession } from 'next-auth/react';
import api from '@/lib/api';
import type { Rol, User } from '@/types/domain';

type WorkerForm = {
  email: string;
  password: string;
  nombre: string;
  apellido: string;
  telefono: string;
  rol: Rol;
};

const initialForm: WorkerForm = {
  email: '',
  password: 'Tecnico123!',
  nombre: '',
  apellido: '',
  telefono: '',
  rol: 'TECNICO',
};

const emailValido = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function WorkerModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (user: User) => void;
}) {
  const [form, setForm] = useState<WorkerForm>(initialForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const setField = (field: keyof WorkerForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const save = async () => {
    setError('');
    if (!form.email || !form.nombre || !form.apellido || !form.password) {
      setError('Completa email, nombre, apellido y contrasena.');
      return;
    }
    if (!emailValido(form.email)) {
      setError('El correo debe tener formato valido e incluir @.');
      return;
    }
    if (form.telefono && !/^\d{9}$/.test(form.telefono)) {
      setError('El telefono debe tener exactamente 9 digitos.');
      return;
    }
    setSaving(true);
    try {
      const payload = Object.fromEntries(Object.entries(form).filter(([, value]) => value !== ''));
      const { data } = await api.post<User>('/api/v1/users', payload);
      onCreated(data);
      onClose();
    } catch {
      setError('No se pudo crear el trabajador. Revisa email unico y permisos de admin.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle p-6">
          <div>
            <h2 className="text-lg font-bold text-text-primary">Nuevo trabajador</h2>
            <p className="mt-1 text-xs text-text-secondary">Crea usuarios internos para asignarlos a OTs.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-6">
          <input value={form.nombre} onChange={(e) => setField('nombre', e.target.value)} placeholder="Nombre" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          <input value={form.apellido} onChange={(e) => setField('apellido', e.target.value)} placeholder="Apellido" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          <input type="email" value={form.email} onChange={(e) => setField('email', e.target.value.trim())} placeholder="correo@hidrofluid.com" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          <input value={form.password} onChange={(e) => setField('password', e.target.value)} placeholder="Contrasena inicial" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          <input inputMode="numeric" maxLength={9} value={form.telefono} onChange={(e) => setField('telefono', e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="Telefono de 9 digitos" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          <select value={form.rol} onChange={(e) => setField('rol', e.target.value)} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary">
            <option value="TECNICO">Tecnico</option>
            <option value="GERENTE">Gerente</option>
            <option value="ADMIN">Administrador secundario</option>
          </select>
          {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
          <div className="flex justify-end gap-3 pt-2">
            <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
            <button onClick={save} disabled={saving} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-bg-main hover:bg-brand-copper-hover disabled:opacity-50">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Crear trabajador
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StaffView() {
  const { data: session } = useSession();
  const [workers, setWorkers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [message, setMessage] = useState('');

  const loadWorkers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<User[]>('/api/v1/users');
      setWorkers(data);
    } catch {
      setWorkers([]);
      setMessage('No se pudo cargar trabajadores. Verifica backend y permisos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkers();
  }, [loadWorkers]);

  const updateRole = async (worker: User, rol: Rol) => {
    try {
      const { data } = await api.patch<User>(`/api/v1/users/${worker.id}`, { rol });
      setWorkers((current) => current.map((item) => item.id === worker.id ? data : item));
      setMessage(`${worker.nombre} ahora tiene rol ${rol}.`);
    } catch {
      setMessage('No se pudo cambiar el rol.');
    }
  };

  const deactivate = async (worker: User) => {
    if (worker.id === session?.user?.id) {
      setMessage('No puedes desactivar tu propia cuenta desde esta pantalla.');
      return;
    }
    try {
      await api.delete<User>(`/api/v1/users/${worker.id}`);
      setWorkers((current) => current.filter((item) => item.id !== worker.id));
      setMessage(`${worker.nombre} fue desactivado y removido de la lista activa.`);
    } catch {
      setMessage('No se pudo desactivar el trabajador.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Personal Tecnico</h1>
          <p className="text-text-secondary mt-1">Gestiona trabajadores, roles y asignacion a OTs.</p>
        </div>
        <button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-brand-copper hover:bg-brand-copper-hover text-bg-main px-4 py-2 rounded-xl transition-all glow-copper font-bold">
          <Plus className="w-4 h-4" />
          Nuevo Tecnico
        </button>
      </div>

      {message && <p className="rounded-xl border border-brand-copper/20 bg-brand-copper/10 p-3 text-sm text-brand-copper">{message}</p>}

      {loading ? (
        <div className="glass-card p-16 flex flex-col items-center justify-center text-text-secondary">
          <Loader2 className="w-8 h-8 animate-spin text-brand-copper" />
        </div>
      ) : workers.length === 0 ? (
        <div className="glass-card p-16 flex flex-col items-center justify-center text-text-secondary">
          <Users className="w-12 h-12 mb-4 opacity-30" />
          <p className="text-sm">Sin trabajadores registrados</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {workers.map((worker) => (
            <div key={worker.id} className={`glass-card overflow-hidden group ${!worker.activo ? 'opacity-60' : ''}`}>
              <div className="h-24 bg-gradient-to-r from-brand-copper/20 to-brand-verdigris/20 relative">
                <div className="absolute -bottom-10 left-6">
                  <div className="w-20 h-20 rounded-2xl border-4 border-bg-card bg-brand-copper/10 flex items-center justify-center shadow-xl">
                    <span className="text-2xl font-bold text-brand-copper">{worker.nombre.charAt(0)}</span>
                  </div>
                </div>
              </div>
              <div className="pt-12 p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-bold text-text-primary">{worker.nombre} {worker.apellido}</h3>
                    <p className="text-sm text-text-secondary">{worker.email}</p>
                  </div>
                  <Award className="w-5 h-5 text-text-secondary group-hover:text-brand-verdigris transition-colors" />
                </div>
                <div className="space-y-3">
                  <select
                    value={worker.rol}
                    disabled={worker.id === session?.user?.id}
                    onChange={(e) => updateRole(worker, e.target.value as Rol)}
                    className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="TECNICO">Tecnico</option>
                    <option value="GERENTE">Gerente</option>
                    <option value="ADMIN">Admin secundario</option>
                  </select>
                  <button onClick={() => setMessage(`Listo para subir evidencias de ${worker.nombre}.`)} className="w-full flex items-center justify-between p-3 rounded-xl bg-white/5 border border-border-subtle hover:bg-white/10 transition-all group/btn">
                    <div className="flex items-center gap-3">
                      <Camera className="w-4 h-4 text-text-secondary group-hover/btn:text-brand-copper" />
                      <span className="text-sm font-medium text-text-secondary">Subir fotos de trabajo</span>
                    </div>
                    <Upload className="w-4 h-4 text-text-secondary group-hover/btn:text-brand-copper" />
                  </button>
                  <button onClick={() => setMessage(`${worker.nombre} puede ver sus OTs desde ordenes asignadas.`)} className="w-full flex items-center justify-between p-3 rounded-xl bg-white/5 border border-border-subtle hover:bg-white/10 transition-all group/btn">
                    <div className="flex items-center gap-3">
                      <Briefcase className="w-4 h-4 text-text-secondary group-hover/btn:text-brand-copper" />
                      <span className="text-sm font-medium text-text-secondary">Ver historial de OTs</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-text-secondary group-hover/btn:text-brand-copper" />
                  </button>
                  {worker.activo && worker.id !== session?.user?.id && (
                    <button onClick={() => deactivate(worker)} className="w-full rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm font-bold text-red-300 hover:bg-red-500/20">
                      Eliminar de activos
                    </button>
                  )}
                  {worker.id === session?.user?.id && (
                    <p className="rounded-xl border border-brand-copper/20 bg-brand-copper/10 px-3 py-2 text-xs text-brand-copper">
                      Esta es tu cuenta. Edita tu nombre desde el perfil del encabezado.
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <WorkerModal
          onClose={() => setShowModal(false)}
          onCreated={(worker) => setWorkers((current) => [worker, ...current])}
        />
      )}
    </div>
  );
}
