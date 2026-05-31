'use client';

import { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Search, Filter, Plus, Mail, FileText,
  MoreHorizontal, X, Loader2, AlertCircle, Building2, User,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import api from '@/lib/api';
import type { Cliente } from '@/types/domain';

// ─── Esquema de validación ───────────────────────────────────────────────────

const esquemaCliente = z.object({
  tipoCliente: z.enum(['EMPRESA', 'PERSONA_NATURAL']),
  nombre: z.string().min(2, 'Mínimo 2 caracteres'),
  razonSocial: z.string().optional(),
  ruc: z.string().regex(/^\d{11}$/, 'El RUC debe tener 11 dígitos').optional().or(z.literal('')),
  contactoPrincipal: z.string().optional(),
  telefono: z.string().min(7, 'Mínimo 7 caracteres'),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  direccion: z.string().optional(),
  notas: z.string().optional(),
});

type FormCliente = z.infer<typeof esquemaCliente>;

// ─── Sub-componentes ─────────────────────────────────────────────────────────

function BadgeTipo({ tipo }: { tipo: string }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider',
      tipo === 'EMPRESA'
        ? 'bg-brand-blue/10 text-brand-blue'
        : 'bg-purple-500/10 text-purple-400'
    )}>
      {tipo === 'EMPRESA' ? <Building2 className="w-3 h-3" /> : <User className="w-3 h-3" />}
      {tipo === 'EMPRESA' ? 'Empresa' : 'Persona Natural'}
    </span>
  );
}

function InputField({
  label, error, ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <div className="space-y-1">
      <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
        {label}
      </label>
      <input
        {...props}
        className={cn(
          'w-full bg-white/5 border rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-brand-blue/50 transition-colors',
          error ? 'border-red-500/50' : 'border-border-subtle'
        )}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

// ─── Modal crear cliente ─────────────────────────────────────────────────────

function ModalNuevoCliente({
  onClose,
  onCreado,
}: {
  onClose: () => void;
  onCreado: (c: Cliente) => void;
}) {
  const [guardando, setGuardando] = useState(false);
  const [errorServidor, setErrorServidor] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<FormCliente>({
    resolver: zodResolver(esquemaCliente),
    defaultValues: { tipoCliente: 'EMPRESA' },
  });

  const tipoCliente = watch('tipoCliente');

  const onSubmit = async (datos: FormCliente) => {
    setGuardando(true);
    setErrorServidor('');
    try {
      // Limpiar campos vacíos opcionales antes de enviar
      const payload = Object.fromEntries(
        Object.entries(datos).filter(([, v]) => v !== '' && v !== undefined)
      );
      const { data } = await api.post<Cliente>('/api/v1/clientes', payload);
      onCreado(data);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al crear cliente';
      setErrorServidor(msg);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-bg-sidebar border border-border-subtle rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border-subtle">
          <div>
            <h2 className="text-lg font-bold text-text-primary">Nuevo Cliente</h2>
            <p className="text-xs text-text-secondary mt-0.5">Completa los datos del cliente</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/5 rounded-lg text-text-secondary transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {/* Tipo de cliente */}
          <div className="space-y-1">
            <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
              Tipo de cliente
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['EMPRESA', 'PERSONA_NATURAL'] as const).map((tipo) => (
                <label
                  key={tipo}
                  className={cn(
                    'flex items-center gap-2 p-3 rounded-xl border cursor-pointer transition-all',
                    tipoCliente === tipo
                      ? 'border-brand-blue bg-brand-blue/10 text-brand-blue'
                      : 'border-border-subtle text-text-secondary hover:bg-white/5'
                  )}
                >
                  <input type="radio" value={tipo} {...register('tipoCliente')} className="hidden" />
                  {tipo === 'EMPRESA' ? <Building2 className="w-4 h-4" /> : <User className="w-4 h-4" />}
                  <span className="text-sm font-medium">
                    {tipo === 'EMPRESA' ? 'Empresa' : 'Persona Natural'}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <InputField
            label="Nombre *"
            placeholder={tipoCliente === 'EMPRESA' ? 'Nombre comercial' : 'Nombre completo'}
            {...register('nombre')}
            error={errors.nombre?.message}
          />

          {tipoCliente === 'EMPRESA' && (
            <>
              <InputField
                label="Razón social"
                placeholder="Razón social completa"
                {...register('razonSocial')}
                error={errors.razonSocial?.message}
              />
              <InputField
                label="RUC"
                placeholder="20123456789"
                maxLength={11}
                {...register('ruc')}
                error={errors.ruc?.message}
              />
              <InputField
                label="Persona de contacto"
                placeholder="Nombre del contacto principal"
                {...register('contactoPrincipal')}
              />
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Teléfono *"
              placeholder="999 888 777"
              {...register('telefono')}
              error={errors.telefono?.message}
            />
            <InputField
              label="Email"
              type="email"
              placeholder="contacto@empresa.com"
              {...register('email')}
              error={errors.email?.message}
            />
          </div>

          <InputField
            label="Dirección"
            placeholder="Av. Industrial 123, Lima"
            {...register('direccion')}
          />

          <div className="space-y-1">
            <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
              Notas
            </label>
            <textarea
              {...register('notas')}
              rows={2}
              placeholder="Observaciones adicionales..."
              className="w-full bg-white/5 border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-brand-blue/50 resize-none"
            />
          </div>

          {errorServidor && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorServidor}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-xl border border-border-subtle text-text-secondary hover:bg-white/5 text-sm transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="flex-1 py-2 rounded-xl bg-brand-blue text-bg-main font-bold text-sm hover:bg-blue-600 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {guardando && <Loader2 className="w-4 h-4 animate-spin" />}
              {guardando ? 'Guardando...' : 'Crear Cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Vista principal CRM ─────────────────────────────────────────────────────

interface ListaClientes {
  datos: Cliente[];
  meta: { total: number; pagina: number; limite: number; totalPaginas: number };
}

export default function CRMView() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [buscar, setBuscar] = useState('');
  const [buscandoInput, setBuscandoInput] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mostrarModal, setMostrarModal] = useState(false);

  const cargarClientes = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (buscar) params.set('buscar', buscar);
      params.set('pagina', String(pagina));
      params.set('limite', '20');

      const { data } = await api.get<ListaClientes>(`/api/v1/clientes?${params}`);
      setClientes(data.datos);
      setTotal(data.meta.total);
      setTotalPaginas(data.meta.totalPaginas);
    } catch {
      setError('No se pudo cargar la lista de clientes. Verifica que la API esté corriendo.');
    } finally {
      setCargando(false);
    }
  }, [buscar, pagina]);

  useEffect(() => {
    cargarClientes();
  }, [cargarClientes]);

  // Búsqueda con debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      setBuscar(buscandoInput);
      setPagina(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [buscandoInput]);

  const alCrearCliente = (nuevo: Cliente) => {
    setClientes((prev) => [nuevo, ...prev]);
    setTotal((prev) => prev + 1);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">
            Gestión de Clientes
          </h1>
          <p className="text-text-secondary mt-1">
            {cargando ? 'Cargando...' : `${total} clientes registrados`}
          </p>
        </div>
        <button
          onClick={() => setMostrarModal(true)}
          className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold text-sm"
        >
          <Plus className="w-4 h-4" />
          Nuevo Cliente
        </button>
      </div>

      {/* Tabla */}
      <div className="glass-card overflow-hidden">
        {/* Barra de búsqueda */}
        <div className="p-4 border-b border-border-subtle flex items-center gap-4 bg-white/5">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
            <input
              type="text"
              value={buscandoInput}
              onChange={(e) => setBuscandoInput(e.target.value)}
              placeholder="Buscar por nombre, RUC, email..."
              className="w-full bg-bg-main border border-border-subtle rounded-lg py-1.5 pl-10 pr-4 text-sm focus:outline-none focus:border-brand-blue/50 transition-colors"
            />
          </div>
          <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border-subtle text-sm text-text-secondary hover:bg-white/5 transition-colors">
            <Filter className="w-4 h-4" />
            Filtros
          </button>
        </div>

        {/* Estado de error */}
        {error && (
          <div className="m-4 flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/5">
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Cliente</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Tipo</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">RUC</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Teléfono</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {cargando ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-brand-blue mx-auto" />
                  </td>
                </tr>
              ) : clientes.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center text-text-secondary text-sm">
                    {buscar ? `Sin resultados para "${buscar}"` : 'Sin clientes registrados. Crea el primero.'}
                  </td>
                </tr>
              ) : (
                clientes.map((cliente) => (
                  <tr key={cliente.id} className="hover:bg-white/5 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-brand-blue/10 flex items-center justify-center text-brand-blue font-bold text-sm shrink-0">
                          {cliente.nombre.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-text-primary">{cliente.nombre}</p>
                          <p className="text-xs text-text-secondary">{cliente.email ?? '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <BadgeTipo tipo={cliente.tipoCliente} />
                    </td>
                    <td className="px-6 py-4 text-sm text-text-secondary font-mono">
                      {cliente.ruc ?? '—'}
                    </td>
                    <td className="px-6 py-4 text-sm text-text-secondary">{cliente.telefono}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          title="Enviar email"
                          className="p-2 hover:bg-brand-blue/10 rounded-lg text-brand-blue transition-colors"
                          onClick={() => window.open(`mailto:${cliente.email}`)}
                        >
                          <Mail className="w-4 h-4" />
                        </button>
                        <button
                          title="Nueva cotización"
                          className="p-2 hover:bg-brand-neon/10 rounded-lg text-brand-neon transition-colors"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        <button
                          title="Más opciones"
                          className="p-2 hover:bg-white/10 rounded-lg text-text-secondary transition-colors"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {totalPaginas > 1 && (
          <div className="px-6 py-4 border-t border-border-subtle flex items-center justify-between">
            <p className="text-sm text-text-secondary">
              Página {pagina} de {totalPaginas}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPagina((p) => Math.max(1, p - 1))}
                disabled={pagina === 1}
                className="px-3 py-1.5 text-sm rounded-lg border border-border-subtle text-text-secondary disabled:opacity-40 hover:bg-white/5 transition-colors"
              >
                Anterior
              </button>
              <button
                onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                disabled={pagina === totalPaginas}
                className="px-3 py-1.5 text-sm rounded-lg border border-border-subtle text-text-secondary disabled:opacity-40 hover:bg-white/5 transition-colors"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal crear cliente */}
      {mostrarModal && (
        <ModalNuevoCliente
          onClose={() => setMostrarModal(false)}
          onCreado={alCrearCliente}
        />
      )}
    </div>
  );
}
