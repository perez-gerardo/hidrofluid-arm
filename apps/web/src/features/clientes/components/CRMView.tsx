'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowRight, Building2, CalendarPlus, Eye, FileText, Filter, Loader2, Mail, MoreHorizontal, Pencil, Plus, Search, Trash2, User, X } from 'lucide-react';
import { cn, mensajeDeError } from '@/lib/utils';
import api, { cachedGet, clearApiCache } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import Paginacion, { POR_PAGINA } from '@/components/ui/Paginacion';
import type { Cliente, EtapaComercial, TipoCliente } from '@/types/domain';

const ETAPAS: { valor: EtapaComercial; etiqueta: string; singular: string; clase: string }[] = [
  { valor: 'PROSPECTO', etiqueta: 'Prospectos', singular: 'Prospecto', clase: 'bg-slate-500/15 text-slate-400' },
  { valor: 'LEAD', etiqueta: 'Leads', singular: 'Lead', clase: 'bg-amber-500/15 text-amber-500' },
  { valor: 'CALIFICADO', etiqueta: 'Calificados', singular: 'Calificado', clase: 'bg-violet-500/15 text-violet-500' },
  { valor: 'CLIENTE', etiqueta: 'Clientes', singular: 'Cliente', clase: 'bg-emerald-500/15 text-emerald-500' },
  { valor: 'PERDIDO', etiqueta: 'Perdidos', singular: 'Perdido', clase: 'bg-red-500/15 text-red-400' },
];

const ORIGEN: Record<string, string> = {
  GEO: 'Prospección geográfica',
  META_LEAD: 'Formulario de Meta',
  WEB: 'Página web',
  WHATSAPP: 'WhatsApp',
  REFERIDO: 'Referido',
  MANUAL: 'Registro manual',
};

function BadgeEtapa({ etapa }: { etapa: EtapaComercial }) {
  const e = ETAPAS.find((x) => x.valor === etapa);
  return <span className={cn('rounded-full px-2 py-0.5 text-xs font-bold', e?.clase)}>{e?.singular ?? etapa}</span>;
}

interface ListaClientes {
  datos: Cliente[];
  meta: { total: number; pagina: number; limite: number; totalPaginas: number };
}

type ClienteForm = {
  tipoCliente: TipoCliente;
  nombre: string;
  razonSocial: string;
  ruc: string;
  dni: string;
  contactoPrincipal: string;
  telefono: string;
  email: string;
  direccion: string;
  notas: string;
};

const clienteInicial: ClienteForm = {
  tipoCliente: 'EMPRESA',
  nombre: '',
  razonSocial: '',
  ruc: '',
  dni: '',
  contactoPrincipal: '',
  telefono: '',
  email: '',
  direccion: '',
  notas: '',
};

const emailValido = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function BadgeTipo({ tipo }: { tipo: TipoCliente }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider',
      tipo === 'EMPRESA' ? 'bg-brand-copper/10 text-brand-copper' : 'bg-purple-500/10 text-purple-400'
    )}>
      {tipo === 'EMPRESA' ? <Building2 className="w-3 h-3" /> : <User className="w-3 h-3" />}
      {tipo === 'EMPRESA' ? 'Empresa' : 'Persona natural'}
    </span>
  );
}

function ModalNuevoCliente({
  onClose,
  onCreado,
  editar,
}: {
  onClose: () => void;
  onCreado: (cliente: Cliente) => void;
  /** Si viene un cliente, el formulario lo edita en vez de crear uno nuevo */
  editar?: Cliente;
}) {
  const [form, setForm] = useState<ClienteForm>(
    editar
      ? {
          tipoCliente: editar.tipoCliente,
          nombre: editar.nombre,
          razonSocial: editar.razonSocial ?? '',
          ruc: editar.ruc ?? '',
          dni: editar.dni ?? '',
          contactoPrincipal: editar.contactoPrincipal ?? '',
          telefono: editar.telefono ?? '',
          email: editar.email ?? '',
          direccion: editar.direccion ?? '',
          notas: editar.notas ?? '',
        }
      : clienteInicial,
  );
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const setField = (field: keyof ClienteForm, value: string) => {
    setForm((actual) => ({ ...actual, [field]: value }));
  };

  const guardar = async () => {
    setError('');
    if (form.nombre.trim().length < 2) {
      setError('El nombre debe tener al menos 2 caracteres.');
      return;
    }
    if (!(editar && form.telefono === '') && !/^\d{9}$/.test(form.telefono)) {
      setError('El teléfono debe tener exactamente 9 dígitos.');
      return;
    }
    if (form.ruc && !/^\d{11}$/.test(form.ruc)) {
      setError('El RUC debe tener 11 dígitos.');
      return;
    }
    if (form.tipoCliente === 'EMPRESA' && form.ruc && !form.ruc.startsWith('20')) {
      setError('El RUC de una empresa empieza con 20.');
      return;
    }
    if (form.tipoCliente === 'PERSONA_NATURAL' && form.ruc && !form.ruc.startsWith('10')) {
      setError('El RUC de una persona natural empieza con 10.');
      return;
    }
    if (form.dni && !/^\d{8}$/.test(form.dni)) {
      setError('El DNI debe tener 8 dígitos.');
      return;
    }
    if (form.email && !emailValido(form.email)) {
      setError('El correo debe tener formato válido e incluir @.');
      return;
    }

    setGuardando(true);
    try {
      // Los campos del otro tipo de cliente quedan ocultos pero guardados en el formulario: no se envían
      const soloEmpresa = ['razonSocial', 'contactoPrincipal'];
      const payload = Object.fromEntries(
        Object.entries(form).filter(([campo, value]) => {
          if (value === '') return false;
          if (campo === 'dni' && form.tipoCliente === 'EMPRESA') return false;
          if (soloEmpresa.includes(campo) && form.tipoCliente === 'PERSONA_NATURAL') return false;
          return true;
        })
      );
      const { data } = editar
        ? await api.patch<Cliente>(`/api/v1/clientes/${editar.id}`, payload)
        : await api.post<Cliente>('/api/v1/clientes', payload);
      onCreado(data);
      onClose();
    } catch (err: unknown) {
      setError(mensajeDeError(err, editar ? 'No se pudo guardar. Revisa si el RUC o DNI ya existe en otro cliente.' : 'No se pudo crear el cliente. Revisa si el RUC o DNI ya existe.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle p-6">
          <div>
            <h2 className="text-lg font-bold text-text-primary">{editar ? 'Editar Cliente' : 'Nuevo Cliente'}</h2>
            <p className="mt-1 text-xs text-text-secondary">{editar ? 'Corrige los datos del cliente. Se actualizan en todo el sistema.' : 'Registra una empresa o persona natural.'}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="grid grid-cols-2 gap-2">
            {(['EMPRESA', 'PERSONA_NATURAL'] as TipoCliente[]).map((tipo) => (
              <button
                key={tipo}
                onClick={() => setForm((actual) => ({ ...actual, tipoCliente: tipo }))}
                className={cn(
                  'rounded-xl border px-3 py-2 text-sm font-bold transition-colors',
                  form.tipoCliente === tipo ? 'border-brand-copper bg-brand-copper/10 text-brand-copper' : 'border-border-subtle text-text-secondary hover:bg-white/5'
                )}
              >
                {tipo === 'EMPRESA' ? 'Empresa' : 'Persona natural'}
              </button>
            ))}
          </div>

          <input value={form.nombre} onChange={(e) => setField('nombre', e.target.value)} placeholder={form.tipoCliente === 'EMPRESA' ? 'Nombre comercial' : 'Nombre completo'} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          {form.tipoCliente === 'EMPRESA' && (
            <>
              <input value={form.razonSocial} onChange={(e) => setField('razonSocial', e.target.value)} placeholder="Razón social completa" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
              <input value={form.ruc} onChange={(e) => setField('ruc', e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="RUC de 11 dígitos" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
              <input value={form.contactoPrincipal} onChange={(e) => setField('contactoPrincipal', e.target.value)} placeholder="Persona de contacto" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
            </>
          )}
          {form.tipoCliente === 'PERSONA_NATURAL' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input inputMode="numeric" value={form.dni} onChange={(e) => setField('dni', e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="DNI (8 dígitos) · boleta" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
              <input inputMode="numeric" value={form.ruc} onChange={(e) => setField('ruc', e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="RUC 10… (si pide factura)" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input inputMode="numeric" maxLength={9} value={form.telefono} onChange={(e) => setField('telefono', e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="Teléfono de 9 dígitos" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
            <input type="email" value={form.email} onChange={(e) => setField('email', e.target.value.trim())} placeholder="correo@empresa.com" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          </div>
          <input value={form.direccion} onChange={(e) => setField('direccion', e.target.value)} placeholder="Dirección" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          <textarea value={form.notas} onChange={(e) => setField('notas', e.target.value)} rows={2} placeholder="Notas" className="w-full resize-none rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />

          {editar && form.telefono !== (editar.telefono ?? '') && (
            <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-300">
              Cambiar el teléfono cambia también el número de WhatsApp del cliente. Se pedirá de nuevo su consentimiento y la ventana de 24 h de la conversación se cierra.
            </p>
          )}
          {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

          <div className="flex justify-end gap-3">
            <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
            <button onClick={guardar} disabled={guardando} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-bg-main hover:bg-brand-copper-hover disabled:opacity-50">
              {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
              {editar ? 'Guardar cambios' : 'Crear Cliente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CRMView() {
  const router = useRouter();
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [buscar, setBuscar] = useState('');
  const [buscandoInput, setBuscandoInput] = useState('');
  const [tipoFiltro, setTipoFiltro] = useState<'TODOS' | TipoCliente>('TODOS');
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [mostrarModal, setMostrarModal] = useState(false);
  const [editando, setEditando] = useState<Cliente | null>(null);
  const [clienteAccion, setClienteAccion] = useState<Cliente | null>(null);
  const [accion, setAccion] = useState<'detalle' | 'opciones' | null>(null);
  const [mensaje, setMensaje] = useState('');
  const searchParams = useSearchParams();
  const [etapaFiltro, setEtapaFiltro] = useState<'TODAS' | EtapaComercial>('TODAS');
  const [conteo, setConteo] = useState<Record<EtapaComercial, number> | null>(null);

  const cargarConteo = useCallback(async () => {
    try {
      const { data } = await api.get<Record<EtapaComercial, number>>('/api/v1/clientes/pipeline');
      setConteo(data);
    } catch {
      setConteo(null);
    }
  }, []);

  useEffect(() => {
    void cargarConteo();
  }, [cargarConteo]);

  const cambiarEtapa = async (cliente: Cliente, etapa: EtapaComercial) => {
    try {
      const { data } = await api.patch<Cliente>(`/api/v1/clientes/${cliente.id}/etapa`, { etapa });
      clearApiCache('/api/v1/clientes');
      setClientes((actuales) =>
        etapaFiltro === 'TODAS' ? actuales.map((c) => (c.id === cliente.id ? data : c)) : actuales.filter((c) => c.id !== cliente.id),
      );
      setClienteAccion(data);
      setMensaje(`${cliente.nombre} ahora está en la etapa ${etapa.toLowerCase()}.`);
      setAccion('detalle');
      void cargarConteo();
    } catch (err: unknown) {
      setMensaje(mensajeDeError(err, 'No se pudo cambiar la etapa.'));
    }
  };

  const cargarClientes = useCallback(async (opciones?: { silencioso?: boolean }) => {
    if (!opciones?.silencioso) setCargando(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (buscar) params.set('buscar', buscar);
      if (tipoFiltro !== 'TODOS') params.set('tipoCliente', tipoFiltro);
      if (etapaFiltro !== 'TODAS') params.set('etapa', etapaFiltro);
      params.set('pagina', String(pagina));
      params.set('limite', String(POR_PAGINA));
      const { data } = await cachedGet<ListaClientes>(`/api/v1/clientes?${params}`, {
        ttlMs: 20_000,
      });
      setClientes(data.datos);
      setTotal(data.meta.total);
      setTotalPaginas(data.meta.totalPaginas);
    } catch {
      setError('No se pudo cargar la lista de clientes. Verifica que la API esté corriendo.');
    } finally {
      setCargando(false);
    }
  }, [buscar, pagina, tipoFiltro, etapaFiltro]);

  useEffect(() => {
    cargarClientes();
  }, [cargarClientes]);

  useTiempoReal(['clientes'], () => {
    void cargarClientes({ silencioso: true });
    void cargarConteo();
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setBuscar(buscandoInput);
      setPagina(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [buscandoInput]);

  const desactivar = async (cliente: Cliente) => {
    // Un cliente desactivado desaparece de la lista y no hay pantalla para recuperarlo: se confirma antes
    if (!confirm(`¿Desactivar a ${cliente.nombre}? Dejará de aparecer en Clientes. Sus cotizaciones y órdenes se conservan.`)) return;
    try {
      await api.delete(`/api/v1/clientes/${cliente.id}`);
      setClientes((actuales) => actuales.filter((c) => c.id !== cliente.id));
      setTotal((actual) => Math.max(0, actual - 1));
      setClienteAccion(null);
      setAccion(null);
    } catch (err: unknown) {
      setMensaje(mensajeDeError(err, 'No se pudo desactivar el cliente.'));
    }
  };

  // Enlaces que traen datos en la dirección: /clientes?id=… (Calendario) abre la ficha de ese cliente, y
  // /clientes?buscar=… (buscador del encabezado) llega con la búsqueda ya aplicada
  useEffect(() => {
    const params = searchParams;
    const texto = params.get('buscar');
    if (texto) { setBuscandoInput(texto); setBuscar(texto); setPagina(1); }
    const id = params.get('id');
    if (!id) return;
    api.get<Cliente>(`/api/v1/clientes/${id}`)
      .then(({ data }) => { setClienteAccion(data); setAccion('detalle'); })
      .catch(() => setMensaje('No se encontró el cliente de ese enlace.'));
  }, [searchParams]);

  const abrirAccion = (cliente: Cliente, tipo: 'detalle' | 'opciones') => {
    setClienteAccion(cliente);
    setAccion(tipo);
    setMensaje('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="eyebrow">Ventas · Todos los contactos</p>
          <h1 className="mt-3 text-3xl font-semibold md:text-[34px] text-text-primary tracking-tight">Clientes y leads</h1>
          <p className="text-text-secondary mt-1">{cargando ? 'Cargando...' : `${total} contactos en esta vista`}</p>
        </div>
        <button onClick={() => setMostrarModal(true)} className="flex items-center gap-2 bg-brand-copper hover:bg-brand-copper-hover text-bg-main px-4 py-2 rounded-xl transition-all glow-copper font-bold text-sm">
          <Plus className="w-4 h-4" />
          Nuevo Cliente
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        <button
          onClick={() => { setEtapaFiltro('TODAS'); setPagina(1); }}
          className={cn('glass-card p-3 text-left transition-colors', etapaFiltro === 'TODAS' && 'ring-2 ring-brand-copper')}
        >
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Todos</p>
          <p className="text-2xl font-bold text-text-primary">{conteo ? Object.values(conteo).reduce((a, b) => a + b, 0) : '–'}</p>
        </button>
        {ETAPAS.map((e) => (
          <button
            key={e.valor}
            onClick={() => { setEtapaFiltro(e.valor); setPagina(1); }}
            className={cn('glass-card p-3 text-left transition-colors', etapaFiltro === e.valor && 'ring-2 ring-brand-copper')}
          >
            <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">{e.etiqueta}</p>
            <p className="text-2xl font-bold text-text-primary">{conteo?.[e.valor] ?? '–'}</p>
          </button>
        ))}
      </div>

      <div className="glass-card overflow-hidden">
        <div className="p-4 border-b border-border-subtle flex items-center gap-4 bg-white/5">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
            <input type="text" value={buscandoInput} onChange={(e) => setBuscandoInput(e.target.value)} placeholder="Buscar por nombre, RUC, DNI, rubro, distrito…" className="w-full bg-bg-main border border-border-subtle rounded-lg py-1.5 pl-10 pr-4 text-sm focus:outline-none focus:border-brand-copper/50 transition-colors" />
          </div>
          <button onClick={() => setMostrarFiltros((actual) => !actual)} className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border-subtle text-sm text-text-secondary hover:bg-white/5 transition-colors">
            <Filter className="w-4 h-4" />
            Filtros
          </button>
        </div>

        {mostrarFiltros && (
          <div className="px-4 py-3 border-b border-border-subtle bg-bg-main/60 flex flex-wrap gap-2">
            {[
              ['TODOS', 'Todos'],
              ['EMPRESA', 'Empresas'],
              ['PERSONA_NATURAL', 'Personas naturales'],
            ].map(([value, label]) => (
              <button key={value} onClick={() => { setTipoFiltro(value as typeof tipoFiltro); setPagina(1); }} className={cn('rounded-lg px-3 py-1.5 text-xs font-bold', tipoFiltro === value ? 'bg-brand-copper text-bg-main' : 'bg-white/5 text-text-secondary hover:bg-white/10')}>
                {label}
              </button>
            ))}
          </div>
        )}

        {error && <div className="m-4 flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/5">
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Cliente</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Tipo</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Etapa</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Puntaje</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Teléfono</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {cargando ? (
                <tr><td colSpan={6} className="px-6 py-16 text-center"><Loader2 className="w-6 h-6 animate-spin text-brand-copper mx-auto" /></td></tr>
              ) : clientes.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-16 text-center text-text-secondary text-sm">{buscar ? `Sin resultados para "${buscar}"` : 'Sin clientes registrados. Crea el primero.'}</td></tr>
              ) : (
                clientes.map((cliente) => (
                  <tr key={cliente.id} className="hover:bg-white/5 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-brand-copper/10 flex items-center justify-center text-brand-copper font-bold text-sm shrink-0">{cliente.nombre.charAt(0).toUpperCase()}</div>
                        <div>
                          <p className="text-sm font-semibold text-text-primary">{cliente.nombre}</p>
                          <p className="text-xs text-text-secondary">{[cliente.rubro, cliente.distrito].filter(Boolean).join(' · ') || cliente.email || '-'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4"><BadgeTipo tipo={cliente.tipoCliente} /></td>
                    <td className="px-6 py-4"><BadgeEtapa etapa={cliente.etapa} /></td>
                    <td className="px-6 py-4 text-sm font-bold text-text-primary">{cliente.etapa === 'CLIENTE' && !cliente.puntaje ? '–' : cliente.puntaje}</td>
                    <td className="px-6 py-4 text-sm text-text-secondary">{cliente.telefono ?? '-'}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1 opacity-100 transition-opacity">
                        <button
                          title={cliente.email ? `Enviar email a ${cliente.email}` : 'Sin email registrado'}
                          disabled={!cliente.email}
                          onClick={() => { window.location.href = `mailto:${cliente.email}?subject=Seguimiento Hidrofluid`; }}
                          className="p-2 hover:bg-brand-copper/10 rounded-lg text-brand-copper transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        ><Mail className="w-4 h-4" /></button>
                        <button title="Nueva cotización" onClick={() => router.push(`/cotizaciones/nueva?clienteId=${cliente.id}`)} className="p-2 hover:bg-brand-verdigris/10 rounded-lg text-brand-verdigris transition-colors"><FileText className="w-4 h-4" /></button>
                        <button title="Más opciones" onClick={() => abrirAccion(cliente, 'opciones')} className="p-2 hover:bg-white/10 rounded-lg text-text-secondary transition-colors"><MoreHorizontal className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Paginacion className="border-t border-border-subtle px-6" pagina={pagina} totalPaginas={totalPaginas} total={total} onCambiar={setPagina} etiqueta="contactos" />
      </div>

      {editando && (
        <ModalNuevoCliente
          editar={editando}
          onClose={() => setEditando(null)}
          onCreado={(actualizado) => {
            setClientes((actuales) => actuales.map((c) => (c.id === actualizado.id ? { ...c, ...actualizado } : c)));
            setClienteAccion((c) => (c && c.id === actualizado.id ? { ...c, ...actualizado } : c));
          }}
        />
      )}
      {mostrarModal && <ModalNuevoCliente onClose={() => setMostrarModal(false)} onCreado={(nuevo) => { setClientes((actuales) => [nuevo, ...actuales]); setTotal((actual) => actual + 1); }} />}

      {clienteAccion && accion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setAccion(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
            <div className="flex items-center justify-between border-b border-border-subtle p-6">
              <div>
                <h2 className="text-lg font-bold text-text-primary">{accion === 'opciones' ? 'Opciones del Cliente' : 'Detalle del Cliente'}</h2>
                <p className="mt-1 text-xs text-text-secondary">{clienteAccion.nombre}</p>
              </div>
              <button onClick={() => setAccion(null)} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
            </div>
            {accion === 'detalle' && (
              <div className="space-y-3 p-6 text-sm text-text-secondary">
                {mensaje && <p className="rounded-xl border border-brand-copper/20 bg-brand-copper/10 p-3 text-brand-copper">{mensaje}</p>}
                <p><span className="font-bold text-text-primary">Tipo:</span> {clienteAccion.tipoCliente === 'EMPRESA' ? 'Empresa' : 'Persona natural'}</p>
                <p><span className="font-bold text-text-primary">Etapa:</span> <BadgeEtapa etapa={clienteAccion.etapa} /> · <span className="font-bold text-text-primary">Origen:</span> {ORIGEN[clienteAccion.origen] ?? clienteAccion.origen}</p>
                {(clienteAccion.rubro || clienteAccion.distrito) && (
                  <p><span className="font-bold text-text-primary">Rubro / distrito:</span> {[clienteAccion.rubro, clienteAccion.distrito].filter(Boolean).join(' · ')}</p>
                )}
                <p><span className="font-bold text-text-primary">Teléfono:</span> {clienteAccion.telefono ?? 'Sin teléfono'}</p>
                <p><span className="font-bold text-text-primary">Email:</span> {clienteAccion.email ?? 'Sin email'}</p>
                <p><span className="font-bold text-text-primary">RUC:</span> {clienteAccion.ruc ?? 'No registrado'}{clienteAccion.dni ? ` · DNI ${clienteAccion.dni}` : ''}</p>
                <p><span className="font-bold text-text-primary">Dirección:</span> {clienteAccion.direccion ?? 'No registrada'}</p>
                <div className="pt-1">
                  <button onClick={() => { setEditando(clienteAccion); setAccion(null); }} className="flex items-center gap-2 rounded-xl border border-brand-copper/40 px-4 py-2 text-sm font-bold text-brand-copper hover:bg-brand-copper/10">
                    <Pencil className="h-4 w-4" />Editar cliente
                  </button>
                </div>
                {clienteAccion.puntajeRazones && clienteAccion.puntajeRazones.length > 0 && (
                  <div className="rounded-xl border border-border-subtle p-3">
                    <p className="mb-1 font-bold text-text-primary">Puntaje {clienteAccion.puntaje}: por qué</p>
                    {clienteAccion.puntajeRazones.map((r) => (
                      <p key={r.regla} className="text-xs"><span className="font-semibold text-text-primary">+{r.puntos}</span> {r.detalle}</p>
                    ))}
                  </div>
                )}
              </div>
            )}
            {accion === 'opciones' && (
              <div className="space-y-3 p-6">
                {mensaje && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">{mensaje}</p>}
                <button onClick={() => setAccion('detalle')} className="w-full flex items-center gap-3 rounded-xl border border-border-subtle bg-white/5 px-4 py-3 text-left text-sm text-text-secondary hover:bg-white/10"><Eye className="h-4 w-4 text-brand-copper" />Ver datos completos</button>
                <button onClick={() => clienteAccion && router.push(`/cotizaciones/nueva?clienteId=${clienteAccion.id}`)} className="w-full flex items-center gap-3 rounded-xl border border-border-subtle bg-white/5 px-4 py-3 text-left text-sm text-text-secondary hover:bg-white/10"><FileText className="h-4 w-4 text-brand-verdigris" />Crear cotización</button>
                <button onClick={() => clienteAccion && router.push(`/calendario?nueva=visita&cliente=${clienteAccion.id}`)} className="w-full flex items-center gap-3 rounded-xl border border-border-subtle bg-white/5 px-4 py-3 text-left text-sm text-text-secondary hover:bg-white/10"><CalendarPlus className="h-4 w-4 text-violet-400" />Agendar visita técnica</button>
                <div className="rounded-xl border border-border-subtle p-3">
                  <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-secondary"><ArrowRight className="h-3.5 w-3.5" />Mover en el embudo</p>
                  <div className="flex flex-wrap gap-2">
                    {ETAPAS.filter((e) => e.valor !== clienteAccion.etapa).map((e) => (
                      <button key={e.valor} onClick={() => void cambiarEtapa(clienteAccion, e.valor)} className={cn('rounded-lg px-3 py-1.5 text-xs font-bold', e.clase)}>
                        {e.singular}
                      </button>
                    ))}
                  </div>
                </div>
                <button onClick={() => void desactivar(clienteAccion)} className="w-full flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-left text-sm text-red-300 hover:bg-red-500/20"><Trash2 className="h-4 w-4" />Desactivar cliente</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
