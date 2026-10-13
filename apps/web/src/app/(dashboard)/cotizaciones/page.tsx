import { Suspense } from 'react';
import QuotesView from '@/features/cotizaciones/components/QuotesView';

export const metadata = { title: 'Cotizaciones' };

export default function CotizacionesPage() {
  return (
    <Suspense fallback={null}>
      <QuotesView />
    </Suspense>
  );
}
