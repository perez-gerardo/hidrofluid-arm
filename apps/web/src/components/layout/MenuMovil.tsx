'use client';

import { createContext, useContext, useEffect, useState } from 'react';

interface MenuMovilContexto {
  /** Menú lateral abierto como cajón (solo en pantallas pequeñas) */
  abierto: boolean;
  setAbierto: (valor: boolean) => void;
}

const Contexto = createContext<MenuMovilContexto>({ abierto: false, setAbierto: () => undefined });

export function MenuMovilProvider({ children }: { children: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return <Contexto.Provider value={{ abierto, setAbierto }}>{children}</Contexto.Provider>;
}

export const useMenuMovil = () => useContext(Contexto);

/** true cuando la pantalla es de teléfono (< 768 px): el menú pasa de columna fija a cajón */
export function useEsMovil() {
  const [movil, setMovil] = useState(false);
  useEffect(() => {
    const consulta = window.matchMedia('(max-width: 767px)');
    const actualizar = () => setMovil(consulta.matches);
    actualizar();
    consulta.addEventListener('change', actualizar);
    return () => consulta.removeEventListener('change', actualizar);
  }, []);
  return movil;
}
