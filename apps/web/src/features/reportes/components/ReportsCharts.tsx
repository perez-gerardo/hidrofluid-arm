'use client';

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie,
} from 'recharts';

export function IngresosBarChart() {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={[]}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ backgroundColor: '#161618', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }} />
        <Bar dataKey="ingresos" fill="#00D1FF" radius={[6, 6, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ServiciosPieChart() {
  return (
    <div className="h-full flex flex-col items-center justify-center text-[var(--color-text-secondary)]">
      <PieChart width={200} height={180}>
        <Pie data={[]} dataKey="value" cx="50%" cy="50%" innerRadius={55} outerRadius={90} />
      </PieChart>
      <p className="text-sm mt-2">Sin datos disponibles</p>
    </div>
  );
}
