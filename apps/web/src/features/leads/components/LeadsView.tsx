'use client';

import { Briefcase, Target, Users } from 'lucide-react';

const HOJA_DE_RUTA = [
  {
    icon: Users,
    titulo: 'Registro de prospectos',
    descripcion: 'Empresas del rubro industrial/minero identificadas como potenciales clientes. Con RUC, contacto y canal de captación.',
  },
  {
    icon: Target,
    titulo: 'Pipeline comercial',
    descripcion: 'Seguimiento por etapas: Nuevo → Contactado → Propuesta enviada → Negociación → Cerrado.',
  },
  {
    icon: Briefcase,
    titulo: 'Conversión a cliente',
    descripcion: 'Al cerrar un lead, se crea automáticamente el registro en Clientes (CRM) con todos los datos precargados.',
  },
];

export default function LeadsView() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-text-primary">Prospección de Leads</h1>
        <p className="mt-1 text-text-secondary">Identifica y convierte nuevas oportunidades de negocio.</p>
      </div>

      <div className="glass-card border-brand-copper/20 bg-brand-copper/5 p-4 text-sm text-brand-copper">
        Módulo en desarrollo — Fase 2. El pipeline comercial se conectará al módulo de Clientes (CRM)
        para conversión directa de lead a cliente.
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {HOJA_DE_RUTA.map((item) => (
          <div key={item.titulo} className="glass-card flex flex-col gap-4 p-6 opacity-70">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-copper/10 text-brand-copper">
              <item.icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-semibold text-text-primary">{item.titulo}</h3>
              <p className="mt-1 text-sm leading-relaxed text-text-secondary">{item.descripcion}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
