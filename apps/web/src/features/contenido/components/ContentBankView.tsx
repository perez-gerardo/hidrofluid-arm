import { Search, Filter, Sparkles, Download, Share2, MoreHorizontal, Image as ImageIcon } from 'lucide-react';
import Link from 'next/link';
import type { ContenidoMarketing } from '@/types/domain';

const contenidos: ContenidoMarketing[] = [];

export default function ContentBankView() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-text-primary tracking-tight">Banco de Contenido</h1>
          <p className="text-text-secondary mt-1">Galería de trabajos reales para marketing y redes sociales.</p>
        </div>
        <Link
          href="/ia"
          className="flex items-center gap-2 bg-brand-neon hover:bg-green-600 text-bg-main px-4 py-2 rounded-xl transition-all neon-glow-green font-bold"
        >
          <Sparkles className="w-4 h-4" />
          Generar Post con IA
        </Link>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-secondary" />
          <input
            type="text"
            placeholder="Filtrar por tipo de servicio..."
            className="w-full bg-white/5 border border-border-subtle rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-brand-neon/50 transition-colors"
          />
        </div>
        <button className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border-subtle text-sm text-text-secondary hover:bg-white/5 transition-colors">
          <Filter className="w-4 h-4" />
          Filtros
        </button>
      </div>

      {contenidos.length === 0 ? (
        <div className="glass-card p-16 flex flex-col items-center justify-center text-text-secondary">
          <ImageIcon className="w-12 h-12 mb-4 opacity-30" />
          <p className="text-sm">Sin contenido generado aún</p>
          <p className="text-xs mt-1">Completa una OT para generar contenido con IA</p>
        </div>
      ) : (
        <div className="columns-1 md:columns-2 lg:columns-3 gap-6 space-y-6">
          {contenidos.map((item) => (
            <div key={item.id} className="break-inside-avoid glass-card overflow-hidden group relative">
              {item.imagenUrl && (
                <img src={item.imagenUrl} alt={item.titulo} className="w-full h-auto object-cover transition-transform duration-500 group-hover:scale-105" />
              )}
              <div className="p-4 border-t border-border-subtle">
                <p className="text-[10px] font-bold text-brand-blue uppercase tracking-wider mb-1">{item.plataforma}</p>
                <p className="text-sm font-semibold text-text-primary">{item.titulo}</p>
                <div className="flex items-center justify-between mt-3">
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${item.estado === 'PUBLICADO' ? 'bg-brand-neon/10 text-brand-neon' : item.estado === 'APROBADO' ? 'bg-blue-500/10 text-blue-400' : 'bg-white/5 text-text-secondary'}`}>
                    {item.estado}
                  </span>
                  <div className="flex gap-2">
                    <button className="p-1.5 hover:bg-white/5 rounded-lg text-text-secondary transition-colors"><Download className="w-3.5 h-3.5" /></button>
                    <button className="p-1.5 hover:bg-white/5 rounded-lg text-text-secondary transition-colors"><Share2 className="w-3.5 h-3.5" /></button>
                    <button className="p-1.5 hover:bg-white/5 rounded-lg text-text-secondary transition-colors"><MoreHorizontal className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
