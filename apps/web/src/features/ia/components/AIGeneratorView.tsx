'use client';

import { useState } from 'react';
import { Check, Copy, Image as ImageIcon, RefreshCw, RotateCcw, Share2, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface GeneratedContent {
  title: string;
  body: string;
  hashtags: string[];
  imageSuggestion: string;
}

function buildLocalDraft(serviceType: string, details: string): GeneratedContent {
  return {
    title: `${serviceType} - HIDROFLUID SERVICE`,
    body: `Trabajo tecnico realizado por HIDROFLUID SERVICE S.A.C.\n\n${details || 'Servicio ejecutado con enfoque tecnico, registro ordenado y seguimiento comercial.'}\n\nContamos con atencion especializada para mantenimiento, reparacion y soporte tecnico industrial.`,
    hashtags: ['#Hidrofluid', '#ServicioTecnico', '#MantenimientoIndustrial', '#Peru', '#Hidraulica', '#Neumatica'],
    imageSuggestion: 'Usar evidencia real del trabajo como base. En la siguiente fase Nano Banana/Gemini Image generara la pieza visual final.',
  };
}

export default function AIGeneratorView() {
  const [serviceType, setServiceType] = useState('');
  const [details, setDetails] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<GeneratedContent | null>(null);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState('La IA aun no esta conectada. Esta seccion permite validar el flujo de borradores.');

  const handleGenerate = async () => {
    if (!serviceType.trim()) return;
    setIsLoading(true);
    setStatus('');
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/ia/generate-post`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceType, details }),
      });
      if (!res.ok) throw new Error('IA endpoint unavailable');
      const json = await res.json();
      setResult(json.datos ?? json.data);
      setStatus('Borrador generado desde la API.');
    } catch {
      setResult(buildLocalDraft(serviceType, details));
      setStatus('Borrador local generado. Gemini/Nano Banana se conectara en la fase de automatizacion.');
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(`${result.title}\n\n${result.body}\n\n${result.hashtags.join(' ')}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const reset = () => {
    setServiceType('');
    setDetails('');
    setResult(null);
    setStatus('La IA aun no esta conectada. Esta seccion permite validar el flujo de borradores.');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-verdigris/10 border border-brand-verdigris/20 text-brand-verdigris text-xs font-bold uppercase tracking-widest">
          <Sparkles className="w-3 h-3" />
          Gemini / Nano Banana ready
        </div>
        <h1 className="text-4xl font-bold text-text-primary tracking-tight">Generador de Contenido IA</h1>
        <p className="text-text-secondary max-w-xl mx-auto">Convierte trabajos tecnicos en borradores de posts para revision humana.</p>
        <p className="text-xs text-brand-copper">{status}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="ai-gradient-card p-8 space-y-6 rounded-2xl backdrop-blur-[10px]">
          <div className="space-y-4">
            <label className="block space-y-2">
              <span className="block text-sm font-bold text-text-secondary uppercase tracking-wider">Tipo de Servicio</span>
              <input
                type="text"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                placeholder="Ej: Mantenimiento de bombas centrifugas"
                className="w-full bg-black/30 border border-border-subtle rounded-xl py-3 px-4 text-text-primary focus:outline-none focus:border-brand-copper/50 transition-colors"
              />
            </label>
            <label className="block space-y-2">
              <span className="block text-sm font-bold text-text-secondary uppercase tracking-wider">Detalles adicionales</span>
              <textarea
                rows={4}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe equipo, problema, resultado, ubicacion o beneficio para el cliente..."
                className="w-full bg-black/30 border border-border-subtle rounded-xl py-3 px-4 text-text-primary focus:outline-none focus:border-brand-copper/50 transition-colors resize-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              onClick={handleGenerate}
              disabled={isLoading || !serviceType.trim()}
              className={cn(
                'flex items-center justify-center gap-2 py-4 rounded-xl font-bold transition-all',
                isLoading || !serviceType.trim() ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-brand-copper text-bg-main hover:bg-brand-copper-hover glow-copper'
              )}
            >
              {isLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <><Sparkles className="w-5 h-5" />Generar</>}
            </button>
            <button onClick={reset} className="flex items-center justify-center gap-2 rounded-xl border border-border-subtle py-4 text-sm font-bold text-text-secondary hover:bg-white/5">
              <RotateCcw className="w-4 h-4" />
              Limpiar
            </button>
          </div>
        </div>

        <div className="glass-card p-8 min-h-[400px] flex flex-col">
          {!result ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center text-text-secondary">
                <ImageIcon className="w-8 h-8" />
              </div>
              <p className="text-text-secondary text-sm">El borrador generado aparecera aqui.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-text-primary">Vista Previa del Post</h3>
                <div className="flex gap-2">
                  <button onClick={copyToClipboard} className="p-2 hover:bg-white/5 rounded-lg text-text-secondary transition-colors">
                    {copied ? <Check className="w-4 h-4 text-brand-verdigris" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <button onClick={() => setStatus('Listo para enviar a aprobacion humana.')} className="p-2 hover:bg-white/5 rounded-lg text-text-secondary transition-colors">
                    <Share2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="bg-bg-main rounded-xl p-6 border border-border-subtle space-y-4">
                <h4 className="text-xl font-bold text-text-primary leading-tight">{result.title}</h4>
                <p className="text-text-secondary text-sm leading-relaxed whitespace-pre-wrap">{result.body}</p>
                <div className="flex flex-wrap gap-2">
                  {result.hashtags.map((tag) => <span key={tag} className="text-xs font-bold text-brand-copper">{tag}</span>)}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-brand-copper/5 border border-brand-copper/20">
                <p className="text-xs font-bold text-brand-copper uppercase tracking-wider mb-1">Sugerencia de imagen</p>
                <p className="text-xs text-text-secondary italic">{result.imageSuggestion}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
