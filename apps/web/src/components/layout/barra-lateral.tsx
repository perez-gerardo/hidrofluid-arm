'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface EstadoBarra {
  /** Escritorio: barra angosta solo con íconos */
  colapsada: boolean;
  alternarColapsada: () => void;
  /** Teléfono y tablet: la barra se abre como cajón encima del contenido */
  cajonAbierto: boolean;
  abrirCajon: () => void;
  cerrarCajon: () => void;
}

const Contexto = createContext<EstadoBarra | null>(null);
const CLAVE = 'hf-barra-colapsada';

export function BarraLateralProvider({ children }: { children: React.ReactNode }) {
  const [colapsada, setColapsada] = useState(false);
  const [cajonAbierto, setCajonAbierto] = useState(false);

  // La preferencia es de cada navegador; si el almacenamiento falla, se queda expandida
  useEffect(() => {
    try {
      setColapsada(window.localStorage.getItem(CLAVE) === '1');
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  const alternarColapsada = useCallback(() => {
    setColapsada((actual) => {
      try {
        window.localStorage.setItem(CLAVE, actual ? '0' : '1');
      } catch {
        /* sin almacenamiento */
      }
      return !actual;
    });
  }, []);

  const abrirCajon = useCallback(() => setCajonAbierto(true), []);
  const cerrarCajon = useCallback(() => setCajonAbierto(false), []);

  return (
    <Contexto.Provider value={{ colapsada, alternarColapsada, cajonAbierto, abrirCajon, cerrarCajon }}>
      <div className={colapsada ? 'barra-colapsada' : 'barra-expandida'}>{children}</div>
    </Contexto.Provider>
  );
}

export function useBarraLateral() {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useBarraLateral debe usarse dentro de BarraLateralProvider');
  return ctx;
}
