'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Check, Copy, KeyRound, Loader2, PlugZap } from 'lucide-react';
import api, { clearApiCache } from '@/lib/api';
import { Panel, useToast } from '@/components/arm/ui';
import { cn, mensajeDeError } from '@/lib/utils';

interface ConfiguracionMeta {
  appId: string | null;
  appSecretEnmascarado: string | null;
  pageAccessTokenEnmascarado: string | null;
  pageId: string | null;
  igBusinessAccountId: string | null;
  adAccountId: string | null;
  wabaId: string | null;
  phoneNumberId: string | null;
  systemUserTokenEnmascarado: string | null;
  webhookVerifyToken: string;
  ultimoError: string | null;
  capacidades: { paginas: boolean; publicidad: boolean; whatsapp: boolean; webhook: boolean; conversiones: boolean };
}

type Campo = 'adAccountId' | 'systemUserToken' | 'phoneNumberId' | 'wabaId' | 'appId' | 'appSecret' | 'pageId' | 'pageAccessToken' | 'igBusinessAccountId';

const GRUPOS: { titulo: string; ayuda: string; campos: { clave: Campo; etiqueta: string; secreto?: boolean; ejemplo: string }[] }[] = [
  {
    titulo: 'Anuncios (Marketing API)',
    ayuda: 'Para traer campañas y métricas, y pausarlas desde el sistema.',
    campos: [
      { clave: 'adAccountId', etiqueta: 'ID de la cuenta publicitaria', ejemplo: '1234567890 (sin "act_")' },
      { clave: 'systemUserToken', etiqueta: 'Token del usuario del sistema', secreto: true, ejemplo: 'EAAG…' },
    ],
  },
  {
    titulo: 'WhatsApp Cloud API',
    ayuda: 'Para enviar y recibir mensajes de verdad. Usa el mismo token del usuario del sistema.',
    campos: [
      { clave: 'phoneNumberId', etiqueta: 'ID del número de teléfono', ejemplo: '1098765432101234' },
      { clave: 'wabaId', etiqueta: 'ID de la cuenta de WhatsApp Business', ejemplo: '1122334455667788' },
    ],
  },
  {
    titulo: 'App de Meta',
    ayuda: 'El secreto de la app firma los avisos que Meta envía al sistema (leads y mensajes).',
    campos: [
      { clave: 'appId', etiqueta: 'ID de la app', ejemplo: '123456789012345' },
      { clave: 'appSecret', etiqueta: 'Secreto de la app', secreto: true, ejemplo: 'a1b2c3…' },
    ],
  },
  {
    titulo: 'Página de Facebook / Instagram (opcional)',
    ayuda: 'Solo si vas a publicar o leer datos de la página.',
    campos: [
      { clave: 'pageId', etiqueta: 'ID de la página', ejemplo: '109876543210987' },
      { clave: 'pageAccessToken', etiqueta: 'Token de acceso de la página', secreto: true, ejemplo: 'EAAG…' },
      { clave: 'igBusinessAccountId', etiqueta: 'ID de Instagram Business', ejemplo: '17841400000000000' },
    ],
  },
];

const CAPACIDADES: { clave: keyof ConfiguracionMeta['capacidades']; etiqueta: string }[] = [
  { clave: 'publicidad', etiqueta: 'Anuncios' },
  { clave: 'whatsapp', etiqueta: 'WhatsApp' },
  { clave: 'webhook', etiqueta: 'Recibir avisos' },
  { clave: 'conversiones', etiqueta: 'Reportar ventas a Meta' },
  { clave: 'paginas', etiqueta: 'Página' },
];

const URL_API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export default function ConexionesMeta({ onCambio }: { onCambio: () => void }) {
  const toast = useToast();
  const { data: session } = useSession();
  const esAdmin = (session?.user as { rol?: string })?.rol === 'ADMIN';
  const [config, setConfig] = useState<ConfiguracionMeta | null>(null);
  const [valores, setValores] = useState<Partial<Record<Campo, string>>>({});
  const [guardando, setGuardando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [resultado, setResultado] = useState<{ exito: boolean; mensaje: string } | null>(null);
  const [copiado, setCopiado] = useState('');

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<ConfiguracionMeta>('/api/v1/meta/credenciales');
      setConfig(data);
    } catch {
      setConfig(null);
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);

  const valorMostrado = (clave: Campo): string => {
    if (valores[clave] !== undefined) return valores[clave] as string;
    if (!config) return '';
    const secretos: Partial<Record<Campo, string | null>> = {
      systemUserToken: config.systemUserTokenEnmascarado,
      appSecret: config.appSecretEnmascarado,
      pageAccessToken: config.pageAccessTokenEnmascarado,
    };
    if (clave in secretos) return '';
    const texto = config[clave as 'adAccountId'] as string | null;
    return clave === 'adAccountId' ? (texto ?? '').replace(/^act_/, '') : (texto ?? '');
  };

  const placeholderDe = (clave: Campo, ejemplo: string): string => {
    if (!config) return ejemplo;
    const enmascarado: Partial<Record<Campo, string | null>> = {
      systemUserToken: config.systemUserTokenEnmascarado,
      appSecret: config.appSecretEnmascarado,
      pageAccessToken: config.pageAccessTokenEnmascarado,
    };
    return enmascarado[clave] ? `${enmascarado[clave]} (guardado; escribe para reemplazar)` : ejemplo;
  };

  const guardar = async () => {
    const cambios = Object.fromEntries(Object.entries(valores).filter(([, v]) => v !== undefined && v.trim() !== ''));
    if (Object.keys(cambios).length === 0) {
      toast('No hay cambios para guardar.', 'error');
      return;
    }
    setGuardando(true);
    try {
      const { data } = await api.patch<ConfiguracionMeta>('/api/v1/meta/credenciales', cambios);
      setConfig(data);
      setValores({});
      setResultado(null);
      clearApiCache('/api/v1/integraciones');
      toast('Conexiones guardadas. Pulsa "Probar conexión" para comprobarlas.');
      onCambio();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudieron guardar los datos.'), 'error');
    } finally {
      setGuardando(false);
    }
  };

  const probar = async () => {
    setProbando(true);
    setResultado(null);
    try {
      const { data } = await api.post<{ exito: boolean; mensaje: string }>('/api/v1/meta/credenciales/probar');
      setResultado(data);
      clearApiCache('/api/v1/integraciones');
      onCambio();
    } catch (e) {
      setResultado({ exito: false, mensaje: mensajeDeError(e, 'No se pudo probar la conexión.') });
    } finally {
      setProbando(false);
    }
  };

  const copiar = async (texto: string, id: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(id);
      setTimeout(() => setCopiado(''), 1800);
    } catch {
      toast('No se pudo copiar. Selecciona el texto y cópialo.', 'error');
    }
  };

  const webhookUrl = `${URL_API}/api/v1/webhooks/meta`;
  const campo = 'w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/60 disabled:opacity-60';

  return (
    <Panel
      titulo="Conectar Meta y WhatsApp"
      extra={<span className="flex items-center gap-1 text-xs text-text-secondary"><KeyRound className="h-3.5 w-3.5" />Se guardan cifrados</span>}
    >
      <div className="flex flex-wrap gap-2">
        {CAPACIDADES.map((c) => {
          const activa = config?.capacidades[c.clave];
          return (
            <span key={c.clave} className={cn('flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', activa ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/5 text-text-secondary')}>
              {activa ? <Check className="h-3 w-3" /> : <PlugZap className="h-3 w-3" />}
              {c.etiqueta}
            </span>
          );
        })}
      </div>

      {!esAdmin && <p className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-300">Solo el administrador puede cambiar estas conexiones.</p>}

      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {GRUPOS.map((g) => (
          <div key={g.titulo} className="rounded-xl border border-border-subtle p-4">
            <p className="text-sm font-bold text-text-primary">{g.titulo}</p>
            <p className="mb-3 text-xs text-text-secondary">{g.ayuda}</p>
            <div className="space-y-3">
              {g.campos.map((c) => (
                <label key={c.clave} className="block space-y-1 text-xs text-text-secondary">
                  {c.etiqueta}
                  <input
                    className={campo}
                    disabled={!esAdmin}
                    type={c.secreto ? 'password' : 'text'}
                    autoComplete="off"
                    spellCheck={false}
                    value={valorMostrado(c.clave)}
                    placeholder={placeholderDe(c.clave, c.ejemplo)}
                    onChange={(e) => setValores((v) => ({ ...v, [c.clave]: e.target.value }))}
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button onClick={guardar} disabled={!esAdmin || guardando} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
          {guardando && <Loader2 className="h-4 w-4 animate-spin" />}
          Guardar
        </button>
        <button onClick={probar} disabled={!esAdmin || probando} className="flex items-center gap-2 rounded-xl border border-border-subtle px-4 py-2 text-sm font-semibold text-text-primary hover:bg-white/5 disabled:opacity-50">
          {probando && <Loader2 className="h-4 w-4 animate-spin" />}
          Probar conexión
        </button>
        {resultado && (
          <span className={cn('text-sm', resultado.exito ? 'text-emerald-400' : 'text-red-300')}>{resultado.mensaje}</span>
        )}
      </div>

      <div className="mt-6 rounded-xl border border-border-subtle p-4">
        <p className="text-sm font-bold text-text-primary">Webhook: para recibir leads y mensajes</p>
        <p className="mb-3 text-xs text-text-secondary">
          En Meta for Developers → tu app → Webhooks, pega estos dos datos (para la página y para WhatsApp). La dirección debe ser pública:
          en tu computador (localhost) Meta no puede llegar, funciona una vez que el sistema esté en Render.
        </p>
        {[
          { id: 'url', etiqueta: 'URL de devolución de llamada', valor: webhookUrl },
          { id: 'token', etiqueta: 'Token de verificación', valor: config?.webhookVerifyToken ?? '' },
        ].map((f) => (
          <div key={f.id} className="mb-2 flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-text-secondary">{f.etiqueta}</p>
              <p className="truncate rounded-lg bg-white/5 px-3 py-2 font-mono text-xs text-text-primary">{f.valor || '…'}</p>
            </div>
            <button onClick={() => copiar(f.valor, f.id)} disabled={!f.valor} className="mt-4 flex items-center gap-1 rounded-lg border border-border-subtle px-3 py-2 text-xs text-text-secondary hover:bg-white/5 disabled:opacity-50">
              {copiado === f.id ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiado === f.id ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        ))}
        <p className="mt-2 text-xs text-text-secondary">
          Suscribe los campos <b className="text-text-primary">leadgen</b> (Página) y <b className="text-text-primary">messages</b> (WhatsApp).
        </p>
      </div>

      <p className="mt-4 text-xs text-text-secondary">
        Dos claves se ponen como variables de entorno en el servidor (no en esta pantalla): <b className="text-text-primary">ANTHROPIC_API_KEY</b> para Claude
        y <b className="text-text-primary">META_DATASET_ID</b> para reportar las ventas a Meta (Conversions API).
      </p>
    </Panel>
  );
}
