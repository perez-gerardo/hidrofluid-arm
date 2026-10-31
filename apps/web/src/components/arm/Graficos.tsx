'use client';

/**
 * Todos los gráficos de Recharts viven aquí y se cargan bajo demanda (ver graficos-dinamicos.tsx):
 * Recharts pesa ~125 kB y antes viajaba en el JavaScript inicial de Dashboard, Campañas y Meta Ads aunque la
 * pantalla ya pintara sus tarjetas y tablas sin gráficos.
 */
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { TOOLTIP_ESTILO } from '@/components/arm/ui';

// Tamaño inicial: evita la advertencia "width(-1) height(-1)" mientras el contenedor aún no se mide
const INICIAL = { width: 600, height: 300 };
const LEYENDA = { fontSize: 12 };
const EJE = { fontSize: 12 };
const EJE_CHICO = { fontSize: 11 };
// Series principales con el acento del tema (índigo → violeta); el verde queda para "lo logrado"
const A1 = 'var(--accent-primary)';
const A2 = 'var(--accent-secondary)';

export function ContactosPorMes({ datos }: { datos: { mes: string; contactos: number; convertidos: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={INICIAL}>
      <AreaChart data={datos}>
        <defs>
          <linearGradient id="gLeads" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: A1 }} stopOpacity={0.4} />
            <stop offset="100%" style={{ stopColor: A1 }} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gConv" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity={0.4} />
            <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="mes" tick={EJE} />
        <YAxis allowDecimals={false} tick={EJE} />
        <Tooltip {...TOOLTIP_ESTILO} />
        <Legend wrapperStyle={LEYENDA} />
        <Area type="monotone" dataKey="contactos" name="Contactos" stroke={A1} fill="url(#gLeads)" strokeWidth={2} />
        <Area type="monotone" dataKey="convertidos" name="Ya son clientes" stroke="#10B981" fill="url(#gConv)" strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ContactosPorFuente({ fuentes }: { fuentes: { fuente: string; valor: number; color: string }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={INICIAL}>
      <PieChart>
        <Pie data={fuentes} dataKey="valor" nameKey="fuente" innerRadius={55} outerRadius={85} paddingAngle={3}>
          {fuentes.map((f) => <Cell key={f.fuente} fill={f.color} stroke="none" />)}
        </Pie>
        <Tooltip {...TOOLTIP_ESTILO} />
        <Legend wrapperStyle={LEYENDA} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function CotizadoVsAprobado({ datos }: { datos: { mes: string; cotizado: number; aprobado: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={INICIAL}>
      <BarChart data={datos}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="mes" tick={EJE} />
        <YAxis tick={EJE} />
        <Tooltip {...TOOLTIP_ESTILO} />
        <Legend wrapperStyle={LEYENDA} />
        <Bar dataKey="cotizado" name="Cotizado" fill={A2} radius={[6, 6, 0, 0]} />
        <Bar dataKey="aprobado" name="Aprobado" fill="#10B981" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Gasto (área) contra leads (línea) por día: pantalla Meta Ads */
export function GastoVsLeadsArea({ datos }: { datos: { etiqueta: string; gastado: number; leads: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={INICIAL}>
      <ComposedChart data={datos}>
        <defs>
          <linearGradient id="gGasto" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" style={{ stopColor: A1 }} stopOpacity={0.35} />
            <stop offset="100%" style={{ stopColor: A1 }} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="etiqueta" tick={EJE_CHICO} interval="preserveStartEnd" />
        <YAxis yAxisId="g" tick={EJE_CHICO} />
        <YAxis yAxisId="l" orientation="right" tick={EJE_CHICO} />
        <Tooltip {...TOOLTIP_ESTILO} />
        <Legend wrapperStyle={LEYENDA} />
        <Area yAxisId="g" type="monotone" dataKey="gastado" name="Gasto (S/)" stroke={A1} fill="url(#gGasto)" strokeWidth={2} />
        <Line yAxisId="l" type="monotone" dataKey="leads" name="Leads" stroke="#10B981" strokeWidth={2} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function LeadsPorCampana({ datos }: { datos: { nombre: string; Leads: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={INICIAL}>
      <BarChart data={datos} layout="vertical" margin={{ left: 10 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis type="number" allowDecimals={false} tick={EJE_CHICO} />
        <YAxis type="category" dataKey="nombre" width={120} tick={EJE_CHICO} />
        <Tooltip {...TOOLTIP_ESTILO} />
        <Bar dataKey="Leads" fill="#10B981" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Gasto (barras) contra leads (línea) por día: detalle de una campaña */
export function GastoVsLeadsBarras({ datos }: { datos: { etiqueta: string; gastado: number; leads: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={INICIAL}>
      <ComposedChart data={datos}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="etiqueta" tick={EJE_CHICO} />
        <YAxis yAxisId="g" tick={EJE_CHICO} />
        <YAxis yAxisId="l" orientation="right" tick={EJE_CHICO} />
        <Tooltip {...TOOLTIP_ESTILO} />
        <Legend wrapperStyle={LEYENDA} />
        <Bar yAxisId="g" dataKey="gastado" name="Gasto (S/)" fill={A1} radius={[4, 4, 0, 0]} />
        <Line yAxisId="l" type="monotone" dataKey="leads" name="Leads" stroke="#10B981" strokeWidth={2} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function ClicsPorDia({ datos }: { datos: { etiqueta: string; clics: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={INICIAL}>
      <AreaChart data={datos}>
        <XAxis dataKey="etiqueta" tick={EJE_CHICO} />
        <Tooltip {...TOOLTIP_ESTILO} />
        <Area type="monotone" dataKey="clics" name="Clics" stroke={A2} fill={A2} fillOpacity={0.15} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
