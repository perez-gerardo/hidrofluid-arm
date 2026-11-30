'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface EstadoBarra {
  /** Escritorio: el menú está guardado (oculto) y se abre como cajón, igual que en el teléfono */
  guardada: boolean;
  guardar: () => void;
  fijar: () => void;
  /** Ya se leyó la preferencia: recién ahí se animan los cambios, para que no se mueva al cargar */
  lista: boolean;
  cajonAbierto: boolean;
  abrirCajon: () => void;
  cerrarCajon: () => void;
}

const Contexto = createContext<EstadoBarra | null>(null);
const CLAVE = 'hf-barra-guardada';

export function BarraLateralProvider({ children }: { children: React.ReactNode }) {
  const [guardada, setGuardada] = useState(false);
  const [lista, setLista] = useState(false);
  const [cajonAbierto, setCajonAbierto] = useState(false);

  // La preferencia es de cada navegador; si el almacenamiento falla, el menú queda a la vista
  useEffect(() => {
    try {
      setGuardada(window.localStorage.getItem(CLAVE) === '1');
    } catch {
      /* sin almacenamiento */
    }
    const cuadro = window.requestAnimationFrame(() => setLista(true));
    return () => window.cancelAnimationFrame(cuadro);
  }, []);

  const recordar = useCallback((valor: boolean) => {
    setGuardada(valor);
    setCajonAbierto(false);
    try {
      window.localStorage.setItem(CLAVE, valor ? '1' : '0');
    } catch {
      /* sin almacenamiento */
    }
  }, []);

  const guardar = useCallback(() => recordar(true), [recordar]);
  const fijar = useCallback(() => recordar(false), [recordar]);
  const abrirCajon = useCallback(() => setCajonAbierto(true), []);
  const cerrarCajon = useCallback(() => setCajonAbierto(false), []);

  return (
    <Contexto.Provider value={{ guardada, guardar, fijar, lista, cajonAbierto, abrirCajon, cerrarCajon }}>
      <div className={guardada ? 'barra-guardada' : 'barra-fija'}>{children}</div>
    </Contexto.Provider>
  );
}

export function useBarraLateral() {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error('useBarraLateral debe usarse dentro de BarraLateralProvider');
  return ctx;
}
