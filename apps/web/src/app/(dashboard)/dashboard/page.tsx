import DashboardView from '@/features/dashboard/components/DashboardView';
import { serverFetch } from '@/lib/server-api';

interface DashboardKpisResponse {
  ordenesDelDia: number;
  ingresosMensuales: number;
  clientesActivos: number;
  serviciosPendientes: number;
  inversionMes: number;
  margenMes: number;
  diasPromedioCierre: number;
  ingresosPorDia: { etiqueta: string; ingresos: number }[];
  serviciosPorDia: { etiqueta: string; servicios: number }[];
}

export default async function DashboardPage() {
  const initialKpis = await serverFetch<DashboardKpisResponse>('/api/v1/dashboard/kpis?dias=7');
  return <DashboardView initialKpis={initialKpis} />;
}
