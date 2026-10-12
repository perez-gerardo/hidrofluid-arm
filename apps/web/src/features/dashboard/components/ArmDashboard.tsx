'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, CalendarClock, Clock, FileText, Handshake, Loader2, Percent, Target, Wallet } from 'lucide-react';
import { cachedGet } from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { LiveBadge, Panel, StatCard, TOOLTIP_ESTILO } from '@/components/arm/ui';
import { TEMPERATURA, temperaturaDe as temperatura } from '@/lib/temperatura';
import { soles } from '@/lib/utils';
import { cn } from '@/lib/utils';
import type { EtapaComercial, OrigenContacto } from '@/types/domain';

interface DashboardArm {
  contactosMes: number;
  contactosMesAnterior: number;
  conversion: number | null;
  primeraRespuestaHoras: number | null;
  tasaCierre: number | null;
  cotizadoMes: number;
  porMes: { mes: string; contactos: number; convertidos: number; cotizado: number; aprobado: number }[];
  porFuente: { origen: OrigenContacto; total: number }[];
  pendientes: { tipo: 'COTIZACION' | 'ACTIVIDAD'; titulo: string; detalle: string; enlace: string }[];
  recientes: {
    id: string; nombre: string; razonSocial: string | null; rubro: string | null; distrito: string | null;
    origen: OrigenContacto; etapa: EtapaComercial; puntaje: number; createdAt: string;
  }[];
}

const FUENTE: Record<OrigenContacto, { etiqueta: string; color: string; clase: string }> = {
  META_LEAD: { etiqueta: 'Meta Lead Ads', color: '#3B82F6', clase: 'bg-blue-500/15 text-blue-400' },
  WHATSAPP: { etiqueta: 'WhatsApp', color: '#10B981', clase: 'bg-emerald-500/15 text-emerald-400' },
  GEO: { etiqueta: 'GeoScraper', color: '#06B6D4', clase: 'bg-cyan-500/15 text-cyan-400' },
  REFERIDO: { etiqueta: 'Referido', color: '#A855F7', clase: 'bg-purple-500/15 text-purple-400' },
  MANUAL: { etiqueta: 'Manual', color: '#94A3B8', clase: 'bg-slate-500/15 text-slate-300' },
};


function horasLegibles(h: number | null) {
  if (h === null) return '—';
  if (h < 1) return `${Math.round(h * 60)} min`;
  if (h < 48) return `${h.toLocaleString('es-PE', { maximumFractionDigits: 1 })} h`;
  return `${Math.round(h / 24)} días`;
}

export default function ArmDashboard({ nombre }: { nombre?: string }) {
  const [datos, setDatos] = useState<DashboardArm | null>(null);
  const [error, setError] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const { data } = await cachedGet<DashboardArm>('/api/v1/dashboard/arm', { ttlMs: 20_000 });
      setDatos(data);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);
  useTiempoReal(['dashboard', 'clientes', 'calendario'], () => void cargar());

  if (!datos) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-text-secondary">
        {error ? 'No se pudieron cargar los indicadores comerciales.' : <Loader2 className="h-6 w-6 animate-spin" />}
      </div>
    );
  }

  const variacion = datos.contactosMesAnterior > 0
    ? Math.round(((datos.contactosMes - datos.contactosMesAnterior) / datos.contactosMesAnterior) * 100)
    : undefined;
  const fuentes = datos.porFuente.map((f) => ({ fuente: FUENTE[f.origen].etiqueta, valor: f.total, color: FUENTE[f.origen].color }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-copper">ARM · Hidrofluid Service</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-text-primary">Hola{nombre ? `, ${nombre}` : ''} 👋</h1>
          <p className="mt-1 text-text-secondary">
            {datos.pendientes.length > 0 ? (
              <><b className="text-amber-400">{datos.pendientes.length} pendientes</b> requieren tu decisión.</>
            ) : (
              'No hay pendientes por decidir. Todo al día.'
            )}
          </p>
        </div>
        <LiveBadge texto="Datos reales del CRM" />
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <StatCard titulo="Contactos este mes" valor={String(datos.contactosMes)} color="#A855F7" icono={Target} variacion={variacion} detalle="vs mes anterior" />
        <StatCard titulo="Conversión" valor={datos.conversion === null ? '—' : `${datos.conversion}%`} color="#F97316" icono={Percent} detalle="lead → cliente" />
        <StatCard titulo="Primera respuesta" valor={horasLegibles(datos.primeraRespuestaHoras)} color="#10B981" icono={Clock} detalle="promedio, últimos 90 días" />
        <StatCard titulo="Tasa de cierre" valor={datos.tasaCierre === null ? '—' : `${datos.tasaCierre}%`} color="#3B82F6" icono={Handshake} detalle="cotizaciones aprobadas" />
        <StatCard titulo="Cotizado este mes" valor={soles(datos.cotizadoMes)} color="#06B6D4" icono={Wallet} detalle="solo en soles" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel titulo="Contactos nuevos · últimos 6 meses" className="xl:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 300 }}>
              <AreaChart data={datos.porMes}>
                <defs>
                  <linearGradient id="gLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#A855F7" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#A855F7" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gConv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10B981" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="mes" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip {...TOOLTIP_ESTILO} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="contactos" name="Contactos" stroke="#A855F7" fill="url(#gLeads)" strokeWidth={2} />
                <Area type="monotone" dataKey="convertidos" name="Ya son clientes" stroke="#10B981" fill="url(#gConv)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel titulo="Contactos por fuente">
          <div className="h-64">
            {fuentes.length === 0 ? (
              <p className="pt-20 text-center text-sm text-text-secondary">Sin contactos todavía.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 300 }}>
                <PieChart>
                  <Pie data={fuentes} dataKey="valor" nameKey="fuente" innerRadius={55} outerRadius={85} paddingAngle={3}>
                    {fuentes.map((f) => <Cell key={f.fuente} fill={f.color} stroke="none" />)}
                  </Pie>
                  <Tooltip {...TOOLTIP_ESTILO} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel titulo="Cotizado vs aprobado por mes (S/)" className="xl:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 300 }}>
              <BarChart data={datos.porMes}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="mes" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip {...TOOLTIP_ESTILO} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="cotizado" name="Cotizado" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                <Bar dataKey="aprobado" name="Aprobado" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel titulo="Requiere tu decisión">
          {datos.pendientes.length === 0 ? (
            <p className="text-sm text-text-secondary">Sin cotizaciones sin respuesta ni actividades vencidas.</p>
          ) : (
            <ul className="space-y-3">
              {datos.pendientes.map((p, i) => (
                <li key={i}>
                  <Link href={p.enlace} className="block rounded-xl border border-border-subtle p-3 hover:bg-white/5">
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-400">
                      {p.tipo === 'COTIZACION' ? <FileText className="h-3 w-3" /> : <CalendarClock className="h-3 w-3" />}
                      {p.tipo === 'COTIZACION' ? 'Seguimiento de cotización' : 'Actividad vencida'}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-text-primary">{p.titulo}</p>
                    <p className="mt-0.5 text-[11px] text-text-secondary">{p.detalle}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel titulo="Últimos contactos" extra={<Link href="/leads" className="flex items-center gap-1 text-xs text-brand-copper hover:underline">Ir al pipeline <ArrowRight className="h-3 w-3" /></Link>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              <tr>
                <th className="py-2 pr-4">Contacto</th>
                <th className="py-2 pr-4">Rubro</th>
                <th className="py-2 pr-4">Fuente</th>
                <th className="py-2 pr-4">Temperatura</th>
                <th className="py-2">Etapa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {datos.recientes.map((c) => {
                const temp = temperatura(c.puntaje);
                return (
                  <tr key={c.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-text-primary">{c.nombre}</p>
                      <p className="text-xs text-text-secondary">{c.razonSocial ?? c.distrito ?? ''}</p>
                    </td>
                    <td className="py-3 pr-4 text-text-secondary">{c.rubro ?? '—'}</td>
                    <td className="py-3 pr-4"><span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', FUENTE[c.origen].clase)}>{FUENTE[c.origen].etiqueta}</span></td>
                    <td className="py-3 pr-4">
                      {c.puntaje > 0
                        ? <span className={cn('rounded-full px-2 py-0.5 text-xs font-extrabold', TEMPERATURA[temp].clase)}>{temp} · {c.puntaje}</span>
                        : <span className="text-xs text-text-secondary" title="Todavía no se calificó">Sin puntaje</span>}
                    </td>
                    <td className="py-3 text-xs capitalize text-text-secondary">{c.etapa.toLowerCase()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
