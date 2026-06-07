'use client';

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';

export type IngresosChartItem = {
  name: string;
  ingresos: number;
};

export type ServiciosChartItem = {
  name: string;
  value: number;
  color: string;
};

export function IngresosBarChart({ data }: { data: IngresosChartItem[] }) {
  if (data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-[var(--color-text-secondary)]">
        Sin ingresos registrados para este periodo
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
        <Tooltip
          formatter={(value) => [`S/ ${Number(value).toFixed(2)}`, 'Ingresos']}
          contentStyle={{ backgroundColor: '#161618', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
        />
        <Bar dataKey="ingresos" fill="#00D1FF" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ServiciosPieChart({ data }: { data: ServiciosChartItem[] }) {
  const total = data.reduce((acc, item) => acc + item.value, 0);

  if (total === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-[var(--color-text-secondary)]">
        <PieChart width={200} height={180}>
          <Pie data={[{ name: 'Sin datos', value: 1, color: '#334155' }]} dataKey="value" cx="50%" cy="50%" innerRadius={55} outerRadius={90}>
            <Cell fill="#334155" />
          </Pie>
        </PieChart>
        <p className="text-sm mt-2">Sin servicios registrados</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col items-center justify-center text-[var(--color-text-secondary)]">
      <PieChart width={200} height={180}>
        <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={90}>
          {data.map((item) => (
            <Cell key={item.name} fill={item.color} />
          ))}
        </Pie>
        <Tooltip contentStyle={{ backgroundColor: '#161618', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }} />
        <Legend />
      </PieChart>
    </div>
  );
}
