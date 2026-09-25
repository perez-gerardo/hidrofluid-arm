import { auth } from '@/lib/auth';
import DashboardView from '@/features/dashboard/components/DashboardView';
import ArmDashboard from '@/features/dashboard/components/ArmDashboard';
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
  const [session, initialKpis] = await Promise.all([
    auth(),
    serverFetch<DashboardKpisResponse>('/api/v1/dashboard/kpis?dias=7'),
  ]);
  const nombre = (session?.user as { nombre?: string; name?: string } | undefined)?.nombre ?? session?.user?.name ?? undefined;

  return (
    <div className="space-y-10">
      <ArmDashboard nombre={nombre?.split(' ')[0]} />
      <section className="space-y-2 border-t border-border-subtle pt-8">
        <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">Operación · datos reales del sistema</p>
        <DashboardView initialKpis={initialKpis} />
      </section>
    </div>
  );
}
