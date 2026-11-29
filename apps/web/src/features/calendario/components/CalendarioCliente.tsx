'use client';

import dynamic from 'next/dynamic';

// El calendario depende de la fecha de hoy: se dibuja solo en el navegador para que no choque con la fecha de compilación
const CalendarioView = dynamic(() => import('./CalendarioView'), { ssr: false });

export default function CalendarioCliente() {
  return <CalendarioView />;
}
