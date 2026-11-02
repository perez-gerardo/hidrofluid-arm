'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

// Las fotos viven en apps/web/public/login (son las mismas de la página web de Hidrofluid).
const companyImages = [
  { src: '/login/login-taller.jpg', alt: 'Taller moderno de Hidrofluid con prensa, pluma, elevador de tijera y gatas' },
  { src: '/login/login-reparacion.jpg', alt: 'Técnico de Hidrofluid reparando una gata de transmisión' },
  { src: '/login/login-fabricacion.jpg', alt: 'Soldador fabricando una prensa hidráulica en el taller' },
  { src: '/login/login-hidrolavadoras.jpg', alt: 'Técnico dando mantenimiento a una hidrolavadora industrial' },
  { src: '/login/login-montacargas.jpg', alt: 'Técnico revisando una estoca eléctrica en almacén' },
];

const SEGUNDOS_POR_IMAGEN = 6;

/**
 * Fondo de pantalla completa del login. Está aislado del formulario: el intervalo solo vuelve a dibujar este
 * componente, no los campos ni el estado de envío. Quien lo usa debe darle un contenedor `relative` con tamaño.
 */
export default function CompanyImageCarousel() {
  const [actual, setActual] = useState(0);

  useEffect(() => {
    // Quien pidió menos movimiento (accesibilidad) no ve el cambio automático de fotos
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setActual((i) => (i + 1) % companyImages.length), SEGUNDOS_POR_IMAGEN * 1000);
    return () => clearInterval(timer);
  }, [actual]);

  return (
    <>
      {/* Solo la imagen activa y la siguiente están en el DOM, para la transición suave */}
      {[actual, (actual + 1) % companyImages.length].map((indice, i) => {
        const imagen = companyImages[indice];
        return (
          <Image
            key={imagen.src}
            src={imagen.src}
            alt={i === 0 ? imagen.alt : ''}
            fill
            priority={i === 0}
            sizes="100vw"
            className={cn('object-cover transition-opacity duration-1000 ease-in-out', i === 0 ? 'opacity-100' : 'opacity-0')}
          />
        );
      })}

      <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 gap-2" role="tablist" aria-label="Fotos de la empresa">
        {companyImages.map((imagen, i) => (
          <button
            key={imagen.src}
            type="button"
            role="tab"
            aria-selected={i === actual}
            aria-label={`Ver foto ${i + 1}`}
            onClick={() => setActual(i)}
            className={cn('h-1.5 rounded-full transition-all', i === actual ? 'w-6 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80')}
          />
        ))}
      </div>
    </>
  );
}
