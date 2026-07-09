'use client';

import { useState } from 'react';
import {
  Check,
  ChevronRight,
  Copy,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import api from '@/lib/api';
import type { Plataforma } from '@/types/domain';

interface GeneratedContent {
  titulo: string;
  caption: string;
  hashtags: string[];
  sugerenciaImagen: string;
  imagenUrl?: string;
}

interface ImagenGenerada {
  url: string;
  publicId: string;
  origen: string;
}

interface GenerarLibreTabProps {
  bankImages: { id: string; url: string; titulo: string }[];
  onGuardado: () => void;
}

export default function GenerarLibreTab({ bankImages, onGuardado }: GenerarLibreTabProps) {
  const [serviceType, setServiceType] = useState('');
  const [details, setDetails] = useState('');
  const [plataformas, setPlataformas] = useState<Plataforma[]>(['INSTAGRAM']);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingImagenes, setLoadingImagenes] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [result, setResult] = useState<GeneratedContent | null>(null);
  const [variantes, setVariantes] = useState<ImagenGenerada[]>([]);
  const [imagenSeleccionada, setImagenSeleccionada] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState('Genera texto e imagen con Gemini y guárdalo en el banco de contenido.');
  const [selectedImagenUrl, setSelectedImagenUrl] = useState<string>('');

  const togglePlataforma = (p: Plataforma) => {
    setPlataformas((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const handleGenerate = async () => {
    if (!serviceType.trim()) return;
    if (plataformas.length === 0) {
      setStatus('Por favor, selecciona al menos una plataforma.');
      return;
    }
    setIsLoading(true);
    setVariantes([]);
    setImagenSeleccionada('');
    setStatus('Generando caption e imágenes...');
    try {
      const [contentRes, imagenesRes] = await Promise.allSettled([
        api.post<GeneratedContent>('/api/v1/ia/generate-content', {
          tipoServicio: serviceType.trim(),
          detalles: details.trim() || undefined,
          plataforma: plataformas,
          imagenReferenciaUrl: selectedImagenUrl || undefined,
        }),
        api.post<ImagenGenerada[]>('/api/v1/ia/generate-images', {
          prompt: `${serviceType.trim()}. ${details.trim()}`.trim(),
          cantidad: 3,
          modo: 'publicidad',
        }),
      ]);

      const errores: string[] = [];

      if (contentRes.status === 'fulfilled') {
        setResult(contentRes.value.data);
      } else {
        errores.push('No se pudo generar el caption');
      }

      if (imagenesRes.status === 'fulfilled') {
        const imgs = imagenesRes.value.data;
        setVariantes(imgs);
        if (imgs.length > 0) setImagenSeleccionada(imgs[0].url);
      } else {
        errores.push('No se pudieron generar las imágenes');
      }

      if (errores.length === 0) {
        setStatus('Caption e imágenes generadas. Elige la imagen que más te guste y guarda.');
      } else if (errores.length === 2) {
        setStatus('Error al generar caption e imágenes. Verifica que el agente IA esté configurado.');
      } else {
        setStatus(`Generación parcial — ${errores.join(' y ')}. Puedes intentar regenerar.`);
      }
    } catch {
      setStatus('Error al conectar con la API. Verifica que el backend esté corriendo.');
    } finally {
      setIsLoading(false);
    }
  };

  const regenerarImagenes = async () => {
    if (!serviceType.trim()) return;
    setLoadingImagenes(true);
    setStatus('Generando nuevas variantes de imagen...');
    try {
      const res = await api.post<ImagenGenerada[]>('/api/v1/ia/generate-images', {
        prompt: `${serviceType.trim()}. ${details.trim()}`.trim(),
        cantidad: 3,
        modo: 'publicidad',
      });
      setVariantes(res.data);
      if (res.data.length > 0) setImagenSeleccionada(res.data[0].url);
      setStatus('Nuevas variantes generadas. Elige la que más te guste.');
    } catch {
      setStatus('No se pudieron regenerar las imágenes.');
    } finally {
      setLoadingImagenes(false);
    }
  };

  const imagenFinal = imagenSeleccionada || result?.imagenUrl || '';

  const guardarEnBanco = async () => {
    if (!result) return;
    setGuardando(true);
    try {
      await api.post('/api/v1/marketing', {
        titulo: result.titulo,
        texto: result.caption,
        hashtags: result.hashtags,
        imagenUrl: imagenFinal || undefined,
        plataforma: plataformas,
      });
      setStatus('Guardado en el banco de contenido.');
      onGuardado();
    } catch {
      setStatus('No se pudo guardar en el banco.');
    } finally {
      setGuardando(false);
    }
  };

  const copyToClipboard = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(
      `${result.titulo}\n\n${result.caption}\n\n${result.hashtags.join(' ')}`,
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const reset = () => {
    setServiceType('');
    setDetails('');
    setResult(null);
    setVariantes([]);
    setImagenSeleccionada('');
    setStatus('Genera texto e imagen con Gemini y guárdalo en el banco de contenido.');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <p className="text-center text-xs text-brand-copper">{status}</p>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="ai-gradient-card space-y-6 rounded-2xl p-8 backdrop-blur-[10px]">
          <div className="space-y-4">
            <label className="block space-y-2">
              <span className="block text-sm font-bold uppercase tracking-wider text-text-secondary">
                Tipo de Servicio
              </span>
              <input
                type="text"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                placeholder="Ej: Mantenimiento de bombas centrífugas"
                className="w-full rounded-xl border border-border-subtle bg-black/30 px-4 py-3 text-text-primary transition-colors focus:border-brand-copper/50 focus:outline-none"
              />
            </label>
            <label className="block space-y-2">
              <span className="block text-sm font-bold uppercase tracking-wider text-text-secondary">
                Detalles adicionales
              </span>
              <textarea
                rows={4}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe equipo, problema, resultado, ubicación..."
                className="w-full resize-none rounded-xl border border-border-subtle bg-black/30 px-4 py-3 text-text-primary transition-colors focus:border-brand-copper/50 focus:outline-none"
              />
            </label>
            <div>
              <span className="mb-2 block text-sm font-bold uppercase tracking-wider text-text-secondary">
                Plataformas
              </span>
              <div className="flex gap-2">
                {(['INSTAGRAM', 'FACEBOOK'] as Plataforma[]).map((p) => {
                  const activo = plataformas.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePlataforma(p)}
                      className={cn(
                        'flex-1 rounded-xl border py-2 text-xs font-semibold transition-all',
                        activo
                          ? 'border-brand-copper bg-brand-copper/10 text-brand-copper'
                          : 'border-border-subtle text-text-secondary hover:border-brand-copper/40',
                      )}
                    >
                      {p.charAt(0) + p.slice(1).toLowerCase()}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <span className="mb-2 block text-sm font-bold uppercase tracking-wider text-text-secondary">
                Imagen de Referencia (Banco de Contenido)
              </span>
              <div className="flex gap-3 overflow-x-auto pb-2 custom-scrollbar">
                <button
                  type="button"
                  onClick={() => setSelectedImagenUrl('')}
                  className={cn(
                    'flex-shrink-0 flex items-center justify-center rounded-xl border h-20 w-20 transition-all',
                    selectedImagenUrl === ''
                      ? 'border-brand-copper bg-brand-copper/10 text-brand-copper'
                      : 'border-border-subtle bg-black/30 text-text-secondary hover:border-brand-copper/40'
                  )}
                >
                  <span className="text-xs font-semibold">Generar</span>
                </button>
                {bankImages.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImagenUrl(img.url)}
                    className={cn(
                      'flex-shrink-0 relative overflow-hidden rounded-xl border h-20 w-20 transition-all',
                      selectedImagenUrl === img.url
                        ? 'border-brand-copper ring-2 ring-brand-copper'
                        : 'border-border-subtle hover:border-brand-copper/40'
                    )}
                  >
                    <img src={img.url} alt={img.titulo} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
              {bankImages.length === 0 && (
                <p className="text-xs text-text-secondary mt-1">Las imágenes del banco de contenido (Cloudinary, órdenes y publicaciones) aparecerán aquí.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              onClick={() => void handleGenerate()}
              disabled={isLoading || !serviceType.trim()}
              className={cn(
                'flex items-center justify-center gap-2 rounded-xl py-4 font-bold transition-all',
                isLoading || !serviceType.trim()
                  ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                  : 'bg-brand-copper text-bg-main glow-copper hover:bg-brand-copper-hover',
              )}
            >
              {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <>
                  <Sparkles className="h-5 w-5" />
                  Generar (3 imágenes)
                </>
              )}
            </button>
            <button
              onClick={reset}
              className="flex items-center justify-center gap-2 rounded-xl border border-border-subtle py-4 text-sm font-bold text-text-secondary hover:bg-white/5"
            >
              <RotateCcw className="h-4 w-4" />
              Limpiar
            </button>
          </div>
        </div>

        <div className="glass-card flex min-h-[400px] flex-col p-8">
          {!result ? (
            <div className="flex flex-1 flex-col items-center justify-center space-y-4 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 text-text-secondary">
                {isLoading ? (
                  <RefreshCw className="h-8 w-8 animate-spin text-brand-copper" />
                ) : (
                  <ImageIcon className="h-8 w-8" />
                )}
              </div>
              <p className="text-sm text-text-secondary">
                {isLoading ? 'Generando imágenes y caption...' : 'El borrador generado aparecerá aquí.'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-text-primary">Vista Previa del Post</h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => void copyToClipboard()}
                    className="rounded-lg p-2 text-text-secondary transition-colors hover:bg-white/5"
                  >
                    {copied ? <Check className="h-4 w-4 text-brand-verdigris" /> : <Copy className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => void guardarEnBanco()}
                    disabled={guardando}
                    className="flex items-center gap-1.5 rounded-lg bg-brand-verdigris/10 px-3 py-2 text-xs font-semibold text-brand-verdigris hover:bg-brand-verdigris/20 disabled:opacity-50"
                  >
                    {guardando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    Guardar
                  </button>
                </div>
              </div>

              {/* Grid de variantes de imagen */}
              {variantes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                      Elige la imagen ({variantes.length} variantes)
                    </p>
                    <button
                      onClick={() => void regenerarImagenes()}
                      disabled={loadingImagenes}
                      className="flex items-center gap-1 text-xs text-brand-copper hover:opacity-80 disabled:opacity-40"
                    >
                      {loadingImagenes ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                      Nuevas variantes
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {variantes.map((img, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setImagenSeleccionada(img.url)}
                        className={cn(
                          'relative overflow-hidden rounded-xl border-2 aspect-square transition-all',
                          imagenSeleccionada === img.url
                            ? 'border-brand-copper ring-2 ring-brand-copper/40'
                            : 'border-border-subtle hover:border-brand-copper/40',
                        )}
                      >
                        <img src={img.url} alt={`Variante ${idx + 1}`} className="h-full w-full object-cover" />
                        {imagenSeleccionada === img.url && (
                          <div className="absolute inset-0 bg-brand-copper/20 flex items-center justify-center">
                            <Check className="h-6 w-6 text-white drop-shadow" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Preview de imagen seleccionada */}
              {imagenFinal && (
                <img
                  src={imagenFinal}
                  alt="Imagen seleccionada"
                  className="h-40 w-full rounded-xl object-cover border border-border-subtle"
                />
              )}

              <div className="space-y-3 rounded-xl border border-border-subtle bg-bg-main p-5">
                <h4 className="text-lg font-bold leading-tight text-text-primary">{result.titulo}</h4>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{result.caption}</p>
                <div className="flex flex-wrap gap-2">
                  {result.hashtags.map((tag) => (
                    <span key={tag} className="text-xs font-bold text-brand-copper">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={() => void handleGenerate()}
                disabled={isLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-border-subtle py-2 text-xs font-semibold text-text-secondary hover:bg-white/5 disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" />
                Regenerar todo
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
