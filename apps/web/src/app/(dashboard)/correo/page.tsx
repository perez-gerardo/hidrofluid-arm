import { Suspense } from 'react';
import CorreoView from '@/features/correo/components/CorreoView';

export const metadata = { title: 'Correo' };

export default function CorreoPage() {
  return (
    <Suspense>
      <CorreoView />
    </Suspense>
  );
}
