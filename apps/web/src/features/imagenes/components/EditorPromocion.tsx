'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Loader2, Send, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/arm/ui';

/** Plantillas de diseño inspiradas en las publicidades de equipos de taller: imagen, titular grande y «COTIZA» */
const ESTILOS = {
  oscuro: { nombre: 'Oscuro', fondo: 'rgba(6,15,32,0.78)', titulo: '#FFFFFF', acento: '#E11D2E', texto: '#E2E8F0' },
  marca: { nombre: 'Azul Hidrofluid', fondo: 'rgba(15,38,71,0.82)', titulo: '#FFFFFF', acento: '#1FA3B8', texto: '#E0F2FE' },
  claro: { nombre: 'Claro', fondo: 'rgba(255,255,255,0.86)', titulo: '#0F2647', acento: '#E11D2E', texto: '#1E293B' },
} as const;
type Estilo = keyof typeof ESTILOS;

const MEDIDAS: Record<string, [number, number]> = { '1:1': [1080, 1080], '4:5': [1080, 1350], '9:16': [1080, 1920], '16:9': [1600, 900] };

function cargarImagen(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo cargar la imagen'));
    img.src = src;
  });
}

/** Ajusta un texto a varias líneas dentro de un ancho */
function lineas(ctx: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const palabras = texto.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let actual = '';
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p;
    if (ctx.measureText(prueba).width > ancho && actual) {
      out.push(actual);
      actual = p;
    } else actual = prueba;
  }
  if (actual) out.push(actual);
  return out;
}

/**
 * Editor de la promoción: dibuja sobre la imagen generada el titular, los datos, el botón «COTIZA», el WhatsApp
 * y el logo. Todo se compone en el navegador (canvas) y se descarga o se publica en Facebook.
 */
export default function EditorPromocion({ imagenUrl, formato, onCerrar }: { imagenUrl: string; formato: string; onCerrar: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [titulo, setTitulo] = useState('COMBO PARA TU TALLER');
  const [detalle, setDetalle] = useState('Gata hidráulica 20 t + prensa 10 t · Envíos a todo Lima');
  const [cta, setCta] = useState('COTIZA');
  const [whatsapp, setWhatsapp] = useState('971 537 667');
  const [estilo, setEstilo] = useState<Estilo>('oscuro');
  const [listo, setListo] = useState(false);
  const [error, setError] = useState('');
  const [publicando, setPublicando] = useState(false);

  const dibujar = useCallback(async () => {
    const c = lienzo.current;
    if (!c) return;
    const [w, h] = MEDIDAS[formato] ?? MEDIDAS['1:1'];
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    try {
      const [foto, logo] = await Promise.all([cargarImagen(imagenUrl), cargarImagen('/brand/hidrofluid-logo-transparent.png')]);
      // Foto de fondo a pantalla completa (recorte tipo «cover»)
      const escala = Math.max(w / foto.width, h / foto.height);
      const fw = foto.width * escala;
      const fh = foto.height * escala;
      ctx.drawImage(foto, (w - fw) / 2, (h - fh) / 2, fw, fh);

      const e = ESTILOS[estilo];
      const m = Math.round(w * 0.06);
      // Logo arriba a la izquierda sobre una placa
      const lw = Math.round(w * 0.26);
      const lh = Math.round(lw * (logo.height / logo.width));
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.roundRect(m - 14, m - 12, lw + 28, lh + 24, 18);
      ctx.fill();
      ctx.drawImage(logo, m, m, lw, lh);

      // Textos de abajo hacia arriba: fila de «COTIZA» + WhatsApp, detalle y titular (nunca se pisan)
      const base = Math.min(w, h);
      const tamCta = Math.round(base * 0.062);
      const altoCta = Math.round(tamCta * 1.55);
      const yCta = h - m - altoCta;
      const tamDetalle = Math.round(base * 0.036);
      const tamTitulo = Math.round(base * 0.088);

      ctx.font = `600 ${tamDetalle}px Arial, Helvetica, sans-serif`;
      const ld = lineas(ctx, detalle, w - m * 2).slice(0, 2);
      ctx.font = `800 ${tamTitulo}px Arial, Helvetica, sans-serif`;
      const lt = lineas(ctx, titulo.toUpperCase(), w - m * 2).slice(0, 2);
      const altoDetalle = ld.length * Math.round(tamDetalle * 1.3);
      const altoTitulo = lt.length * Math.round(tamTitulo * 1.05);
      const yDetalle = yCta - Math.round(base * 0.035) - altoDetalle;
      const yTitulo = yDetalle - Math.round(base * 0.015) - altoTitulo;

      // Degradado detrás de los textos para que se lean sobre cualquier foto
      const inicio = Math.max(0, yTitulo - Math.round(base * 0.12));
      const degradado = ctx.createLinearGradient(0, inicio, 0, h);
      degradado.addColorStop(0, 'rgba(0,0,0,0)');
      degradado.addColorStop(0.3, e.fondo);
      degradado.addColorStop(1, e.fondo);
      ctx.fillStyle = degradado;
      ctx.fillRect(0, inicio, w, h - inicio);

      ctx.textBaseline = 'top';
      ctx.fillStyle = e.titulo;
      ctx.font = `800 ${tamTitulo}px Arial, Helvetica, sans-serif`;
      lt.forEach((l, i) => ctx.fillText(l, m, yTitulo + i * Math.round(tamTitulo * 1.05)));
      ctx.fillStyle = e.texto;
      ctx.font = `600 ${tamDetalle}px Arial, Helvetica, sans-serif`;
      ld.forEach((l, i) => ctx.fillText(l, m, yDetalle + i * Math.round(tamDetalle * 1.3)));

      // Botón COTIZA
      ctx.font = `900 ${tamCta}px Arial, Helvetica, sans-serif`;
      const anchoCta = ctx.measureText(cta.toUpperCase()).width + tamCta * 1.2;
      ctx.fillStyle = e.acento;
      ctx.beginPath();
      ctx.roundRect(m, yCta, anchoCta, altoCta, Math.round(altoCta * 0.22));
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textBaseline = 'middle';
      ctx.fillText(cta.toUpperCase(), m + tamCta * 0.6, yCta + altoCta / 2 + 2);

      // WhatsApp a la derecha, en la misma fila
      const tamWa = Math.round(base * 0.04);
      ctx.font = `700 ${tamWa}px Arial, Helvetica, sans-serif`;
      ctx.fillStyle = e.titulo;
      ctx.textAlign = 'right';
      ctx.fillText(`WhatsApp ${whatsapp}`, w - m, yCta + altoCta / 2 + 2);
      ctx.textAlign = 'left';
      setListo(true);
      setError('');
    } catch {
      setError('No se pudo preparar la imagen (¿la copia guardada venció?).');
    }
  }, [imagenUrl, formato, titulo, detalle, cta, whatsapp, estilo]);

  useEffect(() => {
    const t = setTimeout(() => void dibujar(), 150);
    return () => clearTimeout(t);
  }, [dibujar]);

  const comoArchivo = (): Promise<File | null> =>
    new Promise((resolve) => lienzo.current?.toBlob((b) => resolve(b ? new File([b], 'promocion-hidrofluid.png', { type: 'image/png' }) : null), 'image/png'));

  const descargar = async () => {
    const f = await comoArchivo();
    if (!f) return toast('No se pudo exportar la imagen.', 'error');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  // Para publicar se pasa la imagen a la pantalla de Facebook (sessionStorage, solo en este navegador)
  const publicar = async () => {
    setPublicando(true);
    try {
      const f = await comoArchivo();
      if (!f) throw new Error('sin imagen');
      const datos = await new Promise<string>((resolve, reject) => {
        const lector = new FileReader();
        lector.onload = () => resolve(String(lector.result));
        lector.onerror = () => reject(new Error('lectura'));
        lector.readAsDataURL(f);
      });
      try {
        sessionStorage.setItem('hf-promocion', datos);
        sessionStorage.setItem('hf-promocion-texto', `${titulo}\n${detalle}\n📲 Cotiza por WhatsApp: https://wa.me/51${whatsapp.replace(/\D/g, '')}`);
      } catch {
        throw new Error('almacenamiento');
      }
      router.push('/campanas?promocion=1');
    } catch {
      toast('No se pudo pasar la imagen a Facebook. Descárgala y súbela desde allí.', 'error');
      setPublicando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-2 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onCerrar} />
      <div className="animar-menu relative z-10 flex max-h-[calc(100dvh-1rem)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-border-subtle bg-bg-sidebar shadow-2xl">
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3">
          <div>
            <h2 className="text-base font-semibold text-text-primary">Crear promoción</h2>
            <p className="text-xs text-text-secondary">Titular, datos, «COTIZA», WhatsApp y logo sobre la imagen ({formato})</p>
          </div>
          <button onClick={onCerrar} className="rounded-lg p-2 text-text-secondary hover:bg-white/5" aria-label="Cerrar"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 md:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex items-center justify-center rounded-2xl bg-black/30 p-2">
            {!listo && !error && <Loader2 className="h-6 w-6 animate-spin text-text-secondary" />}
            {error && <p className="p-4 text-sm text-red-300">{error}</p>}
            <canvas ref={lienzo} className={cn('max-h-[62dvh] w-auto max-w-full rounded-xl', !listo && 'hidden')} />
          </div>
          <div className="space-y-3">
            <Campo etiqueta="Titular"><input value={titulo} onChange={(e) => setTitulo(e.target.value.slice(0, 60))} className="input-clean" /></Campo>
            <Campo etiqueta="Detalle"><textarea value={detalle} onChange={(e) => setDetalle(e.target.value.slice(0, 120))} rows={2} className="input-clean resize-none" /></Campo>
            <div className="grid grid-cols-2 gap-2">
              <Campo etiqueta="Botón"><input value={cta} onChange={(e) => setCta(e.target.value.slice(0, 14))} className="input-clean" /></Campo>
              <Campo etiqueta="WhatsApp"><input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value.slice(0, 15))} className="input-clean" /></Campo>
            </div>
            <Campo etiqueta="Estilo">
              <div className="flex gap-1.5">
                {(Object.keys(ESTILOS) as Estilo[]).map((k) => (
                  <button key={k} onClick={() => setEstilo(k)} className={cn('flex-1 rounded-xl border px-2 py-1.5 text-xs', estilo === k ? 'nav-pill-active border-transparent' : 'border-border-subtle text-text-secondary hover:bg-white/5')}>
                    {ESTILOS[k].nombre}
                  </button>
                ))}
              </div>
            </Campo>
            <div className="flex flex-col gap-2 pt-2">
              <button onClick={publicar} disabled={!listo || publicando} className="btn-accent justify-center">
                {publicando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Publicar en Facebook
              </button>
              <button onClick={descargar} disabled={!listo} className="flex items-center justify-center gap-2 rounded-full border border-border-subtle px-4 py-2 text-sm text-text-primary hover:bg-white/5 disabled:opacity-50">
                <Download className="h-4 w-4" /> Descargar PNG
              </button>
            </div>
            <p className="text-[11px] text-text-secondary">Se publica desde «Facebook y anuncios»: ahí revisas el texto antes de enviarlo.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-text-secondary">{etiqueta}</span>
      {children}
    </label>
  );
}
