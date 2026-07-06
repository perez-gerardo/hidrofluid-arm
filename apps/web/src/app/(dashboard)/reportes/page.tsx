import ReportsView from '@/features/reportes/components/ReportsView';
import { serverFetch } from '@/lib/server-api';
import type { Cliente, Cotizacion, OrdenTrabajo } from '@/types/domain';

export default async function ReportesPage() {
  const [initialOrdenes, initialClientesResponse, initialCotizaciones] = await Promise.all([
    serverFetch<OrdenTrabajo[]>('/api/v1/ordenes'),
    serverFetch<Cliente[] | { datos: Cliente[] }>('/api/v1/clientes?limite=1000'),
    serverFetch<Cotizacion[]>('/api/v1/cotizaciones'),
  ]);

  const initialClientes = Array.isArray(initialClientesResponse)
    ? initialClientesResponse
    : initialClientesResponse?.datos;

  return (
    <ReportsView
      initialOrdenes={initialOrdenes ?? undefined}
      initialClientes={initialClientes ?? undefined}
      initialCotizaciones={initialCotizaciones ?? undefined}
    />
  );
}
