'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle,
  Clock,
  ExternalLink,
  Facebook,
  Instagram,
  Loader2,
  Newspaper,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { cn } from '@/lib/utils';
import api from '@/lib/api';
import MediaDropzone from '@/components/ui/MediaDropzone';
import type { ContenidoMarketing, EstadoContenido, OrdenTrabajo, Plataforma } from '@/types/domain';

// ─── helpers ─────────────────────────────────────────────────────────────────

function badgeEstado(estado: EstadoContenido) {
  const mapa: Record<EstadoContenido, { label: string; class: string }> = {
    BORRADOR: { label: 'Borrador', class: 'bg-white/10 text-text-secondary' },
    APROBADO: { label: 'Aprobado', class: 'bg-brand-verdigris/20 text-brand-verdigris' },
    PUBLICADO: { label: 'Publicado', class: 'bg-green-500/20 text-green-400' },
    RECHAZADO: { label: 'Rechazado', class: 'bg-red-500/20 text-red-400' },
  };
  return mapa[estado] ?? mapa.BORRADOR;
}

function iconPlataforma(plataforma: Plataforma) {
  if (plataforma === 'FACEBOOK') return <Facebook className="h-4 w-4" />;
  if (plataforma === 'INSTAGRAM') return <Instagram className="h-4 w-4" />;
  return (
    <span className="flex gap-0.5">
      <Facebook className="h-3.5 w-3.5" />
      <Instagram className="h-3.5 w-3.5" />
    </span>
  );
}

// ─── Modal detalle ────────────────────────────────────────────────────────────

function ModalDetalle({
  contenido,
  onClose,
  onAprobar,
  onRechazar,
  onPublicar,
  guardando,
}: {
  contenido: ContenidoMarketing;
  onClose: () => void;
  onAprobar: (id: string) => Promise<void>;
  onRechazar: (id: string) => Promise<void>;
  onPublicar: (id: string) => Promise<void>;
  guardando: string | null;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="glass-card w-full max-w-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
          <div className="flex items-center gap-2">
            {iconPlataforma(contenido.plataforma)}
            <h2 className="font-semibold text-text-primary">{contenido.titulo}</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5 hover:text-text-primary">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[60vh] overflow-y-auto px-6 py-4 space-y-4">
          {contenido.imagenUrl && (
            <img
              src={contenido.imagenUrl}
              alt="Imagen del contenido"
              className="h-48 w-full rounded-xl object-cover"
            />
          )}

          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-text-secondary">Caption</p>
            <p className="whitespace-pre-wrap text-sm text-text-primary leading-relaxed">{contenido.texto}</p>
          </div>

          {contenido.hashtags.length > 0 && (
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-text-secondary">Hashtags</p>
              <p className="text-sm text-brand-verdigris">{contenido.hashtags.join(' ')}</p>
            </div>
          )}

          {contenido.postUrl && (
            <a
              href={contenido.postUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-brand-copper hover:underline"
            >
              <ExternalLink className="h-4 w-4" />
              Ver post publicado
            </a>
          )}
        </div>

        {/* Footer acciones */}
        <div className="flex items-center justify-end gap-3 border-t border-border-subtle px-6 py-4">
          {contenido.estado === 'BORRADOR' && (
            <>
              <button
                onClick={() => onRechazar(contenido.id)}
                disabled={guardando === contenido.id}
                className="flex items-center gap-2 rounded-xl border border-red-500/30 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
              >
                <ThumbsDown className="h-4 w-4" />
                Rechazar
              </button>
              <button
                onClick={() => onAprobar(contenido.id)}
                disabled={guardando === contenido.id}
                className="flex items-center gap-2 rounded-xl bg-brand-verdigris px-4 py-2 text-sm font-semibold text-bg-main hover:opacity-90 disabled:opacity-50"
              >
                {guardando === contenido.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <ThumbsUp className="h-4 w-4" />}
                Aprobar
              </button>
            </>
          )}
          {contenido.estado === 'APROBADO' && (
            <button
              onClick={() => onPublicar(contenido.id)}
              disabled={guardando === contenido.id}
              className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-semibold text-bg-main hover:opacity-90 disabled:opacity-50 glow-copper"
            >
              {guardando === contenido.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Publicar en redes
            </button>
          )}
          {contenido.estado === 'PUBLICADO' && (
            <span className="flex items-center gap-2 text-sm text-green-400">
              <CheckCircle className="h-4 w-4" />
              Publicado
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Modal generar desde OT ───────────────────────────────────────────────────

function ModalGenerarIA({
  ordenes,
  onClose,
  onGenerado,
}: {
  ordenes: OrdenTrabajo[];
  onClose: () => void;
  onGenerado: () => void;
}) {
  const [ordenId, setOrdenId] = useState('');
  const [plataforma, setPlataforma] = useState<Plataforma>('INSTAGRAM');
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState('');

  const ordenesCompletadas = ordenes.filter((o) => o.estado === 'COMPLETADA');

  const generar = async () => {
    if (!ordenId) { setError('Selecciona una orden de trabajo'); return; }
    setGenerando(true);
    setError('');
    try {
      // Primero generar caption con IA
      const iaRes = await api.post('/api/v1/ia/generate-post', { ordenId, plataforma });
      const ia = iaRes.data.data ?? iaRes.data;

      // Luego crear el contenido en el banco
      await api.post('/api/v1/marketing', {
        ordenId,
        titulo: ia.titulo,
        texto: ia.caption,
        hashtags: ia.hashtags,
        imagenUrl: ia.imagenUrl,
        plataforma,
      });

      onGenerado();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al generar contenido';
      setError(msg);
    } finally {
      setGenerando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="glass-card w-full max-w-md">
        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-brand-verdigris" />
            <h2 className="font-semibold text-text-primary">Generar con IA</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">Orden de trabajo completada</label>
            <select
              value={ordenId}
              onChange={(e) => setOrdenId(e.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-copper"
            >
              <option value="">Seleccionar OT...</option>
              {ordenesCompletadas.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.numero} — {o.cliente?.nombre ?? 'Cliente'} ({o.problemaReportado.slice(0, 40)}...)
                </option>
              ))}
            </select>
            {ordenesCompletadas.length === 0 && (
              <p className="mt-1 text-xs text-brand-copper">No hay órdenes completadas aún.</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">Plataforma</label>
            <div className="flex gap-2">
              {(['INSTAGRAM', 'FACEBOOK', 'AMBOS'] as Plataforma[]).map((p) => (
                <button
                  key={p}
                  onClick={() => setPlataforma(p)}
                  className={cn(
                    'flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-all',
                    plataforma === p
                      ? 'border-brand-verdigris bg-brand-verdigris/10 text-brand-verdigris'
                      : 'border-border-subtle text-text-secondary hover:border-brand-verdigris/40',
                  )}
                >
                  {iconPlataforma(p)}
                  {p === 'AMBOS' ? 'Ambos' : p.charAt(0) + p.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>}
        </div>

        <div className="flex justify-end gap-3 border-t border-border-subtle px-6 py-4">
          <button onClick={onClose} className="rounded-xl px-4 py-2 text-sm text-text-secondary hover:bg-white/5">
            Cancelar
          </button>
          <button
            onClick={generar}
            disabled={generando || !ordenId}
            className="flex items-center gap-2 rounded-xl bg-brand-verdigris px-4 py-2 text-sm font-semibold text-bg-main hover:opacity-90 disabled:opacity-50"
          >
            {generando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {generando ? 'Generando...' : 'Generar con Gemini'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Vista principal ──────────────────────────────────────────────────────────

const FILTROS: { label: string; value: EstadoContenido | 'TODOS' }[] = [
  { label: 'Todos', value: 'TODOS' },
  { label: 'Borradores', value: 'BORRADOR' },
  { label: 'Aprobados', value: 'APROBADO' },
  { label: 'Publicados', value: 'PUBLICADO' },
  { label: 'Rechazados', value: 'RECHAZADO' },
];

export default function ContentBankView() {
  const { data: session } = useSession();
  const [contenidos, setContenidos] = useState<ContenidoMarketing[]>([]);
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>([]);
  const [filtro, setFiltro] = useState<EstadoContenido | 'TODOS'>('TODOS');
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState<string | null>(null);
  const [seleccionado, setSeleccionado] = useState<ContenidoMarketing | null>(null);
  const [modalIA, setModalIA] = useState(false);
  const [mensaje, setMensaje] = useState('');

  const rol = (session?.user as { rol?: string } | undefined)?.rol;
  const esAdminOGerente = rol === 'ADMIN' || rol === 'GERENTE';

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const [contRes, ordRes] = await Promise.all([
        api.get<ContenidoMarketing[]>('/api/v1/marketing'),
        api.get<OrdenTrabajo[]>('/api/v1/ordenes'),
      ]);
      setContenidos(contRes.data);
      setOrdenes(ordRes.data);
    } catch {
      setMensaje('Error al cargar el banco de contenido.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const contenidosFiltrados = filtro === 'TODOS'
    ? contenidos
    : contenidos.filter((c) => c.estado === filtro);

  const accion = async (id: string, endpoint: string) => {
    setGuardando(id);
    try {
      const res = await api.patch<ContenidoMarketing>(`/api/v1/marketing/${id}/${endpoint}`);
      const actualizado = res.data;
      setContenidos((prev) => prev.map((c) => (c.id === id ? actualizado : c)));
      if (seleccionado?.id === id) setSeleccionado(actualizado);
    } catch {
      setMensaje(`Error al ejecutar la acción.`);
    } finally {
      setGuardando(null);
    }
  };

  const aprobar = (id: string) => accion(id, 'aprobar');
  const rechazar = (id: string) => accion(id, 'rechazar');

  const publicar = async (id: string) => {
    setGuardando(id);
    try {
      const res = await api.patch<ContenidoMarketing>(`/api/v1/marketing/${id}/publicar`);
      setContenidos((prev) => prev.map((c) => (c.id === id ? res.data : c)));
      if (seleccionado?.id === id) setSeleccionado(res.data);
      setMensaje('Contenido publicado correctamente.');
    } catch {
      setMensaje('Error al publicar.');
    } finally {
      setGuardando(null);
    }
  };

  const subirArchivos = async (files: FileList) => {
    setMensaje('');
    for (const file of Array.from(files)) {
      const form = new FormData();
      form.append('file', file);
      form.append('titulo', file.name.replace(/\.[^.]+$/, ''));
      await api.post<ContenidoMarketing>('/api/v1/marketing/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    }
    await cargar();
    setMensaje(`${files.length} archivo(s) subido(s) al banco de contenido.`);
  };

  // Contadores por estado
  const contadores = {
    BORRADOR: contenidos.filter((c) => c.estado === 'BORRADOR').length,
    APROBADO: contenidos.filter((c) => c.estado === 'APROBADO').length,
    PUBLICADO: contenidos.filter((c) => c.estado === 'PUBLICADO').length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">Banco de Contenido</h1>
          <p className="mt-1 text-text-secondary">Gestiona y publica contenido generado por IA para redes sociales.</p>
        </div>
        {esAdminOGerente && (
          <button
            onClick={() => setModalIA(true)}
            className="flex items-center gap-2 rounded-xl bg-brand-verdigris px-4 py-2 text-sm font-bold text-bg-main hover:opacity-90 transition-all"
          >
            <Sparkles className="h-4 w-4" />
            Generar con IA
          </button>
        )}
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Borradores', value: contadores.BORRADOR, icon: Clock, color: 'text-brand-copper' },
          { label: 'Aprobados', value: contadores.APROBADO, icon: Check, color: 'text-brand-verdigris' },
          { label: 'Publicados', value: contadores.PUBLICADO, icon: CheckCircle, color: 'text-green-400' },
        ].map((stat) => (
          <div key={stat.label} className="glass-card flex items-center gap-4 p-5">
            <div className={cn('rounded-xl bg-white/5 p-2.5', stat.color)}>
              <stat.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-text-primary">{stat.value}</p>
              <p className="text-sm text-text-secondary">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Mensaje de error/info */}
      {mensaje && (
        <div className="flex items-center justify-between rounded-xl border border-brand-copper/20 bg-brand-copper/5 px-4 py-3 text-sm text-brand-copper">
          <span>{mensaje}</span>
          <button onClick={() => setMensaje('')}><X className="h-4 w-4" /></button>
        </div>
      )}

      {/* Subir archivos */}
      {esAdminOGerente && (
        <MediaDropzone
          onFiles={subirArchivos}
          label="Arrastra fotos o videos al banco de contenido"
          hint="Admin y gerente pueden subir material directamente — queda en historial como borrador"
        />
      )}

      {/* Filtros */}
      <div className="flex gap-2 flex-wrap">
        {FILTROS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFiltro(f.value)}
            className={cn(
              'rounded-xl border px-4 py-1.5 text-sm font-medium transition-all',
              filtro === f.value
                ? 'border-brand-copper bg-brand-copper/10 text-brand-copper'
                : 'border-border-subtle text-text-secondary hover:border-brand-copper/30 hover:text-text-primary',
            )}
          >
            {f.label}
          </button>
        ))}
        <button
          onClick={cargar}
          className="ml-auto flex items-center gap-1.5 rounded-xl border border-border-subtle px-3 py-1.5 text-sm text-text-secondary hover:bg-white/5"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Actualizar
        </button>
      </div>

      {/* Lista de contenidos */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card h-56 animate-pulse bg-white/5" />
          ))}
        </div>
      ) : contenidosFiltrados.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center py-16 text-text-secondary">
          <Newspaper className="mb-3 h-12 w-12 opacity-20" />
          <p className="text-sm">
            {filtro === 'TODOS' ? 'No hay contenido aún. Genera tu primer post con IA.' : `No hay contenido en estado "${filtro}".`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {contenidosFiltrados.map((contenido) => {
            const badge = badgeEstado(contenido.estado);
            return (
              <div
                key={contenido.id}
                className="glass-card flex cursor-pointer flex-col gap-3 p-5 transition-all hover:border-brand-copper/30"
                onClick={() => setSeleccionado(contenido)}
              >
                {/* Imagen preview */}
                {contenido.imagenUrl && (
                  /\.(mp4|webm|mov)(\?|$)/i.test(contenido.imagenUrl) ? (
                    <video
                      src={contenido.imagenUrl}
                      className="h-36 w-full rounded-lg object-cover"
                      muted
                      playsInline
                    />
                  ) : (
                    <img
                      src={contenido.imagenUrl}
                      alt={contenido.titulo}
                      className="h-36 w-full rounded-lg object-cover"
                    />
                  )
                )}

                {/* Meta */}
                <div className="flex items-center justify-between gap-2">
                  <span className={cn('flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', badge.class)}>
                    {badge.label}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-text-secondary">
                    {iconPlataforma(contenido.plataforma)}
                    {contenido.plataforma === 'AMBOS' ? 'FB + IG' : contenido.plataforma.charAt(0) + contenido.plataforma.slice(1).toLowerCase()}
                  </span>
                </div>

                {/* Título */}
                <h3 className="line-clamp-1 font-semibold text-text-primary">{contenido.titulo}</h3>

                {/* Preview caption */}
                <p className="line-clamp-2 flex-1 text-sm leading-relaxed text-text-secondary">{contenido.texto}</p>

                {/* Hashtags */}
                {contenido.hashtags.length > 0 && (
                  <p className="line-clamp-1 text-xs text-brand-verdigris opacity-80">
                    {contenido.hashtags.slice(0, 4).join(' ')}
                    {contenido.hashtags.length > 4 && ` +${contenido.hashtags.length - 4}`}
                  </p>
                )}

                {/* Acciones rápidas */}
                {esAdminOGerente && contenido.estado === 'BORRADOR' && (
                  <div className="flex gap-2 border-t border-border-subtle pt-3">
                    <button
                      onClick={(e) => { e.stopPropagation(); void rechazar(contenido.id); }}
                      disabled={guardando === contenido.id}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-500/30 py-1.5 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      Rechazar
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); void aprobar(contenido.id); }}
                      disabled={guardando === contenido.id}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-verdigris/10 py-1.5 text-xs font-semibold text-brand-verdigris hover:bg-brand-verdigris/20 disabled:opacity-50"
                    >
                      {guardando === contenido.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ThumbsUp className="h-3.5 w-3.5" />}
                      Aprobar
                    </button>
                  </div>
                )}
                {esAdminOGerente && contenido.estado === 'APROBADO' && (
                  <div className="border-t border-border-subtle pt-3">
                    <button
                      onClick={(e) => { e.stopPropagation(); void publicar(contenido.id); }}
                      disabled={guardando === contenido.id}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-copper/10 py-1.5 text-xs font-semibold text-brand-copper hover:bg-brand-copper/20 disabled:opacity-50 glow-copper"
                    >
                      {guardando === contenido.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      Publicar en redes
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modales */}
      {seleccionado && (
        <ModalDetalle
          contenido={seleccionado}
          onClose={() => setSeleccionado(null)}
          onAprobar={aprobar}
          onRechazar={rechazar}
          onPublicar={publicar}
          guardando={guardando}
        />
      )}

      {modalIA && (
        <ModalGenerarIA
          ordenes={ordenes}
          onClose={() => setModalIA(false)}
          onGenerado={() => { void cargar(); }}
        />
      )}
    </div>
  );
}
