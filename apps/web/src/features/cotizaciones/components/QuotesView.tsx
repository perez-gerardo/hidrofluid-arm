'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  Search,
  Send,
  ThumbsDown,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { aInputLocal, cn, mensajeDeError } from '@/lib/utils';
import api, { cachedGet } from '@/lib/api';
import Paginacion, { usePaginacion } from '@/components/ui/Paginacion';
import { useTiempoReal } from '@/lib/tiempo-real';
import type { Cotizacion, EstadoCotizacion, Prioridad, User } from '@/types/domain';

// ─── helpers ─────────────────────────────────────────────────────────────────

const ESTADO_BADGE: Record<EstadoCotizacion, { label: string; class: string }> = {
  BORRADOR: { label: 'Borrador', class: 'bg-white/10 text-text-secondary' },
  ENVIADA: { label: 'Enviada', class: 'bg-brand-copper/20 text-brand-copper' },
  APROBADA: { label: 'Aprobada', class: 'bg-brand-verdigris/20 text-brand-verdigris' },
  RECHAZADA: { label: 'Rechazada', class: 'bg-red-500/20 text-red-400' },
  VENCIDA: { label: 'Vencida', class: 'bg-orange-500/20 text-orange-400' },
  CONVERTIDA_OT: { label: 'Convertida a OT', class: 'bg-green-500/20 text-green-400' },
};

function formatoMoneda(total: number, moneda?: string) {
  const simbolo = moneda === 'USD' ? 'US$' : 'S/';
  return `${simbolo} ${Number(total).toFixed(2)}`;
}

function formatoFecha(fecha: string) {
  return new Date(fecha).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ─── Modal: aprobar cotización y crear la OT automáticamente ─────────────────

function ModalAprobarYCrearOT({
  cotizacion,
  tecnicos,
  onClose,
  onConvertida,
  onAprobada,
}: {
  cotizacion: Cotizacion;
  tecnicos: User[];
  onClose: () => void;
  onConvertida: (numeroOT: string) => void;
  onAprobada?: () => void;
}) {
  const [tecnicoId, setTecnicoId] = useState(tecnicos[0]?.id ?? '');
  const [prioridad, setPrioridad] = useState<Prioridad>('MEDIA');
  const [problemaReportado, setProblemaReportado] = useState(cotizacion.descripcion);
  const [fechaInicio, setFechaInicio] = useState(() => aInputLocal());
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const confirmar = async () => {
    if (!tecnicoId) {
      setError('Selecciona el técnico responsable. Si no hay técnicos, crea uno en Configuración → Usuarios.');
      return;
    }
    if (!problemaReportado.trim()) {
      setError('Describe el problema o servicio a realizar.');
      return;
    }

    setGuardando(true);
    setError('');
    try {
      // Paso 1 — aprobar la cotización (solo si aún está ENVIADA)
      if (cotizacion.estado === 'ENVIADA') {
        await api.patch(`/api/v1/cotizaciones/${cotizacion.id}/aprobar`);
        onAprobada?.();
      }

      // Paso 2 — crear la OT automáticamente (el backend la marca CONVERTIDA_OT)
      const { data: orden } = await api.post<{ numero: string }>('/api/v1/ordenes', {
        cotizacionId: cotizacion.id,
        tecnicoId,
        prioridad,
        problemaReportado: problemaReportado.trim(),
        fechaInicio: new Date(fechaInicio).toISOString(),
      });

      onConvertida(orden.numero);
      onClose();
    } catch (err: unknown) {
      setError(mensajeDeError(err, 'No se pudo crear la OT. Verifica que la cotización no tenga ya una OT asociada.'));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle p-6">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
              <CheckCircle2 className="h-5 w-5 text-brand-verdigris" />
              Aprobar y crear Orden de Trabajo
            </h2>
            <p className="mt-1 text-xs text-text-secondary">
              {cotizacion.numero} · {cotizacion.cliente?.nombre ?? cotizacion.clienteId} · {formatoMoneda(cotizacion.total, cotizacion.moneda)}
            </p>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-text-secondary hover:bg-white/5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {tecnicos.length === 0 && (
            <div className="rounded-xl border border-orange-500/20 bg-orange-500/10 p-4 text-sm text-orange-300">
              No hay técnicos activos. Crea un trabajador con rol TECNICO en Configuración → Usuarios antes de aprobar.
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Técnico responsable</span>
              <select
                value={tecnicoId}
                onChange={(e) => setTecnicoId(e.target.value)}
                disabled={tecnicos.length === 0}
                className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none disabled:opacity-50"
              >
                {tecnicos.map((t) => (
                  <option key={t.id} value={t.id}>{t.nombre} {t.apellido}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Prioridad</span>
              <select
                value={prioridad}
                onChange={(e) => setPrioridad(e.target.value as Prioridad)}
                className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none"
              >
                <option value="BAJA">Baja</option>
                <option value="MEDIA">Media</option>
                <option value="ALTA">Alta</option>
                <option value="URGENTE">Urgente</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Problema / servicio a realizar</span>
            <textarea
              value={problemaReportado}
              onChange={(e) => setProblemaReportado(e.target.value)}
              rows={3}
              className="w-full resize-none rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none"
              placeholder="Se toma de la descripción de la cotización — puedes ajustarlo"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Fecha de inicio del trabajo</span>
            <input
              type="datetime-local"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none"
            />
          </label>

          {error && <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}
        </div>

        <div className="flex justify-end gap-3 border-t border-border-subtle p-6">
          <button onClick={onClose} className="rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">
            Cancelar
          </button>
          <button
            onClick={confirmar}
            disabled={guardando || tecnicos.length === 0}
            className="flex items-center gap-2 rounded-xl bg-brand-verdigris px-4 py-2 text-sm font-bold text-bg-main hover:opacity-90 disabled:opacity-50"
          >
            {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Aprobar y crear OT
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Card de cotización ───────────────────────────────────────────────────────

function CotizacionCard({
  cotizacion,
  procesando,
  onEnviar,
  onAprobar,
  onRechazar,
  onReenviar,
  onReabrir,
  onRenovar,
  onEliminar,
  onDescargar,
}: {
  cotizacion: Cotizacion;
  procesando: string | null;
  onEnviar: (id: string) => void;
  onAprobar: (cotizacion: Cotizacion) => void;
  onRechazar: (id: string) => void;
  /** Vuelve a mandar el correo con el PDF (no cambia el estado) */
  onReenviar: (id: string) => void;
  /** RECHAZADA → BORRADOR */
  onReabrir: (id: string) => void;
  /** VENCIDA → ENVIADA con vigencia nueva */
  onRenovar: (id: string) => void;
  onEliminar: (cotizacion: Cotizacion) => void;
  onDescargar: (cotizacion: Cotizacion, tipo: 'pdf' | 'docx') => void;
}) {
  const badge = ESTADO_BADGE[cotizacion.estado];
  const ocupado = procesando === cotizacion.id;
  const vencida =
    cotizacion.estado === 'VENCIDA' ||
    (cotizacion.estado !== 'CONVERTIDA_OT' && new Date(cotizacion.validaHasta) < new Date());

  return (
    <div className="glass-card flex flex-col gap-3 p-5">
      {/* Cabecera: número + estado */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-tighter text-brand-copper">{cotizacion.numero}</p>
          <h3 className="text-sm font-semibold text-text-primary">{cotizacion.cliente?.nombre ?? cotizacion.clienteId}</h3>
        </div>
        <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold', badge.class)}>
          {badge.label}
        </span>
      </div>

      <p className="line-clamp-2 text-sm text-text-secondary">{cotizacion.descripcion}</p>

      <div className="flex items-center justify-between text-xs text-text-secondary">
        <span className="flex items-center gap-2 text-base font-bold text-text-primary">
          {formatoMoneda(cotizacion.total, cotizacion.moneda)}
          <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold uppercase', cotizacion.tipoComprobante === 'BOLETA' ? 'bg-purple-500/15 text-purple-400' : 'bg-cyan-500/15 text-cyan-400')}>
            {cotizacion.tipoComprobante === 'BOLETA' ? 'Boleta' : 'Factura'}
          </span>
        </span>
        <span className={cn(vencida && 'text-orange-400')}>
          Válida hasta {formatoFecha(cotizacion.validaHasta)}
        </span>
      </div>

      {/* OT vinculada */}
      {cotizacion.orden && (
        <Link
          href="/ordenes"
          className="flex items-center justify-between rounded-xl border border-green-500/20 bg-green-500/10 px-3 py-2 text-xs font-semibold text-green-400 hover:bg-green-500/20"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {cotizacion.orden.numero} · {cotizacion.orden.estado.replace('_', ' ')}
          </span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}

      {/* Acciones según estado */}
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
        {/* Descargas siempre disponibles */}
        <button
          title="Abrir PDF"
          onClick={() => onDescargar(cotizacion, 'pdf')}
          className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-2.5 py-1.5 text-xs text-text-secondary hover:bg-white/5"
        >
          <Printer className="h-3.5 w-3.5" />
          PDF
        </button>
        <button
          title="Descargar Word"
          onClick={() => onDescargar(cotizacion, 'docx')}
          className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-2.5 py-1.5 text-xs text-text-secondary hover:bg-white/5"
        >
          <Download className="h-3.5 w-3.5" />
          Word
        </button>

        <div className="flex-1" />

        {/* BORRADOR: eliminar (nunca salió al cliente) + enviar */}
        {cotizacion.estado === 'BORRADOR' && (
          <>
            <button
              onClick={() => onEliminar(cotizacion)}
              disabled={ocupado}
              title="Eliminar este borrador"
              aria-label="Eliminar este borrador"
              className="flex items-center rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => onEnviar(cotizacion.id)}
              disabled={ocupado}
              className="flex items-center gap-1.5 rounded-lg bg-brand-copper px-3 py-1.5 text-xs font-bold text-bg-main hover:opacity-90 disabled:opacity-50"
            >
              {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              Enviar al cliente
            </button>
          </>
        )}

        {/* ENVIADA: reenviar email + rechazar + aprobar */}
        {cotizacion.estado === 'ENVIADA' && (
          <>
            <button
              onClick={() => onReenviar(cotizacion.id)}
              disabled={ocupado}
              title="Reenviar cotización por email"
              className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-2.5 py-1.5 text-xs text-text-secondary hover:bg-white/5 disabled:opacity-50"
            >
              {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Volver a enviar
            </button>
            <button
              onClick={() => onRechazar(cotizacion.id)}
              disabled={ocupado}
              className="flex items-center gap-1.5 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-50"
            >
              <ThumbsDown className="h-3.5 w-3.5" />
              Rechazar
            </button>
            <button
              onClick={() => onAprobar(cotizacion)}
              disabled={ocupado}
              className="flex items-center gap-1.5 rounded-lg bg-brand-verdigris px-3 py-1.5 text-xs font-bold text-bg-main hover:opacity-90 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" />
              Aprobar
            </button>
          </>
        )}

        {/* APROBADA: reenviar email + crear OT si no tiene */}
        {cotizacion.estado === 'APROBADA' && (
          <>
            <button
              onClick={() => onReenviar(cotizacion.id)}
              disabled={ocupado}
              title="Reenviar cotización por email"
              className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-2.5 py-1.5 text-xs text-text-secondary hover:bg-white/5 disabled:opacity-50"
            >
              {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Volver a enviar
            </button>
            {!cotizacion.orden && (
              <button
                onClick={() => onAprobar(cotizacion)}
                disabled={ocupado}
                className="flex items-center gap-1.5 rounded-lg bg-brand-verdigris px-3 py-1.5 text-xs font-bold text-bg-main hover:opacity-90 disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                Crear OT
              </button>
            )}
          </>
        )}

        {/* CONVERTIDA_OT: solo reenviar email */}
        {cotizacion.estado === 'CONVERTIDA_OT' && (
          <button
            onClick={() => onReenviar(cotizacion.id)}
            disabled={ocupado}
            title="Reenviar cotización por email"
            className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-2.5 py-1.5 text-xs text-text-secondary hover:bg-white/5 disabled:opacity-50"
          >
            {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            Volver a enviar
          </button>
        )}

        {/* RECHAZADA: reabrir como borrador o eliminar */}
        {cotizacion.estado === 'RECHAZADA' && (
          <>
            <button
              onClick={() => onEliminar(cotizacion)}
              disabled={ocupado}
              title="Eliminar esta cotización"
              aria-label="Eliminar esta cotización"
              className="flex items-center rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
            >
              {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => onReabrir(cotizacion.id)}
              disabled={ocupado}
              title="Volver a dejarla como borrador (por ejemplo, si el cliente cambió de opinión)"
              className="flex items-center gap-1.5 rounded-lg border border-border-subtle px-2.5 py-1.5 text-xs text-text-secondary hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reabrir
            </button>
          </>
        )}

        {/* VENCIDA: pasó su vigencia; se renueva (queda ENVIADA con 15 días nuevos) o se elimina */}
        {cotizacion.estado === 'VENCIDA' && (
          <>
            <button
              onClick={() => onEliminar(cotizacion)}
              disabled={ocupado}
              title="Eliminar esta cotización"
              aria-label="Eliminar esta cotización"
              className="flex items-center rounded-lg border border-red-500/30 p-1.5 text-red-400 hover:bg-red-500/10 disabled:opacity-50"
            >
              {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => onRenovar(cotizacion.id)}
              disabled={ocupado}
              title="Darle 15 días más de vigencia y dejarla como enviada"
              className="flex items-center gap-1.5 rounded-lg bg-brand-copper px-3 py-1.5 text-xs font-bold text-bg-main hover:opacity-90 disabled:opacity-50"
            >
              {ocupado ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              Renovar 15 días
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Vista principal ──────────────────────────────────────────────────────────

const FILTROS: { label: string; value: EstadoCotizacion | 'TODAS' }[] = [
  { label: 'Todas', value: 'TODAS' },
  { label: 'Borradores', value: 'BORRADOR' },
  { label: 'Enviadas', value: 'ENVIADA' },
  { label: 'Aprobadas', value: 'APROBADA' },
  { label: 'Convertidas a OT', value: 'CONVERTIDA_OT' },
  { label: 'Rechazadas', value: 'RECHAZADA' },
  { label: 'Vencidas', value: 'VENCIDA' },
];

export default function QuotesView() {
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>([]);
  const [tecnicos, setTecnicos] = useState<User[]>([]);
  const [filtro, setFiltro] = useState<EstadoCotizacion | 'TODAS'>('TODAS');
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState<string | null>(null);
  const [aprobarCotizacion, setAprobarCotizacion] = useState<Cotizacion | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const searchParams = useSearchParams();
  const [busqueda, setBusqueda] = useState(() => searchParams.get('buscar') ?? '');

  // El buscador del encabezado enlaza con /cotizaciones?buscar=…, también cuando ya estás en esta página
  useEffect(() => {
    const texto = searchParams.get('buscar');
    if (texto !== null) setBusqueda(texto);
  }, [searchParams]);

  const cargar = useCallback(async (opciones?: { silencioso?: boolean }) => {
    if (!opciones?.silencioso) setCargando(true);
    setError('');
    try {
      const [cotResult, tecResult] = await Promise.allSettled([
        cachedGet<Cotizacion[]>('/api/v1/cotizaciones', { ttlMs: 30_000 }),
        cachedGet<User[]>('/api/v1/users/tecnicos', { ttlMs: 30_000 }),
      ]);
      if (cotResult.status === 'rejected') {
        setError('No se pudieron cargar las cotizaciones. Verifica que la API esté corriendo.');
        return;
      }
      setCotizaciones(cotResult.value.data);
      setTecnicos(tecResult.status === 'fulfilled' ? tecResult.value.data : []);
    } catch {
      setError('No se pudieron cargar las cotizaciones. Verifica que la API esté corriendo.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);
  useTiempoReal(['cotizaciones', 'users'], () => void cargar({ silencioso: true }));

  const contadores = useMemo(() => ({
    BORRADOR: cotizaciones.filter((c) => c.estado === 'BORRADOR').length,
    ENVIADA: cotizaciones.filter((c) => c.estado === 'ENVIADA').length,
    APROBADA: cotizaciones.filter((c) => c.estado === 'APROBADA').length,
    CONVERTIDA_OT: cotizaciones.filter((c) => c.estado === 'CONVERTIDA_OT').length,
    RECHAZADA: cotizaciones.filter((c) => c.estado === 'RECHAZADA').length,
  }), [cotizaciones]);

  // Busca por empresa/cliente (nombre, RUC, DNI) o por código de cotización, sin tildes ni mayúsculas
  const filtradas = useMemo(() => {
    const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const q = norm(busqueda.trim());
    return cotizaciones.filter((c) => {
      if (filtro !== 'TODAS' && c.estado !== filtro) return false;
      if (!q) return true;
      const campos = [c.numero, c.cliente?.nombre, c.cliente?.ruc, c.cliente?.dni, c.orden?.numero];
      return campos.some((campo) => campo && norm(campo).includes(q));
    });
  }, [cotizaciones, filtro, busqueda]);
  const { visibles, pagina, setPagina, totalPaginas, total } = usePaginacion(filtradas, `${filtro}|${busqueda}`);

  const accionEstado = async (id: string, endpoint: 'enviar' | 'rechazar' | 'reabrir' | 'renovar', texto: string) => {
    setProcesando(id);
    setMensaje('');
    try {
      const { data } = await api.patch<Cotizacion>(`/api/v1/cotizaciones/${id}/${endpoint}`);
      // "renovar" también cambia la fecha de vigencia
      setCotizaciones((prev) =>
        prev.map((c) => (c.id === id ? { ...c, estado: data.estado, validaHasta: data.validaHasta ?? c.validaHasta } : c)),
      );

      // Al marcar como ENVIADA también enviar email al cliente automáticamente
      if (endpoint === 'enviar') {
        try {
          const emailRes = await api.post<{ enviado: boolean; emailDestino: string }>(
            `/api/v1/cotizaciones/${id}/enviar-email`,
          );
          setMensaje(`${texto} Email enviado a ${emailRes.data.emailDestino}.`);
        } catch (emailErr: unknown) {
          setMensaje(`${texto} (Email no enviado: ${mensajeDeError(emailErr, 'el cliente no tiene email registrado')})`);
        }
      } else {
        setMensaje(texto);
      }
    } catch (err: unknown) {
      setMensaje(mensajeDeError(err, 'No se pudo actualizar el estado de la cotización.'));
    } finally {
      setProcesando(null);
    }
  };

  const reenviarEmail = async (id: string) => {
    setProcesando(id);
    setMensaje('');
    try {
      const res = await api.post<{ enviado: boolean; emailDestino: string }>(
        `/api/v1/cotizaciones/${id}/enviar-email`,
      );
      setMensaje(`Email reenviado a ${res.data.emailDestino}.`);
    } catch (err: unknown) {
      setMensaje(`No se pudo reenviar: ${mensajeDeError(err, 'el cliente no tiene email registrado')}`);
    } finally {
      setProcesando(null);
    }
  };

  const eliminarCotizacion = async (cotizacion: Cotizacion) => {
    const que = cotizacion.estado === 'BORRADOR' ? 'este borrador' : `esta cotización ${cotizacion.estado === 'VENCIDA' ? 'vencida' : 'rechazada'}`;
    if (!confirm(`¿Eliminar ${que} (${cotizacion.numero})? Esta acción no se puede deshacer.`)) return;
    setProcesando(cotizacion.id);
    try {
      await api.delete(`/api/v1/cotizaciones/${cotizacion.id}`);
      setCotizaciones((prev) => prev.filter((c) => c.id !== cotizacion.id));
      setMensaje('Cotización eliminada.');
    } catch (err: unknown) {
      setMensaje(mensajeDeError(err, 'No se pudo eliminar la cotización.'));
    } finally {
      setProcesando(null);
    }
  };

  const descargar = async (cotizacion: Cotizacion, tipo: 'pdf' | 'docx') => {
    setMensaje('');
    try {
      const { data } = await api.get(`/api/v1/cotizaciones/${cotizacion.id}/${tipo}`, { responseType: 'blob' });
      const blob = new Blob([data], {
        type: tipo === 'pdf'
          ? 'application/pdf'
          : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      });
      const url = URL.createObjectURL(blob);
      if (tipo === 'pdf') {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = `cotizacion-${cotizacion.numero}.docx`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      setMensaje('No se pudo generar el documento.');
    }
  };

  const statCards = [
    { label: 'Borradores', value: contadores.BORRADOR, icon: FileText, color: 'text-text-secondary' },
    { label: 'Por aprobar', value: contadores.ENVIADA, icon: Clock, color: 'text-brand-copper' },
    { label: 'Aprobadas', value: contadores.APROBADA, icon: CheckCircle2, color: 'text-blue-400' },
    { label: 'Convertidas a OT', value: contadores.CONVERTIDA_OT, icon: CheckCircle2, color: 'text-green-400' },
    { label: 'Rechazadas', value: contadores.RECHAZADA, icon: XCircle, color: 'text-red-400' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-copper">Convertir · Ventas</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-text-primary">Cotizaciones</h1>
          <p className="mt-1 text-text-secondary">
            Aprueba con el check verde y la Orden de Trabajo se crea automáticamente.
          </p>
        </div>
        <Link
          href="/cotizaciones/nueva"
          className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-bg-main transition-all hover:bg-brand-copper-hover glow-copper"
        >
          <FileText className="h-4 w-4" />
          Nueva cotización
        </Link>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {statCards.map((stat) => (
          <div key={stat.label} className="glass-card flex items-center gap-4 p-5">
            <div className={cn('rounded-xl bg-white/5 p-2.5', stat.color)}>
              <stat.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-text-primary">{stat.value}</p>
              <p className="text-xs text-text-secondary">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {mensaje && (
        <div className="flex items-center justify-between rounded-xl border border-brand-copper/20 bg-brand-copper/10 p-3 text-sm text-brand-copper">
          <span>{mensaje}</span>
          <button onClick={() => setMensaje('')}><X className="h-4 w-4" /></button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Búsqueda por empresa o código */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por empresa o código de cotización (COT-2026-009)…"
          aria-label="Buscar cotizaciones por empresa o código"
          className="w-full rounded-xl border border-border-subtle bg-white/5 py-2 pl-10 pr-10 text-sm transition-colors focus:border-brand-copper/50 focus:outline-none"
        />
        {busqueda && (
          <button type="button" onClick={() => setBusqueda('')} aria-label="Limpiar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-text-secondary hover:bg-white/5">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFiltro(f.value)}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-bold transition-colors',
              filtro === f.value ? 'bg-brand-copper text-bg-main' : 'bg-white/5 text-text-secondary hover:bg-white/10',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Grid de cards */}
      {cargando ? (
        <div className="glass-card flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-brand-copper" />
        </div>
      ) : filtradas.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center py-16 text-text-secondary">
          <FileText className="mb-3 h-12 w-12 opacity-20" />
          <p className="text-sm">
            {busqueda.trim()
              ? `Sin resultados para «${busqueda.trim()}».`
              : filtro === 'TODAS'
                ? 'No hay cotizaciones. Crea la primera desde la ficha de un cliente.'
                : 'No hay cotizaciones en este estado.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibles.map((cotizacion) => (
            <CotizacionCard
              key={cotizacion.id}
              cotizacion={cotizacion}
              procesando={procesando}
              onEnviar={(id) => void accionEstado(id, 'enviar', 'Cotización marcada como ENVIADA al cliente.')}
              onAprobar={(c) => setAprobarCotizacion(c)}
              onRechazar={(id) => void accionEstado(id, 'rechazar', 'Cotización marcada como RECHAZADA.')}
              onReenviar={(id) => void reenviarEmail(id)}
              onReabrir={(id) => void accionEstado(id, 'reabrir', 'Cotización reabierta como BORRADOR. Revísala y envíala de nuevo.')}
              onRenovar={(id) => void accionEstado(id, 'renovar', 'Cotización renovada: quedó ENVIADA con 15 días de vigencia.')}
              onEliminar={(c) => void eliminarCotizacion(c)}
              onDescargar={(c, tipo) => void descargar(c, tipo)}
            />
          ))}
        </div>
      )}

      {!cargando && <Paginacion pagina={pagina} totalPaginas={totalPaginas} total={total} onCambiar={setPagina} etiqueta="cotizaciones" />}

      {/* Modal aprobar → crear OT */}
      {aprobarCotizacion && (
        <ModalAprobarYCrearOT
          cotizacion={aprobarCotizacion}
          tecnicos={tecnicos}
          onClose={() => setAprobarCotizacion(null)}
          onAprobada={() => {
            setCotizaciones((prev) => prev.map((c) => c.id === aprobarCotizacion.id ? { ...c, estado: 'APROBADA' as Cotizacion['estado'] } : c));
          }}
          onConvertida={(numeroOT) => {
            setMensaje(`Cotización aprobada — Orden de Trabajo ${numeroOT} creada. Revísala en Órdenes de Trabajo.`);
            void cargar();
          }}
        />
      )}
    </div>
  );
}
