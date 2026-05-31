import type { Metadata } from 'next';
import SessionProvider from '@/components/providers/SessionProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'Hidrofluid Service AI',
  description: 'Sistema de gestión comercial y operativa — HIDROFLUID SERVICE S.A.C.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <SessionProvider>{children}</SessionProvider>
      </body>
    </html>
  );
}
