'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, TrendingDown, TrendingUp, X, XCircle } from 'lucide-react';
import { cn, legible } from '@/lib/utils';

// ─── Tarjeta KPI de vidrio (icono, variación en píldora, cifra grande y barra opcional) ───

export function StatCard({
  titulo,
  valor,
  color = '#2F8FF5',
  variacion,
  detalle,
  progreso,
  icono: Icono,
  className,
}: {
  titulo: string;
  valor: string;
  color?: string;
  variacion?: number;
  detalle?: string;
  /** 0–100: dibuja una barra de avance bajo la cifra */
  progreso?: number;
  icono?: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  className?: string;
}) {
  const positivo = (variacion ?? 0) >= 0;
  const tono = legible(color);
  return (
    <div className={cn('glass-card group relative overflow-hidden p-5 transition-transform duration-300 hover:-translate-y-0.5', className)}>
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-25 blur-3xl transition-opacity duration-300 group-hover:opacity-40"
        style={{ backgroundColor: color }}
      />
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {Icono && (
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/10"
              style={{ backgroundColor: `${color}1f`, color: tono }}
            >
              <Icono className="h-4 w-4" />
            </span>
          )}
          <p className="line-clamp-2 text-[13px] font-medium leading-tight text-text-secondary">{titulo}</p>
        </div>
        {variacion !== undefined && (
          <span
            className={cn(
              'flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
              positivo ? 'bg-emerald-500/12 text-emerald-400' : 'bg-red-500/12 text-red-400',
            )}
          >
            {positivo ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {positivo ? '+' : ''}
            {variacion}%
          </span>
        )}
      </div>
      <p className="mt-4 text-[28px] font-semibold leading-none tracking-tight text-text-primary tabular-nums">{valor}</p>
      {detalle && <p className="mt-2 text-xs text-text-secondary">{detalle}</p>}
      {progreso !== undefined && (
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, progreso))}%`, backgroundColor: tono }} />
        </div>
      )}
    </div>
  );
}

export function LiveBadge({ texto = 'Conectado' }: { texto?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-400 backdrop-blur">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
      </span>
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
    <div className="animar-entrada flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="eyebrow">{seccion}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-text-primary md:text-[34px]">{titulo}</h1>
          {badge}
        </div>
        <p className="mt-1.5 max-w-2xl text-[15px] text-text-secondary">{descripcion}</p>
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
          {titulo && <h3 className="text-sm font-semibold text-text-primary">{titulo}</h3>}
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
      <div className="pointer-events-none fixed bottom-24 right-5 z-[100] flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'animar-menu pointer-events-auto flex items-start gap-2 rounded-2xl border bg-bg-sidebar p-3 text-sm shadow-2xl',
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
    backgroundColor: 'var(--glass-strong)',
    border: '1px solid var(--glass-border)',
    borderRadius: 14,
    backdropFilter: 'blur(16px)',
    fontSize: 12,
    color: 'var(--theme-text-primary)',
    boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
  },
  itemStyle: { color: 'var(--theme-text-primary)' },
  labelStyle: { color: 'var(--theme-text-secondary)' },
};
