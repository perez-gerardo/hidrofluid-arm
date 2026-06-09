'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { DEFAULT_CUSTOM_COLOR, hexToRgb, hslToHex, rgbToHsl } from '@/lib/themeColors';

interface InteractiveColorPickerProps {
  color: string;
  onChange: (hex: string) => void;
  compact?: boolean;
}

export default function InteractiveColorPicker({ color, onChange, compact }: InteractiveColorPickerProps) {
  const slRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const draggingSl = useRef(false);
  const draggingHue = useRef(false);

  const rgb = hexToRgb(color);
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const [hue, setHue] = useState(hsl.h);
  const [sat, setSat] = useState(hsl.s);
  const [light, setLight] = useState(hsl.l);

  useEffect(() => {
    const rgb2 = hexToRgb(color);
    const h2 = rgbToHsl(rgb2.r, rgb2.g, rgb2.b);
    setHue(h2.h);
    setSat(h2.s);
    setLight(h2.l);
  }, [color]);

  const emit = useCallback(
    (h: number, s: number, l: number) => {
      onChange(hslToHex(h, s, l));
    },
    [onChange],
  );

  const pickSl = useCallback(
    (clientX: number, clientY: number) => {
      const el = slRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const s = clamp01((clientX - rect.left) / rect.width);
      const l = clamp01(1 - (clientY - rect.top) / rect.height);
      setSat(s);
      setLight(l);
      emit(hue, s, l);
    },
    [emit, hue],
  );

  const pickHue = useCallback(
    (clientX: number) => {
      const el = hueRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const h = clamp01((clientX - rect.left) / rect.width) * 360;
      setHue(h);
      emit(h, sat, light);
    },
    [emit, sat, light],
  );

  useEffect(() => {
    const onMove = (e: MouseEvent | TouchEvent) => {
      const point = 'touches' in e ? e.touches[0] : e;
      if (draggingSl.current) pickSl(point.clientX, point.clientY);
      if (draggingHue.current) pickHue(point.clientX);
    };
    const onUp = () => {
      draggingSl.current = false;
      draggingHue.current = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove);
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
  }, [pickHue, pickSl]);

  const hueColor = hslToHex(hue, 1, 0.5);
  const current = hslToHex(hue, sat, light);

  return (
    <div className={cn('space-y-3', compact && 'space-y-2')}>
      <p className="text-[10px] font-bold uppercase tracking-widest text-text-secondary">
        Color del sistema
      </p>

      {/* Cuadro saturación / luminosidad */}
      <div
        ref={slRef}
        className="relative h-28 w-full cursor-crosshair overflow-hidden rounded-xl border border-border-subtle touch-none"
        style={{ backgroundColor: hueColor }}
        onMouseDown={(e) => {
          draggingSl.current = true;
          pickSl(e.clientX, e.clientY);
        }}
        onTouchStart={(e) => {
          draggingSl.current = true;
          const t = e.touches[0];
          pickSl(t.clientX, t.clientY);
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-white to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
        <div
          className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md"
          style={{
            left: `${sat * 100}%`,
            top: `${(1 - light) * 100}%`,
            backgroundColor: current,
          }}
        />
      </div>

      {/* Barra de tono (arcoiris) */}
      <div
        ref={hueRef}
        className="relative h-3 w-full cursor-pointer rounded-full touch-none"
        style={{
          background:
            'linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)',
        }}
        onMouseDown={(e) => {
          draggingHue.current = true;
          pickHue(e.clientX);
        }}
        onTouchStart={(e) => {
          draggingHue.current = true;
          pickHue(e.touches[0].clientX);
        }}
      >
        <div
          className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
          style={{ left: `${(hue / 360) * 100}%`, backgroundColor: hueColor }}
        />
      </div>

      {/* Preview + hex */}
      <div className="flex items-center gap-2">
        <div
          className="h-9 w-9 shrink-0 rounded-lg border border-border-subtle shadow-inner"
          style={{ backgroundColor: current }}
        />
        <input
          type="text"
          value={current.toUpperCase()}
          onChange={(e) => {
            const v = e.target.value.trim();
            if (/^#[0-9A-Fa-f]{6}$/.test(v)) onChange(v);
          }}
          className="flex-1 rounded-lg border border-border-subtle bg-white/5 px-2 py-1.5 font-mono text-xs text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-copper"
        />
      </div>
      {!compact && (
        <p className="text-[10px] leading-relaxed text-text-secondary">
          Arrastra en la paleta o en la barra de colores. El dashboard cambia al instante.
        </p>
      )}
    </div>
  );
}

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}
