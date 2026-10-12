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
    <ResponsiveContainer width="100%" height={300} initialDimension={{ width: 600, height: 300 }}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
        <defs>
          <linearGradient id="colorIngresos" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#BF6A3D" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#BF6A3D" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,247,237,0.05)" vertical={false} />
        <XAxis dataKey="name" stroke="#A89C8C" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#A89C8C" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `S/.${v}`} />
        <Tooltip formatter={(value) => [`S/. ${Number(value).toFixed(2)}`, 'Ingresos']} contentStyle={{ backgroundColor: 'rgba(37,33,27,0.92)', border: '1px solid rgba(255,247,237,0.08)', borderRadius: '12px' }} />
        <Area type="monotone" dataKey="ingresos" stroke="#BF6A3D" strokeWidth={2} fillOpacity={1} fill="url(#colorIngresos)" />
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
    <ResponsiveContainer width="100%" height={300} initialDimension={{ width: 600, height: 300 }}>
      <BarChart data={data} margin={{ top: 10, right: 10, left: -30, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,247,237,0.05)" vertical={false} />
        <XAxis dataKey="name" stroke="#A89C8C" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis stroke="#A89C8C" fontSize={12} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={{ backgroundColor: 'rgba(37,33,27,0.92)', border: '1px solid rgba(255,247,237,0.08)', borderRadius: '12px' }} />
        <Bar dataKey="servicios" fill="#BF6A3D" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
