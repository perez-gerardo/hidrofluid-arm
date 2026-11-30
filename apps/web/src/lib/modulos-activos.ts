'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { cachedGet } from '@/lib/api';
import type { ModulosActivos } from '@/lib/navegacion';

/**
 * Qué módulos opcionales (Correo, Estudio de imágenes) ya tienen su conexión lista. Se consulta una vez por
 * minuto como mucho; el técnico no los usa, así que para él no se pregunta.
 */
export function useModulosActivos(): ModulosActivos {
  const { data: session, status } = useSession();
  const rol = (session?.user as { rol?: string } | undefined)?.rol;
  const [activos, setActivos] = useState<ModulosActivos>({});

  useEffect(() => {
    if (status !== 'authenticated' || rol === 'TECNICO') return;
    let vigente = true;
    cachedGet<ModulosActivos>('/api/v1/integraciones/modulos', { ttlMs: 60_000 })
      .then(({ data }) => vigente && setActivos(data))
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
  }, [status, rol]);

  return activos;
}
