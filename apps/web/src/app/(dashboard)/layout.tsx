import Sidebar from '@/components/layout/Sidebar';
import Header from '@/components/layout/Header';
import { ToastProvider } from '@/components/arm/ui';
import { MenuMovilProvider } from '@/components/layout/MenuMovil';
import CierraConEscape from '@/components/layout/CierraConEscape';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <MenuMovilProvider>
      <CierraConEscape />
      <div className="flex h-screen bg-bg-main overflow-hidden">
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0 relative">
          <Header />
          <div className="flex-1 overflow-y-auto p-4 md:p-8">
            {children}
          </div>
        </main>
      </div>
      </MenuMovilProvider>
    </ToastProvider>
  );
}
