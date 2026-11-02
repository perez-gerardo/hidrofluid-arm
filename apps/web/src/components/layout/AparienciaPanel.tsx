'use client';

import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme, type Fondo, type Vidrio } from '@/components/providers/ThemeProvider';

const MODOS = [
  { valor: 'dark', etiqueta: 'Oscuro', icono: Moon },
  { valor: 'light', etiqueta: 'Claro', icono: Sun },
  { valor: 'system', etiqueta: 'Auto', icono: Monitor },
] as const;

const VIDRIOS: { valor: Vidrio; etiqueta: string; detalle: string; muestra: string }[] = [
  { valor: 'cristal', etiqueta: 'Cristal', detalle: 'Muy transparente', muestra: 'bg-white/10 backdrop-blur-xl ring-1 ring-white/30' },
  { valor: 'vidrio', etiqueta: 'Vidrio', detalle: 'Equilibrado', muestra: 'bg-white/[0.07] ring-1 ring-white/15' },
  { valor: 'solido', etiqueta: 'Sólido', detalle: 'Sin transparencia', muestra: 'bg-slate-600/80 ring-1 ring-white/10' },
];

const FONDOS: { valor: Fondo; etiqueta: string; muestra: React.CSSProperties }[] = [
  { valor: 'aurora', etiqueta: 'Aurora', muestra: { backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(47,143,245,.9), transparent 55%), radial-gradient(circle at 80% 80%, rgba(34,184,207,.8), transparent 55%)', backgroundColor: '#0b1a33' } },
  { valor: 'taller', etiqueta: 'Taller', muestra: { backgroundImage: "url('/login/login-taller.jpg')", backgroundSize: 'cover', backgroundPosition: 'center' } },
  { valor: 'fabricacion', etiqueta: 'Fabricación', muestra: { backgroundImage: "url('/login/login-fabricacion.jpg')", backgroundSize: 'cover', backgroundPosition: 'center' } },
  { valor: 'plano', etiqueta: 'Plano', muestra: { backgroundColor: '#13233f' } },
];

const titulo = 'mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-text-secondary';

/** Modo, nivel de transparencia de las tarjetas y fondo de la interfaz. Todo se aplica al instante y se recuerda. */
export default function AparienciaPanel({ compact = false }: { compact?: boolean }) {
  const { mode, vidrio, fondo, mounted, update } = useTheme();

  return (
    <div className="space-y-4">
      <div>
        <p className={titulo}>Modo</p>
        <div className="flex gap-1 rounded-xl border border-border-subtle p-1" style={{ backgroundColor: 'var(--theme-input-bg)' }}>
          {MODOS.map(({ valor, etiqueta, icono: Icono }) => {
            const activo = mounted && mode === valor;
            return (
              <button
                key={valor}
                type="button"
                onClick={() => update({ mode: valor })}
                className={cn('flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors', activo ? '' : 'text-text-secondary hover:text-text-primary')}
                style={activo ? { backgroundColor: 'var(--accent-primary)', color: 'var(--accent-on)' } : undefined}
              >
                <Icono className="h-3.5 w-3.5" />
                {etiqueta}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className={titulo}>Transparencia</p>
        <div className="grid grid-cols-3 gap-2">
          {VIDRIOS.map((v) => {
            const activo = mounted && vidrio === v.valor;
            return (
              <button
                key={v.valor}
                type="button"
                onClick={() => update({ vidrio: v.valor })}
                aria-pressed={activo}
                className={cn('rounded-xl border p-2 text-left transition-colors', activo ? 'border-[color:var(--accent-primary)] bg-white/5' : 'border-border-subtle hover:bg-white/5')}
              >
                <span className="relative block h-9 overflow-hidden rounded-lg" style={{ backgroundImage: 'linear-gradient(135deg, #2F8FF5, #22B8CF)' }}>
                  <span className={cn('absolute inset-x-1.5 bottom-1.5 top-3 rounded-md', v.muestra)} />
                </span>
                <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-text-primary">
                  {v.etiqueta}
                  {activo && <Check className="h-3 w-3" style={{ color: 'var(--accent-primary)' }} />}
                </span>
                {!compact && <span className="block text-[10px] leading-tight text-text-secondary">{v.detalle}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <p className={titulo}>Fondo</p>
        <div className="grid grid-cols-4 gap-2">
          {FONDOS.map((f) => {
            const activo = mounted && fondo === f.valor;
            return (
              <button
                key={f.valor}
                type="button"
                onClick={() => update({ fondo: f.valor })}
                aria-pressed={activo}
                className={cn('rounded-xl border p-1.5 text-left transition-colors', activo ? 'border-[color:var(--accent-primary)] bg-white/5' : 'border-border-subtle hover:bg-white/5')}
              >
                <span className="block h-10 rounded-lg" style={f.muestra} />
                <span className="mt-1 flex items-center gap-0.5 text-[11px] font-semibold text-text-primary">
                  <span className="truncate">{f.etiqueta}</span>
                  {activo && <Check className="h-3 w-3 shrink-0" style={{ color: 'var(--accent-primary)' }} />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
