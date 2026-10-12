'use client';

import { useEffect } from 'react';

/**
 * Escape cierra la ventana emergente que esté arriba. Todas las ventanas del sistema comparten la misma
 * estructura (contenedor "fixed inset-0" con un fondo "absolute inset-0" que cierra al hacer clic), así que
 * en vez de repetir un manejador de teclado en cada una se "hace clic" en el fondo de la última abierta.
 */
export default function CierraConEscape() {
  useEffect(() => {
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const fondos = document.querySelectorAll<HTMLElement>('div.fixed.inset-0 > div.absolute.inset-0');
      const ultimo = fondos[fondos.length - 1];
      if (!ultimo) return;
      e.preventDefault();
      ultimo.click();
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  }, []);
  return null;
}
