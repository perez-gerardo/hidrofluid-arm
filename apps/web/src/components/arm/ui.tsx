'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, PlugZap, TrendingDown, TrendingUp, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Tarjeta KPI grande (estilo "Campañas activas / ROI / Leads / Conversiones") ───

export function StatCard({
  titulo,
  valor,
  color = '#3B82F6',
  variacion,
  detalle,
  icono: Icono,
}: {
  titulo: string;
  valor: string;
  color?: string;
  variacion?: number;
  detalle?: string;
  icono?: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}) {
  const positivo = (variacion ?? 0) >= 0;
  return (
    <div className="glass-card relative overflow-hidden p-5">
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-20 blur-2xl"
        style={{ backgroundColor: color }}
      />
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-text-primary">{titulo}</p>
        {Icono && <Icono className="h-4 w-4 shrink-0" style={{ color }} />}
      </div>
      <p className="mt-2 text-3xl font-extrabold tracking-tight" style={{ color }}>
        {valor}
      </p>
      <div className="mt-1 flex items-center gap-2 text-xs">
        {variacion !== undefined && (
          <span className={cn('flex items-center gap-0.5 font-bold', positivo ? 'text-emerald-400' : 'text-red-400')}>
            {positivo ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {positivo ? '+' : ''}
            {variacion}%
          </span>
        )}
        {detalle && <span className="text-text-secondary">{detalle}</span>}
      </div>
    </div>
  );
}

// ─── Badge de integración pendiente ───

export function DemoBadge({ api, className }: { api: string; className?: string }) {
  return (
    <span
      title={`Datos de demostración. Se reemplazan al conectar ${api}.`}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-400',
        className,
      )}
    >
      <PlugZap className="h-3 w-3" />
      Demo · {api} por conectar
    </span>
  );
}

export function LiveBadge({ texto = 'Conectado' }: { texto?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
      {texto}
    </span>
  );
}

// ─── Encabezado de página ───

export function PageHeader({
  seccion,
  titulo,
  descripcion,
  badge,
  acciones,
}: {
  seccion: string;
  titulo: string;
  descripcion: string;
  badge?: React.ReactNode;
  acciones?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-copper">{seccion}</p>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">{titulo}</h1>
          {badge}
        </div>
        <p className="mt-1 text-text-secondary">{descripcion}</p>
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  );
}

export function Panel({ titulo, extra, children, className }: { titulo?: string; extra?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('glass-card p-5', className)}>
      {(titulo || extra) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {titulo && <h3 className="text-sm font-bold text-text-primary">{titulo}</h3>}
          {extra}
        </div>
      )}
      {children}
    </div>
  );
}

export function BarraScore({ valor }: { valor: number }) {
  const color = valor >= 75 ? '#EF4444' : valor >= 50 ? '#F59E0B' : '#38BDF8';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${valor}%`, backgroundColor: color }} />
      </div>
      <span className="w-7 text-right text-xs font-bold text-text-primary">{valor}</span>
    </div>
  );
}

// ─── Toasts ───

type Toast = { id: number; tipo: 'exito' | 'error'; texto: string };

const ToastContext = createContext<(texto: string, tipo?: Toast['tipo']) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const mostrar = useCallback((texto: string, tipo: Toast['tipo'] = 'exito') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tipo, texto }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  return (
    <ToastContext.Provider value={mostrar}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex items-start gap-2 rounded-xl border bg-bg-sidebar p-3 text-sm shadow-2xl',
              t.tipo === 'exito' ? 'border-emerald-500/30 text-emerald-300' : 'border-red-500/30 text-red-300',
            )}
          >
            {t.tipo === 'exito' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="flex-1 text-text-primary">{t.texto}</span>
            <button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>
              <X className="h-3.5 w-3.5 text-text-secondary" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// ─── Estilos de tooltip compartidos para Recharts ───

export const TOOLTIP_ESTILO = {
  contentStyle: {
    backgroundColor: '#111827',
    border: '1px solid rgba(226,232,240,0.12)',
    borderRadius: 12,
    fontSize: 12,
    color: '#EFF6FF',
  },
  labelStyle: { color: '#94A3B8' },
};
