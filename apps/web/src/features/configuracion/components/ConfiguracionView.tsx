'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Bot, Building2, ChevronRight, Database, Github, Inbox, Loader2, Mail, Map, Megaphone, MessageCircle, UserCog, Wand2 } from 'lucide-react';
import { cachedGet } from '@/lib/api';
import { LiveBadge, PageHeader, Panel } from '@/components/arm/ui';
import { cn, legible } from '@/lib/utils';
import ConexionesMeta from './ConexionesMeta';

type Estado = 'CONECTADO' | 'ERROR' | 'PENDIENTE';
type IdIntegracion = 'postgres' | 'osm' | 'brevo' | 'meta' | 'whatsapp' | 'claude' | 'zoho' | 'github' | 'higgsfield';

interface EstadoIntegracion {
  id: IdIntegracion;
  estado: Estado;
  detalle: string;
}

// Qué es cada integración. El ESTADO ya no está escrito aquí: lo comprueba la API en cada visita
// (antes decía "Conectado" de Brevo y PostgreSQL aunque estuvieran caídos).
const INTEGRACIONES: {
  id: IdIntegracion;
  nombre: string;
  uso: string;
  icono: typeof Bot;
  color: string;
  pasos?: string;
  /** Pantalla donde se conecta (si no es esta) */
  conectarEn?: string;
}[] = [
  { id: 'postgres', nombre: 'PostgreSQL', uso: 'Clientes, cotizaciones, órdenes, prospectos y calendario', icono: Database, color: '#3B82F6' },
  { id: 'osm', nombre: 'OpenStreetMap', uso: 'Reclutamiento: empresas por zona en el mapa y mapa de trabajos', icono: Map, color: '#10B981' },
  { id: 'brevo', nombre: 'Brevo', uso: 'Envío de cotizaciones por email', icono: Mail, color: '#06B6D4' },
  { id: 'meta', nombre: 'Meta Marketing API', uso: 'Campañas, métricas diarias, formularios de leads y Conversions API', icono: Megaphone, color: '#3B82F6', pasos: 'Business Manager + app de Meta + verificación del negocio' },
  { id: 'whatsapp', nombre: 'WhatsApp Cloud API', uso: 'Inbox, bot de atención y plantillas', icono: MessageCircle, color: '#10B981', pasos: 'Número dedicado + nombre visible aprobado' },
  { id: 'claude', nombre: 'Claude API (Anthropic)', uso: 'Cerebro (asistente con herramientas), agentes y redacción de publicaciones', icono: Bot, color: '#A855F7', pasos: 'API key + créditos prepagados' },
  { id: 'zoho', nombre: 'Zoho Mail', uso: 'Bandejas de correo dentro del sistema (leer, responder y enviar)', icono: Inbox, color: '#F59E0B', pasos: 'App en api-console.zoho.com + conectar cada bandeja en Correo', conectarEn: '/correo' },
  { id: 'github', nombre: 'GitHub + Cloudflare', uso: 'Publicar destacados y avisos en la página web', icono: Github, color: '#94A3B8', pasos: 'Token fine-grained con permiso de escritura en el repositorio de la web', conectarEn: '/pagina-web' },
  { id: 'higgsfield', nombre: 'Higgsfield', uso: 'Estudio de imágenes con IA para promociones', icono: Wand2, color: '#EC4899', pasos: 'Clave de API y saldo prepagado (mínimo US$ 5)', conectarEn: '/imagenes' },
];

const ESTILO: Record<Estado, string> = {
  CONECTADO: 'bg-emerald-500/15 text-emerald-400',
  ERROR: 'bg-red-500/15 text-red-400',
  PENDIENTE: 'bg-amber-500/15 text-amber-400',
};

const ETIQUETA: Record<Estado, string> = {
  CONECTADO: 'Conectado',
  ERROR: 'Con error',
  PENDIENTE: 'Por conectar',
};

export default function ConfiguracionView() {
  const [estados, setEstados] = useState<Record<string, EstadoIntegracion> | null>(null);
  const [fallo, setFallo] = useState(false);

  const comprobar = useCallback(async (forzar = false) => {
    try {
      const { data } = await cachedGet<EstadoIntegracion[]>('/api/v1/integraciones', { ttlMs: 30_000, force: forzar });
      setEstados(Object.fromEntries(data.map((e) => [e.id, e])));
      setFallo(false);
    } catch {
      setFallo(true);
    }
  }, []);

  useEffect(() => { void comprobar(); }, [comprobar]);
  const recomprobar = useCallback(() => { setEstados(null); void comprobar(true); }, [comprobar]);

  const conectadas = estados ? Object.values(estados).filter((e) => e.estado === 'CONECTADO').length : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Sistema"
        titulo="Configuración"
        descripcion="Datos de la empresa, usuarios e integraciones del sistema ARM."
        badge={estados ? <LiveBadge texto={`${conectadas}/${INTEGRACIONES.length} integraciones activas`} /> : undefined}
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
              ['Teléfonos', 'WhatsApp 971 537 667 · Ventas 944 792 027 · 946 897 942 · 939 681 960'],
              ['Email', 'hidrofluidservice@hidrofluidservice.com'],
              ['Rubro', 'Mantenimiento y reparación hidráulica, fabricación y venta de equipos para taller, calibración de torquímetros'],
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
          {fallo && (
            <p className="mb-3 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
              No se pudo comprobar el estado de las integraciones. Verifica que la API esté encendida.
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {INTEGRACIONES.map((i) => {
              const real = estados?.[i.id];
              return (
                <div key={i.id} className="rounded-xl border border-border-subtle p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ backgroundColor: `${i.color}22` }}>
                        <i.icono className="h-4 w-4" style={{ color: legible(i.color) }} />
                      </div>
                      <p className="text-sm font-bold text-text-primary">{i.nombre}</p>
                    </div>
                    {real ? (
                      <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', ESTILO[real.estado])}>{ETIQUETA[real.estado]}</span>
                    ) : (
                      <span className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-bold text-text-secondary">
                        {!fallo && <Loader2 className="h-3 w-3 animate-spin" />}
                        {fallo ? 'Sin datos' : 'Comprobando'}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-text-secondary">{i.uso}</p>
                  {real && real.estado !== 'CONECTADO' && (
                    <p className={cn('mt-2 text-[11px]', real.estado === 'ERROR' ? 'text-red-300' : 'text-amber-400/90')}>{real.detalle}</p>
                  )}
                  {real?.estado === 'CONECTADO' && <p className="mt-2 text-[11px] text-text-secondary">{real.detalle}</p>}
                  {real?.estado === 'PENDIENTE' && i.pasos && <p className="mt-1 text-[11px] text-amber-400/90">Requiere: {i.pasos}</p>}
                  {i.conectarEn && (
                    <Link href={i.conectarEn} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
                      {real?.estado === 'CONECTADO' ? 'Abrir' : 'Conectar'} <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <ConexionesMeta onCambio={recomprobar} />
    </div>
  );
}
