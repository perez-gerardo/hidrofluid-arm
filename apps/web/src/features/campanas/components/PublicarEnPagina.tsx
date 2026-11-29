'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, ImagePlus, Loader2, Send, Sparkles, X } from 'lucide-react';
import api from '@/lib/api';
import { Panel, useToast } from '@/components/arm/ui';
import { mensajeDeError } from '@/lib/utils';

interface Publicacion {
  id: string;
  mensaje: string;
  fecha: string;
  enlace: string | null;
  imagen: string | null;
}

const MAX = 2000;
const fechaLegible = (iso: string) => new Date(iso).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short' });

/** Publica en el muro de la página de Facebook conectada y muestra las últimas publicaciones */
export default function PublicarEnPagina() {
  const toast = useToast();
  const [mensaje, setMensaje] = useState('');
  const [imagenUrl, setImagenUrl] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [recientes, setRecientes] = useState<Publicacion[] | null>(null);
  const [aviso, setAviso] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null);
  const [idea, setIdea] = useState('');
  const [redactando, setRedactando] = useState(false);
  const selector = useRef<HTMLInputElement>(null);

  // La vista previa usa una URL local del archivo; se libera al cambiarlo
  useEffect(() => {
    if (!archivo) return setVistaPrevia(null);
    const url = URL.createObjectURL(archivo);
    setVistaPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  // Promoción armada en el Estudio de imágenes: llega por sessionStorage (?promocion=1)
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('promocion')) return;
    try {
      const datos = sessionStorage.getItem('hf-promocion');
      const texto = sessionStorage.getItem('hf-promocion-texto');
      sessionStorage.removeItem('hf-promocion');
      sessionStorage.removeItem('hf-promocion-texto');
      if (texto) setMensaje(texto.slice(0, MAX));
      if (datos) {
        void fetch(datos)
          .then((r) => r.blob())
          .then((b) => setArchivo(new File([b], 'promocion-hidrofluid.png', { type: 'image/png' })));
      }
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      /* sin almacenamiento: se sube la imagen a mano */
    }
  }, []);

  const elegirArchivo = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) return toast('Elige una imagen JPG, PNG, WEBP o GIF.', 'error');
    if (f.size > 8 * 1024 * 1024) return toast('La imagen pesa más de 8 MB.', 'error');
    setArchivo(f);
    setImagenUrl('');
  };

  const redactar = async () => {
    if (idea.trim().length < 3) return toast('Escribe la idea en pocas palabras: «gatas de 20 ton, envío a todo Lima».', 'error');
    setRedactando(true);
    try {
      const { data } = await api.post<{ texto: string }>('/api/v1/meta/publicaciones/redactar', { idea: idea.trim() });
      setMensaje(data.texto.slice(0, MAX));
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo redactar con la IA.'), 'error');
    } finally {
      setRedactando(false);
    }
  };

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get<Publicacion[]>('/api/v1/meta/publicaciones');
      setRecientes(data);
      setAviso('');
    } catch (e) {
      setRecientes([]);
      setAviso(mensajeDeError(e, 'No se pudieron cargar las publicaciones de la página.'));
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);

  const publicar = async () => {
    const texto = mensaje.trim();
    if (texto.length < 3) return toast('Escribe al menos 3 caracteres.', 'error');
    if (!window.confirm('Se publicará ahora en tu página de Facebook y lo verán tus seguidores. ¿Continuar?')) return;
    setEnviando(true);
    try {
      if (archivo) {
        const form = new FormData();
        form.append('mensaje', texto);
        form.append('imagen', archivo);
        await api.post('/api/v1/meta/publicaciones/foto', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      } else {
        await api.post('/api/v1/meta/publicaciones', { mensaje: texto, ...(imagenUrl.trim() && { imagenUrl: imagenUrl.trim() }) });
      }
      toast('Publicado en Facebook.');
      setMensaje('');
      setImagenUrl('');
      setArchivo(null);
      await cargar();
    } catch (e) {
      toast(mensajeDeError(e, 'No se pudo publicar en Facebook.'), 'error');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Panel titulo="Publicar en la página de Facebook">
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="flex gap-2 rounded-xl border border-dashed border-border-subtle p-2">
            <input
              value={idea}
              onChange={(e) => setIdea(e.target.value.slice(0, 500))}
              placeholder="Idea para la IA: combo gata + prensa, envío a todo Lima…"
              className="min-w-0 flex-1 bg-transparent px-2 text-sm text-text-primary outline-none"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void redactar(); } }}
            />
            <button onClick={redactar} disabled={redactando} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-white/5 disabled:opacity-50">
              {redactando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-secondary)' }} />}
              Redactar con IA
            </button>
          </div>
          <textarea
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            maxLength={MAX}
            rows={4}
            placeholder="Escribe la publicación: oferta, servicio o aviso para tus clientes"
            className="w-full rounded-xl border border-border-subtle bg-white/5 p-3 text-sm text-text-primary outline-none focus:border-brand-copper"
          />
          <input ref={selector} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => { elegirArchivo(e.target.files?.[0]); e.target.value = ''; }} />
          {vistaPrevia ? (
            <div className="relative overflow-hidden rounded-xl border border-border-subtle">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={vistaPrevia} alt="Imagen de la publicación" className="max-h-64 w-full object-contain bg-black/20" />
              <button onClick={() => setArchivo(null)} className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80" aria-label="Quitar imagen"><X className="h-3.5 w-3.5" /></button>
              <p className="truncate border-t border-border-subtle px-3 py-1.5 text-[11px] text-text-secondary">{archivo?.name}</p>
            </div>
          ) : (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); elegirArchivo(e.dataTransfer.files?.[0]); }}
              className="flex items-center gap-2 rounded-xl border border-border-subtle p-2"
            >
              <button onClick={() => selector.current?.click()} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-white/5">
                <ImagePlus className="h-3.5 w-3.5" /> Subir imagen
              </button>
              <input
                value={imagenUrl}
                onChange={(e) => setImagenUrl(e.target.value)}
                placeholder="o pega un enlace https / arrastra la imagen aquí"
                className="min-w-0 flex-1 bg-transparent px-1 text-sm text-text-primary outline-none"
              />
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-text-secondary">{mensaje.length}/{MAX}</span>
            <button onClick={publicar} disabled={enviando || mensaje.trim().length < 3} className="btn-accent">
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Publicar en Facebook
            </button>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-text-secondary">Últimas publicaciones</p>
          {recientes === null ? (
            <p className="text-sm text-text-secondary">Cargando…</p>
          ) : aviso ? (
            <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-300">{aviso}</p>
          ) : recientes.length === 0 ? (
            <p className="text-sm text-text-secondary">La página todavía no tiene publicaciones.</p>
          ) : (
            <ul className="space-y-2">
              {recientes.slice(0, 5).map((p) => (
                <li key={p.id} className="rounded-xl border border-border-subtle p-3">
                  <p className="line-clamp-2 text-sm text-text-primary">{p.mensaje || 'Publicación sin texto'}</p>
                  <div className="mt-1 flex items-center justify-between text-xs text-text-secondary">
                    <span>{fechaLegible(p.fecha)}</span>
                    {p.enlace && (
                      <a href={p.enlace} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-text-primary">
                        Ver en Facebook <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Panel>
  );
}
