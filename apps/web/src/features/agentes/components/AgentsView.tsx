'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import {
  Bot,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  Server,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import api from '@/lib/api';
import type { AgenteIa, EstadoAgente, TipoProveedorIa } from '@/types/domain';

const ICONOS: Record<TipoProveedorIa, typeof Sparkles> = {
  GEMINI: Sparkles,
  CLOUDINARY: Cloud,
  OLLAMA: Server,
};

const ESTADO_BADGE: Record<EstadoAgente, { label: string; class: string }> = {
  CONECTADO: { label: 'Conectado', class: 'bg-green-500/15 text-green-400' },
  ERROR: { label: 'Error', class: 'bg-red-500/15 text-red-400' },
  NO_CONFIGURADO: { label: 'Sin configurar', class: 'bg-white/10 text-text-secondary' },
  INACTIVO: { label: 'Inactivo', class: 'bg-white/10 text-text-secondary' },
};

function AgenteCard({
  agente,
  esAdmin,
  onActualizado,
}: {
  agente: AgenteIa;
  esAdmin: boolean;
  onActualizado: () => void;
}) {
  const Icon = ICONOS[agente.tipo];
  const badge = ESTADO_BADGE[agente.estado];

  const [editando, setEditando] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [cloudName, setCloudName] = useState(agente.cloudName ?? '');
  const [baseUrl, setBaseUrl] = useState(agente.baseUrl ?? 'http://localhost:11434');
  const [modelo, setModelo] = useState(agente.modelo);
  const [mostrarKey, setMostrarKey] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [mensaje, setMensaje] = useState('');

  const guardar = async () => {
    setGuardando(true);
    setMensaje('');
    try {
      const body: Record<string, string | boolean> = { modelo };
      if (apiKey.trim()) body.apiKey = apiKey.trim();
      if (apiSecret.trim()) body.apiSecret = apiSecret.trim();
      if (agente.tipo === 'CLOUDINARY' && cloudName.trim()) body.cloudName = cloudName.trim();
      if (agente.tipo === 'OLLAMA' && baseUrl.trim()) body.baseUrl = baseUrl.trim();

      await api.patch(`/api/v1/agentes/${agente.tipo}`, body);
      setApiKey('');
      setApiSecret('');
      setEditando(false);
      setMensaje('Credenciales guardadas.');
      onActualizado();
    } catch {
      setMensaje('No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  };

  const probar = async () => {
    setProbando(true);
    setMensaje('');
    try {
      const res = await api.post<{ exito: boolean; mensaje: string }>(`/api/v1/agentes/${agente.tipo}/probar`);
      setMensaje(res.data.exito ? 'Conexión exitosa.' : res.data.mensaje);
      onActualizado();
    } catch {
      setMensaje('Prueba fallida.');
    } finally {
      setProbando(false);
    }
  };

  return (
    <div className="glass-card flex flex-col gap-4 p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-copper/10 text-brand-copper">
            <Icon className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-semibold text-text-primary">{agente.nombre}</h3>
            <p className="text-xs text-text-secondary">{agente.modelo}</p>
          </div>
        </div>
        <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', badge.class)}>
          {badge.label}
        </span>
      </div>

      {/* Uso en el sistema */}
      <div className="rounded-xl border border-border-subtle bg-white/5 p-3">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-text-secondary">Usado en</p>
        <div className="flex flex-wrap gap-1.5">
          {agente.usadoPor.map((u) => (
            <span key={u} className="rounded-lg bg-brand-copper/10 px-2 py-0.5 text-xs text-brand-copper">
              {u}
            </span>
          ))}
        </div>
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-white/5 p-2">
          <p className="text-lg font-bold text-text-primary">
            {agente.tipo === 'GEMINI' ? agente.tokensTotal.toLocaleString('es-PE') : '—'}
          </p>
          <p className="text-[10px] text-text-secondary">
            {agente.tipo === 'GEMINI' ? 'Tokens usados' : 'Tokens N/A'}
          </p>
        </div>
        <div className="rounded-lg bg-white/5 p-2">
          <p className="text-lg font-bold text-text-primary">{agente.solicitudes}</p>
          <p className="text-[10px] text-text-secondary">Solicitudes</p>
        </div>
        <div className="rounded-lg bg-white/5 p-2">
          <p className="text-lg font-bold text-text-primary">
            {agente.configurado ? (
              <CheckCircle2 className="mx-auto h-5 w-5 text-green-400" />
            ) : (
              <XCircle className="mx-auto h-5 w-5 text-text-secondary" />
            )}
          </p>
          <p className="text-[10px] text-text-secondary">Configurado</p>
        </div>
      </div>

      {agente.tipo === 'GEMINI' && agente.tokensEntrada > 0 && (
        <p className="text-xs text-text-secondary">
          Entrada: {agente.tokensEntrada.toLocaleString('es-PE')} · Salida: {agente.tokensSalida.toLocaleString('es-PE')}
        </p>
      )}

      {agente.apiKeyEnmascarada && !editando && (
        <p className="font-mono text-xs text-text-secondary">Key: {agente.apiKeyEnmascarada}</p>
      )}

      {agente.ultimoError && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">{agente.ultimoError}</p>
      )}

      {mensaje && (
        <p className="text-xs text-brand-copper">{mensaje}</p>
      )}

      {editando && esAdmin && (
        <div className="space-y-3 border-t border-border-subtle pt-4">
          {(agente.tipo === 'GEMINI' || agente.tipo === 'CLOUDINARY') && (
            <div className="relative">
              <input
                type={mostrarKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={agente.tipo === 'GEMINI' ? 'Nueva API Key de Gemini' : 'API Key de Cloudinary'}
                className="w-full rounded-xl border border-border-subtle bg-white/5 py-2.5 pl-3 pr-10 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-copper"
              />
              <button
                type="button"
                onClick={() => setMostrarKey(!mostrarKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary"
              >
                {mostrarKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          )}
          {agente.tipo === 'CLOUDINARY' && (
            <>
              <input
                type={mostrarKey ? 'text' : 'password'}
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                placeholder="API Secret de Cloudinary"
                className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-copper"
              />
              <input
                value={cloudName}
                onChange={(e) => setCloudName(e.target.value)}
                placeholder="Cloud Name"
                className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-copper"
              />
            </>
          )}
          {agente.tipo === 'OLLAMA' && (
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="http://localhost:11434"
              className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-copper"
            />
          )}
          <input
            value={modelo}
            onChange={(e) => setModelo(e.target.value)}
            placeholder="Modelo (ej: gemini-1.5-flash)"
            className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-copper"
          />
        </div>
      )}

      <div className="mt-auto flex gap-2">
        <button
          onClick={() => void probar()}
          disabled={probando}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-border-subtle py-2 text-sm font-medium text-text-secondary hover:bg-white/5 disabled:opacity-50"
        >
          {probando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
          Probar
        </button>
        {esAdmin && (
          <button
            onClick={() => (editando ? void guardar() : setEditando(true))}
            disabled={guardando}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-copper py-2 text-sm font-semibold text-bg-main hover:opacity-90 disabled:opacity-50"
          >
            {guardando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : editando ? (
              'Guardar'
            ) : (
              'Configurar'
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export default function AgentsView() {
  const { data: session } = useSession();
  const [agentes, setAgentes] = useState<AgenteIa[]>([]);
  const [loading, setLoading] = useState(true);

  const esAdmin = (session?.user as { rol?: string } | undefined)?.rol === 'ADMIN';

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<AgenteIa[]>('/api/v1/agentes');
      setAgentes(res.data);
    } catch {
      setAgentes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const geminiActivo = agentes.find((a) => a.tipo === 'GEMINI' && a.configurado && a.activo);
  const cloudinaryActivo = agentes.find((a) => a.tipo === 'CLOUDINARY' && a.configurado && a.activo);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-brand-copper/20 bg-brand-copper/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-brand-copper">
            <Bot className="h-3 w-3" />
            Centro de agentes
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">Agentes (IA)</h1>
          <p className="mt-1 text-text-secondary">
            Configura las API keys que usa el Generador IA, imágenes y Banco de Contenido.
          </p>
        </div>
        <button
          onClick={() => void cargar()}
          className="flex items-center gap-2 rounded-xl border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5"
        >
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          Actualizar
        </button>
      </div>

      {/* Resumen activo */}
      <div className="glass-card grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
        <div className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-brand-copper" />
          <div>
            <p className="text-sm font-medium text-text-primary">Texto e imágenes</p>
            <p className="text-xs text-text-secondary">
              {geminiActivo ? `${geminiActivo.nombre} · ${geminiActivo.modelo}` : 'Gemini no configurado — usa borrador local'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Cloud className="h-5 w-5 text-brand-copper" />
          <div>
            <p className="text-sm font-medium text-text-primary">Almacenamiento media</p>
            <p className="text-xs text-text-secondary">
              {cloudinaryActivo
                ? `Cloudinary · ${cloudinaryActivo.cloudName}`
                : 'Cloudinary no configurado'}
            </p>
          </div>
        </div>
      </div>

      {!esAdmin && (
        <p className="rounded-xl border border-brand-copper/20 bg-brand-copper/5 px-4 py-3 text-sm text-brand-copper">
          Solo el administrador puede editar API keys. Puedes ver estado y probar conexiones.
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-brand-copper" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {agentes.map((agente) => (
            <AgenteCard key={agente.id} agente={agente} esAdmin={esAdmin} onActualizado={cargar} />
          ))}
        </div>
      )}

      <div className="glass-card p-5 text-sm text-text-secondary">
        <p className="font-medium text-text-primary">Nota sobre tokens</p>
        <p className="mt-1 leading-relaxed">
          Los tokens de Gemini se cuentan localmente por cada generación en este sistema.
          Google no expone saldo restante vía API pública — revisa tu consola en{' '}
          <a href="https://aistudio.google.com" target="_blank" rel="noopener noreferrer" className="text-brand-copper hover:underline">
            Google AI Studio
          </a>
          .
        </p>
      </div>
    </div>
  );
}
