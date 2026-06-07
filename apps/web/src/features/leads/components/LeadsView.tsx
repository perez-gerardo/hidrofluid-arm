'use client';

import { useState } from 'react';
import { Mail, Phone, Plus, Target } from 'lucide-react';

type Lead = {
  id: string;
  empresa: string;
  contacto: string;
  telefono: string;
  estado: 'NUEVO' | 'CONTACTADO';
};

export default function LeadsView() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [mensaje, setMensaje] = useState('');

  const addLead = () => {
    const nuevo: Lead = {
      id: crypto.randomUUID(),
      empresa: `Empresa prospecto ${leads.length + 1}`,
      contacto: 'Contacto pendiente',
      telefono: '999123456',
      estado: 'NUEVO',
    };
    setLeads((actuales) => [nuevo, ...actuales]);
    setMensaje('Lead agregado localmente para seguimiento comercial.');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Prospeccion de Leads</h1>
          <p className="text-text-secondary mt-1">Identifica y contacta nuevas oportunidades de negocio.</p>
        </div>
        <button onClick={addLead} className="flex items-center gap-2 bg-brand-blue hover:bg-blue-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-blue font-bold">
          <Plus className="w-4 h-4" />
          Anadir Empresa
        </button>
      </div>

      {mensaje && <p className="rounded-xl border border-brand-blue/20 bg-brand-blue/10 p-3 text-sm text-brand-blue">{mensaje}</p>}

      {leads.length === 0 ? (
        <div className="glass-card p-16 flex flex-col items-center justify-center text-text-secondary">
          <Target className="w-12 h-12 mb-4 opacity-30" />
          <p className="text-sm">Sin leads registrados</p>
          <p className="text-xs mt-1">Agrega empresas para hacer seguimiento comercial</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {leads.map((lead) => (
            <div key={lead.id} className="glass-card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-text-primary">{lead.empresa}</h3>
                  <p className="text-sm text-text-secondary">{lead.contacto}</p>
                </div>
                <span className="rounded-full bg-white/5 px-2 py-1 text-[10px] font-bold text-text-secondary">{lead.estado}</span>
              </div>
              <div className="mt-4 flex gap-2">
                <button onClick={() => setMensaje(`Llamada preparada para ${lead.telefono}.`)} className="flex items-center gap-2 rounded-lg border border-border-subtle px-3 py-2 text-xs text-text-secondary hover:bg-white/5">
                  <Phone className="h-3.5 w-3.5" />
                  Llamar
                </button>
                <button onClick={() => setMensaje(`Correo de prospeccion listo para ${lead.empresa}.`)} className="flex items-center gap-2 rounded-lg border border-border-subtle px-3 py-2 text-xs text-text-secondary hover:bg-white/5">
                  <Mail className="h-3.5 w-3.5" />
                  Email
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
