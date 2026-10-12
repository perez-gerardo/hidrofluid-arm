import StaffView from '@/features/staff/components/StaffView';
import { serverFetch } from '@/lib/server-api';
import type { User } from '@/types/domain';

export const metadata = { title: 'Usuarios' };

export default async function StaffPage() {
  const initialWorkers = await serverFetch<User[]>('/api/v1/users');
  return <StaffView initialWorkers={initialWorkers ?? undefined} />;
}
