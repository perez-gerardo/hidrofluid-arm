import Header from '@/components/layout/Header';
import { ToastProvider } from '@/components/arm/ui';
import CierraConEscape from '@/components/layout/CierraConEscape';
import AsistenteChat from '@/components/asistente/AsistenteChat';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <CierraConEscape />
      <AsistenteChat />
      {/* Fondo fijo detrás del vidrio: foto (opcional) y aurora */}
      <div className="fondo-foto" aria-hidden />
      <div className="aurora" aria-hidden><span /><i /></div>
      <div className="relative z-10 flex min-h-screen flex-col">
        <Header />
        <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 pb-10 pt-6 md:px-6 md:pt-8">
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
