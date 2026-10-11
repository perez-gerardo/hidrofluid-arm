'use client';

import { useEffect, useRef } from 'react';
import { invalidarRecursos, type Recurso } from './api';

export type { Recurso };

const TODOS: Recurso[] = ['clientes', 'cotizaciones', 'ordenes', 'calendario', 'dashboard', 'users', 'campanas', 'whatsapp', 'agentes'];

type Oyente = { recursos: Set<Recurso>; avisar: () => void };

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
const oyentes = new Set<Oyente>();
let conexion: AbortController | null = null;
let tokenActual: string | null = null;

function invalidar(recursos: Recurso[]) {
  invalidarRecursos(recursos);
  for (const oyente of oyentes) {
    if (recursos.some((r) => oyente.recursos.has(r))) oyente.avisar();
  }
}

/**
 * Lee el flujo SSE con fetch (y no EventSource) para poder mandar el token en el header
 * Authorization en vez de exponerlo en la URL. Se reconecta solo con espera creciente.
 */
async function escuchar(token: string, control: AbortController) {
  let espera = 1_000;
  let huboCorte = false;

  while (!control.signal.aborted) {
    try {
      const res = await fetch(`${API_URL}/api/v1/tiempo-real`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
        cache: 'no-store',
        signal: control.signal,
      });
      if (res.status === 401) return; // sesión vencida: lib/api.ts ya se encarga del logout
      if (!res.ok || !res.body) throw new Error(`SSE ${res.status}`);

      // Durante un corte pudieron perderse avisos: se refresca todo una vez al reconectar
      if (huboCorte) invalidar(TODOS);
      espera = 1_000;

      const lector = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      for (;;) {
        const { value, done } = await lector.read();
        if (done) break;
        buffer += value;
        const bloques = buffer.split('\n\n');
        buffer = bloques.pop() ?? '';
        for (const bloque of bloques) {
          const data = bloque.split('\n').find((linea) => linea.startsWith('data: '));
          if (!bloque.includes('event: cambio') || !data) continue;
          try {
            const { recursos } = JSON.parse(data.slice(6)) as { recursos: Recurso[] };
            invalidar(recursos);
          } catch {
            // Evento mal formado: se ignora
          }
        }
      }
    } catch {
      if (control.signal.aborted) return;
    }
    huboCorte = true;
    await new Promise((resolver) => setTimeout(resolver, espera));
    espera = Math.min(espera * 2, 30_000);
  }
}

export function conectarTiempoReal(token: string | null) {
  if (token === tokenActual) return;
  conexion?.abort();
  conexion = null;
  tokenActual = token;
  if (!token || typeof window === 'undefined') return;
  conexion = new AbortController();
  void escuchar(token, conexion);
}

/**
 * Llama a `alCambiar` cuando otro usuario (u otra pestaña) modifica alguno de los `recursos`.
 * Agrupa ráfagas de avisos en un solo refresco.
 */
export function useTiempoReal(recursos: Recurso[], alCambiar: () => void) {
  const callback = useRef(alCambiar);
  callback.current = alCambiar;
  const clave = recursos.join(',');

  useEffect(() => {
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const oyente: Oyente = {
      recursos: new Set(clave.split(',') as Recurso[]),
      avisar: () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => callback.current(), 250);
      },
    };
    oyentes.add(oyente);
    return () => {
      clearTimeout(temporizador);
      oyentes.delete(oyente);
    };
  }, [clave]);
}
