import axios, { AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { getSession, signOut } from 'next-auth/react';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001',
  headers: { 'Content-Type': 'application/json' },
});

type CacheEntry = {
  data: unknown;
  expiresAt: number;
  staleUntil: number;
};

type CachedGetOptions = {
  ttlMs?: number;
  staleMs?: number;
  force?: boolean;
  persist?: boolean;
  config?: AxiosRequestConfig;
};

let accessToken: string | null = null;
let sessionPromise: Promise<Awaited<ReturnType<typeof getSession>>> | null = null;

const DEFAULT_CACHE_TTL_MS = 2 * 60_000;
const DEFAULT_STALE_TTL_MS = 10 * 60_000;
const STORAGE_PREFIX = 'hf-api-cache:';
const responseCache = new Map<string, CacheEntry>();
const inFlightGetRequests = new Map<string, Promise<AxiosResponse>>();

function normalizeCacheKey(url: string, config?: AxiosRequestConfig) {
  const params = config?.params ? JSON.stringify(config.params) : '';
  return `${url}::${params}`;
}

function createCachedResponse<T>(data: T, config?: AxiosRequestConfig): AxiosResponse<T> {
  return {
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config: {
      headers: {},
      ...(config ?? {}),
    } as InternalAxiosRequestConfig,
    request: undefined,
  };
}

function isBrowser() {
  return typeof window !== 'undefined';
}

function toStorageKey(cacheKey: string) {
  return `${STORAGE_PREFIX}${cacheKey}`;
}

function loadPersistentCache(cacheKey: string) {
  if (!isBrowser()) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(toStorageKey(cacheKey));
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as CacheEntry;
    if (!parsed || typeof parsed.expiresAt !== 'number' || typeof parsed.staleUntil !== 'number') {
      window.localStorage.removeItem(toStorageKey(cacheKey));
      return null;
    }

    responseCache.set(cacheKey, parsed);
    return parsed;
  } catch {
    window.localStorage.removeItem(toStorageKey(cacheKey));
    return null;
  }
}

function persistCache(cacheKey: string, entry: CacheEntry) {
  if (!isBrowser()) {
    return;
  }

  try {
    window.localStorage.setItem(toStorageKey(cacheKey), JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors silently; memory cache still works.
  }
}

function clearPersistentCache(cacheKey?: string) {
  if (!isBrowser()) {
    return;
  }

  if (!cacheKey) {
    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const key = window.localStorage.key(index);
      if (key?.startsWith(STORAGE_PREFIX)) {
        window.localStorage.removeItem(key);
      }
    }
    return;
  }

  window.localStorage.removeItem(toStorageKey(cacheKey));
}

function refreshInBackground<T>(cacheKey: string, url: string, options: CachedGetOptions) {
  if (inFlightGetRequests.has(cacheKey)) {
    return;
  }

  const ttlMs = options.ttlMs ?? DEFAULT_CACHE_TTL_MS;
  const staleMs = options.staleMs ?? DEFAULT_STALE_TTL_MS;

  const request = api.get<T>(url, options.config).then((response) => {
    const shouldCache = ttlMs > 0 && response.config.responseType !== 'blob';
    if (shouldCache) {
      const entry: CacheEntry = {
        data: response.data,
        expiresAt: Date.now() + ttlMs,
        staleUntil: Date.now() + ttlMs + staleMs,
      };
      responseCache.set(cacheKey, entry);
      if (options.persist !== false) {
        persistCache(cacheKey, entry);
      }
    }
    return response;
  }).finally(() => {
    inFlightGetRequests.delete(cacheKey);
  });

  inFlightGetRequests.set(cacheKey, request as Promise<AxiosResponse>);
}

async function resolveAccessToken() {
  if (accessToken) {
    return accessToken;
  }

  if (!sessionPromise) {
    sessionPromise = getSession().finally(() => {
      sessionPromise = null;
    });
  }

  const session = await sessionPromise;
  accessToken = session?.user?.accessToken ?? null;

  return accessToken;
}

export function setApiAccessToken(token: string | null) {
  accessToken = token;
}

export function clearApiCache(prefix?: string) {
  if (!prefix) {
    responseCache.clear();
    inFlightGetRequests.clear();
    clearPersistentCache();
    return;
  }

  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) {
      responseCache.delete(key);
      clearPersistentCache(key);
    }
  }

  for (const key of inFlightGetRequests.keys()) {
    if (key.startsWith(prefix)) {
      inFlightGetRequests.delete(key);
    }
  }
}

/** Conjuntos de datos que se invalidan juntos (mismos nombres que TiempoRealService en la API) */
export type Recurso = 'clientes' | 'cotizaciones' | 'ordenes' | 'calendario' | 'dashboard' | 'users' | 'campanas' | 'whatsapp' | 'agentes';

const PREFIJOS_CACHE: Record<Recurso, string[]> = {
  clientes: ['/api/v1/clientes'],
  cotizaciones: ['/api/v1/cotizaciones'],
  ordenes: ['/api/v1/ordenes'],
  calendario: ['/api/v1/calendario', '/api/v1/actividades'],
  dashboard: ['/api/v1/dashboard'],
  users: ['/api/v1/users'],
  campanas: ['/api/v1/campanas'],
  whatsapp: ['/api/v1/whatsapp'],
  agentes: ['/api/v1/agentes'],
};

// Espejo de AFECTADOS en apps/api/src/modules/tiempo-real/tiempo-real.service.ts
const AFECTADOS: Record<string, Recurso[]> = {
  clientes: ['clientes', 'dashboard'],
  prospeccion: ['clientes', 'dashboard'],
  cotizaciones: ['cotizaciones', 'clientes', 'dashboard'],
  ordenes: ['ordenes', 'cotizaciones', 'calendario', 'dashboard'],
  actividades: ['calendario', 'clientes'],
  users: ['users', 'ordenes'],
  campanas: ['campanas', 'dashboard'],
  whatsapp: ['whatsapp', 'clientes', 'dashboard'],
  agentes: ['agentes', 'calendario', 'clientes', 'campanas', 'dashboard'],
};

const SIN_CAMBIOS = [/^cotizaciones\/vista-previa$/, /^prospeccion\/buscar$/, /^meta\/credenciales\/probar$/];

export function invalidarRecursos(recursos: Recurso[]) {
  for (const recurso of recursos) {
    for (const prefijo of PREFIJOS_CACHE[recurso]) clearApiCache(prefijo);
  }
}

/** Recursos que quedan viejos tras una escritura en `url`; undefined si la ruta no es conocida */
function recursosDeEscritura(url: string): Recurso[] | undefined {
  const ruta = url.replace(/^https?:\/\/[^/]+/, '').replace(/^\/api\/v1\//, '').split('?')[0];
  if (SIN_CAMBIOS.some((patron) => patron.test(ruta))) return [];
  return AFECTADOS[ruta.split('/')[0]];
}

export async function cachedGet<T>(url: string, options: CachedGetOptions = {}) {
  const ttlMs = options.ttlMs ?? DEFAULT_CACHE_TTL_MS;
  const staleMs = options.staleMs ?? DEFAULT_STALE_TTL_MS;
  const cacheKey = normalizeCacheKey(url, options.config);
  const now = Date.now();

  if (!options.force) {
    const cached = responseCache.get(cacheKey) ?? (options.persist !== false ? loadPersistentCache(cacheKey) : null);
    if (cached && cached.expiresAt > now) {
      return createCachedResponse(cached.data as T, options.config);
    }

    if (cached && cached.staleUntil > now) {
      refreshInBackground<T>(cacheKey, url, options);
      return createCachedResponse(cached.data as T, options.config);
    }

    const pending = inFlightGetRequests.get(cacheKey);
    if (pending) {
      return pending as Promise<AxiosResponse<T>>;
    }
  }

  const request = api.get<T>(url, options.config).then((response) => {
    const shouldCache = ttlMs > 0 && response.config.responseType !== 'blob';
    if (shouldCache) {
      const entry: CacheEntry = {
        data: response.data,
        expiresAt: Date.now() + ttlMs,
        staleUntil: Date.now() + ttlMs + staleMs,
      };
      responseCache.set(cacheKey, entry);
      if (options.persist !== false) {
        persistCache(cacheKey, entry);
      }
    }
    return response;
  }).finally(() => {
    inFlightGetRequests.delete(cacheKey);
  });

  inFlightGetRequests.set(cacheKey, request as Promise<AxiosResponse>);
  return request;
}

api.interceptors.request.use(async (config) => {
  const token = await resolveAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => {
    if (res.data?.datos !== undefined) {
      res.data = res.data.datos;
    }

    const method = res.config.method?.toLowerCase();
    // Solo se invalida lo que la escritura pudo cambiar (antes se borraba toda la caché, y la
    // vista previa del editor de cotizaciones la vaciaba en cada tecla)
    if (method && method !== 'get') {
      const recursos = recursosDeEscritura(res.config.url ?? '');
      if (recursos) invalidarRecursos(recursos);
      else clearApiCache();
    }

    return res;
  },
  async (error) => {
    if (error.response?.status === 401) {
      accessToken = null;
      clearApiCache();
      await signOut({ callbackUrl: '/login' });
    }
    return Promise.reject(error);
  },
);

export default api;
