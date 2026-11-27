import Header from '@/components/layout/Header';
import Sidebar from '@/components/layout/Sidebar';
import { BarraLateralProvider } from '@/components/layout/barra-lateral';
import { ToastProvider } from '@/components/arm/ui';
import CierraConEscape from '@/components/layout/CierraConEscape';
import AsistenteChat from '@/components/asistente/AsistenteChat';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <BarraLateralProvider>
        <CierraConEscape />
        <AsistenteChat />
        {/* Fondo fijo detrás del vidrio: foto (opcional) y aurora */}
        <div className="fondo-foto" aria-hidden />
        <div className="aurora" aria-hidden><span /><i /></div>
        <Sidebar />
        <div className="contenido-con-barra relative z-10 flex min-h-screen flex-col">
          <Header />
          <main className="mx-auto w-full max-w-[1560px] flex-1 px-3 pb-10 pt-5 md:px-6 md:pt-6">
            {children}
          </main>
        </div>
      </BarraLateralProvider>
    </ToastProvider>
  );
}
