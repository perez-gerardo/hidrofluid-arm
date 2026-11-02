'use client';

import { useCallback, useEffect, useState } from 'react';
import { Database, Download, HardDrive, Layers, Loader2, Rows3, Search, Server } from 'lucide-react';
import api from '@/lib/api';
import { cn, mensajeDeError } from '@/lib/utils';
import { PageHeader, Panel, StatCard } from '@/components/arm/ui';

interface TablaResumen { id: string; nombre: string; descripcion: string; modulo: string; registros: number; ultimaActualizacion: string | null }
interface Resumen { motor: string; tamano: string; totalRegistros: number; tablas: TablaResumen[] }
interface Columna { clave: string; etiqueta: string; tipo?: 'texto' | 'numero' | 'moneda' | 'fecha' }
type Valor = string | number | boolean | null;
interface Tabla { id: string; nombre: string; columnas: Columna[]; filas: Record<string, Valor>[]; total: number; pagina: number; porPagina: number }

function formatear(valor: Valor, tipo?: Columna['tipo']) {
  if (valor === null || valor === '') return '—';
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (tipo === 'fecha' && typeof valor === 'string') return new Date(valor).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });
  if (tipo === 'moneda' && typeof valor === 'number') return valor.toLocaleString('es-PE', { minimumFractionDigits: 2 });
  if (typeof valor === 'number') return valor.toLocaleString('es-PE');
  return String(valor);
}

/** CSV de la página visible (separador ; para que Excel en español lo abra en columnas) */
function descargarCsv(tabla: Tabla) {
  const celda = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lineas = [
    tabla.columnas.map((c) => celda(c.etiqueta)).join(';'),
    ...tabla.filas.map((f) => tabla.columnas.map((c) => celda(formatear(f[c.clave], c.tipo))).join(';')),
  ];
  const url = URL.createObjectURL(new Blob(['﻿' + lineas.join('\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${tabla.id}-pagina-${tabla.pagina}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function BaseDatosView() {
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [tablaId, setTablaId] = useState('clientes');
  const [tabla, setTabla] = useState<Tabla | null>(null);
  const [buscar, setBuscar] = useState('');
  const [pagina, setPagina] = useState(1);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<Resumen>('/api/v1/base-datos').then(({ data }) => setResumen(data)).catch((e) => setError(mensajeDeError(e, 'No se pudo leer la base de datos.')));
  }, []);

  const cargarTabla = useCallback(async () => {
    setCargando(true);
    try {
      const { data } = await api.get<Tabla>(`/api/v1/base-datos/tablas/${tablaId}`, { params: { pagina, buscar: buscar.trim() || undefined } });
      setTabla(data);
      setError('');
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudo cargar la tabla.'));
    } finally {
      setCargando(false);
    }
  }, [tablaId, pagina, buscar]);

  // Espera un momento después de escribir antes de buscar
  useEffect(() => {
    const t = setTimeout(() => void cargarTabla(), 250);
    return () => clearTimeout(t);
  }, [cargarTabla]);

  const totalPaginas = tabla ? Math.max(1, Math.ceil(tabla.total / tabla.porPagina)) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Sistema · Datos"
        titulo="Base de datos"
        descripcion="Todo lo que guarda el sistema en un solo lugar: cuántos registros tiene cada tabla y una vista de solo lectura con buscador. No muestra contraseñas, tokens ni credenciales."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard titulo="Motor" valor={resumen?.motor.replace('PostgreSQL ', 'PG ') ?? '—'} color="#2F8FF5" icono={Server} detalle="PostgreSQL con Prisma" />
        <StatCard titulo="Tamaño" valor={resumen?.tamano ?? '—'} color="#22B8CF" icono={HardDrive} detalle="espacio en disco de la base" />
        <StatCard titulo="Registros" valor={resumen ? resumen.totalRegistros.toLocaleString('es-PE') : '—'} color="#10B981" icono={Rows3} detalle="en las tablas del negocio" />
        <StatCard titulo="Tablas" valor={resumen ? String(resumen.tablas.length) : '—'} color="#F59E0B" icono={Layers} detalle="visibles en esta pantalla" />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {(resumen?.tablas ?? []).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTablaId(t.id); setPagina(1); setBuscar(''); }}
            className={cn('glass-card p-4 text-left transition-transform hover:-translate-y-0.5', tablaId === t.id && 'ring-2 ring-[color:var(--accent-primary)]')}
          >
            <div className="flex items-center justify-between gap-2">
              <Database className="h-4 w-4 text-text-secondary" />
              <span className="text-[10px] uppercase tracking-wider text-text-secondary">{t.modulo}</span>
            </div>
            <p className="mt-3 text-2xl font-semibold tabular-nums text-text-primary">{t.registros.toLocaleString('es-PE')}</p>
            <p className="mt-0.5 truncate text-sm font-medium text-text-primary">{t.nombre}</p>
            <p className="line-clamp-2 text-[11px] text-text-secondary">{t.descripcion}</p>
          </button>
        ))}
      </div>

      <Panel
        titulo={tabla ? `${tabla.nombre} · ${tabla.total.toLocaleString('es-PE')} registros` : 'Tabla'}
        extra={
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary" />
              <input value={buscar} onChange={(e) => { setBuscar(e.target.value); setPagina(1); }} placeholder="Buscar…" className="h-9 w-48 rounded-full border border-border-subtle bg-white/5 pl-8 pr-3 text-xs text-text-primary focus:outline-none" />
            </div>
            <button type="button" onClick={() => tabla && descargarCsv(tabla)} disabled={!tabla?.filas.length} title="Descargar esta página en CSV" className="flex h-9 items-center gap-1.5 rounded-full border border-border-subtle px-3 text-xs text-text-primary hover:bg-white/5 disabled:opacity-40">
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
        }
      >
        {error && <p className="mb-3 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">{error}</p>}
        <div className="relative overflow-x-auto">
          {cargando && <Loader2 className="absolute right-2 top-2 h-4 w-4 animate-spin text-text-secondary" />}
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-[11px] font-semibold uppercase tracking-wider">
              <tr>{tabla?.columnas.map((c) => <th key={c.clave} className={cn('py-2 pr-4', (c.tipo === 'numero' || c.tipo === 'moneda') && 'text-right')}>{c.etiqueta}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {tabla?.filas.map((f, i) => (
                <tr key={i}>
                  {tabla.columnas.map((c) => (
                    <td key={c.clave} className={cn('max-w-[280px] truncate py-2.5 pr-4 text-text-secondary', (c.tipo === 'numero' || c.tipo === 'moneda') && 'text-right tabular-nums', c === tabla.columnas[0] && 'font-medium text-text-primary')}>
                      {formatear(f[c.clave], c.tipo)}
                    </td>
                  ))}
                </tr>
              ))}
              {tabla && tabla.filas.length === 0 && (
                <tr><td colSpan={tabla.columnas.length} className="py-8 text-center text-sm text-text-secondary">Sin registros{buscar ? ` para «${buscar}»` : ''}.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {tabla && totalPaginas > 1 && (
          <div className="mt-3 flex items-center justify-between text-xs text-text-secondary">
            <span>Página {tabla.pagina} de {totalPaginas}</span>
            <div className="flex gap-2">
              <button type="button" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)} className="rounded-full border border-border-subtle px-3 py-1 hover:bg-white/5 disabled:opacity-40">Anterior</button>
              <button type="button" disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => p + 1)} className="rounded-full border border-border-subtle px-3 py-1 hover:bg-white/5 disabled:opacity-40">Siguiente</button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
