import DashboardView from '@/features/dashboard/components/DashboardView';
import { serverFetch } from '@/lib/server-api';

export default async function DashboardPage() {
  const initialKpis = await serverFetch<any>('/api/v1/dashboard/kpis?dias=7');
  return <DashboardView initialKpis={initialKpis} />;
}
