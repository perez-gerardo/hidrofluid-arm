'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import {
  AlertTriangle,
  CircleDollarSign,
  Download,
  ExternalLink,
  ImagePlus,
  KeyRound,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import api from '@/lib/api';
import { cn, mensajeDeError } from '@/lib/utils';
import { PageHeader, Panel, useToast } from '@/components/arm/ui';
import EditorPromocion from './EditorPromocion';

interface Plantilla { id: string; nombre: string; necesitaEquipo: boolean }
interface Estado {
  conectado: boolean;
  origen: 'servidor' | 'sistema' | null;
  keyId: string | null;
  modelo: string;
  consolaUrl: string;
  saldo: { recargadoUsd: number; gastadoUsd: number; disponibleUsd: number };
  imagenesEsteMes: number;
  recargas: { id: string; montoUsd: number; nota: string | null; createdAt: string; usuario: { nombre: string } }[];
  plantillas: Plantilla[];
}
interface Imagen {
  id: string;
  prompt: string;
  plantilla: string | null;
  idea: string | null;
  formato: string;
  estado: 'en_cola' | 'generando' | 'lista' | 'fallida';
  guardada: boolean;
  urlProveedor: string | null;
  expiraAt: string | null;
  costoUsd: number | null;
  error: string | null;
  createdAt: string;
  autor: string;
}
interface Producto { slug: string; nombre: string; categoria: string; imagen: string | null }

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
const FORMATOS = [
  { id: '1:1', nombre: 'Post', detalle: 'Facebook e Instagram' },
  { id: '4:5', nombre: 'Vertical', detalle: 'Feed de Instagram' },
  { id: '9:16', nombre: 'Historia', detalle: 'Stories y reels' },
  { id: '16:9', nombre: 'Banner', detalle: 'Web y portada' },
];
const ASPECTO: Record<string, string> = { '1:1': 'aspect-square', '4:5': 'aspect-[4/5]', '9:16': 'aspect-[9/16]', '16:9': 'aspect-video' };
const usd = (n: number) => `US$ ${n.toFixed(n < 1 ? 3 : 2)}`;
const urlImagen = (i: Imagen) => (i.guardada ? `${API}/api/v1/imagenes/${i.id}/archivo` : i.urlProveedor ?? '');

/** Estudio de imágenes: genera imágenes con Higgsfield, lleva el saldo y arma promociones listas para publicar */
export default function EstudioImagenesView() {
  const toast = useToast();
  const { data: session } = useSession();
  const esAdmin = (session?.user as { rol?: string } | undefined)?.rol === 'ADMIN';

  const [estado, setEstado] = useState<Estado | null>(null);
  const [imagenes, setImagenes] = useState<Imagen[] | null>(null);
  const [plantilla, setPlantilla] = useState('producto-taller');
  const [formato, setFormato] = useState('1:1');
  const [equipo, setEquipo] = useState('');
  const [idea, setIdea] = useState('');
  const [costo, setCosto] = useState<number | null>(null);
  const [generando, setGenerando] = useState(false);
  const [editor, setEditor] = useState<Imagen | null>(null);
  const [verRecarga, setVerRecarga] = useState(false);
  const [catalogo, setCatalogo] = useState<Producto[]>([]);

  const cargar = useCallback(async () => {
    try {
      const [e, l] = await Promise.all([api.get<Estado>('/api/v1/imagenes/estado'), api.get<Imagen[]>('/api/v1/imagenes')]);
      setEstado(e.data);
      setImagenes(l.data);
    } catch (err) {
      toast(mensajeDeError(err, 'No se pudo cargar el estudio de imágenes.'), 'error');
      setImagenes([]);
    }
  }, [toast]);

  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => {
    api.get<{ productos: Producto[] }>('/api/v1/web/productos').then(({ data }) => setCatalogo(data.productos)).catch(() => setCatalogo([]));
  }, []);

  // Costo estimado del formato elegido (Higgsfield lo calcula sin cobrar)
  useEffect(() => {
    if (!estado?.conectado) return;
    setCosto(null);
    api.post<{ usd: number }>('/api/v1/imagenes/estimar', { formato }).then(({ data }) => setCosto(data.usd)).catch(() => setCosto(null));
  }, [formato, estado?.conectado]);

  // Las imágenes en proceso se consultan cada 4 segundos hasta que terminan
  const pendientes = useMemo(() => (imagenes ?? []).filter((i) => i.estado === 'en_cola' || i.estado === 'generando'), [imagenes]);
  useEffect(() => {
    if (!pendientes.length) return;
    const t = setTimeout(async () => {
      const nuevas = await Promise.all(pendientes.map((i) => api.get<Imagen>(`/api/v1/imagenes/${i.id}`).then((r) => r.data).catch(() => i)));
      setImagenes((lista) => lista?.map((i) => nuevas.find((n) => n.id === i.id) ?? i) ?? null);
      if (nuevas.some((n) => n.estado === 'lista' || n.estado === 'fallida')) {
        api.get<Estado>('/api/v1/imagenes/estado').then(({ data }) => setEstado(data)).catch(() => undefined);
      }
    }, 4000);
    return () => clearTimeout(t);
  }, [pendientes]);

  const plantillaActual = estado?.plantillas.find((p) => p.id === plantilla);
  const sugerencias = useMemo(() => {
    const q = equipo.trim().toLowerCase();
    if (q.length < 2) return [];
    return catalogo.filter((p) => p.nombre.toLowerCase().includes(q)).slice(0, 6);
  }, [equipo, catalogo]);

  const generar = async () => {
    setGenerando(true);
    try {
      const { data } = await api.post<Imagen>('/api/v1/imagenes', { plantilla, formato, ...(equipo.trim() && { equipo: equipo.trim() }), ...(idea.trim() && { idea: idea.trim() }) });
      setImagenes((l) => [data, ...(l ?? [])]);
      toast('Imagen en camino: suele tardar menos de un minuto.');
    } catch (err) {
      toast(mensajeDeError(err, 'No se pudo generar la imagen.'), 'error');
    } finally {
      setGenerando(false);
    }
  };

  const borrar = async (i: Imagen) => {
    if (!window.confirm('¿Borrar esta imagen del estudio?')) return;
    try {
      await api.delete(`/api/v1/imagenes/${i.id}`);
      setImagenes((l) => l?.filter((x) => x.id !== i.id) ?? null);
    } catch (err) {
      toast(mensajeDeError(err, 'No se pudo borrar.'), 'error');
    }
  };

  const saldo = estado?.saldo;
  const alcanza = saldo && costo ? Math.max(0, Math.floor(saldo.disponibleUsd / costo)) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Marketing · Estudio de imágenes"
        titulo="Estudio de imágenes"
        descripcion="Crea imágenes con IA para tus promociones, ponles el titular, el «COTIZA» y tu WhatsApp, y publícalas en Facebook o descárgalas."
        acciones={
          estado?.conectado ? (
            <a href={estado.consolaUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-full border border-border-subtle px-4 py-2 text-sm text-text-primary hover:bg-white/5">
              <ExternalLink className="h-4 w-4" /> Consola de Higgsfield
            </a>
          ) : undefined
        }
      />

      {!estado ? (
        <div className="flex items-center gap-2 py-10 text-sm text-text-secondary"><Loader2 className="h-4 w-4 animate-spin" /> Cargando…</div>
      ) : !estado.conectado ? (
        <Conectar esAdmin={esAdmin} consolaUrl={estado.consolaUrl} onConectado={cargar} />
      ) : (
        <>
          {/* Saldo */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <TarjetaSaldo
              titulo="Saldo estimado"
              valor={saldo ? usd(saldo.disponibleUsd) : '—'}
              detalle={saldo && saldo.recargadoUsd === 0 ? 'Registra tu primera recarga' : alcanza != null ? `≈ ${alcanza} imágenes más` : 'según lo registrado'}
              alerta={Boolean(saldo && saldo.recargadoUsd > 0 && costo && saldo.disponibleUsd < costo * 3)}
            />
            <TarjetaSaldo titulo="Costo por imagen" valor={costo != null ? usd(costo) : '…'} detalle={`formato ${formato}, 2K`} />
            <TarjetaSaldo titulo="Gastado" valor={saldo ? usd(saldo.gastadoUsd) : '—'} detalle={`${estado.imagenesEsteMes} imágenes este mes`} />
            <div className="glass-card flex flex-col justify-between gap-3 p-5">
              <p className="text-[13px] font-medium text-text-secondary">Recargar saldo</p>
              <div className="flex flex-col gap-2">
                <a href={`${estado.consolaUrl}`} target="_blank" rel="noopener noreferrer" className="btn-accent justify-center">
                  <CircleDollarSign className="h-4 w-4" /> Recargar en Higgsfield
                </a>
                {esAdmin && (
                  <button onClick={() => setVerRecarga(true)} className="rounded-full border border-border-subtle px-3 py-1.5 text-xs text-text-primary hover:bg-white/5">
                    Registrar recarga hecha
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
            {/* Generador */}
            <Panel titulo="Nueva imagen">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">Qué quieres</p>
              <div className="mb-4 grid grid-cols-2 gap-2">
                {estado.plantillas.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPlantilla(p.id)}
                    className={cn('rounded-xl border px-3 py-2 text-left text-[12.5px] transition-colors', plantilla === p.id ? 'nav-pill-active border-transparent' : 'border-border-subtle text-text-secondary hover:bg-white/5 hover:text-text-primary')}
                  >
                    {p.nombre}
                  </button>
                ))}
              </div>

              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">Formato</p>
              <div className="mb-4 grid grid-cols-4 gap-2">
                {FORMATOS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFormato(f.id)}
                    title={f.detalle}
                    className={cn('flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] transition-colors', formato === f.id ? 'nav-pill-active border-transparent' : 'border-border-subtle text-text-secondary hover:bg-white/5')}
                  >
                    <span className={cn('block w-5 rounded-[3px] border-2 border-current', ASPECTO[f.id])} />
                    {f.nombre}
                  </button>
                ))}
              </div>

              {plantillaActual?.necesitaEquipo && (
                <div className="relative mb-3">
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">Equipo</p>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                    <input value={equipo} onChange={(e) => setEquipo(e.target.value.slice(0, 120))} placeholder="Gata hidráulica, prensa de 20 t…" className="input-clean pl-9" />
                  </div>
                  {sugerencias.length > 0 && (
                    <div className="menu-panel absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl p-1">
                      {sugerencias.map((p) => (
                        <button key={p.slug} onClick={() => setEquipo(p.nombre)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12.5px] text-text-primary hover:bg-white/5">
                          {p.imagen && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.imagen} alt="" className="h-7 w-7 rounded bg-white object-contain" />
                          )}
                          <span className="truncate">{p.nombre}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">{plantilla === 'libre' ? 'Describe la imagen' : 'Detalles (opcional)'}</p>
              <textarea
                value={idea}
                onChange={(e) => setIdea(e.target.value.slice(0, 600))}
                rows={3}
                placeholder={plantilla === 'libre' ? 'Ej.: prensa hidráulica roja en un taller moderno, luz de tarde' : 'Ej.: color rojo, luz cálida, piso brillante'}
                className="input-clean resize-none"
              />
              <p className="mt-2 text-[11px] text-text-secondary">El sistema pide la imagen sin textos ni logos: los pones tú después con «Crear promoción».</p>

              <button onClick={generar} disabled={generando} className="btn-accent mt-4 w-full justify-center">
                {generando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                Generar imagen{costo != null ? ` · ${usd(costo)}` : ''}
              </button>
            </Panel>

            {/* Galería */}
            <Panel titulo={`Galería · ${imagenes?.length ?? 0}`} extra={<button onClick={() => void cargar()} className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5" aria-label="Actualizar"><RefreshCw className="h-4 w-4" /></button>}>
              {!imagenes ? (
                <Loader2 className="h-5 w-5 animate-spin text-text-secondary" />
              ) : imagenes.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-text-secondary">
                  <ImagePlus className="h-8 w-8 opacity-60" />
                  Aún no hay imágenes. Elige una plantilla y genera la primera.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
                  {imagenes.map((i) => (
                    <div key={i.id} className="group overflow-hidden rounded-2xl border border-border-subtle bg-white/[0.03]">
                      <div className={cn('relative flex items-center justify-center overflow-hidden bg-black/30', ASPECTO[i.formato] ?? 'aspect-square')}>
                        {i.estado === 'lista' ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={urlImagen(i)} alt={i.idea ?? 'Imagen generada'} loading="lazy" className="h-full w-full object-cover" />
                        ) : i.estado === 'fallida' ? (
                          <div className="flex flex-col items-center gap-1 p-3 text-center text-[11px] text-red-300"><AlertTriangle className="h-5 w-5" />{i.error ?? 'Falló'}</div>
                        ) : (
                          <div className="flex flex-col items-center gap-2 text-[11px] text-text-secondary"><Loader2 className="h-5 w-5 animate-spin" />{i.estado === 'en_cola' ? 'En cola…' : 'Generando…'}</div>
                        )}
                        <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] text-white">{i.formato}</span>
                      </div>
                      <div className="space-y-2 p-2.5">
                        <p className="line-clamp-2 text-[11.5px] text-text-secondary" title={i.prompt}>{i.idea ?? i.prompt}</p>
                        <div className="flex items-center justify-between text-[10.5px] text-text-secondary">
                          <span>{i.autor} · {new Date(i.createdAt).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })}</span>
                          {i.costoUsd != null && i.estado !== 'fallida' && <span>{usd(i.costoUsd)}</span>}
                        </div>
                        {i.estado === 'lista' && (
                          <div className="flex gap-1">
                            <button onClick={() => setEditor(i)} className="flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11.5px] font-semibold text-white" style={{ backgroundImage: 'var(--accent-gradient)' }}>
                              <Megaphone className="h-3.5 w-3.5" /> Promoción
                            </button>
                            <a href={urlImagen(i)} target="_blank" rel="noopener noreferrer" download className="rounded-lg border border-border-subtle p-1.5 text-text-secondary hover:bg-white/5" title="Abrir o descargar"><Download className="h-3.5 w-3.5" /></a>
                            <button onClick={() => void borrar(i)} className="rounded-lg border border-border-subtle p-1.5 text-text-secondary hover:bg-red-500/10 hover:text-red-400" title="Borrar"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                        )}
                        {i.estado === 'fallida' && (
                          <button onClick={() => void borrar(i)} className="w-full rounded-lg border border-border-subtle px-2 py-1 text-[11px] text-text-secondary hover:bg-white/5">Quitar</button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {estado.recargas.length > 0 && (
            <Panel titulo="Recargas registradas">
              <ul className="divide-y divide-border-subtle text-sm">
                {estado.recargas.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-text-primary">{usd(Number(r.montoUsd))}{r.nota ? ` · ${r.nota}` : ''}</span>
                    <span className="text-xs text-text-secondary">{r.usuario.nombre} · {new Date(r.createdAt).toLocaleDateString('es-PE')}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}

      {editor && <EditorPromocion imagenUrl={urlImagen(editor)} formato={editor.formato} onCerrar={() => setEditor(null)} />}
      {verRecarga && <RegistrarRecarga onCerrar={() => setVerRecarga(false)} onListo={(e) => { setEstado(e); setVerRecarga(false); }} />}
    </div>
  );
}

function TarjetaSaldo({ titulo, valor, detalle, alerta }: { titulo: string; valor: string; detalle: string; alerta?: boolean }) {
  return (
    <div className={cn('glass-card p-5', alerta && 'border-amber-500/40')}>
      <p className="text-[13px] font-medium text-text-secondary">{titulo}</p>
      <p className={cn('mt-3 text-[26px] font-semibold tabular-nums', alerta ? 'text-amber-400' : 'text-text-primary')}>{valor}</p>
      <p className="mt-1 text-xs text-text-secondary">{detalle}</p>
    </div>
  );
}

function RegistrarRecarga({ onCerrar, onListo }: { onCerrar: () => void; onListo: (e: Estado) => void }) {
  const toast = useToast();
  const [monto, setMonto] = useState('5');
  const [nota, setNota] = useState('');
  const [guardando, setGuardando] = useState(false);
  const guardar = async () => {
    setGuardando(true);
    try {
      const { data } = await api.post<Estado>('/api/v1/imagenes/recargas', { montoUsd: Number(monto), ...(nota.trim() && { nota: nota.trim() }) });
      toast('Recarga registrada.');
      onListo(data);
    } catch (err) {
      toast(mensajeDeError(err, 'No se pudo registrar la recarga.'), 'error');
    } finally {
      setGuardando(false);
    }
  };
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center">
      <div className="absolute inset-0 bg-black/60" onClick={onCerrar} />
      <div className="animar-menu relative z-10 w-full max-w-sm rounded-3xl border border-border-subtle bg-bg-sidebar p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-text-primary">Registrar recarga</h2>
          <button onClick={onCerrar} className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5" aria-label="Cerrar"><X className="h-4 w-4" /></button>
        </div>
        <p className="mb-3 text-xs text-text-secondary">Higgsfield no informa el saldo por API. Anota aquí lo que recargaste en su consola y el sistema descuenta el costo de cada imagen.</p>
        <div className="mb-2 flex gap-1.5">
          {[5, 10, 20, 50].map((m) => (
            <button key={m} onClick={() => setMonto(String(m))} className={cn('flex-1 rounded-xl border py-1.5 text-sm', monto === String(m) ? 'nav-pill-active border-transparent' : 'border-border-subtle text-text-secondary hover:bg-white/5')}>${m}</button>
          ))}
        </div>
        <input type="number" min={1} value={monto} onChange={(e) => setMonto(e.target.value)} className="input-clean mb-2" />
        <input value={nota} onChange={(e) => setNota(e.target.value.slice(0, 120))} placeholder="Nota (opcional): tarjeta de la empresa…" className="input-clean" />
        <button onClick={guardar} disabled={guardando || !(Number(monto) >= 1)} className="btn-accent mt-4 w-full justify-center">
          {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Registrar
        </button>
      </div>
    </div>
  );
}

function Conectar({ esAdmin, consolaUrl, onConectado }: { esAdmin: boolean; consolaUrl: string; onConectado: () => Promise<void> }) {
  const toast = useToast();
  const [keyId, setKeyId] = useState('');
  const [keySecret, setKeySecret] = useState('');
  const [guardando, setGuardando] = useState(false);
  const conectar = async () => {
    setGuardando(true);
    try {
      await api.post('/api/v1/imagenes/conexion', { keyId: keyId.trim(), keySecret: keySecret.trim() });
      toast('Higgsfield conectado.');
      await onConectado();
    } catch (err) {
      toast(mensajeDeError(err, 'No se pudo conectar Higgsfield.'), 'error');
    } finally {
      setGuardando(false);
    }
  };
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="glass-card p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundImage: 'var(--accent-gradient)' }}><Sparkles className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-text-primary">Conecta Higgsfield para generar imágenes</h3>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[13px] text-text-secondary">
              <li>Entra a <a className="underline" href={consolaUrl} target="_blank" rel="noopener noreferrer">console.higgsfield.ai</a> con la cuenta de la empresa.</li>
              <li>En <b className="text-text-primary">Billing</b> agrega un método de pago y recarga saldo (mínimo US$ 5). El saldo de la API es aparte de los créditos del plan.</li>
              <li>En <b className="text-text-primary">API keys</b> crea una clave y copia el <b className="text-text-primary">ID</b> y el <b className="text-text-primary">secreto</b>.</li>
              <li>Pégalos aquí. Se guardan cifrados; el sistema los prueba sin generar nada ni cobrar.</li>
            </ol>
            <p className="mt-3 text-[12px] text-text-secondary">Cada imagen cuesta unos centavos de dólar (el sistema muestra el costo antes de generar). Las imágenes fallidas o rechazadas no se cobran.</p>
          </div>
        </div>
      </div>
      <div className="glass-card p-5">
        {esAdmin ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-text-primary">Clave de API</p>
            <input value={keyId} onChange={(e) => setKeyId(e.target.value)} placeholder="ID de la clave" className="input-clean" autoComplete="off" />
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
              <input type="password" value={keySecret} onChange={(e) => setKeySecret(e.target.value)} placeholder="Secreto" className="input-clean pl-9" autoComplete="off" />
            </div>
            <button onClick={conectar} disabled={guardando || keyId.trim().length < 8 || keySecret.trim().length < 8} className="btn-accent w-full justify-center">
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} Conectar
            </button>
          </div>
        ) : (
          <p className="text-sm text-text-secondary">Pídele al administrador que conecte Higgsfield en esta pantalla.</p>
        )}
      </div>
    </div>
  );
}
