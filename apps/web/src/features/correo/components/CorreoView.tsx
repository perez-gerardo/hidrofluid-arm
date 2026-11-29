'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  AlertTriangle,
  Archive,
  ChevronDown,
  Copy,
  FileText,
  Inbox,
  KeyRound,
  Loader2,
  Mail,
  Paperclip,
  PenSquare,
  RefreshCw,
  Reply,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Unplug,
  UserRound,
  X,
} from 'lucide-react';
import api from '@/lib/api';
import { cn, mensajeDeError } from '@/lib/utils';
import { PageHeader, useToast } from '@/components/arm/ui';
import Avatar from '@/components/arm/Avatar';

interface Cuenta { accountId: string; email: string; nombre: string; estado: string; error: string | null }
interface EstadoCorreo {
  app: { configurada: boolean; origen: 'servidor' | 'sistema' | null; clientId: string | null; region: string };
  redirectUri: string;
  scopes: string;
  cuentas: Cuenta[];
}
interface Carpeta { id: string; nombre: string; tipo: string; noLeidos: number; total: number }
interface Correo {
  id: string;
  carpetaId: string;
  asunto: string;
  resumen: string;
  de: { nombre: string; correo: string };
  para: string;
  fecha: string | null;
  leido: boolean;
  adjuntos: boolean;
  cliente: { id: string; nombre: string } | null;
}
interface CorreoCompleto extends Correo { cc: string; html: string }
interface Borrador { para: string; cc: string; asunto: string; mensaje: string; responderA?: string; clienteId?: string }

const POR_PAGINA = 30;
const ICONO_CARPETA: Record<string, typeof Inbox> = { Inbox, Sent: Send, Drafts: FileText, Spam: ShieldAlert, Trash: Trash2 };

function cuando(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const hoy = new Date();
  if (d.toDateString() === hoy.toDateString()) return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
  const dias = (hoy.getTime() - d.getTime()) / 86_400_000;
  if (dias < 6) return d.toLocaleDateString('es-PE', { weekday: 'short' });
  return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

const PLANTILLAS: { titulo: string; asunto: string; mensaje: string }[] = [
  {
    titulo: 'Envío de cotización',
    asunto: 'Cotización Hidrofluid Service',
    mensaje: 'Buenas tardes,\n\nAdjuntamos la cotización solicitada. Quedamos atentos a cualquier consulta o ajuste que necesite.\n\nSaludos cordiales,\nHidrofluid Service S.A.C.\n939 681 960 · hidrofluidservice.com',
  },
  {
    titulo: 'Seguimiento',
    asunto: 'Seguimiento de su solicitud',
    mensaje: 'Buenos días,\n\nLe escribimos para saber si pudo revisar nuestra propuesta y si tiene alguna duda sobre el servicio o los equipos.\n\nQuedamos atentos.\n\nSaludos,\nHidrofluid Service S.A.C.',
  },
  {
    titulo: 'Equipo listo para recoger',
    asunto: 'Su equipo está listo',
    mensaje: 'Buenas tardes,\n\nLe informamos que el trabajo en su equipo ya está terminado y puede pasar a recogerlo en nuestro taller de Santa Anita (Av. Colectora). Si prefiere, coordinamos la entrega.\n\nSaludos,\nHidrofluid Service S.A.C.',
  },
];

/** Correo de Zoho dentro del sistema: bandejas conectadas, carpetas, lectura, respuesta y envío */
export default function CorreoView() {
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const { data: session } = useSession();
  const esAdmin = (session?.user as { rol?: string } | undefined)?.rol === 'ADMIN';

  const [estado, setEstado] = useState<EstadoCorreo | null>(null);
  const [cuentaId, setCuentaId] = useState<string | null>(null);
  const [carpetas, setCarpetas] = useState<Carpeta[] | null>(null);
  const [carpetaId, setCarpetaId] = useState<string | null>(null);
  const [correos, setCorreos] = useState<Correo[] | null>(null);
  const [cargandoLista, setCargandoLista] = useState(false);
  const [hayMas, setHayMas] = useState(false);
  const [buscar, setBuscar] = useState('');
  const [busquedaActiva, setBusquedaActiva] = useState('');
  const [abierto, setAbierto] = useState<CorreoCompleto | null>(null);
  const [cargandoCorreo, setCargandoCorreo] = useState(false);
  const [errorBandeja, setErrorBandeja] = useState('');
  const [borrador, setBorrador] = useState<Borrador | null>(null);

  const cargarEstado = useCallback(async () => {
    try {
      const { data } = await api.get<EstadoCorreo>('/api/v1/correo/estado');
      setEstado(data);
      setCuentaId((actual) => (actual && data.cuentas.some((c) => c.accountId === actual) ? actual : data.cuentas[0]?.accountId ?? null));
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo leer la configuración del correo.'), 'error');
    }
  }, [toast]);

  useEffect(() => { void cargarEstado(); }, [cargarEstado]);

  // Vuelta de Zoho (?zoho=ok|error) y enlaces para redactar (?para=…&asunto=…&cliente=…)
  useEffect(() => {
    const zoho = params.get('zoho');
    if (zoho === 'ok') toast(`Zoho conectado: ${params.get('bandejas') ?? 1} bandeja(s).`);
    if (zoho === 'error') toast(params.get('detalle') ?? 'No se pudo conectar Zoho.', 'error');
    const para = params.get('para');
    if (para) setBorrador({ para, cc: '', asunto: params.get('asunto') ?? '', mensaje: '', clienteId: params.get('cliente') ?? undefined });
    if (zoho || para) router.replace('/correo');
  }, [params, router, toast]);

  // Carpetas de la bandeja elegida
  useEffect(() => {
    if (!cuentaId) return;
    setCarpetas(null);
    setCorreos(null);
    setAbierto(null);
    setErrorBandeja('');
    api
      .get<Carpeta[]>(`/api/v1/correo/cuentas/${cuentaId}/carpetas`)
      .then(({ data }) => {
        setCarpetas(data);
        setCarpetaId(data.find((c) => c.tipo === 'Inbox')?.id ?? data[0]?.id ?? null);
      })
      .catch((e) => {
        setCarpetas([]);
        setErrorBandeja(mensajeDeError(e, 'No se pudo abrir la bandeja.'));
      });
  }, [cuentaId]);

  const cargarCorreos = useCallback(
    async (desde = 1) => {
      if (!cuentaId || (!carpetaId && !busquedaActiva)) return;
      setCargandoLista(true);
      try {
        const { data } = await api.get<Correo[]>(`/api/v1/correo/cuentas/${cuentaId}/mensajes`, {
          params: { ...(busquedaActiva ? { buscar: busquedaActiva } : { carpeta: carpetaId }), inicio: desde, limite: POR_PAGINA },
        });
        setCorreos((actual) => (desde === 1 ? data : [...(actual ?? []), ...data]));
        setHayMas(data.length === POR_PAGINA);
      } catch (e) {
        setCorreos((actual) => actual ?? []);
        setErrorBandeja(mensajeDeError(e, 'No se pudieron leer los correos.'));
      } finally {
        setCargandoLista(false);
      }
    },
    [cuentaId, carpetaId, busquedaActiva],
  );

  useEffect(() => { void cargarCorreos(1); }, [cargarCorreos]);

  const abrir = async (c: Correo) => {
    setCargandoCorreo(true);
    setAbierto({ ...c, cc: '', html: '' });
    try {
      const { data } = await api.get<CorreoCompleto>(`/api/v1/correo/cuentas/${cuentaId}/mensajes/${c.carpetaId}/${c.id}`);
      setAbierto(data);
      if (!c.leido) {
        setCorreos((lista) => lista?.map((m) => (m.id === c.id ? { ...m, leido: true } : m)) ?? null);
        setCarpetas((cs) => cs?.map((f) => (f.id === c.carpetaId ? { ...f, noLeidos: Math.max(0, f.noLeidos - 1) } : f)) ?? null);
      }
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo abrir el correo.'), 'error');
    } finally {
      setCargandoCorreo(false);
    }
  };

  const cuenta = estado?.cuentas.find((c) => c.accountId === cuentaId) ?? null;
  const conectado = Boolean(estado?.cuentas.length);

  return (
    <div className="space-y-5">
      <PageHeader
        seccion="Comunicación · Correo"
        titulo="Correo"
        descripcion="Las bandejas de Zoho Mail de Hidrofluid dentro del sistema: lee lo que llega, responde y escribe a tus clientes sin salir del CRM."
        acciones={
          conectado ? (
            <>
              <button onClick={() => void cargarCorreos(1)} className="flex items-center gap-2 rounded-full border border-border-subtle px-4 py-2 text-sm text-text-primary hover:bg-white/5">
                <RefreshCw className={cn('h-4 w-4', cargandoLista && 'animate-spin')} /> Actualizar
              </button>
              <button onClick={() => setBorrador({ para: '', cc: '', asunto: '', mensaje: '' })} className="btn-accent">
                <PenSquare className="h-4 w-4" /> Redactar
              </button>
            </>
          ) : undefined
        }
      />

      {!estado ? (
        <div className="flex items-center gap-2 py-10 text-sm text-text-secondary"><Loader2 className="h-4 w-4 animate-spin" /> Cargando…</div>
      ) : !conectado ? (
        <Configurar estado={estado} esAdmin={esAdmin} onCambio={cargarEstado} />
      ) : (
        <div className="glass-card grid h-[calc(100dvh-235px)] min-h-[520px] grid-cols-1 overflow-hidden p-0 lg:grid-cols-[230px_360px_minmax(0,1fr)]">
          {/* Bandejas y carpetas */}
          <aside className="hidden flex-col border-r border-border-subtle lg:flex">
            <div className="p-3">
              <SelectorCuenta cuentas={estado.cuentas} actual={cuentaId} onElegir={(id) => { setCuentaId(id); setBusquedaActiva(''); setBuscar(''); }} />
            </div>
            <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
              {!carpetas ? (
                <Loader2 className="mx-3 my-2 h-4 w-4 animate-spin text-text-secondary" />
              ) : (
                carpetas.map((f) => {
                  const Icono = ICONO_CARPETA[f.tipo] ?? Archive;
                  const activa = f.id === carpetaId && !busquedaActiva;
                  return (
                    <button
                      key={f.id}
                      onClick={() => { setCarpetaId(f.id); setBusquedaActiva(''); setBuscar(''); setAbierto(null); }}
                      className={cn('flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] transition-colors', activa ? 'nav-pill-active' : 'text-text-secondary hover:bg-white/5 hover:text-text-primary')}
                    >
                      <Icono className="h-4 w-4 shrink-0" style={activa ? { color: 'var(--accent-primary)' } : undefined} />
                      <span className="flex-1 truncate">{f.nombre}</span>
                      {f.noLeidos > 0 && <span className="rounded-full px-1.5 text-[10.5px] font-bold text-white" style={{ background: 'var(--accent-primary)' }}>{f.noLeidos}</span>}
                    </button>
                  );
                })
              )}
            </nav>
            {cuenta && esAdmin && <DesconectarCuenta cuenta={cuenta} onListo={cargarEstado} />}
          </aside>

          {/* Lista */}
          <section className={cn('flex min-h-0 flex-col border-r border-border-subtle', abierto && 'hidden lg:flex')}>
            <div className="space-y-2 border-b border-border-subtle p-3">
              <div className="lg:hidden">
                <SelectorCuenta cuentas={estado.cuentas} actual={cuentaId} onElegir={setCuentaId} />
              </div>
              <form
                onSubmit={(e) => { e.preventDefault(); setAbierto(null); setBusquedaActiva(buscar.trim()); }}
                className="relative"
              >
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar en el correo…" className="input-clean pl-9 pr-8" />
                {busquedaActiva && (
                  <button type="button" onClick={() => { setBuscar(''); setBusquedaActiva(''); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-text-secondary hover:text-text-primary" aria-label="Quitar búsqueda">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </form>
            </div>
            <div className="flex-1 overflow-y-auto">
              {errorBandeja && <p className="m-3 rounded-xl bg-red-500/10 p-3 text-xs text-red-300">{errorBandeja}</p>}
              {!correos ? (
                <div className="flex items-center gap-2 p-4 text-sm text-text-secondary"><Loader2 className="h-4 w-4 animate-spin" /> Leyendo correos…</div>
              ) : correos.length === 0 ? (
                <div className="p-6 text-center text-sm text-text-secondary">
                  <Mail className="mx-auto mb-2 h-6 w-6 opacity-60" />
                  {busquedaActiva ? 'Ningún correo coincide con la búsqueda.' : 'No hay correos en esta carpeta.'}
                </div>
              ) : (
                <ul>
                  {correos.map((c) => (
                    <li key={`${c.carpetaId}-${c.id}`}>
                      <button
                        onClick={() => void abrir(c)}
                        className={cn(
                          'flex w-full gap-3 border-b border-border-subtle/60 px-3 py-3 text-left transition-colors',
                          abierto?.id === c.id ? 'bg-white/[0.07]' : 'hover:bg-white/[0.04]',
                        )}
                      >
                        <Avatar nombre={c.de.nombre} correo={c.de.correo} size={36} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className={cn('flex-1 truncate text-[13px]', c.leido ? 'text-text-secondary' : 'font-semibold text-text-primary')}>{c.de.nombre}</span>
                            <span className="shrink-0 text-[11px] text-text-secondary">{cuando(c.fecha)}</span>
                          </span>
                          <span className={cn('block truncate text-[12.5px]', c.leido ? 'text-text-secondary' : 'font-medium text-text-primary')}>{c.asunto}</span>
                          <span className="block truncate text-[11.5px] text-text-secondary/80">{c.resumen}</span>
                          {(c.cliente || c.adjuntos) && (
                            <span className="mt-1 flex items-center gap-1.5">
                              {c.cliente && <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">Cliente · {c.cliente.nombre}</span>}
                              {c.adjuntos && <Paperclip className="h-3 w-3 text-text-secondary" />}
                            </span>
                          )}
                        </span>
                        {!c.leido && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: 'var(--accent-primary)' }} />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {hayMas && correos && correos.length > 0 && (
                <button onClick={() => void cargarCorreos(correos.length + 1)} disabled={cargandoLista} className="m-3 flex w-[calc(100%-1.5rem)] items-center justify-center gap-2 rounded-xl border border-border-subtle py-2 text-xs text-text-secondary hover:bg-white/5">
                  {cargandoLista ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ChevronDown className="h-3.5 w-3.5" />} Cargar más
                </button>
              )}
            </div>
          </section>

          {/* Lectura */}
          <section className={cn('min-h-0 flex-col', abierto ? 'flex' : 'hidden lg:flex')}>
            {!abierto ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center text-sm text-text-secondary">
                <Mail className="h-8 w-8 opacity-50" />
                Elige un correo para leerlo
              </div>
            ) : (
              <>
                <div className="border-b border-border-subtle p-4">
                  <div className="flex items-start gap-3">
                    <button onClick={() => setAbierto(null)} className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5 lg:hidden" aria-label="Volver"><X className="h-4 w-4" /></button>
                    <h2 className="min-w-0 flex-1 text-lg font-semibold leading-snug text-text-primary">{abierto.asunto}</h2>
                    <button
                      onClick={() =>
                        setBorrador({
                          para: abierto.de.correo,
                          cc: '',
                          asunto: /^re:/i.test(abierto.asunto) ? abierto.asunto : `Re: ${abierto.asunto}`,
                          mensaje: '',
                          responderA: abierto.id,
                          clienteId: abierto.cliente?.id,
                        })
                      }
                      className="btn-accent shrink-0"
                    >
                      <Reply className="h-4 w-4" /> Responder
                    </button>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <Avatar nombre={abierto.de.nombre} correo={abierto.de.correo} size={40} />
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="truncate text-sm font-semibold text-text-primary">{abierto.de.nombre} <span className="font-normal text-text-secondary">&lt;{abierto.de.correo}&gt;</span></p>
                      <p className="truncate text-text-secondary">Para: {abierto.para || cuenta?.email}{abierto.cc && ` · CC: ${abierto.cc}`}</p>
                      <p className="text-text-secondary">{abierto.fecha && new Date(abierto.fecha).toLocaleString('es-PE', { dateStyle: 'full', timeStyle: 'short' })}</p>
                    </div>
                    {abierto.cliente ? (
                      <Link href={`/clientes?cliente=${abierto.cliente.id}`} className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-[11px] font-semibold text-emerald-400 hover:bg-emerald-500/20">
                        <UserRound className="h-3.5 w-3.5" /> {abierto.cliente.nombre}
                      </Link>
                    ) : (
                      <Link
                        href={`/clientes?nuevo=1&email=${encodeURIComponent(abierto.de.correo)}&nombre=${encodeURIComponent(abierto.de.nombre)}`}
                        className="shrink-0 rounded-full border border-border-subtle px-3 py-1 text-[11px] text-text-secondary hover:bg-white/5"
                        title="Registrar a este remitente como contacto"
                      >
                        + Registrar contacto
                      </Link>
                    )}
                  </div>
                </div>
                <div className="min-h-0 flex-1 bg-white">
                  {cargandoCorreo ? (
                    <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Abriendo…</div>
                  ) : (
                    <iframe
                      title="Contenido del correo"
                      // Sin scripts ni acceso a la sesión: el HTML del correo se muestra aislado
                      sandbox="allow-popups allow-popups-to-escape-sandbox"
                      srcDoc={`<base target="_blank"><meta name="referrer" content="no-referrer"><style>body{font-family:Arial,Helvetica,sans-serif;font-size:14px;color:#1f2937;margin:16px;word-wrap:break-word}img{max-width:100%;height:auto}</style>${abierto.html || '<p style="color:#64748b">(sin contenido)</p>'}`}
                      className="h-full w-full border-0"
                    />
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {borrador && cuenta && (
        <Redactar
          cuenta={cuenta}
          inicial={borrador}
          onCerrar={() => setBorrador(null)}
          onEnviado={() => {
            setBorrador(null);
            const enEnviados = carpetas?.find((c) => c.tipo === 'Sent');
            if (enEnviados && carpetaId === enEnviados.id) void cargarCorreos(1);
          }}
        />
      )}
    </div>
  );
}

// ─── Piezas ───

function SelectorCuenta({ cuentas, actual, onElegir }: { cuentas: Cuenta[]; actual: string | null; onElegir: (id: string) => void }) {
  if (cuentas.length === 1) {
    const c = cuentas[0];
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-border-subtle px-3 py-2">
        <Avatar nombre={c.nombre} size={28} />
        <span className="min-w-0">
          <span className="block truncate text-[12.5px] font-semibold text-text-primary">{c.nombre}</span>
          <span className="block truncate text-[11px] text-text-secondary">{c.email}</span>
        </span>
      </div>
    );
  }
  return (
    <select value={actual ?? ''} onChange={(e) => onElegir(e.target.value)} className="input-clean text-[13px]">
      {cuentas.map((c) => (
        <option key={c.accountId} value={c.accountId}>
          {c.email}{c.estado === 'ERROR' ? ' (revisar)' : ''}
        </option>
      ))}
    </select>
  );
}

function Redactar({ cuenta, inicial, onCerrar, onEnviado }: { cuenta: Cuenta; inicial: Borrador; onCerrar: () => void; onEnviado: () => void }) {
  const toast = useToast();
  const [b, setB] = useState<Borrador>(inicial);
  const [enviando, setEnviando] = useState(false);
  const [verCc, setVerCc] = useState(Boolean(inicial.cc));
  const valido = /\S+@\S+\.\S+/.test(b.para) && b.asunto.trim() && b.mensaje.trim();

  const enviar = async () => {
    if (!valido) return;
    setEnviando(true);
    try {
      const { data } = await api.post<{ registradoEnCliente: boolean }>(`/api/v1/correo/cuentas/${cuenta.accountId}/enviar`, {
        para: b.para,
        ...(b.cc.trim() && { cc: b.cc }),
        asunto: b.asunto,
        mensaje: b.mensaje,
        ...(b.responderA && { responderA: b.responderA }),
        ...(b.clienteId && { clienteId: b.clienteId }),
      });
      toast(data.registradoEnCliente ? 'Correo enviado y anotado en el historial del cliente.' : 'Correo enviado.');
      onEnviado();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo enviar el correo.'), 'error');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center">
      <div className="absolute inset-0 bg-black/60" onClick={onCerrar} />
      <div className="animar-menu relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col rounded-3xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-text-primary">{b.responderA ? 'Responder' : 'Nuevo correo'}</h2>
            <p className="text-xs text-text-secondary">Se envía desde {cuenta.email}</p>
          </div>
          <button onClick={onCerrar} className="rounded-lg p-2 text-text-secondary hover:bg-white/5" aria-label="Cerrar"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-2.5 overflow-y-auto p-5">
          <div className="flex items-center gap-2">
            <input value={b.para} onChange={(e) => setB({ ...b, para: e.target.value })} placeholder="Para: cliente@empresa.com" className="input-clean" autoFocus={!b.para} />
            {!verCc && <button onClick={() => setVerCc(true)} className="shrink-0 rounded-lg px-2 py-1 text-xs text-text-secondary hover:bg-white/5">CC</button>}
          </div>
          {verCc && <input value={b.cc} onChange={(e) => setB({ ...b, cc: e.target.value })} placeholder="CC (separa con comas)" className="input-clean" />}
          <input value={b.asunto} onChange={(e) => setB({ ...b, asunto: e.target.value })} placeholder="Asunto" className="input-clean" />
          <textarea value={b.mensaje} onChange={(e) => setB({ ...b, mensaje: e.target.value })} rows={11} placeholder="Escribe tu mensaje…" className="input-clean resize-y" autoFocus={Boolean(b.para)} />
          {!b.responderA && (
            <div className="flex flex-wrap gap-1.5">
              <span className="py-1 text-[11px] text-text-secondary">Plantillas:</span>
              {PLANTILLAS.map((p) => (
                <button key={p.titulo} onClick={() => setB({ ...b, asunto: b.asunto || p.asunto, mensaje: p.mensaje })} className="rounded-full border border-border-subtle px-2.5 py-1 text-[11px] text-text-secondary hover:bg-white/5 hover:text-text-primary">
                  {p.titulo}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border-subtle px-5 py-3">
          <button onClick={onCerrar} className="rounded-full border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
          <button onClick={enviar} disabled={!valido || enviando} className="btn-accent">
            {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Enviar
          </button>
        </div>
      </div>
    </div>
  );
}

function Configurar({ estado, esAdmin, onCambio }: { estado: EstadoCorreo; esAdmin: boolean; onCambio: () => Promise<void> }) {
  const toast = useToast();
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [region, setRegion] = useState(estado.app.region || 'com');
  const [codigo, setCodigo] = useState('');
  const [ocupado, setOcupado] = useState<'app' | 'conectar' | 'codigo' | null>(null);
  const consola = useMemo(() => `https://api-console.zoho.${estado.app.region || 'com'}`, [estado.app.region]);

  const guardarApp = async () => {
    setOcupado('app');
    try {
      await api.put('/api/v1/correo/app', { clientId: clientId.trim(), clientSecret: clientSecret.trim(), region });
      setClientId('');
      setClientSecret('');
      toast('App de Zoho guardada. Ahora conecta una bandeja.');
      await onCambio();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo guardar la app de Zoho.'), 'error');
    } finally {
      setOcupado(null);
    }
  };

  const conectar = async () => {
    setOcupado('conectar');
    try {
      const { data } = await api.get<{ url: string }>('/api/v1/correo/oauth/url');
      window.location.href = data.url;
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo iniciar la conexión con Zoho.'), 'error');
      setOcupado(null);
    }
  };

  const conCodigo = async () => {
    setOcupado('codigo');
    try {
      await api.post('/api/v1/correo/codigo', { codigo: codigo.trim() });
      setCodigo('');
      toast('Bandeja conectada.');
      await onCambio();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo conectar con ese código.'), 'error');
    } finally {
      setOcupado(null);
    }
  };

  if (!esAdmin) {
    return (
      <div className="glass-card flex items-start gap-3 p-5 text-sm text-text-secondary">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        El correo todavía no está conectado. Pídele al administrador que conecte las bandejas de Zoho en esta pantalla.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="glass-card p-5">
        <Paso n={1} titulo="Crea la app en la consola de Zoho" hecho={estado.app.configurada} />
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[13px] text-text-secondary">
          <li>Entra a <a className="underline" href={consola} target="_blank" rel="noopener noreferrer">api-console.zoho.com</a> con la cuenta administradora de Hidrofluid.</li>
          <li><b className="text-text-primary">Add Client → Server-based Applications</b>. Nombre: «Sistema Hidrofluid».</li>
          <li>En <b className="text-text-primary">Authorized Redirect URIs</b> pega esta dirección:</li>
        </ol>
        <div className="mt-2 flex items-center gap-2 rounded-xl border border-border-subtle bg-white/[0.03] px-3 py-2">
          <code className="min-w-0 flex-1 truncate text-[12px] text-text-primary">{estado.redirectUri}</code>
          <button onClick={() => { void navigator.clipboard.writeText(estado.redirectUri); toast('Dirección copiada.'); }} className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5" aria-label="Copiar"><Copy className="h-3.5 w-3.5" /></button>
        </div>
        <p className="mt-3 text-[13px] text-text-secondary">4. Copia el <b className="text-text-primary">Client ID</b> y el <b className="text-text-primary">Client Secret</b> que te da Zoho:</p>
        {estado.app.configurada ? (
          <p className="mt-3 rounded-xl bg-emerald-500/10 p-3 text-xs text-emerald-300">
            App guardada ({estado.app.clientId}) · centro de datos zoho.{estado.app.region}
            {estado.app.origen === 'servidor' && ' · definida en la configuración del servidor'}
          </p>
        ) : null}
        {estado.app.origen !== 'servidor' && (
          <div className="mt-3 space-y-2">
            <input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="Client ID (1000.XXXX…)" className="input-clean" autoComplete="off" />
            <input type="password" value={clientSecret} onChange={(e) => setClientSecret(e.target.value)} placeholder="Client Secret" className="input-clean" autoComplete="off" />
            <div className="flex gap-2">
              <select value={region} onChange={(e) => setRegion(e.target.value)} className="input-clean w-40">
                <option value="com">zoho.com (EE. UU.)</option>
                <option value="eu">zoho.eu</option>
                <option value="in">zoho.in</option>
                <option value="com.au">zoho.com.au</option>
                <option value="jp">zoho.jp</option>
              </select>
              <button onClick={guardarApp} disabled={ocupado !== null || clientId.trim().length < 10 || clientSecret.trim().length < 10} className="btn-accent flex-1 justify-center">
                {ocupado === 'app' ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />} {estado.app.configurada ? 'Reemplazar app' : 'Guardar app'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="glass-card p-5">
        <Paso n={2} titulo="Conecta cada bandeja" hecho={false} />
        <p className="mt-3 text-[13px] text-text-secondary">
          Inicia sesión en Zoho con la bandeja que quieres ver aquí (por ejemplo <b className="text-text-primary">cotizaciones@</b> o <b className="text-text-primary">ventas@hidrofluidservice.com</b>) y acepta el permiso. Repite con cada bandeja.
        </p>
        <button onClick={conectar} disabled={!estado.app.configurada || ocupado !== null} className="btn-accent mt-4 w-full justify-center">
          {ocupado === 'conectar' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Conectar con Zoho
        </button>
        <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.14em] text-text-secondary"><span className="h-px flex-1 bg-border-subtle" />o con un código<span className="h-px flex-1 bg-border-subtle" /></div>
        <p className="text-[13px] text-text-secondary">
          Si usas una app <b className="text-text-primary">Self Client</b>: en la consola, pestaña <b className="text-text-primary">Generate Code</b>, pega los permisos <code className="break-all text-text-primary">{estado.scopes}</code>, elige 10 minutos y pega el código aquí.
        </p>
        <div className="mt-3 flex gap-2">
          <input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="1000.xxxxxxxx.xxxxxxxx" className="input-clean" autoComplete="off" />
          <button onClick={conCodigo} disabled={!estado.app.configurada || codigo.trim().length < 20 || ocupado !== null} className="btn-accent shrink-0">
            {ocupado === 'codigo' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Conectar'}
          </button>
        </div>
        <p className="mt-4 text-[11px] text-text-secondary">Los permisos se guardan cifrados en el servidor. Puedes quitarlos cuando quieras desde aquí o en accounts.zoho.com → Sesiones → Aplicaciones conectadas.</p>
      </div>
    </div>
  );
}

function Paso({ n, titulo, hecho }: { n: number; titulo: string; hecho: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={cn('flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold', hecho ? 'bg-emerald-500/15 text-emerald-400' : 'text-white')} style={hecho ? undefined : { backgroundImage: 'var(--accent-gradient)' }}>
        {hecho ? '✓' : n}
      </span>
      <h3 className="text-sm font-semibold text-text-primary">{titulo}</h3>
    </div>
  );
}

function DesconectarCuenta({ cuenta, onListo }: { cuenta: Cuenta; onListo: () => Promise<void> }) {
  const toast = useToast();
  return (
    <div className="border-t border-border-subtle p-3 text-[11px] text-text-secondary">
      {cuenta.estado === 'ERROR' && <p className="mb-2 rounded-lg bg-red-500/10 p-2 text-red-300">{cuenta.error ?? 'Revisa la conexión'}</p>}
      <button
        onClick={async () => {
          if (!window.confirm(`¿Desconectar ${cuenta.email} del sistema? Los correos siguen en Zoho.`)) return;
          try {
            await api.delete(`/api/v1/correo/cuentas/${cuenta.accountId}`);
            toast('Bandeja desconectada.');
            await onListo();
          } catch (e) {
            toast(mensajeDeError(e, 'No se pudo desconectar.'), 'error');
          }
        }}
        className="flex items-center gap-1.5 hover:text-text-primary"
      >
        <Unplug className="h-3.5 w-3.5" /> Desconectar esta bandeja
      </button>
    </div>
  );
}
