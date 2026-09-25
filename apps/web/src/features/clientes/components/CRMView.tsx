'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, Building2, Download, Eye, FileText, Filter, Loader2, Mail, MoreHorizontal, Plus, Printer, Search, Trash2, User, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import api, { cachedGet, clearApiCache } from '@/lib/api';
import type { Cliente, Cotizacion, EtapaComercial, TipoCliente } from '@/types/domain';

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
    if (!/^\d{9}$/.test(form.telefono)) {
      setError('El telefono debe tener exactamente 9 digitos.');
      return;
    }
    if (form.ruc && !/^\d{11}$/.test(form.ruc)) {
      setError('El RUC debe tener 11 digitos.');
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
      setError('El DNI debe tener 8 digitos.');
      return;
    }
    if (form.email && !emailValido(form.email)) {
      setError('El correo debe tener formato valido e incluir @.');
      return;
    }

    setGuardando(true);
    try {
      const payload = Object.fromEntries(
        Object.entries(form).filter(([campo, value]) => value !== '' && !(campo === 'dni' && form.tipoCliente === 'EMPRESA'))
      );
      const { data } = await api.post<Cliente>('/api/v1/clientes', payload);
      onCreado(data);
      onClose();
    } catch (err: unknown) {
      const m = (err as { response?: { data?: { mensaje?: string | string[] } } })?.response?.data?.mensaje;
      setError(Array.isArray(m) ? m.join('. ') : (m ?? 'No se pudo crear el cliente. Revisa si el RUC o DNI ya existe.'));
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
              <input value={form.razonSocial} onChange={(e) => setField('razonSocial', e.target.value)} placeholder="Razon social completa" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
              <input value={form.ruc} onChange={(e) => setField('ruc', e.target.value.replace(/\D/g, '').slice(0, 11))} placeholder="RUC de 11 digitos" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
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
            <input inputMode="numeric" maxLength={9} value={form.telefono} onChange={(e) => setField('telefono', e.target.value.replace(/\D/g, '').slice(0, 9))} placeholder="Telefono de 9 digitos" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
            <input type="email" value={form.email} onChange={(e) => setField('email', e.target.value.trim())} placeholder="correo@empresa.com" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          </div>
          <input value={form.direccion} onChange={(e) => setField('direccion', e.target.value)} placeholder="Direccion" className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
          <textarea value={form.notas} onChange={(e) => setField('notas', e.target.value)} rows={2} placeholder="Notas" className="w-full resize-none rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />

          {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

          <div className="flex justify-end gap-3">
            <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
            <button onClick={guardar} disabled={guardando} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-bg-main hover:bg-brand-copper-hover disabled:opacity-50">
              {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
              Crear Cliente
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const TC_PEN_USD = 3.75; // tipo de cambio referencial

const METODOS_PAGO_PEN = [
  { value: 'tarjeta', label: 'Tarjeta (+ IGV 18%)' },
  { value: 'efectivo', label: 'Efectivo (sin IGV)' },
  { value: 'yape', label: 'Yape (sin IGV)' },
  { value: 'plin', label: 'Plin (sin IGV)' },
];

const METODOS_PAGO_USD = [
  { value: 'tarjeta', label: 'Tarjeta (+ IGV 18%)' },
  { value: 'transferencia', label: 'Transferencia (sin IGV)' },
];

function CotizacionRapida({
  cliente,
  onClose,
}: {
  cliente: Cliente;
  onClose: (mensaje?: string) => void;
}) {
  const [descripcion, setDescripcion] = useState('');
  const [items, setItems] = useState([{ concepto: '', cantidad: 1, precioUnit: 0 }]);
  const [moneda, setMoneda] = useState<'PEN' | 'USD'>('PEN');
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [comprobante, setComprobante] = useState<'FACTURA' | 'BOLETA'>(cliente.ruc ? 'FACTURA' : 'BOLETA');
  const [notas, setNotas] = useState('');
  const [cotizacionCreada, setCotizacionCreada] = useState<Cotizacion | null>(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [descargando, setDescargando] = useState<'pdf' | 'docx' | null>(null);

  const subtotal = items.reduce((acc, item) => acc + Number(item.cantidad || 0) * Number(item.precioUnit || 0), 0);
  const aplicaIgv = metodoPago === 'tarjeta';
  const igv = aplicaIgv ? Math.round(subtotal * 0.18 * 100) / 100 : 0;
  const total = Math.round((subtotal + igv) * 100) / 100;
  const simbolo = moneda === 'USD' ? 'US$' : 'S/';

  const actualizarItem = (index: number, field: 'concepto' | 'cantidad' | 'precioUnit', value: string | number) => {
    setItems((actuales) => actuales.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const agregarItem = () => {
    setItems((actuales) => [...actuales, { concepto: '', cantidad: 1, precioUnit: 0 }]);
  };

  const quitarItem = (index: number) => {
    setItems((actuales) => actuales.length === 1 ? actuales : actuales.filter((_, i) => i !== index));
  };

  const cambiarMoneda = (nuevaMoneda: 'PEN' | 'USD') => {
    if (nuevaMoneda === moneda) return;
    // Convertir precios existentes al cambiar de moneda
    setItems((actuales) => actuales.map((item) => ({
      ...item,
      precioUnit: nuevaMoneda === 'USD'
        ? Math.round((item.precioUnit / TC_PEN_USD) * 100) / 100
        : Math.round(item.precioUnit * TC_PEN_USD * 100) / 100,
    })));
    // Al cambiar moneda, resetear método de pago a opción válida para la nueva moneda
    if (nuevaMoneda === 'USD' && (metodoPago === 'yape' || metodoPago === 'plin')) {
      setMetodoPago('efectivo');
    } else if (nuevaMoneda === 'PEN' && metodoPago === 'transferencia') {
      setMetodoPago('efectivo');
    }
    setMoneda(nuevaMoneda);
  };

  const guardar = async () => {
    const itemsValidos = items
      .map((item) => ({ concepto: item.concepto.trim(), cantidad: Number(item.cantidad), precioUnit: Number(item.precioUnit) }))
      .filter((item) => item.concepto);

    if (!descripcion.trim() || itemsValidos.length === 0 || itemsValidos.some((item) => item.cantidad <= 0 || item.precioUnit < 0)) {
      setError('Completa descripcion y al menos un item con cantidad y precio validos.');
      return;
    }
    setGuardando(true);
    setError('');
    try {
      const validaHasta = new Date();
      validaHasta.setDate(validaHasta.getDate() + 15);
      const { data } = await api.post<Cotizacion>('/api/v1/cotizaciones', {
        clienteId: cliente.id,
        descripcion,
        moneda,
        metodoPago,
        tipoComprobante: comprobante,
        validaHasta: validaHasta.toISOString(),
        notas,
        items: itemsValidos,
      });
      setCotizacionCreada(data);
      setError('');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string; mensaje?: string } } })?.response?.data?.message
        ?? (err as { response?: { data?: { message?: string; mensaje?: string } } })?.response?.data?.mensaje
        ?? 'No se pudo crear la cotizacion.';
      setError(msg);
    } finally {
      setGuardando(false);
    }
  };

  const descargarDocumento = async (tipo: 'pdf' | 'docx') => {
    if (!cotizacionCreada) return;
    setDescargando(tipo);
    setError('');
    try {
      const { data } = await api.get(`/api/v1/cotizaciones/${cotizacionCreada.id}/${tipo}`, {
        responseType: 'blob',
      });
      const blob = new Blob([data], {
        type: tipo === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      const url = URL.createObjectURL(blob);

      if (tipo === 'pdf') {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = `cotizacion-${cotizacionCreada.numero}.docx`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      setError('No se pudo generar el documento con la plantilla.');
    } finally {
      setDescargando(null);
    }
  };

  return (
    <div className="space-y-4 p-6">
      {cotizacionCreada ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-brand-verdigris/20 bg-brand-verdigris/10 p-4">
            <p className="text-sm font-bold text-brand-verdigris">Cotizacion creada: {cotizacionCreada.numero}</p>
            <p className="mt-1 text-xs text-text-secondary">Ya quedo registrada en el sistema y puede descargarse con la plantilla corporativa.</p>
          </div>
          {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <button onClick={() => descargarDocumento('pdf')} disabled={!!descargando} className="flex items-center justify-center gap-2 rounded-xl bg-brand-copper px-4 py-3 text-sm font-bold text-bg-main hover:bg-brand-copper-hover disabled:opacity-50">
              {descargando === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
              Abrir PDF / imprimir
            </button>
            <button onClick={() => descargarDocumento('docx')} disabled={!!descargando} className="flex items-center justify-center gap-2 rounded-xl border border-border-subtle px-4 py-3 text-sm font-bold text-text-primary hover:bg-white/5 disabled:opacity-50">
              {descargando === 'docx' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Descargar Word
            </button>
          </div>
          <div className="flex justify-end">
            <button onClick={() => onClose('Cotizacion creada como borrador. Enviala y apruebala desde la seccion Cotizaciones.')} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cerrar</button>
          </div>
        </div>
      ) : (
      <>
      <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} rows={3} placeholder="Descripcion del servicio" className="w-full resize-none rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
      <div className="space-y-3">
        {items.map((item, index) => (
          <div key={index} className="rounded-xl border border-border-subtle bg-white/5 p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Item {index + 1}</p>
              <button onClick={() => quitarItem(index)} disabled={items.length === 1} className="rounded-lg p-1 text-text-secondary hover:bg-white/10 disabled:opacity-40">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_90px_120px]">
              <input value={item.concepto} onChange={(e) => actualizarItem(index, 'concepto', e.target.value)} placeholder="Servicio, repuesto o mano de obra" className="rounded-xl border border-border-subtle bg-bg-main px-3 py-2 text-sm text-text-primary" />
              <input type="number" value={item.cantidad} min={1} onChange={(e) => actualizarItem(index, 'cantidad', Number(e.target.value))} placeholder="Cant." className="rounded-xl border border-border-subtle bg-bg-main px-3 py-2 text-sm text-text-primary" />
              <input type="number" value={item.precioUnit} min={0} step="0.01" onChange={(e) => actualizarItem(index, 'precioUnit', Number(e.target.value))} placeholder="P. unit." className="rounded-xl border border-border-subtle bg-bg-main px-3 py-2 text-sm text-text-primary" />
            </div>
          </div>
        ))}
        <button onClick={agregarItem} className="flex items-center gap-2 rounded-xl border border-border-subtle px-3 py-2 text-sm text-text-secondary hover:bg-white/5">
          <Plus className="h-4 w-4" />
          Agregar item
        </button>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Comprobante</p>
        <div className="grid grid-cols-2 gap-2">
          {(['FACTURA', 'BOLETA'] as const).map((t) => (
            <button
              key={t}
              type="button"
              disabled={t === 'FACTURA' && !cliente.ruc}
              onClick={() => setComprobante(t)}
              className={cn(
                'rounded-xl border px-3 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40',
                comprobante === t ? 'border-brand-copper bg-brand-copper/10 text-brand-copper' : 'border-border-subtle text-text-secondary hover:bg-white/5',
              )}
            >
              {t === 'FACTURA' ? 'Factura' : 'Boleta'}
            </button>
          ))}
        </div>
        <p className="text-xs text-text-secondary">
          {cliente.ruc ? `RUC ${cliente.ruc}` : cliente.dni ? `DNI ${cliente.dni} · sin RUC solo se emite boleta` : 'Sin RUC: solo se emite boleta'}
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Moneda</p>
          <select value={moneda} onChange={(e) => cambiarMoneda(e.target.value as 'PEN' | 'USD')} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary">
            <option value="PEN">Soles (PEN)</option>
            <option value="USD">Dolares (USD)</option>
          </select>
          {moneda === 'USD' && (
            <p className="text-xs text-text-secondary">TC referencial: S/ {TC_PEN_USD} por US$</p>
          )}
        </div>
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">Forma de pago</p>
          <select value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)} className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary">
            {(moneda === 'USD' ? METODOS_PAGO_USD : METODOS_PAGO_PEN).map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="rounded-xl border border-border-subtle bg-white/5 px-4 py-3 text-sm text-text-secondary space-y-1">
        <div className="flex justify-between"><span>Subtotal</span><span className="font-medium text-text-primary">{simbolo} {subtotal.toFixed(2)}</span></div>
        {aplicaIgv
          ? <div className="flex justify-between"><span>IGV 18%</span><span className="text-text-primary">{simbolo} {igv.toFixed(2)}</span></div>
          : <div className="flex justify-between"><span>IGV</span><span className="text-green-400 font-medium">Sin IGV</span></div>
        }
        <div className="flex justify-between border-t border-border-subtle pt-1 mt-1"><span className="font-bold text-text-primary">TOTAL</span><span className="font-bold text-lg text-text-primary">{simbolo} {total.toFixed(2)}</span></div>
      </div>
      <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={2} placeholder="Notas o condiciones comerciales" className="w-full resize-none rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary" />
      {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
      <div className="flex justify-end gap-3">
        <button onClick={() => onClose()} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
        <button onClick={guardar} disabled={guardando} className="rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-bg-main hover:bg-brand-copper-hover disabled:opacity-50">
          {guardando ? 'Guardando...' : 'Crear cotizacion'}
        </button>
      </div>
      </>
      )}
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
    } catch {
      setMensaje('No se pudo cambiar la etapa.');
    }
  };

  const cargarClientes = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (buscar) params.set('buscar', buscar);
      if (tipoFiltro !== 'TODOS') params.set('tipoCliente', tipoFiltro);
      if (etapaFiltro !== 'TODAS') params.set('etapa', etapaFiltro);
      params.set('pagina', String(pagina));
      params.set('limite', '20');
      const { data } = await cachedGet<ListaClientes>(`/api/v1/clientes?${params}`, {
        ttlMs: 20_000,
      });
      setClientes(data.datos);
      setTotal(data.meta.total);
      setTotalPaginas(data.meta.totalPaginas);
    } catch {
      setError('No se pudo cargar la lista de clientes. Verifica que la API este corriendo.');
    } finally {
      setCargando(false);
    }
  }, [buscar, pagina, tipoFiltro, etapaFiltro]);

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
          <p className="text-xs font-bold uppercase tracking-widest text-brand-copper">Convertir · CRM</p>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Clientes y leads</h1>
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
            <input type="text" value={buscandoInput} onChange={(e) => setBuscandoInput(e.target.value)} placeholder="Buscar por nombre, RUC, rubro, distrito..." className="w-full bg-bg-main border border-border-subtle rounded-lg py-1.5 pl-10 pr-4 text-sm focus:outline-none focus:border-brand-copper/50 transition-colors" />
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
                <th className="px-6 py-4 text-xs font-bold text-text-secondary uppercase tracking-wider">Telefono</th>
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
                        <button title="Nueva cotizacion" onClick={() => abrirAccion(cliente, 'cotizacion')} className="p-2 hover:bg-brand-verdigris/10 rounded-lg text-brand-verdigris transition-colors"><FileText className="w-4 h-4" /></button>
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
                {mensaje && <p className="rounded-xl border border-brand-copper/20 bg-brand-copper/10 p-3 text-brand-copper">{mensaje}</p>}
                <p><span className="font-bold text-text-primary">Tipo:</span> {clienteAccion.tipoCliente === 'EMPRESA' ? 'Empresa' : 'Persona natural'}</p>
                <p><span className="font-bold text-text-primary">Etapa:</span> <BadgeEtapa etapa={clienteAccion.etapa} /> · <span className="font-bold text-text-primary">Origen:</span> {ORIGEN[clienteAccion.origen] ?? clienteAccion.origen}</p>
                {(clienteAccion.rubro || clienteAccion.distrito) && (
                  <p><span className="font-bold text-text-primary">Rubro / distrito:</span> {[clienteAccion.rubro, clienteAccion.distrito].filter(Boolean).join(' · ')}</p>
                )}
                <p><span className="font-bold text-text-primary">Telefono:</span> {clienteAccion.telefono ?? 'Sin teléfono'}</p>
                <p><span className="font-bold text-text-primary">Email:</span> {clienteAccion.email ?? 'Sin email'}</p>
                <p><span className="font-bold text-text-primary">RUC:</span> {clienteAccion.ruc ?? 'No registrado'}{clienteAccion.dni ? ` · DNI ${clienteAccion.dni}` : ''}</p>
                <p><span className="font-bold text-text-primary">Direccion:</span> {clienteAccion.direccion ?? 'No registrada'}</p>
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
                <button onClick={() => setAccion('cotizacion')} className="w-full flex items-center gap-3 rounded-xl border border-border-subtle bg-white/5 px-4 py-3 text-left text-sm text-text-secondary hover:bg-white/10"><FileText className="h-4 w-4 text-brand-verdigris" />Crear cotizacion</button>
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
            {accion === 'cotizacion' && <CotizacionRapida cliente={clienteAccion} onClose={(msg) => { if (msg) setMensaje(msg); setAccion(msg ? 'detalle' : null); }} />}
          </div>
        </div>
      )}
    </div>
  );
}
