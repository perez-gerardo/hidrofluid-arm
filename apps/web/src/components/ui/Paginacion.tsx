'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Elementos por página en todos los listados */
export const POR_PAGINA = 7;

/**
 * Pagina una lista que ya está en memoria. La página vuelve a la 1 cuando cambia `reiniciarCon`
 * (filtro o búsqueda) y se corrige sola si la lista se acorta (borrar el último de la última página).
 */
export function usePaginacion<T>(items: T[], reiniciarCon: unknown = null, porPagina = POR_PAGINA) {
  const [pagina, setPagina] = useState(1);
  const totalPaginas = Math.max(1, Math.ceil(items.length / porPagina));

  useEffect(() => { setPagina(1); }, [reiniciarCon]);
  useEffect(() => { if (pagina > totalPaginas) setPagina(totalPaginas); }, [pagina, totalPaginas]);

  const visibles = useMemo(
    () => items.slice((pagina - 1) * porPagina, pagina * porPagina),
    [items, pagina, porPagina],
  );

  return { visibles, pagina, setPagina, totalPaginas, total: items.length, porPagina };
}

/** Números de página con puntos suspensivos: 1 … 4 5 6 … 12 */
function paginasVisibles(actual: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, actual - 1, actual, actual + 1]);
  const orden = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const salida: (number | '…')[] = [];
  orden.forEach((n, i) => {
    if (i > 0 && n - orden[i - 1] > 1) salida.push('…');
    salida.push(n);
  });
  return salida;
}

interface Props {
  pagina: number;
  totalPaginas: number;
  total: number;
  porPagina?: number;
  onCambiar: (pagina: number) => void;
  /** Texto de lo que se cuenta: "clientes", "cotizaciones"… */
  etiqueta?: string;
  className?: string;
  /** Para columnas angostas (lista de chats): siempre apilado */
  compacto?: boolean;
}

export default function Paginacion({ pagina, totalPaginas, total, porPagina = POR_PAGINA, onCambiar, etiqueta = 'resultados', className, compacto }: Props) {
  if (total === 0) return null;
  const desde = (pagina - 1) * porPagina + 1;
  const hasta = Math.min(total, pagina * porPagina);

  const boton = 'flex h-8 min-w-8 items-center justify-center rounded-lg border border-border-subtle px-2 text-sm text-text-secondary transition-colors hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <nav aria-label="Paginación" className={cn('flex flex-col items-center justify-between gap-3 py-3', !compacto && 'sm:flex-row', className)}>
      <p className="text-sm text-text-secondary">
        Mostrando <span className="font-semibold text-text-primary">{desde}–{hasta}</span> de {total} {etiqueta}
      </p>
      {totalPaginas > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onCambiar(pagina - 1)} disabled={pagina <= 1} aria-label="Página anterior" className={boton}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          {paginasVisibles(pagina, totalPaginas).map((n, i) =>
            n === '…' ? (
              <span key={`p${i}`} className="px-1 text-text-secondary">…</span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => onCambiar(n)}
                aria-current={n === pagina ? 'page' : undefined}
                className={cn(boton, n === pagina && 'border-brand-copper bg-brand-copper font-bold text-bg-main hover:bg-brand-copper')}
              >
                {n}
              </button>
            ),
          )}
          <button type="button" onClick={() => onCambiar(pagina + 1)} disabled={pagina >= totalPaginas} aria-label="Página siguiente" className={boton}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </nav>
  );
}
