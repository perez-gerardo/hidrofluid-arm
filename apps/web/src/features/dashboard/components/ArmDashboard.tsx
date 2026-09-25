'use client';

import Link from 'next/link';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, Bot, Megaphone, Percent, Target, TrendingUp, Wallet } from 'lucide-react';
import { DemoBadge, Panel, StatCard, TOOLTIP_ESTILO } from '@/components/arm/ui';
import { CAMPANAS, FUENTES, INGRESOS_VS_ADS, LEADS, LEADS_POR_FUENTE, LEADS_POR_MES, PROPUESTAS, TEMPERATURA, soles, AGENTES } from '@/lib/mock/arm';
import { cn } from '@/lib/utils';

export default function ArmDashboard({ nombre }: { nombre?: string }) {
  const mes = LEADS_POR_MES[LEADS_POR_MES.length - 1];
  const mesAnterior = LEADS_POR_MES[LEADS_POR_MES.length - 2];
  const ingresos = INGRESOS_VS_ADS[INGRESOS_VS_ADS.length - 1];
  const activas = CAMPANAS.filter((c) => c.estado === 'ACTIVA').length;
  // ROI de los anuncios sobre el margen bruto del servicio (~35%), no sobre la venta total
  const MARGEN = 0.35;
  const roi = Math.round(((ingresos.ingresos * MARGEN - ingresos.ads) / ingresos.ads) * 100);
  const conversion = ((mes.convertidos / mes.leads) * 100).toFixed(1);
  const recientes = [...LEADS].sort((a, b) => b.creado.localeCompare(a.creado)).slice(0, 5);
  const agentePorId = Object.fromEntries(AGENTES.map((a) => [a.id, a]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-copper">ARM · Hidrofluid Service</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-text-primary">Hola{nombre ? `, ${nombre}` : ''} 👋</h1>
          <p className="mt-1 text-text-secondary">
            Tus agentes trabajaron mientras no estabas: <b className="text-text-primary">{AGENTES.reduce((a, x) => a + x.accionesHoy, 0)} acciones</b> y{' '}
            <Link href="/agentes" className="font-bold text-amber-400 hover:underline">{PROPUESTAS.length} esperan tu decisión</Link>.
          </p>
        </div>
        <DemoBadge api="Meta y WhatsApp" />
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        <StatCard titulo="Leads este mes" valor={String(mes.leads)} color="#A855F7" icono={Target} variacion={Math.round(((mes.leads - mesAnterior.leads) / mesAnterior.leads) * 100)} detalle="vs agosto" />
        <StatCard titulo="Campañas activas" valor={String(activas)} color="#3B82F6" icono={Megaphone} detalle="en Meta Ads" />
        <StatCard titulo="ROI de anuncios" valor={`${roi}%`} color="#10B981" icono={TrendingUp} variacion={12} detalle="sobre margen 35%" />
        <StatCard titulo="Ingresos del mes" valor={soles(ingresos.ingresos)} color="#06B6D4" icono={Wallet} variacion={18} />
        <StatCard titulo="Tasa de conversión" valor={`${conversion}%`} color="#F97316" icono={Percent} variacion={3} detalle="lead → venta" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel titulo="Leads generados · últimos 6 meses" className="xl:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={LEADS_POR_MES}>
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
                <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip {...TOOLTIP_ESTILO} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="leads" name="Leads" stroke="#A855F7" fill="url(#gLeads)" strokeWidth={2} />
                <Area type="monotone" dataKey="convertidos" name="Convertidos" stroke="#10B981" fill="url(#gConv)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel titulo="Leads por fuente">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={LEADS_POR_FUENTE} dataKey="valor" nameKey="fuente" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  {LEADS_POR_FUENTE.map((f) => <Cell key={f.fuente} fill={f.color} stroke="none" />)}
                </Pie>
                <Tooltip {...TOOLTIP_ESTILO} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel titulo="Ingresos vs inversión en anuncios (S/)" className="xl:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={INGRESOS_VS_ADS}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="mes" tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <YAxis tick={{ fill: '#94A3B8', fontSize: 12 }} />
                <Tooltip {...TOOLTIP_ESTILO} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="ingresos" name="Ingresos" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                <Bar dataKey="ads" name="Inversión en ads" fill="#EF4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel titulo="Requiere tu decisión" extra={<Link href="/agentes" className="flex items-center gap-1 text-xs text-brand-copper hover:underline">Ver todo <ArrowRight className="h-3 w-3" /></Link>}>
          <ul className="space-y-3">
            {PROPUESTAS.slice(0, 3).map((p) => (
              <li key={p.id} className="rounded-xl border border-border-subtle p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: agentePorId[p.agenteId].color }}>
                  <Bot className="h-3 w-3" />{agentePorId[p.agenteId].nombre}
                </p>
                <p className="mt-1 text-xs font-semibold text-text-primary">{p.titulo}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel titulo="Últimos leads" extra={<Link href="/leads" className="flex items-center gap-1 text-xs text-brand-copper hover:underline">Ir al pipeline <ArrowRight className="h-3 w-3" /></Link>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="text-xs font-bold uppercase tracking-wider text-text-secondary">
              <tr>
                <th className="py-2 pr-4">Lead</th>
                <th className="py-2 pr-4">Servicio</th>
                <th className="py-2 pr-4">Fuente</th>
                <th className="py-2 pr-4">Temperatura</th>
                <th className="py-2">Etapa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {recientes.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-text-primary">{l.nombre}</p>
                    <p className="text-xs text-text-secondary">{l.empresa ?? l.distrito}</p>
                  </td>
                  <td className="py-3 pr-4 text-text-secondary">{l.servicio}</td>
                  <td className="py-3 pr-4"><span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', FUENTES[l.fuente].clase)}>{FUENTES[l.fuente].etiqueta}</span></td>
                  <td className="py-3 pr-4"><span className={cn('rounded-full px-2 py-0.5 text-xs font-extrabold', TEMPERATURA[l.temperatura].clase)}>{l.temperatura} · {l.score}</span></td>
                  <td className="py-3 text-xs text-text-secondary">{l.estado.replace('_', ' ').toLowerCase()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
