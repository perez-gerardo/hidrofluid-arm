import { Suspense } from 'react';
import CRMView from '@/features/clientes/components/CRMView';

export const metadata = { title: 'Clientes' };

export default function ClientesPage() {
  return (
    <Suspense fallback={null}>
      <CRMView />
    </Suspense>
  );
}
