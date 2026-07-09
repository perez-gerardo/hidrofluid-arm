'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle,
  Clock,
  ExternalLink,
  Facebook,
  Image as ImageIcon,
  Instagram,
  Loader2,
  Newspaper,
  RefreshCw,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { cn } from '@/lib/utils';
import api, { cachedGet } from '@/lib/api';
import type {
  ContenidoMarketing,
  EstadoContenido,
  OrdenTrabajo,
  Plataforma,
  TipoImagen,
} from '@/types/domain';
import GenerarLibreTab from './GenerarLibreTab';

type ImagenBanco = {
  id: string;
  url: string;
  publicId: string;
  tipo: TipoImagen;
  nombre?: string;
  ordenId?: string;
  ordenNumero?: string;
  ordenEstado?: OrdenTrabajo['estado'];
  clienteNombre?: string;
  origen: 'orden' | 'cloudinary' | 'publicacion';
  titulo: string;
  folder?: string;
};

type CloudinaryAsset = {
  id: string;
  publicId: string;
  url: string;
  folder?: string;
  width?: number;
  height?: number;
  format?: string;
  createdAt?: string;
};

function normalizarImagenKey(url: string) {
  // Normalizamos la URL eliminando parámetros de transformación y forzando minúsculas.
  // Usamos solo la URL como clave para deduplicar tanto imágenes de órdenes como assets de Cloudinary.
  return `url:${url.split('?')[0].replace('/q_auto/f_auto/', '/').toLowerCase()}`;
}

function deduplicarImagenes(imagenes: ImagenBanco[]) {
  const vistas = new Set<string>();
  return imagenes.filter((imagen) => {
    const key = normalizarImagenKey(imagen.url);
    if (vistas.has(key)) return false;
    vistas.add(key);
    return true;
  });
}

function badgeEstado(estado: EstadoContenido) {
  const mapa: Record<EstadoContenido, { label: string; className: string }> = {
    BORRADOR: { label: 'Borrador', className: 'bg-white/10 text-text-secondary' },
    APROBADO: { label: 'Aprobado', className: 'bg-brand-verdigris/20 text-brand-verdigris' },
    PUBLICADO: { label: 'Publicado', className: 'bg-green-500/20 text-green-400' },
    RECHAZADO: { label: 'Rechazado', className: 'bg-red-500/20 text-red-400' },
  };

  return mapa[estado] ?? mapa.BORRADOR;
}

function badgeTipoImagen(tipo: TipoImagen) {
  const mapa: Record<TipoImagen, { label: string; className: string }> = {
    ANTES: { label: 'Antes', className: 'bg-sky-500/15 text-sky-300' },
    DURANTE: { label: 'Durante', className: 'bg-amber-500/15 text-amber-300' },
    DESPUES: { label: 'Despues', className: 'bg-emerald-500/15 text-emerald-300' },
    EVIDENCIA_GENERAL: { label: 'Evidencia', className: 'bg-white/10 text-text-secondary' },
  };

  return mapa[tipo] ?? mapa.EVIDENCIA_GENERAL;
}

function iconPlataforma(plataforma: Plataforma) {
  if (plataforma === 'FACEBOOK') return <Facebook className="h-4 w-4 text-blue-500" />;
  if (plataforma === 'INSTAGRAM') return <Instagram className="h-4 w-4 text-pink-500" />;
  if (plataforma === 'THREADS') {
    return (
      <svg
        className="inline-block h-4 w-4 text-white"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
        <path d="M12 16.5c-2.5 0-3.5-1.5-3.5-3s1-3 3.5-3 3.5 1.5 3.5 3c0 2-1.5 3.5-3.5 3.5c-1.5 0-2.5-.8-2.5-1.8" />
      </svg>
    );
  }

  return null;
}

function ModalDetalle({
  contenido,
  onClose,
  onAprobar,
  onRechazar,
  onPublicar,
  onEliminar,
  guardando,
  esAdminOGerente,
}: {
  contenido: ContenidoMarketing;
  onClose: () => void;
  onAprobar: (id: string) => Promise<void>;
  onRechazar: (id: string) => Promise<void>;
  onPublicar: (id: string) => Promise<void>;
  onEliminar: (id: string) => Promise<void>;
  guardando: string | null;
  esAdminOGerente: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="glass-card w-full max-w-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1">
              {contenido.plataforma.map((plataforma) => (
                <span key={plataforma}>{iconPlataforma(plataforma)}</span>
              ))}
            </div>
            <h2 className="font-semibold text-text-primary">{contenido.titulo}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5 hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto px-6 py-4">
          {contenido.imagenUrl && (
            <img
              src={contenido.imagenUrl}
              alt="Imagen del contenido"
              className="h-48 w-full rounded-xl object-cover"
            />
          )}

          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Caption
            </p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-primary">
              {contenido.texto}
            </p>
          </div>

          {contenido.hashtags.length > 0 && (
            <div>
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Hashtags
              </p>
              <p className="text-sm text-brand-verdigris">{contenido.hashtags.join(' ')}</p>
            </div>
          )}

          {contenido.publicaciones && contenido.publicaciones.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Resultado por plataforma
              </p>
              {contenido.publicaciones.map((pub) => (
                <div
                  key={pub.plataforma}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-white/5 px-3 py-2"
                >
                  <div className="flex items-center gap-2 text-sm text-text-primary">
                    {iconPlataforma(pub.plataforma)}
                    <span>{pub.plataforma.charAt(0) + pub.plataforma.slice(1).toLowerCase()}</span>
                  </div>
                  {pub.estado === 'CONECTADO' && pub.postUrl ? (
                    <a
                      href={pub.postUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-xs font-semibold text-green-400 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Ver post
                    </a>
                  ) : pub.estado === 'ERROR' ? (
                    <span className="text-xs text-red-400" title={pub.ultimoError ?? undefined}>
                      Error: {pub.ultimoError ?? 'desconocido'}
                    </span>
                  ) : (
                    <span className="text-xs text-text-secondary">Pendiente</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border-subtle px-6 py-4">
          {esAdminOGerente && (
            <button
              onClick={() => onEliminar(contenido.id)}
              disabled={guardando === contenido.id}
              className="flex items-center gap-2 rounded-xl border border-red-500/30 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
              title="Eliminar permanentemente (también borra de redes sociales si fue publicado)"
            >
              <Trash2 className="h-4 w-4" />
              Eliminar
            </button>
          )}

          <div className="flex items-center gap-3">
            {esAdminOGerente && contenido.estado === 'BORRADOR' && (
              <>
                <button
                  onClick={() => onRechazar(contenido.id)}
                  disabled={guardando === contenido.id}
                  className="flex items-center gap-2 rounded-xl border border-red-500/30 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                >
                  {guardando === contenido.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ThumbsDown className="h-4 w-4" />
                  )}
                  Rechazar
                </button>
                <button
                  onClick={() => onAprobar(contenido.id)}
                  disabled={guardando === contenido.id}
                  className="flex items-center gap-2 rounded-xl bg-brand-verdigris px-4 py-2 text-sm font-semibold text-bg-main hover:opacity-90 disabled:opacity-50"
                >
                  {guardando === contenido.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ThumbsUp className="h-4 w-4" />
                  )}
                  Aprobar
                </button>
              </>
            )}

            {esAdminOGerente && contenido.estado === 'APROBADO' && (
              <button
                onClick={() => onPublicar(contenido.id)}
                disabled={guardando === contenido.id}
                className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-semibold text-bg-main hover:opacity-90 disabled:opacity-50"
              >
                {guardando === contenido.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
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
    </div>
  );
}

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
  const [plataformas, setPlataformas] = useState<Plataforma[]>(['INSTAGRAM']);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState('');

  const ordenesCompletadas = ordenes.filter((orden) => orden.estado === 'COMPLETADA');

  const togglePlataforma = (plataforma: Plataforma) => {
    setPlataformas((prev) =>
      prev.includes(plataforma)
        ? prev.filter((item) => item !== plataforma)
        : [...prev, plataforma],
    );
  };

  const generar = async () => {
    if (!ordenId) {
      setError('Selecciona una orden de trabajo');
      return;
    }

    if (plataformas.length === 0) {
      setError('Selecciona al menos una plataforma');
      return;
    }

    setGenerando(true);
    setError('');

    try {
      const iaRes = await api.post('/api/v1/ia/generate-post', {
        ordenId,
        plataforma: plataformas,
      });

      const ia = iaRes.data;

      await api.post('/api/v1/marketing', {
        ordenId,
        titulo: ia.titulo,
        texto: ia.caption,
        hashtags: ia.hashtags,
        imagenUrl: ia.imagenUrl,
        plataforma: plataformas,
      });

      onGenerado();
      onClose();
    } catch (err: unknown) {
      const mensaje =
        (err as { response?: { data?: { mensaje?: string } } })?.response?.data?.mensaje ??
        (err instanceof Error ? err.message : 'Error al generar contenido');
      setError(mensaje);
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
            <h2 className="font-semibold text-text-primary">Generar publicacion</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-text-secondary hover:bg-white/5">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              Orden de trabajo completada
            </label>
            <select
              value={ordenId}
              onChange={(event) => setOrdenId(event.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-copper"
            >
              <option value="">Seleccionar OT...</option>
              {ordenesCompletadas.map((orden) => (
                <option key={orden.id} value={orden.id}>
                  {orden.numero} - {orden.cliente?.nombre ?? 'Cliente'} (
                  {orden.problemaReportado.slice(0, 40)}...)
                </option>
              ))}
            </select>
            {ordenesCompletadas.length === 0 && (
              <p className="mt-1 text-xs text-brand-copper">
                No hay ordenes completadas aun.
              </p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-text-primary">
              Plataformas
            </label>
            <div className="flex gap-2">
              {(['INSTAGRAM', 'FACEBOOK'] as Plataforma[]).map((plataforma) => {
                const activo = plataformas.includes(plataforma);
                return (
                  <button
                    key={plataforma}
                    type="button"
                    onClick={() => togglePlataforma(plataforma)}
                    className={cn(
                      'flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-all',
                      activo
                        ? 'border-brand-verdigris bg-brand-verdigris/10 text-brand-verdigris'
                        : 'border-border-subtle text-text-secondary hover:border-brand-verdigris/40',
                    )}
                  >
                    {iconPlataforma(plataforma)}
                    {plataforma.charAt(0) + plataforma.slice(1).toLowerCase()}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-400">{error}</p>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-border-subtle px-6 py-4">
          <button
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm text-text-secondary hover:bg-white/5"
          >
            Cancelar
          </button>
          <button
            onClick={generar}
            disabled={generando || !ordenId}
            className="flex items-center gap-2 rounded-xl bg-brand-verdigris px-4 py-2 text-sm font-semibold text-bg-main hover:opacity-90 disabled:opacity-50"
          >
            {generando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {generando ? 'Generando...' : 'Generar con IA'}
          </button>
        </div>
      </div>
    </div>
  );
}

const FILTROS_CONTENIDO: { label: string; value: EstadoContenido | 'TODOS' }[] = [
  { label: 'Todos', value: 'TODOS' },
  { label: 'Borradores', value: 'BORRADOR' },
  { label: 'Aprobados', value: 'APROBADO' },
  { label: 'Publicados', value: 'PUBLICADO' },
  { label: 'Rechazados', value: 'RECHAZADO' },
];

const FILTROS_IMAGEN: { label: string; value: TipoImagen | 'TODOS' }[] = [
  { label: 'Todas', value: 'TODOS' },
  { label: 'Antes', value: 'ANTES' },
  { label: 'Durante', value: 'DURANTE' },
  { label: 'Despues', value: 'DESPUES' },
  { label: 'Evidencias', value: 'EVIDENCIA_GENERAL' },
];

export default function ContentBankView() {
  const { data: session } = useSession();
  const [contenidos, setContenidos] = useState<ContenidoMarketing[]>([]);
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>([]);
  const [cloudinaryAssets, setCloudinaryAssets] = useState<CloudinaryAsset[]>([]);
  const [vista, setVista] = useState<'IMAGENES' | 'PUBLICACIONES' | 'GENERAR'>('IMAGENES');
  const [filtroContenido, setFiltroContenido] = useState<EstadoContenido | 'TODOS'>('TODOS');
  const [filtroImagen, setFiltroImagen] = useState<TipoImagen | 'TODOS'>('TODOS');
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
      const [contRes, ordRes, cloudinaryRes] = await Promise.allSettled([
        cachedGet<ContenidoMarketing[]>('/api/v1/marketing', { ttlMs: 30_000 }),
        cachedGet<OrdenTrabajo[]>('/api/v1/ordenes', { ttlMs: 30_000 }),
        cachedGet<CloudinaryAsset[]>('/api/v1/marketing/cloudinary-assets?limit=100', { ttlMs: 60_000 }),
      ]);
      if (contRes.status === 'fulfilled') setContenidos(contRes.value.data ?? []);
      if (ordRes.status === 'fulfilled') setOrdenes(ordRes.value.data ?? []);
      if (cloudinaryRes.status === 'fulfilled') {
        setCloudinaryAssets(cloudinaryRes.value.data ?? []);
      } else {
        // Cloudinary puede no estar configurado aún — no es un error crítico
        console.warn('[ContentBank] No se pudieron cargar assets de Cloudinary:', cloudinaryRes.reason);
      }
    } catch {
      setMensaje('Error al cargar banco de imagenes y publicaciones.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const contenidosFiltrados =
    filtroContenido === 'TODOS'
      ? contenidos
      : contenidos.filter((contenido) => contenido.estado === filtroContenido);

  const imagenesDeOrdenes: ImagenBanco[] = ordenes.flatMap((orden) =>
    (orden.imagenes ?? []).map((imagen) => ({
      ...imagen,
      ordenId: orden.id,
      ordenNumero: orden.numero,
      ordenEstado: orden.estado,
      clienteNombre: orden.cliente?.nombre ?? 'Cliente sin nombre',
      origen: 'orden' as const,
      titulo: imagen.nombre ?? `${orden.numero} - ${orden.cliente?.nombre ?? 'Cliente'}`,
    })),
  );

  const imagenesDeCloudinary: ImagenBanco[] = cloudinaryAssets.map((asset) => ({
    id: asset.id,
    url: asset.url,
    publicId: asset.publicId,
    tipo: 'EVIDENCIA_GENERAL',
    nombre: asset.publicId.split('/').pop() ?? 'Imagen Cloudinary',
    origen: 'cloudinary' as const,
    titulo: asset.publicId,
    folder: asset.folder,
  }));

  const imagenesDePublicaciones: ImagenBanco[] = contenidos
    .filter((contenido) => contenido.imagenUrl)
    .map((contenido) => ({
      id: `pub-${contenido.id}`,
      url: contenido.imagenUrl as string,
      publicId: `publicacion-${contenido.id}`,
      tipo: 'EVIDENCIA_GENERAL',
      nombre: contenido.titulo,
      origen: 'publicacion' as const,
      titulo: contenido.titulo,
    }));

  const imagenesBanco = deduplicarImagenes([
    ...imagenesDeOrdenes,
    ...imagenesDeCloudinary,
    ...imagenesDePublicaciones,
  ]);

  const imagenesFiltradas =
    filtroImagen === 'TODOS'
      ? imagenesBanco
      : imagenesBanco.filter((imagen) => imagen.tipo === filtroImagen);

  // Reusa las imágenes de publicaciones ya cargadas — evita un fetch duplicado que antes
  // hacía AIGeneratorView por su cuenta para mostrar el selector de "imagen de referencia".
  const bankImages = imagenesBanco.map((imagen) => ({
    id: imagen.id,
    url: imagen.url,
    titulo: imagen.titulo,
    origen: imagen.origen,
  }));

  const accion = async (id: string, endpoint: string) => {
    setGuardando(id);
    try {
      const res = await api.patch<ContenidoMarketing>(`/api/v1/marketing/${id}/${endpoint}`);
      const actualizado = res.data;
      setContenidos((prev) => prev.map((item) => (item.id === id ? actualizado : item)));
      if (seleccionado?.id === id) {
        setSeleccionado(actualizado);
      }
    } catch {
      setMensaje('Error al ejecutar la accion.');
    } finally {
      setGuardando(null);
    }
  };

  const eliminarDeEstado = (id: string) => {
    setContenidos((prev) => prev.filter((item) => item.id !== id));
    if (seleccionado?.id === id) setSeleccionado(null);
  };

  const aprobar = (id: string) => accion(id, 'aprobar');

  const rechazar = async (id: string) => {
    setGuardando(id);
    try {
      await api.patch(`/api/v1/marketing/${id}/rechazar`);
      eliminarDeEstado(id);
      setMensaje('Publicacion rechazada y eliminada permanentemente.');
    } catch {
      setMensaje('Error al rechazar la publicacion.');
    } finally {
      setGuardando(null);
    }
  };

  const eliminar = async (id: string) => {
    const contenido = contenidos.find((c) => c.id === id);
    const esPublicado = contenido?.estado === 'PUBLICADO';
    const confirmar = window.confirm(
      esPublicado
        ? 'Esta publicacion ya fue enviada a redes sociales. Se eliminara permanentemente del sistema Y se intentara borrar de Facebook/Instagram. ¿Continuar?'
        : 'Se eliminara permanentemente esta publicacion. ¿Continuar?',
    );
    if (!confirmar) return;

    setGuardando(id);
    try {
      await api.delete(`/api/v1/marketing/${id}`);
      eliminarDeEstado(id);
      setMensaje('Publicacion eliminada permanentemente.');
    } catch {
      setMensaje('Error al eliminar la publicacion.');
    } finally {
      setGuardando(null);
    }
  };

  const publicar = async (id: string) => {
    setGuardando(id);
    try {
      // Instagram puede tardar hasta ~20s (polling del media container) — timeout generoso
      // solo para esta llamada, sin afectar el timeout por defecto del resto de la app.
      const res = await api.patch<ContenidoMarketing>(`/api/v1/marketing/${id}/publicar`, undefined, { timeout: 30_000 });
      const actualizado = res.data;
      setContenidos((prev) => prev.map((item) => (item.id === id ? actualizado : item)));
      if (seleccionado?.id === id) {
        setSeleccionado(actualizado);
      }
      setMensaje('Publicado en redes correctamente.');
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { mensaje?: string } } };
      setMensaje(axiosErr.response?.data?.mensaje ?? 'Error al publicar contenido.');
    } finally {
      setGuardando(null);
    }
  };

  const contadoresContenido = {
    borradores: contenidos.filter((contenido) => contenido.estado === 'BORRADOR').length,
    aprobados: contenidos.filter((contenido) => contenido.estado === 'APROBADO').length,
    publicados: contenidos.filter((contenido) => contenido.estado === 'PUBLICADO').length,
  };

  const contadoresImagen = {
    imagenes: imagenesBanco.length,
    ordenesConEvidencia: ordenes.filter((orden) => (orden.imagenes?.length ?? 0) > 0).length,
    ordenesSinEvidencia: ordenes.filter((orden) => (orden.imagenes?.length ?? 0) === 0).length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">
            Banco de Contenido
          </h1>
          <p className="mt-1 text-text-secondary">
            Separa evidencias reales del trabajo tecnico y publicaciones listas para redes
            sociales.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-border-subtle bg-white/5 p-1">
          <button
            onClick={() => setVista('IMAGENES')}
            className={cn(
              'rounded-xl px-4 py-2 text-sm font-semibold transition-all',
              vista === 'IMAGENES'
                ? 'bg-brand-copper text-bg-main'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            Banco de imagenes
          </button>
          <button
            onClick={() => setVista('PUBLICACIONES')}
            className={cn(
              'rounded-xl px-4 py-2 text-sm font-semibold transition-all',
              vista === 'PUBLICACIONES'
                ? 'bg-brand-verdigris text-bg-main'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            Publicaciones
          </button>
          <button
            onClick={() => setVista('GENERAR')}
            className={cn(
              'flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all',
              vista === 'GENERAR'
                ? 'bg-brand-copper text-bg-main'
                : 'text-text-secondary hover:text-text-primary',
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Generar
          </button>
        </div>
      </div>

      {mensaje && (
        <div className="flex items-center justify-between rounded-xl border border-brand-copper/20 bg-brand-copper/5 px-4 py-3 text-sm text-brand-copper">
          <span>{mensaje}</span>
          <button onClick={() => setMensaje('')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {vista === 'IMAGENES' ? (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                label: 'Imagenes registradas',
                value: contadoresImagen.imagenes,
                icon: ImageIcon,
                color: 'text-brand-copper',
              },
              {
                label: 'OT con evidencia',
                value: contadoresImagen.ordenesConEvidencia,
                icon: CheckCircle,
                color: 'text-brand-verdigris',
              },
              {
                label: 'OT sin evidencia',
                value: contadoresImagen.ordenesSinEvidencia,
                icon: Clock,
                color: 'text-text-secondary',
              },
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

          <div className="glass-card flex flex-col gap-3 p-5 text-sm text-text-secondary lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-semibold text-text-primary">
                Aqui viven solo las evidencias del trabajo tecnico.
              </p>
              <p>
                Estas imagenes salen de las ordenes de trabajo. No son publicaciones ni
                borradores de redes.
              </p>
            </div>
            <button
              onClick={() => void cargar()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle px-3 py-2 text-sm text-text-secondary hover:bg-white/5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {FILTROS_IMAGEN.map((filtro) => (
              <button
                key={filtro.value}
                onClick={() => setFiltroImagen(filtro.value)}
                className={cn(
                  'rounded-xl border px-4 py-1.5 text-sm font-medium transition-all',
                  filtroImagen === filtro.value
                    ? 'border-brand-copper bg-brand-copper/10 text-brand-copper'
                    : 'border-border-subtle text-text-secondary hover:border-brand-copper/30 hover:text-text-primary',
                )}
              >
                {filtro.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="glass-card h-64 animate-pulse bg-white/5" />
              ))}
            </div>
          ) : imagenesFiltradas.length === 0 ? (
            <div className="glass-card flex flex-col items-center justify-center py-16 text-text-secondary">
              <ImageIcon className="mb-3 h-12 w-12 opacity-20" />
              <p className="text-sm">
                No hay imagenes registradas en este filtro. Las evidencias se cargan desde
                Ordenes de Trabajo.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {imagenesFiltradas.map((imagen) => {
                const badge = badgeTipoImagen(imagen.tipo);
                const esCloudinary = imagen.origen === 'cloudinary';
                const esPublicacion = imagen.origen === 'publicacion';
                return (
                  <div key={imagen.id} className="glass-card overflow-hidden">
                    <img
                      src={imagen.url}
                      alt={imagen.nombre ?? imagen.titulo ?? 'Imagen'}
                      className="h-48 w-full object-cover"
                    />
                    <div className="space-y-3 p-5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-1 text-xs font-semibold',
                            badge.className,
                          )}
                        >
                          {badge.label}
                        </span>
                        {imagen.ordenEstado ? (
                          <span className="text-xs uppercase tracking-wide text-text-secondary">
                            {imagen.ordenEstado.replaceAll('_', ' ')}
                          </span>
                        ) : (
                          <span className={cn(
                            'rounded-full px-2.5 py-1 text-xs font-semibold',
                            esCloudinary
                              ? 'bg-violet-500/15 text-violet-300'
                              : 'bg-white/10 text-text-secondary',
                          )}>
                            {esCloudinary ? 'Cloudinary' : esPublicacion ? 'Publicación' : 'Externa'}
                          </span>
                        )}
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-text-primary">
                          {imagen.nombre ?? imagen.titulo ?? 'Imagen sin nombre'}
                        </p>
                        {imagen.clienteNombre && (
                          <p className="text-sm text-text-secondary">{imagen.clienteNombre}</p>
                        )}
                        {esCloudinary && imagen.folder && (
                          <p className="text-xs text-text-secondary opacity-70">
                            📁 {imagen.folder}
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl border border-border-subtle bg-white/5 p-3 text-xs text-text-secondary">
                        {imagen.ordenNumero ? (
                          <>
                            <p>
                              <span className="font-semibold text-text-primary">OT:</span>{' '}
                              {imagen.ordenNumero}
                            </p>
                            <p className="mt-1">
                              Esta imagen es evidencia operativa. Para redes sociales primero debe
                              convertirse en una publicacion.
                            </p>
                          </>
                        ) : (
                          <p>
                            {esCloudinary
                              ? 'Imagen almacenada en Cloudinary. Disponible para usar en publicaciones.'
                              : 'Imagen del banco de contenido.'}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : vista === 'PUBLICACIONES' ? (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                label: 'Borradores',
                value: contadoresContenido.borradores,
                icon: Clock,
                color: 'text-brand-copper',
              },
              {
                label: 'Aprobados',
                value: contadoresContenido.aprobados,
                icon: Check,
                color: 'text-brand-verdigris',
              },
              {
                label: 'Publicados',
                value: contadoresContenido.publicados,
                icon: CheckCircle,
                color: 'text-green-400',
              },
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

          <div className="glass-card flex flex-col gap-3 p-5 text-sm text-text-secondary lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-semibold text-text-primary">
                Aqui viven solo los borradores y publicaciones.
              </p>
              <p>
                Este espacio usa las evidencias ya existentes para preparar piezas de marketing,
                aprobarlas y publicarlas.
              </p>
            </div>
            {esAdminOGerente && (
              <button
                onClick={() => setModalIA(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-verdigris px-4 py-2 text-sm font-bold text-bg-main hover:opacity-90"
              >
                <Sparkles className="h-4 w-4" />
                Generar publicacion con IA
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {FILTROS_CONTENIDO.map((filtro) => (
              <button
                key={filtro.value}
                onClick={() => setFiltroContenido(filtro.value)}
                className={cn(
                  'rounded-xl border px-4 py-1.5 text-sm font-medium transition-all',
                  filtroContenido === filtro.value
                    ? 'border-brand-copper bg-brand-copper/10 text-brand-copper'
                    : 'border-border-subtle text-text-secondary hover:border-brand-copper/30 hover:text-text-primary',
                )}
              >
                {filtro.label}
              </button>
            ))}
            <button
              onClick={() => void cargar()}
              className="ml-auto flex items-center gap-1.5 rounded-xl border border-border-subtle px-3 py-1.5 text-sm text-text-secondary hover:bg-white/5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div key={item} className="glass-card h-56 animate-pulse bg-white/5" />
              ))}
            </div>
          ) : contenidosFiltrados.length === 0 ? (
            <div className="glass-card flex flex-col items-center justify-center py-16 text-text-secondary">
              <Newspaper className="mb-3 h-12 w-12 opacity-20" />
              <p className="text-sm">
                {filtroContenido === 'TODOS'
                  ? 'No hay publicaciones aun. Genera tu primer borrador con IA.'
                  : `No hay publicaciones en estado "${filtroContenido}".`}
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

                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
                          badge.className,
                        )}
                      >
                        {badge.label}
                      </span>

                      <span className="flex items-center gap-1 text-xs text-text-secondary">
                        <span className="mr-1 flex items-center gap-0.5">
                          {contenido.plataforma.map((plataforma) => (
                            <span key={plataforma}>{iconPlataforma(plataforma)}</span>
                          ))}
                        </span>
                        <span className="uppercase opacity-75">
                          {contenido.plataforma.join(' + ')}
                        </span>
                      </span>
                    </div>

                    <h3 className="line-clamp-1 font-semibold text-text-primary">
                      {contenido.titulo}
                    </h3>
                    <p className="line-clamp-2 flex-1 text-sm leading-relaxed text-text-secondary">
                      {contenido.texto}
                    </p>

                    {contenido.hashtags.length > 0 && (
                      <p className="line-clamp-1 text-xs text-brand-verdigris opacity-80">
                        {contenido.hashtags.slice(0, 4).join(' ')}
                        {contenido.hashtags.length > 4 &&
                          ` +${contenido.hashtags.length - 4}`}
                      </p>
                    )}

                    {esAdminOGerente && (
                      <div className="border-t border-border-subtle pt-3">
                        {contenido.estado === 'BORRADOR' ? (
                          <div className="flex gap-2">
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                void rechazar(contenido.id);
                              }}
                              disabled={guardando === contenido.id}
                              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-500/30 py-1.5 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                            >
                              <ThumbsDown className="h-3.5 w-3.5" />
                              Rechazar
                            </button>
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                void aprobar(contenido.id);
                              }}
                              disabled={guardando === contenido.id}
                              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-verdigris/10 py-1.5 text-xs font-semibold text-brand-verdigris hover:bg-brand-verdigris/20 disabled:opacity-50"
                            >
                              {guardando === contenido.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <ThumbsUp className="h-3.5 w-3.5" />
                              )}
                              Aprobar
                            </button>
                          </div>
                        ) : contenido.estado === 'APROBADO' ? (
                          <div className="flex gap-2">
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                void publicar(contenido.id);
                              }}
                              disabled={guardando === contenido.id}
                              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-copper/10 py-1.5 text-xs font-semibold text-brand-copper hover:bg-brand-copper/20 disabled:opacity-50"
                            >
                              {guardando === contenido.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                              Publicar en redes
                            </button>
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                void eliminar(contenido.id);
                              }}
                              disabled={guardando === contenido.id}
                              className="flex items-center justify-center rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                              title="Eliminar permanentemente"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              void eliminar(contenido.id);
                            }}
                            disabled={guardando === contenido.id}
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/30 py-1.5 text-xs text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                          >
                            {guardando === contenido.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            Eliminar
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <GenerarLibreTab
          bankImages={bankImages}
          onGuardado={() => {
            setVista('PUBLICACIONES');
            void cargar();
          }}
        />
      )}

      {seleccionado && (
        <ModalDetalle
          contenido={seleccionado}
          onClose={() => setSeleccionado(null)}
          onAprobar={aprobar}
          onRechazar={rechazar}
          onPublicar={publicar}
          onEliminar={eliminar}
          guardando={guardando}
          esAdminOGerente={esAdminOGerente}
        />
      )}

      {modalIA && (
        <ModalGenerarIA
          ordenes={ordenes}
          onClose={() => setModalIA(false)}
          onGenerado={() => {
            void cargar();
          }}
        />
      )}
    </div>
  );
}
