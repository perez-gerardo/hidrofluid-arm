'use client';

import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar,
} from 'recharts';

export type IngresosDashboardItem = {
  name: string;
  ingresos: number;
};

export type ServiciosDashboardItem = {
  name: string;
  servicios: number;
};

export function IngresosChart({ data }: { data: IngresosDashboardItem[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-text-secondary">
        Sin ingresos registrados
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data}>
        <defs>
          <linearGradient id="colorIngresos" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#00D1FF" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#00D1FF" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `S/.${v}`} />
        <Tooltip formatter={(value) => [`S/. ${Number(value).toFixed(2)}`, 'Ingresos']} contentStyle={{ backgroundColor: 'rgba(21,25,33,0.9)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px' }} />
        <Area type="monotone" dataKey="ingresos" stroke="#00D1FF" strokeWidth={2} fillOpacity={1} fill="url(#colorIngresos)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ServiciosChart({ data }: { data: ServiciosDashboardItem[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-text-secondary">
        Sin servicios registrados
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ backgroundColor: 'rgba(21,25,33,0.9)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px' }} />
        <Bar dataKey="servicios" fill="#00D1FF" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
