'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Building2, ClipboardList, FileText, Loader2, Mail, MapPin, Phone, Search, UserRound, Wallet, X } from 'lucide-react';
import api from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { cn, soles } from '@/lib/utils';
import { PageHeader, Panel, StatCard } from '@/components/arm/ui';
import Avatar from '@/components/arm/Avatar';

interface CotizacionResumen {
  id: string;
  numero: string;
  descripcion: string;
  total: number;
  moneda: string;
  estado: string;
}

interface ClienteCartera {
  id: string;
  nombre: string;
  razonSocial: string | null;
  tipoCliente: 'EMPRESA' | 'PERSONA_NATURAL';
  ruc: string | null;
  dni: string | null;
  contactoPrincipal: string | null;
  telefono: string | null;
  email: string | null;
  sitioWeb?: string | null;
  fotoUrl?: string | null;
  whatsapp?: string | null;
  direccion: string | null;
  distrito: string | null;
  rubro: string | null;
  importado: boolean;
  cotizaciones: number;
  cotizadoSoles: number;
  aprobadoSoles: number;
  cotizadoDolares: number;
  ordenes: number;
  ordenesActivas: number;
  ultimas: CotizacionResumen[];
}

const ESTADO_COT: Record<string, { etiqueta: string; clase: string }> = {
  BORRADOR: { etiqueta: 'Borrador', clase: 'bg-slate-500/15 text-slate-300' },
  ENVIADA: { etiqueta: 'Enviada', clase: 'bg-sky-500/15 text-sky-400' },
  APROBADA: { etiqueta: 'Aprobada', clase: 'bg-emerald-500/15 text-emerald-400' },
  CONVERTIDA_OT: { etiqueta: 'Con OT', clase: 'bg-blue-500/15 text-blue-400' },
  RECHAZADA: { etiqueta: 'Rechazada', clase: 'bg-red-500/15 text-red-400' },
  VENCIDA: { etiqueta: 'Histórica', clase: 'bg-amber-500/15 text-amber-400' },
};

const dolares = (n: number) => `US$ ${n.toLocaleString('es-PE', { maximumFractionDigits: 0 })}`;
const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function CarteraView() {
  const [clientes, setClientes] = useState<ClienteCartera[] | null>(null);
  const [error, setError] = useState(false);
  const [buscar, setBuscar] = useState('');
  const [abierto, setAbierto] = useState<ClienteCartera | null>(null);

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<ClienteCartera[]>('/api/v1/clientes/cartera');
      setClientes(data);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);
  useTiempoReal(['clientes', 'cotizaciones', 'ordenes'], () => void cargar());

  const visibles = useMemo(() => {
    const q = normalizar(buscar.trim());
    if (!q) return clientes ?? [];
    return (clientes ?? []).filter((c) => [c.nombre, c.razonSocial, c.ruc, c.rubro, c.distrito].some((v) => v && normalizar(v).includes(q)));
  }, [clientes, buscar]);

  if (!clientes) {
    return (
      <div className="flex h-60 items-center justify-center text-sm text-text-secondary">
        {error ? 'No se pudo cargar la cartera.' : <Loader2 className="h-6 w-6 animate-spin" />}
      </div>
    );
  }

  const total = (k: 'cotizadoSoles' | 'aprobadoSoles' | 'ordenesActivas') => clientes.reduce((t, c) => t + c[k], 0);
  const sinContacto = clientes.filter((c) => !c.telefono && !c.email).length;

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Ventas · Clientes"
        titulo="Clientes"
        descripcion="Los clientes reales de Hidrofluid con todo lo que se les ha cotizado y trabajado, cargados desde los documentos de la empresa."
        acciones={
          <Link href="/cotizaciones/nueva" className="btn-accent">
            Nueva cotización <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard titulo="Clientes en cartera" valor={String(clientes.length)} color="#2F8FF5" icono={Building2} detalle={`${clientes.filter((c) => c.importado).length} cargados del Drive`} />
        <StatCard titulo="Total cotizado" valor={soles(total('cotizadoSoles'))} color="#38BDF8" icono={FileText} detalle="cotizaciones en soles" />
        <StatCard titulo="Aprobado" valor={soles(total('aprobadoSoles'))} color="#10B981" icono={Wallet} detalle="aprobadas o con OT" />
        <StatCard titulo="Órdenes activas" valor={String(total('ordenesActivas'))} color="#F59E0B" icono={ClipboardList} detalle={sinContacto ? `${sinContacto} clientes sin teléfono ni correo` : 'todos con datos de contacto'} />
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
        <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por empresa, RUC, rubro o distrito…" className="h-10 w-full rounded-full border border-border-subtle bg-white/5 pl-10 pr-4 text-sm text-text-primary focus:outline-none" />
      </div>

      {visibles.length === 0 ? (
        <Panel><p className="text-sm text-text-secondary">Ningún cliente coincide con «{buscar}».</p></Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibles.map((c) => (
            <button key={c.id} type="button" onClick={() => setAbierto(c)} className="glass-card group p-5 text-left transition-transform hover:-translate-y-0.5">
              <div className="flex items-start gap-3">
                <Avatar nombre={c.nombre} fotoUrl={c.fotoUrl} sitioWeb={c.sitioWeb} correo={c.email} size={44} cuadrado={c.tipoCliente === 'EMPRESA'} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-text-primary">{c.nombre}</p>
                  <p className="truncate text-xs text-text-secondary">{c.razonSocial && c.razonSocial !== c.nombre ? c.razonSocial : c.rubro ?? (c.tipoCliente === 'EMPRESA' ? 'Empresa' : 'Persona natural')}</p>
                </div>
                {c.importado && <span className="shrink-0 rounded-full border border-border-subtle px-2 py-0.5 text-[10px] font-semibold text-text-secondary">Drive</span>}
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                {c.ruc ? <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-text-secondary">RUC {c.ruc}</span> : c.dni ? <span className="rounded-full bg-white/5 px-2 py-0.5 font-mono text-text-secondary">DNI {c.dni}</span> : null}
                {c.distrito && <span className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-text-secondary"><MapPin className="h-3 w-3" />{c.distrito}</span>}
                {!c.telefono && !c.email && <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-400"><AlertTriangle className="h-3 w-3" />Falta contacto</span>}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border-subtle pt-3">
                <Dato titulo="Cotizaciones" valor={String(c.cotizaciones)} />
                <Dato titulo="Cotizado" valor={c.cotizadoSoles ? soles(c.cotizadoSoles) : c.cotizadoDolares ? dolares(c.cotizadoDolares) : '—'} />
                <Dato titulo="Órdenes" valor={c.ordenesActivas ? `${c.ordenes} · ${c.ordenesActivas} activas` : String(c.ordenes)} />
              </div>
            </button>
          ))}
        </div>
      )}

      {abierto && <FichaCliente cliente={abierto} onCerrar={() => setAbierto(null)} />}
    </div>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-wider text-text-secondary">{titulo}</p>
      <p className="mt-0.5 truncate text-sm font-semibold tabular-nums text-text-primary">{valor}</p>
    </div>
  );
}

function FichaCliente({ cliente: c, onCerrar }: { cliente: ClienteCartera; onCerrar: () => void }) {
  const buscarEn = (ruta: string) => `${ruta}?buscar=${encodeURIComponent(c.ruc ?? c.nombre)}`;
  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <div className="absolute inset-0 bg-black/60" onClick={onCerrar} />
      <aside className="animar-entrada relative z-10 h-full w-full max-w-lg overflow-y-auto border-l border-border-subtle bg-bg-sidebar p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-4">
            <Avatar nombre={c.nombre} fotoUrl={c.fotoUrl} sitioWeb={c.sitioWeb} correo={c.email} size={60} cuadrado={c.tipoCliente === 'EMPRESA'} />
            <div>
              <p className="eyebrow">Ficha del cliente</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-text-primary">{c.nombre}</h2>
              {c.razonSocial && c.razonSocial !== c.nombre && <p className="text-sm text-text-secondary">{c.razonSocial}</p>}
            </div>
          </div>
          <button onClick={onCerrar} aria-label="Cerrar" className="rounded-full border border-border-subtle p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
        </div>

        <div className="mt-5 space-y-2 rounded-2xl border border-border-subtle bg-white/[0.03] p-4 text-sm">
          <Fila icono={Building2} texto={c.ruc ? `RUC ${c.ruc}` : c.dni ? `DNI ${c.dni}` : 'Sin RUC registrado'} />
          <Fila icono={UserRound} texto={c.contactoPrincipal ?? 'Sin persona de contacto'} />
          <Fila icono={Phone} texto={c.telefono ?? 'Sin teléfono'} />
          <Fila icono={Mail} texto={c.email ?? 'Sin correo'} />
          <Fila icono={MapPin} texto={[c.direccion, c.distrito].filter(Boolean).join(', ') || 'Sin dirección'} />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <Resumen titulo="Cotizado" valor={c.cotizadoSoles ? soles(c.cotizadoSoles) : c.cotizadoDolares ? dolares(c.cotizadoDolares) : '—'} />
          <Resumen titulo="Aprobado" valor={soles(c.aprobadoSoles)} />
          <Resumen titulo="Órdenes" valor={String(c.ordenes)} />
        </div>

        <h3 className="mt-6 text-sm font-semibold text-text-primary">Últimas cotizaciones</h3>
        <ul className="mt-2 space-y-2">
          {c.ultimas.map((q) => (
            <li key={q.id} className="flex items-start gap-3 rounded-2xl border border-border-subtle bg-white/[0.03] p-3">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-text-secondary" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-text-primary">{q.descripcion}</p>
                <p className="mt-0.5 text-xs text-text-secondary">{q.numero}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-semibold tabular-nums text-text-primary">{q.moneda === 'USD' ? dolares(q.total) : soles(q.total)}</p>
                <span className={cn('mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold', ESTADO_COT[q.estado]?.clase)}>{ESTADO_COT[q.estado]?.etiqueta ?? q.estado}</span>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link href={`/cotizaciones/nueva?clienteId=${c.id}`} className="btn-accent">Nueva cotización</Link>
          {c.email && <Link href={`/correo?para=${encodeURIComponent(c.email)}&cliente=${c.id}`} className="flex items-center gap-1.5 rounded-full border border-border-subtle px-4 py-2 text-sm text-text-primary hover:bg-white/5"><Mail className="h-4 w-4" /> Escribir correo</Link>}
          {(c.whatsapp || c.telefono) && <a href={`https://wa.me/${c.whatsapp ?? `51${c.telefono}`}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-full border border-border-subtle px-4 py-2 text-sm text-text-primary hover:bg-white/5"><Phone className="h-4 w-4" /> WhatsApp</a>}
          <Link href={buscarEn('/cotizaciones')} className="rounded-full border border-border-subtle px-4 py-2 text-sm text-text-primary hover:bg-white/5">Ver todas sus cotizaciones</Link>
          <Link href={buscarEn('/clientes')} className="rounded-full border border-border-subtle px-4 py-2 text-sm text-text-primary hover:bg-white/5">Editar en Clientes</Link>
        </div>
      </aside>
    </div>
  );
}

function Fila({ icono: Icono, texto }: { icono: React.ComponentType<{ className?: string }>; texto: string }) {
  return (
    <p className="flex items-center gap-2.5 text-text-secondary">
      <Icono className="h-4 w-4 shrink-0" />
      <span className="truncate text-text-primary">{texto}</span>
    </p>
  );
}

function Resumen({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-white/[0.03] p-3">
      <p className="text-[10px] uppercase tracking-wider text-text-secondary">{titulo}</p>
      <p className="mt-1 truncate text-base font-semibold tabular-nums text-text-primary">{valor}</p>
    </div>
  );
}
