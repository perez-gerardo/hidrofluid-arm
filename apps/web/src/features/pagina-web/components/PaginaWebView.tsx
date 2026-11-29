'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CircleDashed,
  ExternalLink,
  GitCommitHorizontal,
  Github,
  Globe,
  Inbox,
  KeyRound,
  Loader2,
  Megaphone,
  Plus,
  RotateCcw,
  Search,
  Send,
  Star,
  Unplug,
  X,
  XCircle,
} from 'lucide-react';
import api from '@/lib/api';
import { cn, mensajeDeError } from '@/lib/utils';
import { PageHeader, Panel, useToast } from '@/components/arm/ui';

interface Vitrina {
  destacados: string[];
  aviso: { activo: boolean; texto: string; enlace: string };
  actualizado: string | null;
  actualizadoPor: string | null;
}
interface Estado {
  conexion: { conectado: boolean; origen: 'servidor' | 'sistema' | null; usuario: string | null; repo: string; rama: string; sitio: string; error: string | null };
  vitrina: Vitrina;
  sha: string | null;
  ultimoCommit: { sha: string; mensaje: string; autor: string; fecha: string; url: string } | null;
}
interface Producto { slug: string; nombre: string; categoria: string; imagen: string | null; detalle: string }
interface Paso { nombre: string; estado: 'en_cola' | 'en_progreso' | 'exito' | 'fallo' | 'omitido'; url: string | null }
interface Despliegue { sha: string; estado: 'esperando' | 'en_progreso' | 'exito' | 'fallo'; pasos: Paso[]; sitio: string }
interface Cambios {
  registros: { id: string; sha: string; mensaje: string; createdAt: string; usuario: { nombre: string; apellido: string } }[];
  commits: { sha: string; mensaje: string; autor: string; fecha: string; url: string }[];
  repo: string;
}
interface Solicitud { id: string; nombre: string; telefono: string | null; email: string | null; etapa: string; notas: string | null; createdAt: string }

const MAX_DESTACADOS = 24;

/** Formulario de GitHub con el token fine-grained prellenado (plantilla oficial por URL) */
const urlToken = (repo: string) =>
  `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
    name: 'Sistema ARM Hidrofluid',
    description: 'Publicar destacados y avisos de la web desde el sistema ARM',
    target_name: repo.split('/')[0],
    expires_in: '366',
    contents: 'write',
    checks: 'read',
    statuses: 'read',
  })}`;
const MAX_AVISO = 160;
const fecha = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });
const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Pantalla «Página web»: destacados y aviso de la landing → commit en GitHub → Cloudflare publica */
export default function PaginaWebView() {
  const toast = useToast();
  const { data: session } = useSession();
  const esAdmin = (session?.user as { rol?: string } | undefined)?.rol === 'ADMIN';

  const [estado, setEstado] = useState<Estado | null>(null);
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [errorCatalogo, setErrorCatalogo] = useState('');
  const [cambios, setCambios] = useState<Cambios | null>(null);
  const [solicitudes, setSolicitudes] = useState<Solicitud[] | null>(null);

  // Borrador local (lo que se publicará)
  const [destacados, setDestacados] = useState<string[]>([]);
  const [aviso, setAviso] = useState<Vitrina['aviso']>({ activo: false, texto: '', enlace: '' });
  const [nota, setNota] = useState('');
  const [publicando, setPublicando] = useState(false);
  const [despliegue, setDespliegue] = useState<Despliegue | null>(null);

  const [buscar, setBuscar] = useState('');
  const [categoria, setCategoria] = useState<string | null>(null);

  const cargarEstado = useCallback(async () => {
    try {
      const { data } = await api.get<Estado>('/api/v1/web/estado');
      setEstado(data);
      setDestacados(data.vitrina.destacados);
      setAviso(data.vitrina.aviso);
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo leer el estado de la web.'), 'error');
    }
  }, [toast]);

  const cargarCambios = useCallback(async () => {
    api.get<Cambios>('/api/v1/web/cambios').then(({ data }) => setCambios(data)).catch(() => setCambios({ registros: [], commits: [], repo: '' }));
  }, []);

  useEffect(() => {
    void cargarEstado();
    void cargarCambios();
    api
      .get<{ productos: Producto[] }>('/api/v1/web/productos')
      .then(({ data }) => setProductos(data.productos))
      .catch((e) => {
        setProductos([]);
        setErrorCatalogo(mensajeDeError(e, 'No se pudo leer el catálogo de la web.'));
      });
    api.get<Solicitud[]>('/api/v1/web/solicitudes').then(({ data }) => setSolicitudes(data)).catch(() => setSolicitudes([]));
  }, [cargarEstado, cargarCambios]);

  // Avance del despliegue: se consulta cada 6 s hasta que termine (máximo ~6 minutos)
  const intentos = useRef(0);
  useEffect(() => {
    if (!despliegue || despliegue.estado === 'exito' || despliegue.estado === 'fallo') return;
    if (intentos.current > 60) return;
    const t = setTimeout(async () => {
      intentos.current += 1;
      try {
        const { data } = await api.get<Despliegue>(`/api/v1/web/despliegue/${despliegue.sha}`);
        setDespliegue(data);
        if (data.estado === 'exito') toast('La web ya está actualizada.');
        if (data.estado === 'fallo') toast('El despliegue falló: revisa el detalle en GitHub.', 'error');
      } catch {
        /* se reintenta en el siguiente ciclo */
      }
    }, 6000);
    return () => clearTimeout(t);
  }, [despliegue, toast]);

  const porSlug = useMemo(() => new Map((productos ?? []).map((p) => [p.slug, p])), [productos]);
  const categorias = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of productos ?? []) m.set(p.categoria, (m.get(p.categoria) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [productos]);
  const filtrados = useMemo(() => {
    const q = normalizar(buscar.trim());
    return (productos ?? [])
      .filter((p) => (!categoria || p.categoria === categoria) && (!q || normalizar(`${p.nombre} ${p.categoria} ${p.detalle}`).includes(q)))
      .slice(0, 60);
  }, [productos, buscar, categoria]);

  const publicado = estado?.vitrina;
  const hayCambios = Boolean(
    publicado && (publicado.destacados.join('|') !== destacados.join('|') || JSON.stringify(publicado.aviso) !== JSON.stringify(aviso)),
  );
  const conectado = Boolean(estado?.conexion.conectado);

  const alternar = (slug: string) =>
    setDestacados((d) => (d.includes(slug) ? d.filter((s) => s !== slug) : d.length >= MAX_DESTACADOS ? d : [...d, slug]));
  const mover = (i: number, dir: -1 | 1) =>
    setDestacados((d) => {
      const j = i + dir;
      if (j < 0 || j >= d.length) return d;
      const copia = [...d];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });

  const deshacer = () => {
    if (!publicado) return;
    setDestacados(publicado.destacados);
    setAviso(publicado.aviso);
  };

  const publicar = async () => {
    if (!hayCambios) return;
    if (!window.confirm('Los cambios se publicarán en hidrofluidservice.com en uno o dos minutos. ¿Continuar?')) return;
    setPublicando(true);
    try {
      const { data } = await api.put<{ sha: string; url: string; resumen: string[] }>('/api/v1/web/vitrina', {
        destacados,
        aviso: { activo: aviso.activo, texto: aviso.texto.trim(), enlace: aviso.enlace.trim() },
        ...(nota.trim() && { nota: nota.trim() }),
      });
      toast(`Cambio enviado: ${data.resumen.join(' · ')}`);
      setNota('');
      intentos.current = 0;
      setDespliegue({ sha: data.sha, estado: 'esperando', pasos: [], sitio: estado?.conexion.sitio ?? '' });
      await Promise.all([cargarEstado(), cargarCambios()]);
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo publicar el cambio.'), 'error');
    } finally {
      setPublicando(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        seccion="Marketing · Página web"
        titulo="Página web"
        descripcion="Elige los equipos que salen destacados en la portada y publica avisos. Cada cambio queda registrado en GitHub y Cloudflare lo publica en uno o dos minutos."
        acciones={
          <>
            {estado && (
              <a href={estado.conexion.sitio} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-full border border-border-subtle px-4 py-2 text-sm text-text-primary hover:bg-white/5">
                <Globe className="h-4 w-4" /> Ver la web
              </a>
            )}
            {hayCambios && (
              <button onClick={deshacer} className="flex items-center gap-2 rounded-full border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">
                <RotateCcw className="h-4 w-4" /> Deshacer
              </button>
            )}
            <button onClick={publicar} disabled={!hayCambios || !conectado || publicando} className="btn-accent" title={!conectado ? 'Conecta GitHub para publicar' : undefined}>
              {publicando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Publicar cambios
            </button>
          </>
        }
      />

      {estado && !conectado && <Conexion estado={estado} esAdmin={esAdmin} onConectado={cargarEstado} />}

      {despliegue && <EstadoDespliegue despliegue={despliegue} onCerrar={() => setDespliegue(null)} />}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          {/* Destacados elegidos */}
          <Panel
            titulo={`Destacados de la portada · ${destacados.length}/${MAX_DESTACADOS}`}
            extra={hayCambios ? <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-400">Cambios sin publicar</span> : undefined}
          >
            {destacados.length === 0 ? (
              <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border-subtle p-4 text-sm text-text-secondary">
                <Star className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent-secondary)' }} />
                <p>La portada usa la selección automática (equipos con foto de cada categoría). Agrega equipos del catálogo de abajo para elegir tú cuáles se muestran y en qué orden.</p>
              </div>
            ) : (
              <ol className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
                {destacados.map((slug, i) => {
                  const p = porSlug.get(slug);
                  return (
                    <li key={slug} className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-white/[0.03] p-2 pr-1.5">
                      <span className="w-5 text-center text-xs font-semibold tabular-nums text-text-secondary">{i + 1}</span>
                      <Miniatura src={p?.imagen ?? null} alt={p?.nombre ?? slug} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-text-primary">{p?.nombre ?? slug}</p>
                        <p className="truncate text-[11px] text-text-secondary">{p?.categoria ?? (productos ? 'Ya no está en la web' : 'Cargando…')}</p>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <BotonMini titulo="Subir" onClick={() => mover(i, -1)} disabled={i === 0}><ArrowUp className="h-3.5 w-3.5" /></BotonMini>
                        <BotonMini titulo="Bajar" onClick={() => mover(i, 1)} disabled={i === destacados.length - 1}><ArrowDown className="h-3.5 w-3.5" /></BotonMini>
                        <BotonMini titulo="Quitar" onClick={() => alternar(slug)}><X className="h-3.5 w-3.5" /></BotonMini>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>

          {/* Catálogo */}
          <Panel titulo={`Catálogo de la web · ${productos?.length ?? '…'} equipos`}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar gata, prensa, 20 ton…" className="input-clean pl-9" />
              </div>
            </div>
            <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
              <Chip activo={!categoria} onClick={() => setCategoria(null)}>Todas</Chip>
              {categorias.map(([c, n]) => (
                <Chip key={c} activo={categoria === c} onClick={() => setCategoria(categoria === c ? null : c)}>
                  {c} <span className="opacity-60">{n}</span>
                </Chip>
              ))}
            </div>
            {errorCatalogo && <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{errorCatalogo}</p>}
            {!productos ? (
              <div className="flex items-center gap-2 py-10 text-sm text-text-secondary"><Loader2 className="h-4 w-4 animate-spin" /> Leyendo el catálogo de la web…</div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                {filtrados.map((p) => {
                  const elegido = destacados.includes(p.slug);
                  return (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => alternar(p.slug)}
                      className={cn(
                        'group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all',
                        elegido ? 'border-transparent ring-2' : 'border-border-subtle hover:-translate-y-0.5 hover:border-white/20',
                      )}
                      style={elegido ? ({ '--tw-ring-color': 'var(--accent-primary)' } as React.CSSProperties) : undefined}
                    >
                      <span className="flex aspect-square items-center justify-center bg-white p-3">
                        {p.imagen ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.imagen} alt="" loading="lazy" className="h-full w-full object-contain" />
                        ) : (
                          <Globe className="h-8 w-8 text-slate-300" />
                        )}
                      </span>
                      <span className="flex-1 p-2.5">
                        <span className="line-clamp-2 block text-[12.5px] font-semibold leading-snug text-text-primary">{p.nombre}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-text-secondary">{p.categoria}</span>
                      </span>
                      <span
                        className={cn(
                          'absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full text-white shadow-lg transition-all',
                          elegido ? 'scale-100' : 'scale-90 bg-slate-900/60 opacity-0 group-hover:opacity-100',
                        )}
                        style={elegido ? { backgroundImage: 'var(--accent-gradient)' } : undefined}
                      >
                        {elegido ? <CheckCircle2 className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      </span>
                    </button>
                  );
                })}
                {filtrados.length === 0 && <p className="col-span-full py-6 text-center text-sm text-text-secondary">No hay equipos con ese filtro.</p>}
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          {/* Aviso */}
          <Panel titulo="Aviso en la parte superior">
            <label className="mb-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border-subtle p-3">
              <span>
                <span className="block text-sm font-semibold text-text-primary">Mostrar aviso</span>
                <span className="block text-xs text-text-secondary">Promociones, feriados o cambios de horario</span>
              </span>
              <input type="checkbox" checked={aviso.activo} onChange={(e) => setAviso((a) => ({ ...a, activo: e.target.checked }))} className="h-5 w-5 accent-[var(--accent-primary)]" />
            </label>
            <textarea
              value={aviso.texto}
              onChange={(e) => setAviso((a) => ({ ...a, texto: e.target.value.slice(0, MAX_AVISO) }))}
              rows={3}
              placeholder="Ej.: Diciembre: 10% de descuento en mantenimiento de gatas hidráulicas"
              className="input-clean resize-none"
            />
            <div className="mt-1 text-right text-[11px] text-text-secondary">{aviso.texto.length}/{MAX_AVISO}</div>
            <input
              value={aviso.enlace}
              onChange={(e) => setAviso((a) => ({ ...a, enlace: e.target.value.trim() }))}
              placeholder="Enlace opcional: /servicios/ o https://…"
              className="input-clean mt-2"
            />
            <p className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-secondary">Vista previa</p>
            <div className="overflow-hidden rounded-xl border border-border-subtle bg-white">
              {aviso.activo && aviso.texto.trim() ? (
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-3 py-2 text-center text-[12.5px] text-white" style={{ background: '#13798a' }}>
                  <span>{aviso.texto}</span>
                  {aviso.enlace && <span className="font-bold underline underline-offset-2">Ver más →</span>}
                </div>
              ) : (
                <div className="px-3 py-2 text-center text-[12px] text-slate-500">Sin aviso: la web muestra su barra normal</div>
              )}
              <div className="flex items-center justify-between px-3 py-1.5 text-[11px] text-white" style={{ background: '#0f2647' }}>
                <span>Santa Anita, Lima · Venta, mantenimiento y fabricación</span>
                <span className="font-semibold">939 681 960</span>
              </div>
              <div className="flex h-10 items-center gap-2 px-3">
                <span className="h-3 w-20 rounded bg-slate-200" />
                <span className="ml-auto h-3 w-12 rounded bg-slate-100" />
                <span className="h-3 w-12 rounded bg-slate-100" />
              </div>
            </div>
          </Panel>

          {/* Publicar */}
          <Panel titulo="Publicar">
            <input value={nota} onChange={(e) => setNota(e.target.value.slice(0, 120))} placeholder="Nota del cambio (opcional): campaña de diciembre…" className="input-clean" />
            <button onClick={publicar} disabled={!hayCambios || !conectado || publicando} className="btn-accent mt-3 w-full justify-center">
              {publicando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {hayCambios ? 'Publicar cambios en la web' : 'Sin cambios por publicar'}
            </button>
            {estado?.ultimoCommit && (
              <a href={estado.ultimoCommit.url} target="_blank" rel="noopener noreferrer" className="mt-4 flex items-start gap-2.5 rounded-xl bg-white/[0.03] p-3 text-xs hover:bg-white/5">
                <GitCommitHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-text-secondary" />
                <span className="min-w-0">
                  <span className="block font-semibold text-text-primary">Última versión de la web</span>
                  <span className="block truncate text-text-secondary">{estado.ultimoCommit.mensaje}</span>
                  <span className="block text-text-secondary">{estado.ultimoCommit.autor} · {fecha(estado.ultimoCommit.fecha)}</span>
                </span>
              </a>
            )}
            {estado?.vitrina.actualizadoPor && estado.vitrina.actualizado && (
              <p className="mt-2 text-[11px] text-text-secondary">Vitrina editada por {estado.vitrina.actualizadoPor} el {fecha(estado.vitrina.actualizado)}.</p>
            )}
          </Panel>

          {/* Historial */}
          <Panel titulo="Historial de cambios">
            {!cambios ? (
              <Loader2 className="h-4 w-4 animate-spin text-text-secondary" />
            ) : cambios.registros.length === 0 && cambios.commits.length === 0 ? (
              <p className="text-sm text-text-secondary">Todavía no hay cambios hechos desde el sistema.</p>
            ) : (
              <ul className="space-y-2.5">
                {cambios.registros.slice(0, 6).map((r) => (
                  <li key={r.id} className="flex gap-2.5 text-xs">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full" style={{ backgroundImage: 'var(--accent-gradient)' }} />
                    <span className="min-w-0">
                      <span className="block text-text-primary">{r.mensaje.replace(/^web\(vitrina\):\s*/, '')}</span>
                      <span className="block text-text-secondary">{r.usuario.nombre} {r.usuario.apellido} · {fecha(r.createdAt)} · <code>{r.sha.slice(0, 7)}</code></span>
                    </span>
                  </li>
                ))}
                {cambios.commits
                  .filter((c) => !cambios.registros.some((r) => r.sha === c.sha))
                  .slice(0, 5)
                  .map((c) => (
                    <li key={c.sha} className="flex gap-2.5 text-xs">
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-slate-500" />
                      <a href={c.url} target="_blank" rel="noopener noreferrer" className="min-w-0 hover:underline">
                        <span className="block truncate text-text-primary">{c.mensaje}</span>
                        <span className="block text-text-secondary">{c.autor} · {fecha(c.fecha)}</span>
                      </a>
                    </li>
                  ))}
              </ul>
            )}
          </Panel>

          {/* Solicitudes */}
          <Panel titulo="Solicitudes desde la web" extra={<Link href="/leads" className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>Ver leads</Link>}>
            {!solicitudes ? (
              <Loader2 className="h-4 w-4 animate-spin text-text-secondary" />
            ) : solicitudes.length === 0 ? (
              <div className="flex items-start gap-2.5 text-sm text-text-secondary">
                <Inbox className="mt-0.5 h-4 w-4 shrink-0" />
                <p>Aún no llegan solicitudes del formulario de cotización. Cada una entra aquí y como lead.</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {solicitudes.slice(0, 6).map((s) => (
                  <li key={s.id} className="rounded-xl bg-white/[0.03] p-2.5 text-xs">
                    <p className="font-semibold text-text-primary">{s.nombre}</p>
                    <p className="text-text-secondary">{[s.telefono, s.email].filter(Boolean).join(' · ') || 'sin contacto'} · {fecha(s.createdAt)}</p>
                    {s.notas && <p className="mt-1 line-clamp-2 text-text-secondary">{s.notas}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {estado && conectado && (
            <p className="flex items-center gap-2 px-1 text-[11px] text-text-secondary">
              <Github className="h-3.5 w-3.5" /> {estado.conexion.repo} · rama {estado.conexion.rama}
              {estado.conexion.usuario && ` · conectado como ${estado.conexion.usuario}`}
              {estado.conexion.origen === 'sistema' && esAdmin && <DesconectarGithub onListo={cargarEstado} />}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Piezas ───

function Miniatura({ src, alt }: { src: string | null; alt: string }) {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} className="h-full w-full object-contain" />
      ) : (
        <Globe className="h-5 w-5 text-slate-300" />
      )}
    </span>
  );
}

function BotonMini({ titulo, onClick, disabled, children }: { titulo: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" title={titulo} aria-label={titulo} onClick={onClick} disabled={disabled} className="flex h-7 w-7 items-center justify-center rounded-lg text-text-secondary hover:bg-white/5 hover:text-text-primary disabled:opacity-30">
      {children}
    </button>
  );
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors', activo ? 'nav-pill-active border-transparent' : 'border-border-subtle text-text-secondary hover:bg-white/5')}
    >
      {children}
    </button>
  );
}

function EstadoDespliegue({ despliegue, onCerrar }: { despliegue: Despliegue; onCerrar: () => void }) {
  const textos = {
    esperando: 'Cambio enviado a GitHub. Esperando a que Cloudflare empiece a construir la web…',
    en_progreso: 'Cloudflare está construyendo y publicando la web…',
    exito: 'Listo: la web ya muestra los cambios.',
    fallo: 'El despliegue falló. La web sigue mostrando la versión anterior.',
  } as const;
  const icono = {
    esperando: <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--accent-primary)' }} />,
    en_progreso: <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'var(--accent-primary)' }} />,
    exito: <CheckCircle2 className="h-5 w-5 text-emerald-400" />,
    fallo: <XCircle className="h-5 w-5 text-red-400" />,
  }[despliegue.estado];
  return (
    <div className={cn('glass-card animar-entrada p-4', despliegue.estado === 'fallo' && 'border-red-500/30')}>
      <div className="flex items-start gap-3">
        {icono}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-text-primary">{textos[despliegue.estado]}</p>
          <p className="text-xs text-text-secondary">Commit <code>{despliegue.sha.slice(0, 7)}</code>{despliegue.estado === 'exito' && despliegue.sitio && <> · <a className="underline" href={despliegue.sitio} target="_blank" rel="noopener noreferrer">abrir la web</a></>}</p>
          {despliegue.pasos.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {despliegue.pasos.map((p) => (
                <li key={p.nombre}>
                  <a href={p.url ?? undefined} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-full border border-border-subtle px-2.5 py-1 text-[11.5px] text-text-primary hover:bg-white/5">
                    {p.estado === 'exito' ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : p.estado === 'fallo' ? <XCircle className="h-3.5 w-3.5 text-red-400" /> : p.estado === 'omitido' ? <CircleDashed className="h-3.5 w-3.5 text-text-secondary" /> : <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--accent-primary)' }} />}
                    {p.nombre}
                    {p.url && <ExternalLink className="h-3 w-3 opacity-60" />}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button onClick={onCerrar} className="rounded-lg p-1 text-text-secondary hover:bg-white/5" aria-label="Cerrar"><X className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

function Conexion({ estado, esAdmin, onConectado }: { estado: Estado; esAdmin: boolean; onConectado: () => Promise<void> }) {
  const toast = useToast();
  const [token, setToken] = useState('');
  const [guardando, setGuardando] = useState(false);
  const conectar = async () => {
    setGuardando(true);
    try {
      await api.post('/api/v1/web/conexion', { token: token.trim() });
      setToken('');
      toast('GitHub conectado: ya puedes publicar cambios en la web.');
      await onConectado();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo conectar GitHub.'), 'error');
    } finally {
      setGuardando(false);
    }
  };
  return (
    <div className="glass-card p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-400"><AlertTriangle className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-text-primary">Conecta el repositorio de la web para publicar</h3>
          <p className="mt-0.5 text-sm text-text-secondary">{estado.conexion.error ?? 'Falta conectar GitHub.'}</p>
          {esAdmin ? (
            <>
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-[13px] text-text-secondary">
                <li>
                  Abre el{' '}
                  <a className="font-semibold underline" href={urlToken(estado.conexion.repo)} target="_blank" rel="noopener noreferrer">formulario del token ya prellenado</a>{' '}
                  (nombre, organización <b className="text-text-primary">{estado.conexion.repo.split('/')[0]}</b> y permisos: Contents de escritura, Checks y Commit statuses de lectura).
                </li>
                <li>En «Repository access» elige <b className="text-text-primary">Only select repositories</b> → <b className="text-text-primary">{estado.conexion.repo.split('/')[1]}</b> y pulsa <b className="text-text-primary">Generate token</b>.</li>
                <li>Copia el token y pégalo aquí. Se guarda cifrado; nadie lo vuelve a ver.</li>
              </ol>
              <div className="mt-3 flex flex-wrap gap-2">
                <div className="relative min-w-[260px] flex-1">
                  <KeyRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
                  <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" className="input-clean pl-9" autoComplete="off" />
                </div>
                <button onClick={conectar} disabled={guardando || token.trim().length < 20} className="btn-accent">
                  {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Github className="h-4 w-4" />} Conectar
                </button>
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-text-secondary">Pídele al administrador que conecte GitHub en esta pantalla.</p>
          )}
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-text-secondary"><Megaphone className="h-3.5 w-3.5" /> Mientras tanto puedes preparar los destacados y el aviso: se publican al conectar.</p>
        </div>
      </div>
    </div>
  );
}

function DesconectarGithub({ onListo }: { onListo: () => Promise<void> }) {
  const toast = useToast();
  return (
    <button
      onClick={async () => {
        if (!window.confirm('¿Quitar el token de GitHub del sistema? No se podrán publicar cambios hasta volver a conectarlo.')) return;
        try {
          await api.delete('/api/v1/web/conexion');
          toast('GitHub desconectado.');
          await onListo();
        } catch (e) {
          toast(mensajeDeError(e, 'No se pudo desconectar.'), 'error');
        }
      }}
      className="ml-1 inline-flex items-center gap-1 underline hover:text-text-primary"
    >
      <Unplug className="h-3 w-3" /> desconectar
    </button>
  );
}
