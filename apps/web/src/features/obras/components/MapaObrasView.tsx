'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Factory, Hammer, Loader2, MapPin, Warehouse } from 'lucide-react';
import api from '@/lib/api';
import { useTiempoReal } from '@/lib/tiempo-real';
import { cn, soles } from '@/lib/utils';
import { PageHeader, Panel, StatCard } from '@/components/arm/ui';
import { ESTADO_OBRA, type ObraEnMapa } from '../tipos';

const MapaObras = dynamic(() => import('./MapaObras'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[460px] items-center justify-center text-text-secondary">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  ),
});

const DIA_MS = 24 * 3600 * 1000;
const diasDesde = (fecha: string) => Math.max(0, Math.floor((Date.now() - new Date(fecha).getTime()) / DIA_MS));

// Pasos de una fabricación, en el orden en que avanza la OT
const PASOS = ['PENDIENTE', 'EN_PROCESO', 'COMPLETADA'] as const;

export default function MapaObrasView() {
  const [obras, setObras] = useState<ObraEnMapa[] | null>(null);
  const [error, setError] = useState(false);
  const [activaId, setActivaId] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<ObraEnMapa[]>('/api/v1/ordenes/mapa');
      setObras(data);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);
  useTiempoReal(['ordenes'], () => void cargar());

  const grupos = useMemo(() => {
    const lista = obras ?? [];
    const activas = lista.filter((o) => o.estado !== 'COMPLETADA');
    return {
      enCampo: activas.filter((o) => o.tipoTrabajo === 'SERVICIO' && !o.enTaller),
      serviciosTaller: activas.filter((o) => o.tipoTrabajo === 'SERVICIO' && o.enTaller),
      fabricacion: lista.filter((o) => o.tipoTrabajo === 'FABRICACION'),
      terminadas: lista.filter((o) => o.estado === 'COMPLETADA'),
      paraMapa: lista.filter((o) => o.tipoTrabajo === 'SERVICIO' && !o.enTaller),
    };
  }, [obras]);

  if (!obras) {
    return (
      <div className="flex h-60 items-center justify-center text-sm text-text-secondary">
        {error ? 'No se pudo cargar el mapa de obras.' : <Loader2 className="h-6 w-6 animate-spin" />}
      </div>
    );
  }

  const fabricacionActiva = grupos.fabricacion.filter((o) => o.estado !== 'COMPLETADA');

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Operación · Trabajos"
        titulo="Mapa de trabajos"
        descripcion="Dónde está trabajando hoy el equipo de Hidrofluid, qué servicio se hace en cada empresa y qué equipos se fabrican en el taller."
        acciones={
          <Link href="/ordenes?accion=nueva" className="btn-accent">
            Nueva orden <ArrowRight className="h-4 w-4" />
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard titulo="Servicios en planta del cliente" valor={String(grupos.enCampo.length)} color="#2F8FF5" icono={MapPin} detalle="pendientes o en proceso" />
        <StatCard titulo="Servicios en el taller" valor={String(grupos.serviciosTaller.length)} color="#38BDF8" icono={Warehouse} detalle="equipos recibidos en Santa Anita" />
        <StatCard titulo="En fabricación" valor={String(fabricacionActiva.length)} color="#F59E0B" icono={Factory} detalle="equipos a medida" />
        <StatCard titulo="Terminadas" valor={String(grupos.terminadas.length)} color="#10B981" icono={CheckCircle2} detalle="últimos 15 días" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="glass-card overflow-hidden p-0 xl:col-span-2">
          <div className="h-[460px]">
            <MapaObras obras={grupos.paraMapa} enTaller={grupos.serviciosTaller.length + fabricacionActiva.length} activaId={activaId} onElegir={setActivaId} />
          </div>
        </div>

        <Panel titulo={`Servicios en curso · ${grupos.enCampo.length + grupos.serviciosTaller.length}`} className="max-h-[460px] overflow-y-auto">
          {grupos.enCampo.length + grupos.serviciosTaller.length === 0 ? (
            <p className="text-sm text-text-secondary">No hay servicios pendientes ni en proceso.</p>
          ) : (
            <ul className="space-y-2">
              {[...grupos.enCampo, ...grupos.serviciosTaller].map((o) => (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => setActivaId(o.id)}
                    className={cn(
                      'w-full rounded-2xl border border-border-subtle p-3 text-left transition-colors',
                      activaId === o.id ? 'bg-white/[0.08]' : 'bg-white/[0.03] hover:bg-white/[0.06]',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-text-primary">{o.cliente.nombre}</p>
                      <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold', ESTADO_OBRA[o.estado].clase)}>{ESTADO_OBRA[o.estado].etiqueta}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-text-secondary">{o.problemaReportado}</p>
                    <p className="mt-1.5 flex items-center gap-1 text-[11px] text-text-secondary">
                      {o.enTaller ? <Warehouse className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                      {o.enTaller ? 'En el taller' : o.direccionServicio}
                      {!o.enTaller && o.lat === null && ' · sin ubicar en el mapa'}
                      <span className="ml-auto">{o.numero} · {o.tecnico.nombre}</span>
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Taller Santa Anita</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-text-primary">En fabricación</h2>
          </div>
          <span className="text-xs text-text-secondary">{grupos.fabricacion.length} equipos</span>
        </div>

        {grupos.fabricacion.length === 0 ? (
          <Panel>
            <p className="text-sm text-text-secondary">No hay fabricaciones activas. Al crear una orden elige el tipo «Fabricación».</p>
          </Panel>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {grupos.fabricacion.map((o) => {
              const paso = PASOS.indexOf(o.estado as (typeof PASOS)[number]);
              return (
                <Link key={o.id} href={`/ordenes?id=${o.id}`} className="glass-card group block p-5 transition-transform hover:-translate-y-0.5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundImage: 'var(--accent-gradient)' }}>
                      <Hammer className="h-[18px] w-[18px]" />
                    </span>
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', ESTADO_OBRA[o.estado].clase)}>{ESTADO_OBRA[o.estado].etiqueta}</span>
                  </div>
                  <p className="mt-4 text-[15px] font-semibold leading-snug text-text-primary">{o.problemaReportado}</p>
                  <p className="mt-1 text-sm text-text-secondary">Para {o.cliente.nombre}</p>

                  <div className="mt-4 flex items-center gap-1.5">
                    {PASOS.map((p, i) => (
                      <span key={p} className={cn('h-1.5 flex-1 rounded-full', i <= paso ? '' : 'bg-white/10')} style={i <= paso ? { backgroundImage: 'var(--accent-gradient)' } : undefined} />
                    ))}
                  </div>
                  <div className="mt-1.5 flex justify-between text-[10px] uppercase tracking-wider text-text-secondary">
                    <span>Por iniciar</span><span>En taller</span><span>Entregado</span>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-text-secondary">
                    <span>{o.numero} · {o.tecnico.nombre}</span>
                    <span>
                      {o.estado === 'COMPLETADA' ? 'Entregado' : `${diasDesde(o.fechaInicio)} días`} · <b className="text-text-primary">{soles(o.cotizacion.total)}</b>
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
