'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Loader2, Send } from 'lucide-react';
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
      await api.post('/api/v1/meta/publicaciones', { mensaje: texto, ...(imagenUrl.trim() && { imagenUrl: imagenUrl.trim() }) });
      toast('Publicado en Facebook.');
      setMensaje('');
      setImagenUrl('');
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
          <textarea
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            maxLength={MAX}
            rows={4}
            placeholder="Escribe la publicación: oferta, servicio o aviso para tus clientes"
            className="w-full rounded-xl border border-border-subtle bg-white/5 p-3 text-sm text-text-primary outline-none focus:border-brand-copper"
          />
          <input
            value={imagenUrl}
            onChange={(e) => setImagenUrl(e.target.value)}
            placeholder="Imagen opcional: enlace https público"
            className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2 text-sm text-text-primary outline-none focus:border-brand-copper"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-text-secondary">{mensaje.length}/{MAX}</span>
            <button onClick={publicar} disabled={enviando || mensaje.trim().length < 3} className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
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
