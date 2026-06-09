'use client';

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';

export type IngresosChartItem = { name: string; ingresos: number };
export type ServiciosChartItem = { name: string; value: number; color: string };

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(37,33,27,0.95)',
  border: '1px solid rgba(255,247,237,0.1)',
  borderRadius: '10px',
  color: '#F5F1EA',
  fontSize: 13,
};

export function IngresosBarChart({ data }: { data: IngresosChartItem[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-text-secondary">
        Sin ingresos en este periodo
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,247,237,0.05)" vertical={false} />
        <XAxis dataKey="name" stroke="#A89C8C" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#A89C8C" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `S/${v}`} />
        <Tooltip
          formatter={(v) => [`S/ ${Number(v).toFixed(2)}`, 'Ingresos']}
          contentStyle={TOOLTIP_STYLE}
          cursor={{ fill: 'rgba(191,106,61,0.06)' }}
        />
        <Bar dataKey="ingresos" fill="#BF6A3D" radius={[6, 6, 0, 0]} maxBarSize={64} />
      </BarChart>
    </ResponsiveContainer>
  );
}

const RADIAN = Math.PI / 180;
function CustomLabel({ cx, cy, midAngle, innerRadius, outerRadius, percent }: {
  cx?: number; cy?: number; midAngle?: number;
  innerRadius?: number; outerRadius?: number; percent?: number;
}) {
  if (!cx || !cy || midAngle === undefined || !innerRadius || !outerRadius || !percent) return null;
  if (percent < 0.05) return null;
  const r = innerRadius + (outerRadius - innerRadius) * 0.55;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={600}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
}

export function ServiciosPieChart({ data }: { data: ServiciosChartItem[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const activos = data.filter((d) => d.value > 0);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4">
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={activos.length ? activos : [{ name: 'Sin datos', value: 1, color: '#3D3530' }]}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="38%"
            outerRadius="62%"
            paddingAngle={activos.length > 1 ? 3 : 0}
            labelLine={false}
            label={activos.length ? CustomLabel : undefined}
          >
            {(activos.length ? activos : [{ color: '#3D3530' }]).map((item, i) => (
              <Cell key={i} fill={item.color} stroke="transparent" />
            ))}
          </Pie>
          <Tooltip
            formatter={(v, name) => [`${v} (${total ? ((Number(v) / total) * 100).toFixed(1) : 0}%)`, name]}
            contentStyle={TOOLTIP_STYLE}
          />
        </PieChart>
      </ResponsiveContainer>

      {/* Leyenda manual fuera del gráfico para evitar solapamiento */}
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5">
        {data.map((item) => (
          <div key={item.name} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full shrink-0" style={{ background: item.color }} />
            <span className="text-xs text-text-secondary">{item.name}</span>
            <span className="text-xs font-semibold text-text-primary">({item.value})</span>
          </div>
        ))}
      </div>

      {total === 0 && (
        <p className="text-xs text-text-secondary">Sin servicios en este periodo</p>
      )}
    </div>
  );
}
