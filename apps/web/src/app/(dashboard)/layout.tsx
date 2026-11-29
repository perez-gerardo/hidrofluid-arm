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
        {/* Sin z-index propio: así los modales de las pantallas (z-[80]) quedan por encima de la barra lateral (z-50) */}
        <div className="contenido-con-barra relative flex min-h-screen flex-col">
          <Header />
          <main className="mx-auto w-full max-w-[1560px] flex-1 px-3 pb-10 pt-5 md:px-6 md:pt-6">
            {children}
          </main>
        </div>
      </BarraLateralProvider>
    </ToastProvider>
  );
}
