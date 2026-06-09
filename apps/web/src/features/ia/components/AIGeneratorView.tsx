'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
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

export default function AIGeneratorView() {
  const router = useRouter();
  const [serviceType, setServiceType] = useState('');
  const [details, setDetails] = useState('');
  const [plataforma, setPlataforma] = useState<Plataforma>('INSTAGRAM');
  const [isLoading, setIsLoading] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [result, setResult] = useState<GeneratedContent | null>(null);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState('Genera texto e imagen con Gemini y guárdalo en el banco de contenido.');

  const handleGenerate = async () => {
    if (!serviceType.trim()) return;
    setIsLoading(true);
    setStatus('Generando caption e imagen...');
    try {
      const res = await api.post<GeneratedContent>('/api/v1/ia/generate-content', {
        tipoServicio: serviceType.trim(),
        detalles: details.trim() || undefined,
        plataforma,
      });
      setResult(res.data);
      setStatus('Contenido generado. Puedes guardarlo en el banco o copiarlo.');
    } catch {
      setStatus('Error al conectar con la API. Verifica que el backend esté corriendo.');
    } finally {
      setIsLoading(false);
    }
  };

  const guardarEnBanco = async () => {
    if (!result) return;
    setGuardando(true);
    try {
      await api.post('/api/v1/marketing', {
        titulo: result.titulo,
        texto: result.caption,
        hashtags: result.hashtags,
        imagenUrl: result.imagenUrl,
        plataforma,
      });
      setStatus('Guardado en el banco de contenido.');
      router.push('/contenido');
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
    setStatus('Genera texto e imagen con Gemini y guárdalo en el banco de contenido.');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="space-y-2 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-brand-verdigris/20 bg-brand-verdigris/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-brand-verdigris">
          <Sparkles className="h-3 w-3" />
          Gemini + Cloudinary
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-text-primary">Generador de Contenido IA</h1>
        <p className="mx-auto max-w-xl text-text-secondary">
          Convierte trabajos técnicos en borradores con imagen real para revisión y publicación.
        </p>
        <p className="text-xs text-brand-copper">{status}</p>
      </div>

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
                Plataforma
              </span>
              <div className="flex gap-2">
                {(['INSTAGRAM', 'FACEBOOK', 'AMBOS'] as Plataforma[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPlataforma(p)}
                    className={cn(
                      'flex-1 rounded-xl border py-2 text-xs font-semibold transition-all',
                      plataforma === p
                        ? 'border-brand-copper bg-brand-copper/10 text-brand-copper'
                        : 'border-border-subtle text-text-secondary hover:border-brand-copper/40',
                    )}
                  >
                    {p === 'AMBOS' ? 'Ambos' : p.charAt(0) + p.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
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
                  Generar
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
                {isLoading ? 'Generando imagen y caption...' : 'El borrador generado aparecerá aquí.'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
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

              {result.imagenUrl && (
                <img
                  src={result.imagenUrl}
                  alt="Imagen generada"
                  className="h-48 w-full rounded-xl object-cover border border-border-subtle"
                />
              )}

              <div className="space-y-4 rounded-xl border border-border-subtle bg-bg-main p-6">
                <h4 className="text-xl font-bold leading-tight text-text-primary">{result.titulo}</h4>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{result.caption}</p>
                <div className="flex flex-wrap gap-2">
                  {result.hashtags.map((tag) => (
                    <span key={tag} className="text-xs font-bold text-brand-copper">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
