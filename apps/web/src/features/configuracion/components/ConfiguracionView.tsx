'use client';

import Link from 'next/link';
import { Bot, Building2, ChevronRight, Database, Mail, Map, Megaphone, MessageCircle, UserCog } from 'lucide-react';
import { LiveBadge, PageHeader, Panel } from '@/components/arm/ui';
import { cn } from '@/lib/utils';

type Estado = 'CONECTADO' | 'PENDIENTE' | 'OPCIONAL';

const INTEGRACIONES: {
  nombre: string;
  uso: string;
  estado: Estado;
  icono: typeof Bot;
  color: string;
  pasos?: string;
}[] = [
  { nombre: 'PostgreSQL', uso: 'Clientes, cotizaciones, órdenes, prospectos y calendario', estado: 'CONECTADO', icono: Database, color: '#3B82F6' },
  { nombre: 'OpenStreetMap', uso: 'GeoScraper: búsqueda de negocios por ubicación', estado: 'CONECTADO', icono: Map, color: '#10B981' },
  { nombre: 'Brevo', uso: 'Envío de cotizaciones por email', estado: 'CONECTADO', icono: Mail, color: '#06B6D4' },
  { nombre: 'Meta Marketing API', uso: 'Campañas, métricas diarias, formularios de leads y Conversions API', estado: 'PENDIENTE', icono: Megaphone, color: '#3B82F6', pasos: 'Business Manager + app de Meta + verificación del negocio' },
  { nombre: 'WhatsApp Cloud API', uso: 'Inbox, bot de atención y plantillas', estado: 'PENDIENTE', icono: MessageCircle, color: '#10B981', pasos: 'Número dedicado + nombre visible aprobado' },
  { nombre: 'Claude API (Anthropic)', uso: 'Razonamiento de los agentes ARM', estado: 'PENDIENTE', icono: Bot, color: '#A855F7', pasos: 'API key + créditos prepagados' },
];

const ESTILO: Record<Estado, string> = {
  CONECTADO: 'bg-emerald-500/15 text-emerald-400',
  PENDIENTE: 'bg-amber-500/15 text-amber-400',
  OPCIONAL: 'bg-slate-500/15 text-slate-300',
};

export default function ConfiguracionView() {
  const conectadas = INTEGRACIONES.filter((i) => i.estado === 'CONECTADO').length;
  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Sistema"
        titulo="Configuración"
        descripcion="Datos de la empresa, usuarios e integraciones del sistema ARM."
        badge={<LiveBadge texto={`${conectadas}/${INTEGRACIONES.length} integraciones activas`} />}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel titulo="Empresa" className="xl:col-span-1">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-copper/15"><Building2 className="h-6 w-6 text-brand-copper" /></div>
            <div>
              <p className="font-bold text-text-primary">HIDROFLUID SERVICE S.A.C.</p>
              <p className="text-xs text-text-secondary">RUC 20556463680</p>
            </div>
          </div>
          <dl className="mt-4 space-y-2 text-sm">
            {[
              ['Dirección', 'Av. Colectora Mz C Lt 01, Urb. Sucre, Santa Anita'],
              ['Teléfonos', '946 897 942 · 971 537 667'],
              ['Email', 'hidrofluid@hotmail.com'],
              ['Rubro', 'Sistemas hidráulicos, eléctricos y aire acondicionado'],
              ['Moneda', 'Soles (PEN) · IGV 18% con tarjeta'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-text-secondary">{k}</dt>
                <dd className="text-text-primary">{v}</dd>
              </div>
            ))}
          </dl>
          <Link href="/staff" className="mt-5 flex items-center justify-between rounded-xl border border-border-subtle px-4 py-3 text-sm text-text-primary hover:bg-white/5">
            <span className="flex items-center gap-2"><UserCog className="h-4 w-4 text-brand-copper" />Usuarios y roles</span>
            <ChevronRight className="h-4 w-4 text-text-secondary" />
          </Link>
        </Panel>

        <Panel titulo="Integraciones" className="xl:col-span-2">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {INTEGRACIONES.map((i) => (
              <div key={i.nombre} className="rounded-xl border border-border-subtle p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ backgroundColor: `${i.color}22` }}>
                      <i.icono className="h-4 w-4" style={{ color: i.color }} />
                    </div>
                    <p className="text-sm font-bold text-text-primary">{i.nombre}</p>
                  </div>
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', ESTILO[i.estado])}>
                    {i.estado === 'CONECTADO' ? 'Conectado' : 'Por conectar'}
                  </span>
                </div>
                <p className="mt-2 text-xs text-text-secondary">{i.uso}</p>
                {i.pasos && <p className="mt-2 text-[11px] text-amber-400/90">Requiere: {i.pasos}</p>}
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
