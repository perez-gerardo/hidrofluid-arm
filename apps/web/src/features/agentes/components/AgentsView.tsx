'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import {
  Bot,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  Server,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import api, { cachedGet } from '@/lib/api';
import type { AgenteIa, EstadoAgente, TipoProveedorIa } from '@/types/domain';
import MetaCard from './MetaCard';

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

const PLACEHOLDER_AGENTES: AgenteIa[] = [
  {
    id: 'ph-gemini',
    tipo: 'GEMINI',
    nombre: 'Google Gemini',
    modelo: 'gemini-1.5-flash',
    activo: true,
    estado: 'NO_CONFIGURADO',
    apiKeyEnmascarada: null,
    cloudName: null,
    baseUrl: null,
    tokensEntrada: 0,
    tokensSalida: 0,
    tokensTotal: 0,
    solicitudes: 0,
    ultimoError: null,
    ultimaPruebaAt: null,
    configurado: false,
    usadoPor: ['Generador IA', 'Captions', 'Imagen (Imagen 3)'],
  },
  {
    id: 'ph-cloudinary',
    tipo: 'CLOUDINARY',
    nombre: 'Cloudinary',
    modelo: 'Media CDN',
    activo: true,
    estado: 'NO_CONFIGURADO',
    apiKeyEnmascarada: null,
    cloudName: null,
    baseUrl: null,
    tokensEntrada: 0,
    tokensSalida: 0,
    tokensTotal: 0,
    solicitudes: 0,
    ultimoError: null,
    ultimaPruebaAt: null,
    configurado: false,
    usadoPor: ['Banco de Contenido', 'Fotos OT', 'Imágenes generadas'],
  },
  {
    id: 'ph-ollama',
    tipo: 'OLLAMA',
    nombre: 'Ollama (local)',
    modelo: 'llama3.2',
    activo: true,
    estado: 'NO_CONFIGURADO',
    apiKeyEnmascarada: null,
    cloudName: null,
    baseUrl: 'http://localhost:11434',
    tokensEntrada: 0,
    tokensSalida: 0,
    tokensTotal: 0,
    solicitudes: 0,
    ultimoError: null,
    ultimaPruebaAt: null,
    configurado: false,
    usadoPor: ['Generador IA (fallback)', 'Texto offline'],
  },
];

function AgenteCard({
  agente,
  puedeEditar,
  onActualizado,
}: {
  agente: AgenteIa;
  puedeEditar: boolean;
  onActualizado: () => void;
}) {
  const Icon = ICONOS[agente.tipo];
  const badge = ESTADO_BADGE[agente.estado];

  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [cloudName, setCloudName] = useState(agente.cloudName ?? '');
  const [baseUrl, setBaseUrl] = useState(agente.baseUrl ?? 'http://localhost:11434');
  const [modelo, setModelo] = useState(agente.modelo);
  const [mostrarKey, setMostrarKey] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'err'; text: string } | null>(null);

  const guardar = async () => {
    if (agente.tipo === 'GEMINI' && !apiKey.trim() && !agente.configurado) {
      setMensaje({ tipo: 'err', text: 'Pega tu API Key de Gemini antes de guardar.' });
      return;
    }
    if (agente.tipo === 'CLOUDINARY' && !agente.configurado) {
      if (!apiKey.trim() || !apiSecret.trim() || !cloudName.trim()) {
        setMensaje({ tipo: 'err', text: 'Completa Cloud Name, API Key y API Secret.' });
        return;
      }
    }

    setGuardando(true);
    setMensaje(null);
    try {
      const body: Record<string, string> = { modelo };
      if (apiKey.trim()) body.apiKey = apiKey.trim();
      if (apiSecret.trim()) body.apiSecret = apiSecret.trim();
      if (cloudName.trim()) body.cloudName = cloudName.trim();
      if (baseUrl.trim()) body.baseUrl = baseUrl.trim();

      await api.patch(`/api/v1/agentes/${agente.tipo}`, body);
      setApiKey('');
      setApiSecret('');
      setMensaje({ tipo: 'ok', text: 'Guardado. El sistema ya usa estas credenciales.' });
      onActualizado();
    } catch {
      setMensaje({ tipo: 'err', text: 'No se pudo guardar. ¿Corriste la migración de base de datos?' });
    } finally {
      setGuardando(false);
    }
  };

  const probar = async () => {
    setProbando(true);
    setMensaje(null);
    try {
      const res = await api.post<{ exito: boolean; mensaje: string }>(`/api/v1/agentes/${agente.tipo}/probar`);
      setMensaje({
        tipo: res.data.exito ? 'ok' : 'err',
        text: res.data.exito ? 'Conexión exitosa — listo para usar.' : res.data.mensaje,
      });
      onActualizado();
    } catch {
      setMensaje({ tipo: 'err', text: 'Prueba fallida. Guarda las credenciales primero.' });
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

      {/* Formulario SIEMPRE visible */}
      <div className="space-y-3 rounded-xl border border-brand-copper/20 bg-brand-copper/5 p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
          <KeyRound className="h-4 w-4 text-brand-copper" />
          Credenciales
        </div>

        {agente.tipo === 'GEMINI' && (
          <div className="relative">
            <label className="mb-1 block text-xs text-text-secondary">API Key de Gemini</label>
            <input
              type={mostrarKey ? 'text' : 'password'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={agente.apiKeyEnmascarada ?? 'Pega tu API Key de Google AI Studio'}
              disabled={!puedeEditar}
              className="w-full rounded-xl border border-border-subtle bg-bg-main py-2.5 pl-3 pr-10 text-sm text-text-primary placeholder:text-text-secondary/60 focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setMostrarKey(!mostrarKey)}
              className="absolute bottom-2.5 right-3 text-text-secondary"
            >
              {mostrarKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
            {agente.apiKeyEnmascarada && (
              <p className="mt-1 font-mono text-[10px] text-text-secondary">
                Actual: {agente.apiKeyEnmascarada}
              </p>
            )}
          </div>
        )}

        {agente.tipo === 'CLOUDINARY' && (
          <>
            <div>
              <label className="mb-1 block text-xs text-text-secondary">Cloud Name</label>
              <input
                value={cloudName}
                onChange={(e) => setCloudName(e.target.value)}
                placeholder="dihmi98mk"
                disabled={!puedeEditar}
                className="w-full rounded-xl border border-border-subtle bg-bg-main px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
              />
            </div>
            <div className="relative">
              <label className="mb-1 block text-xs text-text-secondary">API Key</label>
              <input
                type={mostrarKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="247326693675355"
                disabled={!puedeEditar}
                className="w-full rounded-xl border border-border-subtle bg-bg-main px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-text-secondary">API Secret</label>
              <input
                type={mostrarKey ? 'text' : 'password'}
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                placeholder="Tu API Secret de Cloudinary"
                disabled={!puedeEditar}
                className="w-full rounded-xl border border-border-subtle bg-bg-main px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
              />
            </div>
            <button type="button" onClick={() => setMostrarKey(!mostrarKey)} className="text-xs text-brand-copper hover:underline">
              {mostrarKey ? 'Ocultar' : 'Mostrar'} credenciales
            </button>
          </>
        )}

        {agente.tipo === 'OLLAMA' && (
          <div>
            <label className="mb-1 block text-xs text-text-secondary">URL base de Ollama</label>
            <input
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="http://localhost:11434"
              disabled={!puedeEditar}
              className="w-full rounded-xl border border-border-subtle bg-bg-main px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs text-text-secondary">Modelo</label>
          <input
            value={modelo}
            onChange={(e) => setModelo(e.target.value)}
            placeholder="gemini-1.5-flash"
            disabled={!puedeEditar}
            className="w-full rounded-xl border border-border-subtle bg-bg-main px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
          />
        </div>

        {puedeEditar && (
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => void guardar()}
              disabled={guardando}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-copper py-2.5 text-sm font-bold text-bg-main hover:opacity-90 disabled:opacity-50"
            >
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar y activar
            </button>
            <button
              onClick={() => void probar()}
              disabled={probando}
              className="flex items-center justify-center gap-2 rounded-xl border border-border-subtle px-4 py-2.5 text-sm font-medium text-text-secondary hover:bg-white/5 disabled:opacity-50"
            >
              {probando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              Probar
            </button>
          </div>
        )}
      </div>

      {mensaje && (
        <p className={cn('text-xs', mensaje.tipo === 'ok' ? 'text-green-400' : 'text-red-400')}>
          {mensaje.text}
        </p>
      )}

      {agente.ultimoError && !mensaje && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">{agente.ultimoError}</p>
      )}

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-white/5 p-2">
          <p className="font-bold text-text-primary">
            {agente.tipo === 'GEMINI' ? agente.tokensTotal.toLocaleString('es-PE') : '—'}
          </p>
          <p className="text-text-secondary">Tokens</p>
        </div>
        <div className="rounded-lg bg-white/5 p-2">
          <p className="font-bold text-text-primary">{agente.solicitudes}</p>
          <p className="text-text-secondary">Solicitudes</p>
        </div>
        <div className="rounded-lg bg-white/5 p-2">
          {agente.configurado ? (
            <CheckCircle2 className="mx-auto h-5 w-5 text-green-400" />
          ) : (
            <XCircle className="mx-auto h-5 w-5 text-text-secondary" />
          )}
          <p className="text-text-secondary">Activo</p>
        </div>
      </div>
    </div>
  );
}

export default function AgentsView() {
  const { data: session } = useSession();
  const [agentes, setAgentes] = useState<AgenteIa[]>(PLACEHOLDER_AGENTES);
  const [loading, setLoading] = useState(true);
  const [errorApi, setErrorApi] = useState('');

  const rol = (session?.user as { rol?: string } | undefined)?.rol;
  const puedeEditar = rol === 'ADMIN' || rol === 'GERENTE';

  const cargar = useCallback(async () => {
    setLoading(true);
    setErrorApi('');
    try {
      const res = await cachedGet<AgenteIa[]>('/api/v1/agentes', { ttlMs: 30_000 });
      if (res.data?.length) {
        setAgentes(res.data);
      } else {
        setAgentes(PLACEHOLDER_AGENTES);
      }
    } catch {
      setErrorApi(
        'No se pudo conectar con la API de agentes. Verifica que el backend esté en :3001 y ejecuta: cd packages/database && npx prisma migrate deploy',
      );
      setAgentes(PLACEHOLDER_AGENTES);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const gemini = agentes.find((a) => a.tipo === 'GEMINI');
  const cloudinary = agentes.find((a) => a.tipo === 'CLOUDINARY');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-brand-copper/20 bg-brand-copper/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-brand-copper">
            <Bot className="h-3 w-3" />
            Centro de agentes
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">Agentes (IA)</h1>
          <p className="mt-1 max-w-2xl text-text-secondary">
            Pega tus API keys abajo, pulsa <strong className="text-text-primary">Guardar y activar</strong>, y el
            Generador IA + Banco de Contenido funcionarán con esas credenciales.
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

      {errorApi && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {errorApi}
        </div>
      )}

      <div className="glass-card grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
        <div className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-brand-copper" />
          <div>
            <p className="text-sm font-medium text-text-primary">Gemini (texto + imágenes)</p>
            <p className="text-xs text-text-secondary">
              {gemini?.configurado ? `Conectado · ${gemini.modelo}` : 'Pega API Key en la tarjeta de abajo'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Cloud className="h-5 w-5 text-brand-copper" />
          <div>
            <p className="text-sm font-medium text-text-primary">Cloudinary (fotos y videos)</p>
            <p className="text-xs text-text-secondary">
              {cloudinary?.configurado
                ? `Conectado · ${cloudinary.cloudName}`
                : 'Pega credenciales en la tarjeta de abajo'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {agentes.map((agente) => (
          <AgenteCard
            key={agente.tipo}
            agente={agente}
            puedeEditar={puedeEditar}
            onActualizado={cargar}
          />
        ))}
      </div>

      <div>
        <h2 className="mb-4 text-xl font-bold text-text-primary">Redes sociales</h2>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <MetaCard puedeEditar={puedeEditar} />
        </div>
      </div>
    </div>
  );
}
