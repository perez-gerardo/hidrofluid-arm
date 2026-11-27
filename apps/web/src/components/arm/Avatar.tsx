'use client';

import { useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';

// Correos gratuitos: su dominio no dice nada de la empresa, así que no se busca su ícono
const CORREOS_PUBLICOS = new Set([
  'gmail.com', 'hotmail.com', 'outlook.com', 'outlook.es', 'live.com', 'yahoo.com', 'yahoo.es', 'icloud.com', 'me.com',
  'msn.com', 'aol.com', 'proton.me', 'protonmail.com', 'hotmail.es', 'gmx.com', 'mail.com', 'zoho.com', 'tecsup.edu.pe',
]);

const COLORES = [
  ['#2F8FF5', '#22B8CF'],
  ['#6366F1', '#22B8CF'],
  ['#0EA5E9', '#10B981'],
  ['#F59E0B', '#EF4444'],
  ['#8B5CF6', '#EC4899'],
  ['#14B8A6', '#2F8FF5'],
  ['#F97316', '#F59E0B'],
];

/** Dominio útil para buscar el logo: el del sitio web o, si no hay, el del correo corporativo */
export function dominioDe(sitioWeb?: string | null, correo?: string | null): string | null {
  if (sitioWeb) {
    try {
      const u = new URL(/^https?:\/\//i.test(sitioWeb) ? sitioWeb : `https://${sitioWeb}`);
      return u.hostname.replace(/^www\./, '');
    } catch {
      /* sitio mal escrito */
    }
  }
  const dominio = correo?.split('@')[1]?.trim().toLowerCase();
  return dominio && !CORREOS_PUBLICOS.has(dominio) ? dominio : null;
}

export function iniciales(nombre: string) {
  const limpio = nombre.replace(/\b(s\.?a\.?c?\.?|e\.?i\.?r\.?l\.?|s\.?r\.?l\.?)\b/gi, '').trim();
  const partes = limpio.split(/\s+/).filter((p) => /[a-záéíóúñ0-9]/i.test(p));
  return ((partes[0]?.[0] ?? '?') + (partes[1]?.[0] ?? '')).toUpperCase();
}

function colorDe(texto: string) {
  let h = 0;
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return COLORES[h % COLORES.length];
}

/**
 * Foto de un contacto o empresa: su foto/logo guardado → el ícono de su sitio web (o del dominio de su correo)
 * → sus iniciales sobre un degradado. Si una imagen no carga, pasa a la siguiente opción.
 */
export default function Avatar({
  nombre,
  fotoUrl,
  sitioWeb,
  correo,
  size = 40,
  className,
  cuadrado,
}: {
  nombre: string;
  fotoUrl?: string | null;
  sitioWeb?: string | null;
  correo?: string | null;
  size?: number;
  className?: string;
  /** Esquinas redondeadas en vez de círculo (logos de empresa) */
  cuadrado?: boolean;
}) {
  const fuentes = useMemo(() => {
    const lista: string[] = [];
    if (fotoUrl && /^https:\/\//i.test(fotoUrl)) lista.push(fotoUrl);
    const dominio = dominioDe(sitioWeb, correo);
    if (dominio) lista.push(`https://icons.duckduckgo.com/ip3/${dominio}.ico`);
    return lista;
  }, [fotoUrl, sitioWeb, correo]);
  const [indice, setIndice] = useState(0);
  useEffect(() => setIndice(0), [fuentes]);

  const [a, b] = colorDe(nombre || '?');
  const radio = cuadrado ? Math.round(size * 0.28) : size;
  const fuente = fuentes[indice];

  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden font-semibold text-white', className)}
      style={{ width: size, height: size, borderRadius: radio, backgroundImage: fuente ? undefined : `linear-gradient(135deg, ${a}, ${b})`, fontSize: Math.max(10, size * 0.36) }}
      aria-hidden
    >
      {fuente ? (
        <span className="flex h-full w-full items-center justify-center bg-white" style={{ padding: fuente.includes('duckduckgo') ? size * 0.18 : 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={fuente}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className={cn('h-full w-full', fuente.includes('duckduckgo') ? 'object-contain' : 'object-cover')}
            onError={() => setIndice((i) => i + 1)}
            onLoad={(e) => {
              // Algunos sitios devuelven un ícono vacío de 1×1: se toma como si no hubiera logo
              if ((e.currentTarget.naturalWidth || 0) < 8) setIndice((i) => i + 1);
            }}
          />
        </span>
      ) : (
        iniciales(nombre || '?')
      )}
    </span>
  );
}

/** Recorte de mapa de OpenStreetMap centrado en un punto (tarjetas de prospectos sin logo) */
export function MiniMapa({ lat, lng, zoom = 16, className }: { lat: number; lng: number; zoom?: number; className?: string }) {
  const n = 2 ** zoom;
  const x = ((lng + 180) / 360) * n;
  const rad = (lat * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  // Posición del punto dentro de la baldosa de 256 px, para centrarla
  const dx = (x - tx) * 256;
  const dy = (y - ty) * 256;
  return (
    <span className={cn('relative block overflow-hidden bg-slate-200', className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`}
        alt=""
        loading="lazy"
        className="absolute max-w-none"
        style={{ width: 256, height: 256, left: `calc(50% - ${dx}px)`, top: `calc(50% - ${dy}px)` }}
      />
      <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow" style={{ background: 'var(--accent-primary)' }} />
      <span className="absolute bottom-0 right-0 bg-white/80 px-1 text-[8px] leading-tight text-slate-600">© OpenStreetMap</span>
    </span>
  );
}
