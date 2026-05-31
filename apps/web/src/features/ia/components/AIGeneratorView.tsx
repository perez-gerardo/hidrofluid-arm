'use client';

import { useState } from 'react';
import { Sparkles, Copy, Check, RefreshCw, Image as ImageIcon, Share2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';

interface GeneratedContent {
  title: string;
  body: string;
  hashtags: string[];
  imageSuggestion: string;
}

export default function AIGeneratorView() {
  const [serviceType, setServiceType] = useState('');
  const [details, setDetails] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<GeneratedContent | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!serviceType) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/ia/generate-post`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceType, details }),
      });
      if (!res.ok) throw new Error('Error generando contenido');
      const json = await res.json();
      setResult(json.data);
    } catch (err) {
      setError('No se pudo conectar con el servidor. Verifica que la API esté corriendo.');
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (!result) return;
    navigator.clipboard.writeText(`${result.title}\n\n${result.body}\n\n${result.hashtags.join(' ')}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-neon/10 border border-brand-neon/20 text-brand-neon text-xs font-bold uppercase tracking-widest">
          <Sparkles className="w-3 h-3" />
          Powered by Gemini AI
        </div>
        <h1 className="text-4xl font-bold text-text-primary tracking-tight">Generador de Contenido IA</h1>
        <p className="text-text-secondary max-w-xl mx-auto">Convierte tus trabajos técnicos en posts de alto impacto para redes sociales en segundos.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="ai-gradient-card p-8 space-y-6 rounded-2xl backdrop-blur-[10px]">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-text-secondary uppercase tracking-wider mb-2">Tipo de Servicio</label>
              <input
                type="text"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                placeholder="Ej: Mantenimiento de Bombas Centrifugas"
                className="w-full bg-black/30 border border-border-subtle rounded-xl py-3 px-4 text-text-primary focus:outline-none focus:border-brand-blue/50 transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-text-secondary uppercase tracking-wider mb-2">Detalles Adicionales (Opcional)</label>
              <textarea
                rows={4}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Menciona equipos específicos, ubicación o beneficios clave..."
                className="w-full bg-black/30 border border-border-subtle rounded-xl py-3 px-4 text-text-primary focus:outline-none focus:border-brand-blue/50 transition-colors resize-none"
              />
            </div>
          </div>

          {error && <p className="text-red-400 text-xs">{error}</p>}

          <button
            onClick={handleGenerate}
            disabled={isLoading || !serviceType}
            className={cn(
              'w-full flex items-center justify-center gap-2 py-4 rounded-xl font-bold transition-all',
              isLoading || !serviceType
                ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                : 'bg-brand-blue text-bg-main hover:bg-blue-400 neon-glow-blue'
            )}
          >
            {isLoading ? <RefreshCw className="w-5 h-5 animate-spin" /> : <><Sparkles className="w-5 h-5" />Generar Contenido</>}
          </button>
        </div>

        <div className="glass-card p-8 min-h-[400px] flex flex-col">
          <AnimatePresence mode="wait">
            {!result && !isLoading ? (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center text-text-secondary">
                  <ImageIcon className="w-8 h-8" />
                </div>
                <p className="text-text-secondary text-sm">El contenido generado aparecerá aquí.</p>
              </motion.div>
            ) : isLoading ? (
              <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex-1 flex flex-col items-center justify-center space-y-4">
                <div className="flex gap-2">
                  {[0, 150, 300].map((delay) => (
                    <div key={delay} className="w-2 h-2 bg-brand-neon rounded-full animate-bounce" style={{ animationDelay: `${delay}ms` }} />
                  ))}
                </div>
                <p className="text-text-secondary text-sm font-medium">La IA está redactando tu post...</p>
              </motion.div>
            ) : result ? (
              <motion.div key="result" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-text-primary">Vista Previa del Post</h3>
                  <div className="flex gap-2">
                    <button onClick={copyToClipboard} className="p-2 hover:bg-white/5 rounded-lg text-text-secondary transition-colors">
                      {copied ? <Check className="w-4 h-4 text-brand-neon" /> : <Copy className="w-4 h-4" />}
                    </button>
                    <button className="p-2 hover:bg-white/5 rounded-lg text-text-secondary transition-colors">
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="bg-bg-main rounded-xl p-6 border border-border-subtle space-y-4">
                  <h4 className="text-xl font-bold text-text-primary leading-tight">{result.title}</h4>
                  <p className="text-text-secondary text-sm leading-relaxed whitespace-pre-wrap">{result.body}</p>
                  <div className="flex flex-wrap gap-2">
                    {result.hashtags.map((tag, i) => (
                      <span key={i} className="text-xs font-bold text-brand-blue">{tag}</span>
                    ))}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-brand-blue/5 border border-brand-blue/20">
                  <p className="text-xs font-bold text-brand-blue uppercase tracking-wider mb-1">Sugerencia de Imagen</p>
                  <p className="text-xs text-text-secondary italic">{result.imageSuggestion}</p>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
