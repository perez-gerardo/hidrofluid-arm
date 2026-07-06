'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, Facebook, Instagram, Loader2, Save, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import api, { cachedGet } from '@/lib/api';
import type { ConfiguracionMeta, EstadoAgente } from '@/types/domain';

const ESTADO_BADGE: Record<EstadoAgente, { label: string; class: string }> = {
  CONECTADO: { label: 'Conectado', class: 'bg-green-500/15 text-green-400' },
  ERROR: { label: 'Error', class: 'bg-red-500/15 text-red-400' },
  NO_CONFIGURADO: { label: 'Sin configurar', class: 'bg-white/10 text-text-secondary' },
  INACTIVO: { label: 'Inactivo', class: 'bg-white/10 text-text-secondary' },
};

const CONFIG_VACIA: ConfiguracionMeta = {
  appId: null,
  appSecretEnmascarado: null,
  pageAccessTokenEnmascarado: null,
  pageId: null,
  igBusinessAccountId: null,
  pageNombreCache: null,
  igUsernameCache: null,
  estado: 'NO_CONFIGURADO',
  ultimoError: null,
  ultimaPruebaAt: null,
  configurado: false,
};

export default function MetaCard({ puedeEditar }: { puedeEditar: boolean }) {
  const [config, setConfig] = useState<ConfiguracionMeta>(CONFIG_VACIA);
  const [loading, setLoading] = useState(true);
  const [mostrarGuia, setMostrarGuia] = useState(false);

  const [appId, setAppId] = useState('');
  const [appSecret, setAppSecret] = useState('');
  const [pageAccessToken, setPageAccessToken] = useState('');
  const [pageId, setPageId] = useState('');
  const [igBusinessAccountId, setIgBusinessAccountId] = useState('');
  const [mostrarSecretos, setMostrarSecretos] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'err'; text: string } | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await cachedGet<ConfiguracionMeta>('/api/v1/meta/credenciales', { ttlMs: 30_000 });
      setConfig(res.data ?? CONFIG_VACIA);
    } catch {
      setConfig(CONFIG_VACIA);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const guardar = async () => {
    setGuardando(true);
    setMensaje(null);
    try {
      const body: Record<string, string> = {};
      if (appId.trim()) body.appId = appId.trim();
      if (appSecret.trim()) body.appSecret = appSecret.trim();
      if (pageAccessToken.trim()) body.pageAccessToken = pageAccessToken.trim();
      if (pageId.trim()) body.pageId = pageId.trim();
      if (igBusinessAccountId.trim()) body.igBusinessAccountId = igBusinessAccountId.trim();

      const res = await api.patch<ConfiguracionMeta>('/api/v1/meta/credenciales', body);
      setConfig(res.data);
      setAppId('');
      setAppSecret('');
      setPageAccessToken('');
      setPageId('');
      setIgBusinessAccountId('');
      setMensaje({ tipo: 'ok', text: 'Guardado. Pulsa "Probar conexión" para confirmar.' });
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
      const res = await api.post<{ exito: boolean; mensaje: string; config: ConfiguracionMeta }>(
        '/api/v1/meta/credenciales/probar',
      );
      setConfig(res.data.config);
      setMensaje({ tipo: res.data.exito ? 'ok' : 'err', text: res.data.mensaje });
    } catch {
      setMensaje({ tipo: 'err', text: 'Prueba fallida. Guarda Page ID y Page Access Token primero.' });
    } finally {
      setProbando(false);
    }
  };

  if (loading) {
    return (
      <div className="glass-card flex items-center justify-center p-10">
        <Loader2 className="h-6 w-6 animate-spin text-brand-copper" />
      </div>
    );
  }

  const badge = ESTADO_BADGE[config.estado];

  return (
    <div className="glass-card flex flex-col gap-4 p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-copper/10 text-brand-copper">
            <Facebook className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-semibold text-text-primary">Meta (Facebook + Instagram)</h3>
            <p className="text-xs text-text-secondary">
              {config.pageNombreCache ?? 'Publicación automática en redes'}
              {config.igUsernameCache ? ` / @${config.igUsernameCache}` : ''}
            </p>
          </div>
        </div>
        <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', badge.class)}>{badge.label}</span>
      </div>

      <button
        type="button"
        onClick={() => setMostrarGuia(!mostrarGuia)}
        className="flex items-center justify-between rounded-xl border border-border-subtle px-4 py-2.5 text-sm text-text-secondary hover:bg-white/5"
      >
        <span>¿Nunca usaste Meta for Developers? Lee esto primero</span>
        {mostrarGuia ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
      {mostrarGuia && (
        <ol className="list-decimal space-y-1.5 rounded-xl bg-white/5 p-4 pl-8 text-xs text-text-secondary">
          <li>Crea una cuenta de desarrollador en developers.facebook.com y una App tipo &quot;Business&quot;.</li>
          <li>
            Agrega el producto Instagram Graph API y los permisos: <code>pages_show_list</code>,{' '}
            <code>pages_read_engagement</code>, <code>pages_manage_posts</code>, <code>instagram_basic</code>,{' '}
            <code>instagram_content_publish</code>.
          </li>
          <li>Vincula la Página de Facebook de la empresa y la cuenta de Instagram (debe ser Business o Creator) a esa Página.</li>
          <li>Obtén el App ID y App Secret en la sección &quot;Configuración básica&quot; de la App.</li>
          <li>
            Genera un Page Access Token (Explorador de la API Graph, eligiendo la Página, no el usuario) e
            intercámbialo por uno de larga duración (60 días).
          </li>
          <li>Obtén el Page ID (en &quot;Acerca de&quot; de la Página) y el Instagram Business Account ID.</li>
          <li>Pega los 5 valores abajo y pulsa &quot;Probar conexión&quot;.</li>
        </ol>
      )}

      <div className="space-y-3 rounded-xl border border-brand-copper/20 bg-brand-copper/5 p-4">
        <div>
          <label className="mb-1 block text-xs text-text-secondary">App ID</label>
          <input
            value={appId}
            onChange={(e) => setAppId(e.target.value)}
            placeholder={config.appId ?? '1234567890'}
            disabled={!puedeEditar}
            className="w-full rounded-xl border border-border-subtle bg-bg-main px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-secondary">App Secret</label>
          <input
            type={mostrarSecretos ? 'text' : 'password'}
            value={appSecret}
            onChange={(e) => setAppSecret(e.target.value)}
            placeholder={config.appSecretEnmascarado ?? 'App Secret de Meta'}
            disabled={!puedeEditar}
            className="w-full rounded-xl border border-border-subtle bg-bg-main px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-text-secondary">Page Access Token (larga duración)</label>
          <textarea
            value={pageAccessToken}
            onChange={(e) => setPageAccessToken(e.target.value)}
            placeholder={config.pageAccessTokenEnmascarado ?? 'Pega el token de la Página'}
            disabled={!puedeEditar}
            rows={2}
            className="w-full resize-none rounded-xl border border-border-subtle bg-bg-main px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-text-secondary">Page ID</label>
            <input
              value={pageId}
              onChange={(e) => setPageId(e.target.value)}
              placeholder={config.pageId ?? '1029384756'}
              disabled={!puedeEditar}
              className="w-full rounded-xl border border-border-subtle bg-bg-main px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
            />
          </div>
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs text-text-secondary">
              <Instagram className="h-3 w-3" /> Instagram Business Account ID
            </label>
            <input
              value={igBusinessAccountId}
              onChange={(e) => setIgBusinessAccountId(e.target.value)}
              placeholder={config.igBusinessAccountId ?? 'Opcional, solo si publicas en Instagram'}
              disabled={!puedeEditar}
              className="w-full rounded-xl border border-border-subtle bg-bg-main px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-copper/50 disabled:opacity-60"
            />
          </div>
        </div>
        <button type="button" onClick={() => setMostrarSecretos(!mostrarSecretos)} className="flex items-center gap-1 text-xs text-brand-copper hover:underline">
          {mostrarSecretos ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {mostrarSecretos ? 'Ocultar' : 'Mostrar'} credenciales
        </button>

        {puedeEditar && (
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => void guardar()}
              disabled={guardando}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-copper py-2.5 text-sm font-bold text-bg-main hover:opacity-90 disabled:opacity-50"
            >
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Guardar
            </button>
            <button
              onClick={() => void probar()}
              disabled={probando}
              className="flex items-center justify-center gap-2 rounded-xl border border-border-subtle px-4 py-2.5 text-sm font-medium text-text-secondary hover:bg-white/5 disabled:opacity-50"
            >
              {probando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              Probar conexión
            </button>
          </div>
        )}
      </div>

      {mensaje && (
        <p className={cn('text-xs', mensaje.tipo === 'ok' ? 'text-green-400' : 'text-red-400')}>{mensaje.text}</p>
      )}
      {config.ultimoError && !mensaje && (
        <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400">{config.ultimoError}</p>
      )}
    </div>
  );
}
