import { auth } from '@/lib/auth';
import WorkOrdersView from '@/features/ordenes/components/WorkOrdersView';
import { serverFetch } from '@/lib/server-api';
import type { Cotizacion, OrdenTrabajo, User } from '@/types/domain';

export const metadata = { title: 'Órdenes de trabajo' };

export default async function OrdenesPage() {
  const session = await auth();
  const esTecnico = (session?.user as { rol?: string })?.rol === 'TECNICO';

  // Un técnico no tiene acceso a /ordenes, /cotizaciones ni /users/tecnicos (403) — pedirlas
  // igual sólo desperdicia 3 requests en el servidor para nada; usa mis-ordenes directamente.
  if (esTecnico) {
    const misOrdenes = await serverFetch<OrdenTrabajo[]>('/api/v1/ordenes/mis-ordenes');
    return (
      <WorkOrdersView
        initialOrdenes={misOrdenes ?? undefined}
        initialCotizaciones={[]}
        initialTecnicos={[]}
      />
    );
  }

  const [initialOrdenes, initialCotizaciones, initialTecnicos] = await Promise.all([
    serverFetch<OrdenTrabajo[]>('/api/v1/ordenes'),
    serverFetch<Cotizacion[]>('/api/v1/cotizaciones'),
    serverFetch<User[]>('/api/v1/users/tecnicos'),
  ]);

  return (
    <WorkOrdersView
      initialOrdenes={initialOrdenes ?? undefined}
      initialCotizaciones={initialCotizaciones ?? undefined}
      initialTecnicos={initialTecnicos ?? undefined}
    />
  );
}
