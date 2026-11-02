'use client';

import { useEffect, useState } from 'react';
import { Coins, Cpu, Loader2, Sparkles, Wallet } from 'lucide-react';
import api from '@/lib/api';
import { Panel, StatCard } from '@/components/arm/ui';

interface Bloque { llamadas: number; tokensEntrada: number; tokensSalida: number; costoUsd: number }
interface Consumo {
  conectado: boolean;
  modelo: string;
  precios: { entradaUsdPorMillon: number; salidaUsdPorMillon: number };
  credito: { montoUsd: number; fecha: string | null; gastadoUsd: number; saldoEstimadoUsd: number } | null;
  total: Bloque;
  mes: Bloque;
  hoy: Bloque;
  porOrigen: (Bloque & { origen: string })[];
  porDia: { dia: string; tokens: number; costoUsd: number }[];
}

const FUNCIONES: Record<string, string> = {
  asistente: 'Asistente del sistema (chat)',
  agentes: 'Agentes: borradores de respuesta',
  'whatsapp-sugerencia': 'WhatsApp: «Sugerir respuesta»',
  'whatsapp-intencion': 'WhatsApp: intención del mensaje',
  otro: 'Otros',
};

const usd = (n: number) => `US$ ${n < 1 ? n.toFixed(4) : n.toFixed(2)}`;
const miles = (n: number) => n.toLocaleString('es-PE');

/** Cuánto se ha usado Claude: tokens, costo estimado, saldo del crédito y en qué funciones */
export default function ConsumoClaude() {
  const [datos, setDatos] = useState<Consumo | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api.get<Consumo>('/api/v1/ia/consumo').then(({ data }) => setDatos(data)).catch(() => setError(true));
  }, []);

  if (!datos) {
    return (
      <Panel titulo="Consumo de Claude">
        <div className="flex h-24 items-center justify-center text-sm text-text-secondary">
          {error ? 'No se pudo cargar el consumo.' : <Loader2 className="h-5 w-5 animate-spin" />}
        </div>
      </Panel>
    );
  }

  const maxDia = Math.max(1, ...datos.porDia.map((d) => d.tokens));
  const totalTokens = datos.total.tokensEntrada + datos.total.tokensSalida;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">Consumo de Claude</h2>
          <p className="text-xs text-text-secondary">
            Modelo {datos.modelo} · {datos.conectado ? 'conectado' : 'sin clave'} · precio estimado US$ {datos.precios.entradaUsdPorMillon} por millón de tokens de entrada y US$ {datos.precios.salidaUsdPorMillon} de salida
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          titulo="Crédito comprado"
          valor={datos.credito ? usd(datos.credito.montoUsd) : '—'}
          color="#22B8CF"
          icono={Wallet}
          detalle={datos.credito?.fecha ? `cargado el ${new Date(datos.credito.fecha).toLocaleDateString('es-PE')}` : 'regístralo en el servidor (ANTHROPIC_CREDITO_USD)'}
        />
        <StatCard
          titulo="Saldo estimado"
          valor={datos.credito ? usd(datos.credito.saldoEstimadoUsd) : '—'}
          color="#10B981"
          icono={Coins}
          detalle={datos.credito ? `gastado ${usd(datos.credito.gastadoUsd)}` : 'crédito − gasto estimado'}
          progreso={datos.credito ? (datos.credito.saldoEstimadoUsd / datos.credito.montoUsd) * 100 : undefined}
        />
        <StatCard titulo="Tokens usados" valor={miles(totalTokens)} color="#2F8FF5" icono={Cpu} detalle={`${miles(datos.mes.tokensEntrada + datos.mes.tokensSalida)} este mes · ${miles(datos.hoy.tokensEntrada + datos.hoy.tokensSalida)} hoy`} />
        <StatCard titulo="Llamadas a Claude" valor={miles(datos.total.llamadas)} color="#F59E0B" icono={Sparkles} detalle={`costo estimado total ${usd(datos.total.costoUsd)}`} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Panel titulo="Tokens por día · últimos 14 días" className="xl:col-span-2">
          <div className="flex h-40 gap-1.5">
            {datos.porDia.map((d) => (
              <div key={d.dia} className="group flex flex-1 flex-col items-center gap-1" title={`${d.dia}: ${miles(d.tokens)} tokens · ${usd(d.costoUsd)}`}>
                <div className="relative w-full flex-1">
                  <div className="absolute inset-x-0 bottom-0 rounded-t-md" style={{ height: `${Math.max(2, (d.tokens / maxDia) * 100)}%`, backgroundImage: d.tokens ? 'var(--accent-gradient)' : undefined, backgroundColor: d.tokens ? undefined : 'rgba(148,163,184,0.15)' }} />
                </div>
                <span className="text-[10px] text-text-secondary">{d.dia.slice(8)}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel titulo="Dónde se usa">
          {datos.porOrigen.length === 0 ? (
            <p className="text-sm text-text-secondary">Todavía no hay llamadas registradas.</p>
          ) : (
            <ul className="space-y-3">
              {datos.porOrigen.map((o) => {
                const tokens = o.tokensEntrada + o.tokensSalida;
                return (
                  <li key={o.origen}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate text-text-primary">{FUNCIONES[o.origen] ?? o.origen}</span>
                      <span className="shrink-0 text-xs text-text-secondary">{usd(o.costoUsd)}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full" style={{ width: `${totalTokens ? (tokens / totalTokens) * 100 : 0}%`, backgroundImage: 'var(--accent-gradient)' }} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-text-secondary">{o.llamadas} llamadas · {miles(tokens)} tokens</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </section>
  );
}
