'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Building2, Check, ChevronDown, Download, FileText, Loader2,
  Plus, RefreshCw, Save, Search, Sparkles, Trash2, User,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import api, { cachedGet, clearApiCache } from '@/lib/api';
import { useToast } from '@/components/arm/ui';
import type { Cliente, Cotizacion } from '@/types/domain';

type Item = { id: number; concepto: string; cantidad: number; precioUnit: number };
type Moneda = 'PEN' | 'USD';
type Comprobante = 'FACTURA' | 'BOLETA';

const TC_PEN_USD = 3.75; // tipo de cambio referencial
const VALIDEZ = [7, 15, 30];

const METODOS: Record<Moneda, { value: string; label: string }[]> = {
  PEN: [
    { value: 'efectivo', label: 'Efectivo' },
    { value: 'yape', label: 'Yape' },
    { value: 'plin', label: 'Plin' },
    { value: 'tarjeta', label: 'Tarjeta' },
  ],
  USD: [
    { value: 'transferencia', label: 'Transferencia' },
    { value: 'tarjeta', label: 'Tarjeta' },
  ],
};

// Conceptos frecuentes de Hidrofluid para armar la cotización con un clic (precios base en soles)
const CATALOGO = [
  { grupo: 'Hidráulica', concepto: 'Diagnóstico técnico en sitio', precio: 80 },
  { grupo: 'Hidráulica', concepto: 'Mantenimiento de bomba centrífuga', precio: 350 },
  { grupo: 'Hidráulica', concepto: 'Cambio de sello mecánico', precio: 180 },
  { grupo: 'Eléctrico', concepto: 'Rebobinado de motor trifásico', precio: 650 },
  { grupo: 'Eléctrico', concepto: 'Revisión de tablero eléctrico', precio: 220 },
  { grupo: 'Refrigeración', concepto: 'Mantenimiento preventivo de aire acondicionado', precio: 150 },
  { grupo: 'Refrigeración', concepto: 'Carga de gas refrigerante R410A', precio: 190 },
  { grupo: 'Kärcher', concepto: 'Mantenimiento de hidrolavadora Kärcher', precio: 280 },
  { grupo: 'Kärcher', concepto: 'Cambio de bomba de alta presión', precio: 520 },
];

let siguienteId = 1;
const itemVacio = (): Item => ({ id: siguienteId++, concepto: '', cantidad: 1, precioUnit: 0 });

function mensajeError(err: unknown, porDefecto: string) {
  const data = (err as { response?: { data?: { mensaje?: string; message?: string | string[] } } })?.response?.data;
  const msg = data?.mensaje ?? data?.message;
  return Array.isArray(msg) ? msg[0] : msg ?? porDefecto;
}

// ─── Piezas de UI ───

function Seccion({ paso, titulo, detalle, children, className }: { paso: number; titulo: string; detalle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('glass-card p-5', className)}>
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-copper/15 text-xs font-extrabold text-brand-copper">{paso}</span>
        <div>
          <h2 className="text-sm font-bold text-text-primary">{titulo}</h2>
          {detalle && <p className="text-xs text-text-secondary">{detalle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Segmentado<T extends string>({ opciones, valor, onChange }: {
  opciones: { value: T; label: string; deshabilitado?: boolean; titulo?: string }[];
  valor: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-xl border border-border-subtle bg-white/5 p-1">
      {opciones.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.titulo}
          disabled={o.deshabilitado}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-35',
            valor === o.value ? 'bg-brand-copper text-bg-main shadow' : 'text-text-secondary hover:text-text-primary',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const etiqueta = 'mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-text-secondary';
const campo = 'w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-brand-copper focus:outline-none';

// Búsqueda sin distinguir mayúsculas ni tildes: «clinica» encuentra «Clínica»
const normalizar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function SelectorCliente({ clientes, seleccionado, onSelect }: { clientes: Cliente[]; seleccionado: Cliente | null; onSelect: (c: Cliente) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState('');
  const filtrados = useMemo(() => {
    const t = normalizar(q.trim());
    return clientes
      .filter((c) => !t || [c.nombre, c.razonSocial, c.ruc, c.dni].some((v) => v && normalizar(v).includes(t)))
      .slice(0, 8);
  }, [clientes, q]);

  return (
    <div className="relative">
      <button type="button" onClick={() => setAbierto((a) => !a)} className={cn(campo, 'flex items-center gap-3 text-left')}>
        {seleccionado ? (
          <>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-verdigris/15 text-brand-verdigris">
              {seleccionado.tipoCliente === 'EMPRESA' ? <Building2 className="h-4 w-4" /> : <User className="h-4 w-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{seleccionado.razonSocial || seleccionado.nombre}</span>
              <span className="block text-xs text-text-secondary">
                {seleccionado.ruc ? `RUC ${seleccionado.ruc}` : seleccionado.dni ? `DNI ${seleccionado.dni}` : 'Sin documento'}
                {seleccionado.distrito ? ` · ${seleccionado.distrito}` : ''}
              </span>
            </span>
          </>
        ) : (
          <span className="flex-1 py-2 text-text-secondary">Selecciona un cliente…</span>
        )}
        <ChevronDown className="h-4 w-4 shrink-0 text-text-secondary" />
      </button>
      {abierto && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-border-subtle bg-bg-main shadow-2xl">
          <div className="flex items-center gap-2 border-b border-border-subtle px-3">
            <Search className="h-4 w-4 text-text-secondary" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre, RUC o DNI" className="w-full bg-transparent py-2.5 text-sm text-text-primary focus:outline-none" />
          </div>
          <ul className="max-h-72 overflow-y-auto py-1">
            {filtrados.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => { onSelect(c); setAbierto(false); setQ(''); }}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-white/5"
                >
                  {c.tipoCliente === 'EMPRESA' ? <Building2 className="h-4 w-4 text-text-secondary" /> : <User className="h-4 w-4 text-text-secondary" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-text-primary">{c.razonSocial || c.nombre}</span>
                    <span className="block text-xs text-text-secondary">{c.ruc ? `RUC ${c.ruc}` : c.dni ? `DNI ${c.dni}` : 'Sin documento'}</span>
                  </span>
                  {seleccionado?.id === c.id && <Check className="h-4 w-4 text-brand-copper" />}
                </button>
              </li>
            ))}
            {filtrados.length === 0 && <li className="px-3 py-4 text-center text-sm text-text-secondary">Sin resultados</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

// ─── Editor ───

export default function EditorCotizacion({ clienteInicial }: { clienteInicial?: string }) {
  const router = useRouter();
  const toast = useToast();

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [descripcion, setDescripcion] = useState('');
  const [items, setItems] = useState<Item[]>(() => [itemVacio()]);
  const [moneda, setMoneda] = useState<Moneda>('PEN');
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [comprobante, setComprobante] = useState<Comprobante>('BOLETA');
  const [validezDias, setValidezDias] = useState(15);
  const [notas, setNotas] = useState('Precios incluyen mano de obra. Garantía de 90 días en el servicio.');
  const [mostrarCatalogo, setMostrarCatalogo] = useState(false);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [generando, setGenerando] = useState(false);
  const [errorVista, setErrorVista] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const urlActual = useRef<string | null>(null);

  useEffect(() => {
    cachedGet<{ datos: Cliente[] }>('/api/v1/clientes?limite=500&pagina=1')
      .then(({ data }) => {
        setClientes(data.datos);
        const inicial = data.datos.find((c) => c.id === clienteInicial);
        if (inicial) elegirCliente(inicial);
      })
      .catch(() => setError('No se pudieron cargar los clientes.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clienteInicial]);

  const elegirCliente = (c: Cliente) => {
    setCliente(c);
    setComprobante(c.ruc ? 'FACTURA' : 'BOLETA');
  };

  const simbolo = moneda === 'USD' ? 'US$' : 'S/';
  const subtotal = items.reduce((s, i) => s + Number(i.cantidad || 0) * Number(i.precioUnit || 0), 0);
  const igv = metodoPago === 'tarjeta' ? Math.round(subtotal * 18) / 100 : 0;
  const total = Math.round((subtotal + igv) * 100) / 100;
  const fmt = (n: number) => `${simbolo} ${n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const validaHasta = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + validezDias);
    return d;
  }, [validezDias]);

  const itemsValidos = items
    .map((i) => ({ concepto: i.concepto.trim(), cantidad: Number(i.cantidad), precioUnit: Number(i.precioUnit) }))
    .filter((i) => i.concepto);

  const cuerpo = {
    clienteId: cliente?.id,
    descripcion: descripcion.trim() || undefined,
    items: itemsValidos.filter((i) => i.cantidad > 0 && i.precioUnit >= 0),
    moneda,
    metodoPago,
    tipoComprobante: comprobante,
    validaHasta: validaHasta.toISOString(),
    notas: notas.trim() || undefined,
  };
  const firma = JSON.stringify(cuerpo);

  // Vista previa en vivo: el PDF real se regenera en el servidor 600 ms después del último cambio
  const actualizarVista = useCallback(async (payload: string) => {
    setGenerando(true);
    try {
      const { data } = await api.post('/api/v1/cotizaciones/vista-previa', JSON.parse(payload), { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
      if (urlActual.current) URL.revokeObjectURL(urlActual.current);
      urlActual.current = url;
      setPdfUrl(url);
      setErrorVista('');
    } catch {
      setErrorVista('No se pudo generar la vista previa. ¿La API está encendida?');
    } finally {
      setGenerando(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => actualizarVista(firma), 600);
    return () => clearTimeout(t);
  }, [firma, actualizarVista]);

  useEffect(() => () => { if (urlActual.current) URL.revokeObjectURL(urlActual.current); }, []);

  const cambiarItem = (id: number, campo: keyof Omit<Item, 'id'>, valor: string | number) =>
    setItems((xs) => xs.map((i) => (i.id === id ? { ...i, [campo]: valor } : i)));

  const agregarDelCatalogo = (concepto: string, precio: number) => {
    const precioUnit = moneda === 'USD' ? Math.round((precio / TC_PEN_USD) * 100) / 100 : precio;
    setItems((xs) => {
      const vacio = xs.find((i) => !i.concepto.trim());
      if (vacio) return xs.map((i) => (i.id === vacio.id ? { ...i, concepto, precioUnit } : i));
      return [...xs, { ...itemVacio(), concepto, precioUnit }];
    });
  };

  const cambiarMoneda = (nueva: Moneda) => {
    if (nueva === moneda) return;
    setItems((xs) => xs.map((i) => ({
      ...i,
      precioUnit: nueva === 'USD' ? Math.round((i.precioUnit / TC_PEN_USD) * 100) / 100 : Math.round(i.precioUnit * TC_PEN_USD * 100) / 100,
    })));
    if (!METODOS[nueva].some((m) => m.value === metodoPago)) setMetodoPago(METODOS[nueva][0].value);
    setMoneda(nueva);
  };

  const guardar = async () => {
    if (!cliente) return setError('Selecciona el cliente de la cotización.');
    if (!descripcion.trim()) return setError('Describe el servicio a cotizar.');
    if (itemsValidos.length === 0 || itemsValidos.some((i) => i.cantidad <= 0 || i.precioUnit < 0)) {
      return setError('Agrega al menos un ítem con cantidad y precio válidos.');
    }
    setGuardando(true);
    setError('');
    try {
      const { data } = await api.post<Cotizacion>('/api/v1/cotizaciones', { ...cuerpo, descripcion: descripcion.trim(), items: itemsValidos });
      clearApiCache('/api/v1/cotizaciones');
      toast(`Cotización ${data.numero} guardada como borrador`);
      router.push('/cotizaciones');
    } catch (err) {
      setError(mensajeError(err, 'No se pudo guardar la cotización.'));
    } finally {
      setGuardando(false);
    }
  };

  const descargarBorrador = () => {
    if (!pdfUrl) return;
    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = `borrador-cotizacion${cliente ? `-${(cliente.razonSocial || cliente.nombre).replace(/\s+/g, '-').toLowerCase()}` : ''}.pdf`;
    a.click();
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/cotizaciones" className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary hover:text-text-primary">
            <ArrowLeft className="h-3.5 w-3.5" /> Cotizaciones
          </Link>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-copper">Convertir</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-text-primary">Nueva cotización</h1>
          <p className="mt-1 text-text-secondary">Lo que ves a la derecha es exactamente el PDF que recibirá el cliente.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={descargarBorrador} disabled={!pdfUrl} className="flex items-center gap-2 rounded-xl border border-border-subtle px-4 py-2 text-sm font-semibold text-text-primary hover:bg-white/5 disabled:opacity-40">
            <Download className="h-4 w-4" /> Descargar borrador
          </button>
          <button onClick={guardar} disabled={guardando} className="glow-copper flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-bg-main hover:bg-brand-copper-hover disabled:opacity-50">
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Guardar cotización
          </button>
        </div>
      </div>

      {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</p>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        {/* ── Formulario ── */}
        <div className="space-y-5">
          <Seccion paso={1} className="relative z-20" titulo="Cliente y comprobante" detalle="La factura exige RUC; sin RUC se emite boleta.">
            <SelectorCliente clientes={clientes} seleccionado={cliente} onSelect={elegirCliente} />
            <div className="mt-4">
              <span className={etiqueta}>Comprobante</span>
              <Segmentado<Comprobante>
                valor={comprobante}
                onChange={setComprobante}
                opciones={[
                  { value: 'FACTURA', label: 'Factura', deshabilitado: !!cliente && !cliente.ruc, titulo: cliente && !cliente.ruc ? 'El cliente no tiene RUC' : undefined },
                  { value: 'BOLETA', label: 'Boleta' },
                ]}
              />
            </div>
          </Seccion>

          <Seccion paso={2} titulo="Servicio" detalle="Título que verá el cliente en el documento.">
            <input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej.: Mantenimiento preventivo de bomba centrífuga 2 HP" className={campo} />
          </Seccion>

          <Seccion paso={3} titulo="Detalle de la cotización" detalle="Servicios, repuestos y mano de obra.">
            <div className="overflow-hidden rounded-xl border border-border-subtle">
              <div className="grid grid-cols-[18px_minmax(0,1fr)_64px_104px_96px_32px] items-center gap-2 bg-white/5 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-text-secondary">
                <span />
                <span>Descripción</span>
                <span className="text-center">Cant.</span>
                <span className="text-right">P. unit.</span>
                <span className="text-right">Importe</span>
                <span />
              </div>
              {items.map((item, idx) => (
                <div key={item.id} className="grid grid-cols-[18px_minmax(0,1fr)_64px_104px_96px_32px] items-center gap-2 border-t border-border-subtle px-3 py-2">
                  <span className="text-[11px] font-bold text-text-secondary/70">{String(idx + 1).padStart(2, '0')}</span>
                  <input value={item.concepto} onChange={(e) => cambiarItem(item.id, 'concepto', e.target.value)} placeholder="Servicio o repuesto" className="min-w-0 rounded-lg bg-transparent px-2 py-1.5 text-sm text-text-primary placeholder:text-text-secondary/50 hover:bg-white/5 focus:bg-white/5 focus:outline-none" />
                  <input type="number" min={1} value={item.cantidad} onChange={(e) => cambiarItem(item.id, 'cantidad', Number(e.target.value))} className="rounded-lg bg-white/5 px-2 py-1.5 text-center text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-copper" />
                  <div className="flex items-center rounded-lg bg-white/5 px-2 focus-within:ring-1 focus-within:ring-brand-copper">
                    <span className="text-xs text-text-secondary">{simbolo}</span>
                    <input type="number" min={0} step="0.01" value={item.precioUnit} onChange={(e) => cambiarItem(item.id, 'precioUnit', Number(e.target.value))} className="w-full bg-transparent py-1.5 text-right text-sm text-text-primary focus:outline-none" />
                  </div>
                  <span className="text-right text-sm font-semibold text-text-primary">{fmt(item.cantidad * item.precioUnit)}</span>
                  <button onClick={() => setItems((xs) => (xs.length === 1 ? [itemVacio()] : xs.filter((i) => i.id !== item.id)))} title="Quitar" className="rounded-lg p-1.5 text-text-secondary hover:bg-red-500/10 hover:text-red-400">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => setItems((xs) => [...xs, itemVacio()])} className="flex items-center gap-1.5 rounded-lg border border-dashed border-border-subtle px-3 py-1.5 text-xs font-semibold text-text-secondary hover:border-brand-copper hover:text-brand-copper">
                <Plus className="h-3.5 w-3.5" /> Agregar línea
              </button>
              <button onClick={() => setMostrarCatalogo((m) => !m)} className={cn('flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold', mostrarCatalogo ? 'border-brand-verdigris text-brand-verdigris' : 'border-border-subtle text-text-secondary hover:text-text-primary')}>
                <Sparkles className="h-3.5 w-3.5" /> Servicios frecuentes
              </button>
            </div>
            {mostrarCatalogo && (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CATALOGO.map((s) => (
                  <button key={s.concepto} onClick={() => agregarDelCatalogo(s.concepto, s.precio)} className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-white/[0.03] px-3 py-2 text-left hover:border-brand-verdigris/60 hover:bg-brand-verdigris/5">
                    <span className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-verdigris">{s.grupo}</span>
                      <span className="block truncate text-xs text-text-primary">{s.concepto}</span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-text-secondary">S/ {s.precio}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Totales */}
            <div className="mt-5 ml-auto max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-text-secondary"><span>Subtotal</span><span className="text-text-primary">{fmt(subtotal)}</span></div>
              <div className="flex justify-between text-text-secondary">
                <span>IGV (18%)</span>
                {igv > 0 ? <span className="text-text-primary">{fmt(igv)}</span> : <span className="text-emerald-400">No aplica</span>}
              </div>
              <div className="flex items-center justify-between rounded-xl bg-brand-copper/10 px-3 py-2">
                <span className="font-bold text-text-primary">Total</span>
                <span className="text-xl font-extrabold text-brand-copper">{fmt(total)}</span>
              </div>
            </div>
          </Seccion>

          <Seccion paso={4} titulo="Condiciones comerciales" detalle="El IGV (18%) solo se aplica cuando el pago es con tarjeta.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className={etiqueta}>Moneda</span>
                <Segmentado<Moneda> valor={moneda} onChange={cambiarMoneda} opciones={[{ value: 'PEN', label: 'Soles' }, { value: 'USD', label: 'Dólares' }]} />
                {moneda === 'USD' && <p className="mt-1 text-[11px] text-text-secondary">TC referencial S/ {TC_PEN_USD}</p>}
              </div>
              <div>
                <span className={etiqueta}>Validez de la oferta</span>
                <Segmentado<string> valor={String(validezDias)} onChange={(v) => setValidezDias(Number(v))} opciones={VALIDEZ.map((d) => ({ value: String(d), label: `${d} días` }))} />
              </div>
            </div>
            <div className="mt-4">
              <span className={etiqueta}>Forma de pago</span>
              <Segmentado<string> valor={metodoPago} onChange={setMetodoPago} opciones={METODOS[moneda]} />
            </div>
            <div className="mt-4">
              <span className={etiqueta}>Notas para el cliente</span>
              <textarea value={notas} onChange={(e) => setNotas(e.target.value)} rows={3} className={cn(campo, 'resize-none')} />
            </div>
          </Seccion>
        </div>

        {/* ── Vista previa ── */}
        <div className="xl:sticky xl:top-6 xl:self-start">
          <div className="glass-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-brand-copper" />
                <span className="text-sm font-bold text-text-primary">Vista previa</span>
                <span className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-text-secondary">PDF A4</span>
              </div>
              <span className={cn('flex items-center gap-1.5 text-xs', generando ? 'text-brand-copper' : 'text-emerald-400')}>
                {generando ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                {generando ? 'Actualizando…' : 'Al día'}
              </span>
            </div>
            <div className="relative h-[calc(100vh-11rem)] min-h-[560px] bg-neutral-700/40">
              {pdfUrl && (
                <iframe
                  key={pdfUrl}
                  src={`${pdfUrl}#toolbar=0&navpanes=0&view=FitH`}
                  title="Vista previa de la cotización"
                  className={cn('h-full w-full transition-opacity', generando && 'opacity-70')}
                />
              )}
              {!pdfUrl && !errorVista && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-text-secondary">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <span className="text-sm">Generando documento…</span>
                </div>
              )}
              {errorVista && (
                <div className="absolute inset-x-4 top-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">{errorVista}</div>
              )}
            </div>
            <div className="flex items-center gap-2 border-t border-border-subtle px-4 py-2.5 text-[11px] text-text-secondary">
              <Sparkles className="h-3.5 w-3.5" />
              Marca de agua «BORRADOR» hasta guardar. Generado con pdfmake en el servidor.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
