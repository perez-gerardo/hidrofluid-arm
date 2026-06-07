'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Building2, Eye, FileText, Filter, Loader2, Mail, MoreHorizontal, Plus, Search, Trash2, User, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import api from '@/lib/api';
import type { Cliente, TipoCliente } from '@/types/domain';

interface ListaClientes {
  datos: Cliente[];
  meta: { total: number; pagina: number; limite: number; totalPaginas: number };
}

type ClienteForm = {
  tipoCliente: TipoCliente;
  nombre: string;
  razonSocial: string;
  ruc: string;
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
  contactoPrincipal: '',
  telefono: '',
  email: '',
  direccion: '',
  notas: '',
};

function BadgeTipo({ tipo }: { tipo: TipoCliente }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider',
      tipo === 'EMPRESA' ? 'bg-brand-blue/10 text-brand-blue' : 'bg-purple-500/10 text-purple-400'
    )}>
      {tipo === 'EMPRESA' ? <Building2 className="w-3 h-3" /> : <User className="w-3 h-3" />}
      {tipo === 'EMPRESA' ? 'Empresa' : 'Persona natural'}
    </span>
  );
}

function ModalNuevoCliente({
  onClose,
  onCreado,
}: {
  onClose: () => void;
  onCreado: (cliente: Cliente) => void;
}) {
  const [form, setForm] = useState<ClienteForm>(clienteInicial);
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
    if (!/^\d{9}$/.test(form.telefono.replace(/\s/g, ''))) {
      setError('El telefono peruano debe tener 9 digitos.');
      return;
    }
    if (form.tipoCliente === 'EMPRESA' && form.ruc && !/^\d{11}$/.test(form.ruc)) {
      setError('El RUC debe tener 11 digitos.');
      return;
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError('El email no tiene formato valido.');
      return;
    }

    setGuardando(true);
    try {
      const payload = Object.fromEntries(
        Object.entries(form).filter(([, value]) => value !== '')
      );
      const { data } = await api.post<Cliente>('/api/v1/clientes', payload);
      onCreado(data);
      onClose();
    } catch {
      setError('No se pudo crear el cliente. Revisa si el RUC ya existe.');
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
            <h2 className="text-lg font-bold text-text-primary">Nuevo Cliente</h2>
            <p className="mt-1 text-xs text-text-secondary">Registra una empresa o persona natural.</p>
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
                  form.tipoCliente === tipo ? 'border-brand-blue bg-brand-blue/10 text-brand-blue' : 'border-border-subtle text-text-secondary hover:bg-white/5'
                )}
              >
                {tipo === 'EMPRESA' ? 'Empresa' : 'Persona natural'}
              </button>
            ))}
          </div>

          <input value={form.nombre} onChange={(e) => setField('nombre', e.target.value)} placeholder={form.tipoCliente === 'EMPRESA' ? 'Nombre comercial' : 'Nombre completo'} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          {form.tipoCliente === 'EMPRESA' && (
            <>
              <input value={form.razonSocial} onChange={(e) => setField('razonSocial', e.target.value)} placeholder="Razon social completa" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
              <input value={form.ruc} onChange={(e) => setField('ruc', e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="RUC de 11 digitos" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
              <input value={form.contactoPrincipal} onChange={(e) => setField('contactoPrincipal', e.target.value)} placeholder="Persona de contacto" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
            </>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input value={form.telefono} onChange={(e) => setField('telefono', e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="Telefono peruano 9 digitos" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
            <input value={form.email} onChange={(e) => setField('email', e.target.value)} placeholder="correo@empresa.com" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          </div>
          <input value={form.direccion} onChange={(e) => setField('direccion', e.target.value)} placeholder="Direccion" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          <textarea value={form.notas} onChange={(e) => setField('notas', e.target.value)} rows={2} placeholder="Notas" className="w-full resize-none rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />

          {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

          <div className="flex justify-end gap-3">
            <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
            <button onClick={guardar} disabled={guardando} className="flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2 text-sm font-bold text-bg-main hover:bg-blue-600 disabled:opacity-50">
              {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
              Crear Cliente
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CotizacionRapida({
  cliente,
  onClose,
}: {
  cliente: Cliente;
  onClose: (mensaje?: string) => void;
}) {
  const [descripcion, setDescripcion] = useState('');
  const [concepto, setConcepto] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [precioUnit, setPrecioUnit] = useState(0);
  const [moneda, setMoneda] = useState<'PEN' | 'USD'>('PEN');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (!descripcion.trim() || !concepto.trim() || cantidad <= 0 || precioUnit < 0) {
      setError('Completa descripcion, concepto, cantidad y precio.');
      return;
    }
    setGuardando(true);
    setError('');
    try {
      const validaHasta = new Date();
      validaHasta.setDate(validaHasta.getDate() + 15);
      await api.post('/api/v1/cotizaciones', {
        clienteId: cliente.id,
        descripcion,
        moneda,
        validaHasta: validaHasta.toISOString(),
        items: [{ concepto, cantidad: Number(cantidad), precioUnit: Number(precioUnit) }],
      });
      onClose('Cotizacion creada como borrador.');
    } catch {
      setError('No se pudo crear la cotizacion.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-4 p-6">
      <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} placeholder="Descripcion del servicio" className="w-full resize-none rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <input value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Concepto" className="rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
        <input type="number" value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} placeholder="Cantidad" className="rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
        <input type="number" value={precioUnit} onChange={(e) => setPrecioUnit(Number(e.target.value))} placeholder="Precio unit." className="rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
      </div>
      <select value={moneda} onChange={(e) => setMoneda(e.target.value as 'PEN' | 'USD')} className="rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary">
        <option value="PEN">Soles (PEN)</option>
        <option value="USD">Dolares (USD)</option>
      </select>
      {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      <div className="flex justify-end gap-3">
        <button onClick={() => onClose()} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
        <button onClick={guardar} disabled={guardando} className="rounded-xl bg-brand-blue px-4 py-2 text-sm font-bold text-bg-main hover:bg-blue-600 disabled:opacity-50">
          {guardando ? 'Guardando...' : 'Crear cotizacion'}
        </button>
      </div>
    </div>
  );
}

export default function CRMView() {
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
  const [clienteAccion, setClienteAccion] = useState<Cliente | null>(null);
  const [accion, setAccion] = useState<'detalle' | 'cotizacion' | 'opciones' | null>(null);
  const [mensaje, setMensaje] = useState('');

  const cargarClientes = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (buscar) params.set('buscar', buscar);
      if (tipoFiltro !== 'TODOS') params.set('tipoCliente', tipoFiltro);
      params.set('pagina', String(pagina));
      params.set('limite', '20');
      const { data } = await api.get<ListaClientes>(`/api/v1/clientes?${params}`);
      setClientes(data.datos);
      setTotal(data.meta.total);
      setTotalPaginas(data.meta.totalPaginas);
    } catch {
      setError('No se pudo cargar la lista de clientes. Verifica que la API este corriendo.');
    } finally {
      setCargando(false);
    }
  }, [buscar, pagina, tipoFiltro]);

  useEffect(() => {
    cargarClientes();
  }, [cargarClientes]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setBuscar(buscandoInput);
      setPagina(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [buscandoInput]);

  const desactivar = async (cliente: Cliente) => {
    try {
      await api.delete(`/api/v1/clientes/${cliente.id}`);
      setClientes((actuales) => actuales.filter((c) => c.id !== cliente.id));
      setTotal((actual) => Math.max(0, actual - 1));
      setClienteAccion(null);
      setAccion(null);
    } catch {
      setMensaje('No se pudo desactivar el cliente.');
    }
  };

  const abrirAccion = (cliente: Cliente, tipo: 'detalle' | 'cotizacion' | 'opciones') => {
    setClienteAccion(cliente);
    setAccion(tipo);
    setMensaje('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Gestion de Clientes</h1>
          <p className="text-text-secondary mt-1">{cargando ? 'Cargando...' : `${total} clientes registrados`}</p>
        </div>
        <button onClick={() => setMostrarModal(true)} className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold text-sm">
          <Plus className="w-4 h-4" />
          Nuevo Cliente
        </button>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="p-4 border-b border-border-subtle flex items-center gap-4 bg-white/5">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
            <input type="text" value={buscandoInput} onChange={(e) => setBuscandoInput(e.target.value)} placeholder="Buscar por nombre, RUC, email..." className="w-full bg-bg-main border border-border-subtle rounded-lg py-1.5 pl-10 pr-4 text-sm focus:outline-none focus:border-brand-blue/50 transition-colors" />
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
              <button key={value} onClick={() => { setTipoFiltro(value as typeof tipoFiltro); setPagina(1); }} className={cn('rounded-lg px-3 py-1.5 text-xs font-bold', tipoFiltro === value ? 'bg-brand-blue text-bg-main' : 'bg-white/5 text-text-secondary hover:bg-white/10')}>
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
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">RUC</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Telefono</th>
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {cargando ? (
                <tr><td colSpan={5} className="px-6 py-16 text-center"><Loader2 className="w-6 h-6 animate-spin text-brand-blue mx-auto" /></td></tr>
              ) : clientes.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-16 text-center text-text-secondary text-sm">{buscar ? `Sin resultados para "${buscar}"` : 'Sin clientes registrados. Crea el primero.'}</td></tr>
              ) : (
                clientes.map((cliente) => (
                  <tr key={cliente.id} className="hover:bg-white/5 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-brand-blue/10 flex items-center justify-center text-brand-blue font-bold text-sm shrink-0">{cliente.nombre.charAt(0).toUpperCase()}</div>
                        <div>
                          <p className="text-sm font-semibold text-text-primary">{cliente.nombre}</p>
                          <p className="text-xs text-text-secondary">{cliente.email ?? '-'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4"><BadgeTipo tipo={cliente.tipoCliente} /></td>
                    <td className="px-6 py-4 text-sm text-text-secondary font-mono">{cliente.ruc ?? '-'}</td>
                    <td className="px-6 py-4 text-sm text-text-secondary">{cliente.telefono}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1 opacity-100 transition-opacity">
                        <button title="Enviar email" onClick={() => cliente.email ? window.location.href = `mailto:${cliente.email}?subject=Seguimiento Hidrofluid` : abrirAccion(cliente, 'detalle')} className="p-2 hover:bg-brand-blue/10 rounded-lg text-brand-blue transition-colors"><Mail className="w-4 h-4" /></button>
                        <button title="Nueva cotizacion" onClick={() => abrirAccion(cliente, 'cotizacion')} className="p-2 hover:bg-brand-neon/10 rounded-lg text-brand-neon transition-colors"><FileText className="w-4 h-4" /></button>
                        <button title="Mas opciones" onClick={() => abrirAccion(cliente, 'opciones')} className="p-2 hover:bg-white/10 rounded-lg text-text-secondary transition-colors"><MoreHorizontal className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPaginas > 1 && (
          <div className="px-6 py-4 border-t border-border-subtle flex items-center justify-between">
            <p className="text-sm text-text-secondary">Pagina {pagina} de {totalPaginas}</p>
            <div className="flex gap-2">
              <button onClick={() => setPagina((p) => Math.max(1, p - 1))} disabled={pagina === 1} className="px-3 py-1.5 text-sm rounded-lg border border-border-subtle text-text-secondary disabled:opacity-40 hover:bg-white/5 transition-colors">Anterior</button>
              <button onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))} disabled={pagina === totalPaginas} className="px-3 py-1.5 text-sm rounded-lg border border-border-subtle text-text-secondary disabled:opacity-40 hover:bg-white/5 transition-colors">Siguiente</button>
            </div>
          </div>
        )}
      </div>

      {mostrarModal && <ModalNuevoCliente onClose={() => setMostrarModal(false)} onCreado={(nuevo) => { setClientes((actuales) => [nuevo, ...actuales]); setTotal((actual) => actual + 1); }} />}

      {clienteAccion && accion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setAccion(null)} />
          <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
            <div className="flex items-center justify-between border-b border-border-subtle p-6">
              <div>
                <h2 className="text-lg font-bold text-text-primary">{accion === 'cotizacion' ? 'Nueva Cotizacion' : accion === 'opciones' ? 'Opciones del Cliente' : 'Detalle del Cliente'}</h2>
                <p className="mt-1 text-xs text-text-secondary">{clienteAccion.nombre}</p>
              </div>
              <button onClick={() => setAccion(null)} className="rounded-lg p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
            </div>
            {accion === 'detalle' && (
              <div className="space-y-3 p-6 text-sm text-text-secondary">
                {mensaje && <p className="rounded-xl border border-brand-blue/20 bg-brand-blue/10 p-3 text-brand-blue">{mensaje}</p>}
                <p><span className="font-bold text-text-primary">Tipo:</span> {clienteAccion.tipoCliente === 'EMPRESA' ? 'Empresa' : 'Persona natural'}</p>
                <p><span className="font-bold text-text-primary">Telefono:</span> {clienteAccion.telefono}</p>
                <p><span className="font-bold text-text-primary">Email:</span> {clienteAccion.email ?? 'Sin email'}</p>
                <p><span className="font-bold text-text-primary">RUC:</span> {clienteAccion.ruc ?? 'No registrado'}</p>
                <p><span className="font-bold text-text-primary">Direccion:</span> {clienteAccion.direccion ?? 'No registrada'}</p>
              </div>
            )}
            {accion === 'opciones' && (
              <div className="space-y-3 p-6">
                <button onClick={() => setAccion('detalle')} className="w-full flex items-center gap-3 rounded-xl border border-border-subtle bg-white/5 px-4 py-3 text-left text-sm text-text-secondary hover:bg-white/10"><Eye className="h-4 w-4 text-brand-blue" />Ver datos completos</button>
                <button onClick={() => setAccion('cotizacion')} className="w-full flex items-center gap-3 rounded-xl border border-border-subtle bg-white/5 px-4 py-3 text-left text-sm text-text-secondary hover:bg-white/10"><FileText className="h-4 w-4 text-brand-neon" />Crear cotizacion</button>
                <button onClick={() => desactivar(clienteAccion)} className="w-full flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-left text-sm text-red-300 hover:bg-red-500/20"><Trash2 className="h-4 w-4" />Desactivar cliente</button>
              </div>
            )}
            {accion === 'cotizacion' && <CotizacionRapida cliente={clienteAccion} onClose={(msg) => { if (msg) setMensaje(msg); setAccion(msg ? 'detalle' : null); }} />}
          </div>
        </div>
      )}
    </div>
  );
}
