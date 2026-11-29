'use client';

import { KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Building2, ClipboardList, FileText, Loader2, Search, UserRound, X } from 'lucide-react';
import api, { cachedGet } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Cliente, Cotizacion, OrdenTrabajo, User } from '@/types/domain';

const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const coincide = (q: string, ...campos: (string | null | undefined)[]) => campos.some((c) => c && normalizar(c).includes(q));

const MODULOS = [
  { keys: ['cliente', 'clientes', 'crm', 'ruc'], href: '/clientes', label: 'Clientes' },
  { keys: ['cotizacion', 'cotizaciones', 'presupuesto', 'factura', 'boleta'], href: '/cotizaciones', label: 'Cotizaciones' },
  { keys: ['orden', 'ordenes', 'ot', 'trabajo', 'servicio'], href: '/ordenes', label: 'Trabajos' },
  { keys: ['prospecto', 'prospeccion', 'reclutamiento', 'reclutar', 'geoscraper', 'mapa', 'geo'], href: '/prospeccion', label: 'Reclutamiento de clientes' },
  { keys: ['base', 'datos', 'tablas', 'registros', 'exportar'], href: '/base-datos', label: 'Base de datos' },
  { keys: ['cartera', 'historial', 'empresas'], href: '/cartera', label: 'Clientes (cartera)' },
  { keys: ['obra', 'obras', 'mapa', 'fabricacion', 'taller'], href: '/obras', label: 'Mapa de trabajos' },
  { keys: ['calendario', 'agenda', 'visita', 'llamada', 'actividad'], href: '/calendario', label: 'Calendario' },
  { keys: ['tecnico', 'usuario', 'usuarios', 'personal', 'staff'], href: '/staff', label: 'Usuarios' },
  { keys: ['agente', 'agentes', 'arm', 'decision'], href: '/agentes', label: 'Centro de Agentes' },
  { keys: ['campana', 'campanas', 'anuncio'], href: '/campanas', label: 'Campañas' },
  { keys: ['meta', 'facebook', 'instagram', 'ads', 'ctr', 'cpc'], href: '/meta-ads', label: 'Meta Ads' },
  { keys: ['lead', 'leads', 'pipeline', 'kanban', 'embudo'], href: '/leads', label: 'Leads' },
  { keys: ['whatsapp', 'chat', 'mensaje', 'conversacion'], href: '/whatsapp', label: 'WhatsApp' },
  { keys: ['configuracion', 'integracion', 'empresa'], href: '/configuracion', label: 'Configuración' },
  { keys: ['web', 'pagina', 'landing', 'destacados', 'aviso', 'vitrina'], href: '/pagina-web', label: 'Página web' },
  { keys: ['correo', 'correos', 'email', 'zoho', 'bandeja', 'inbox'], href: '/correo', label: 'Correo' },
  { keys: ['imagen', 'imagenes', 'higgsfield', 'promocion', 'diseño', 'estudio'], href: '/imagenes', label: 'Estudio de imágenes' },
  { keys: ['cerebro', 'asistente', 'ia', 'pregunta', 'claude'], href: '/asistente', label: 'Cerebro' },
];

type Tipo = 'CLIENTE' | 'COTIZACION' | 'ORDEN' | 'TECNICO' | 'MODULO';

interface Resultado {
  clave: string;
  tipo: Tipo;
  titulo: string;
  detalle: string;
  href: string;
}

const GRUPOS: { tipo: Tipo; titulo: string; icono: typeof Building2 }[] = [
  { tipo: 'CLIENTE', titulo: 'Clientes', icono: Building2 },
  { tipo: 'COTIZACION', titulo: 'Cotizaciones', icono: FileText },
  { tipo: 'ORDEN', titulo: 'Órdenes de trabajo', icono: ClipboardList },
  { tipo: 'TECNICO', titulo: 'Técnicos', icono: UserRound },
  { tipo: 'MODULO', titulo: 'Ir a', icono: ArrowRight },
];

const POR_GRUPO = 4;

/** Módulos cuyo nombre o palabra clave EMPIEZA con lo escrito ("Santiago" ya no abre Agentes por el "ia") */
function modulosQueCoinciden(q: string): Resultado[] {
  if (q.length < 2) return [];
  return MODULOS.filter((m) => normalizar(m.label).startsWith(q) || m.keys.some((k) => k.startsWith(q))).map((m) => ({
    clave: `m-${m.href}`, tipo: 'MODULO' as const, titulo: m.label, detalle: 'Abrir módulo', href: m.href,
  }));
}

export default function BuscadorGlobal({ rol }: { rol: string }) {
  const router = useRouter();
  const contenedor = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const peticion = useRef(0);
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [datos, setDatos] = useState<Resultado[]>([]);
  const [activo, setActivo] = useState(0);
  const esTecnico = rol === 'TECNICO';

  const q = normalizar(texto);

  const buscar = useCallback(async (consulta: string, original: string) => {
    const id = ++peticion.current;
    setCargando(true);
    const salida: Resultado[] = [];

    // Cada fuente falla por separado: si una no responde, las otras igual se muestran
    const [clientes, cotizaciones, ordenes, tecnicos] = await Promise.allSettled([
      esTecnico ? Promise.resolve(null) : api.get<{ datos: Cliente[] }>(`/api/v1/clientes?buscar=${encodeURIComponent(original)}&limite=${POR_GRUPO}`),
      esTecnico ? Promise.resolve(null) : cachedGet<Cotizacion[]>('/api/v1/cotizaciones', { ttlMs: 30_000 }),
      cachedGet<OrdenTrabajo[]>(esTecnico ? '/api/v1/ordenes/mis-ordenes' : '/api/v1/ordenes', { ttlMs: 30_000 }),
      esTecnico ? Promise.resolve(null) : cachedGet<User[]>('/api/v1/users/tecnicos', { ttlMs: 30_000 }),
    ]);

    if (clientes.status === 'fulfilled' && clientes.value) {
      clientes.value.data.datos.slice(0, POR_GRUPO).forEach((c) =>
        salida.push({
          clave: `c-${c.id}`,
          tipo: 'CLIENTE',
          titulo: c.nombre,
          detalle: [c.ruc ? `RUC ${c.ruc}` : c.dni ? `DNI ${c.dni}` : null, c.rubro, c.telefono].filter(Boolean).join(' · ') || 'Cliente',
          href: `/clientes?id=${c.id}`,
        }));
    }
    if (cotizaciones.status === 'fulfilled' && cotizaciones.value) {
      cotizaciones.value.data
        .filter((c) => coincide(consulta, c.numero, c.cliente?.nombre, c.cliente?.ruc, c.cliente?.dni, c.descripcion))
        .slice(0, POR_GRUPO)
        .forEach((c) => salida.push({
          clave: `q-${c.id}`,
          tipo: 'COTIZACION',
          titulo: c.numero,
          detalle: `${c.cliente?.nombre ?? ''} · ${c.estado.toLowerCase().replace('_', ' ')}`,
          href: `/cotizaciones?buscar=${encodeURIComponent(c.numero)}`,
        }));
    }
    if (ordenes.status === 'fulfilled' && ordenes.value) {
      ordenes.value.data
        .filter((o) => coincide(consulta, o.numero, o.cliente?.nombre, o.problemaReportado, o.tecnico ? `${o.tecnico.nombre} ${o.tecnico.apellido}` : null))
        .slice(0, POR_GRUPO)
        .forEach((o) => salida.push({
          clave: `o-${o.id}`,
          tipo: 'ORDEN',
          titulo: o.numero,
          detalle: `${o.cliente?.nombre ?? ''} · ${o.estado.toLowerCase().replace('_', ' ')}`,
          href: `/ordenes?id=${o.id}`,
        }));
    }
    if (tecnicos.status === 'fulfilled' && tecnicos.value) {
      tecnicos.value.data
        .filter((t) => coincide(consulta, `${t.nombre} ${t.apellido}`, t.email))
        .slice(0, POR_GRUPO)
        .forEach((t) => salida.push({
          clave: `t-${t.id}`,
          tipo: 'TECNICO',
          titulo: `${t.nombre} ${t.apellido}`,
          detalle: 'Ver sus órdenes de trabajo',
          href: `/ordenes?tecnicoId=${t.id}`,
        }));
    }

    if (id !== peticion.current) return; // llegó una búsqueda más nueva
    setDatos([...salida, ...modulosQueCoinciden(consulta)]);
    setActivo(0);
    setCargando(false);
  }, [esTecnico]);

  useEffect(() => {
    if (q.length < 2) {
      peticion.current++;
      setDatos([]);
      setCargando(false);
      return;
    }
    const t = setTimeout(() => void buscar(q, texto.trim()), 250);
    return () => clearTimeout(t);
  }, [q, texto, buscar]);

  // Cierra al hacer clic fuera
  useEffect(() => {
    const fuera = (e: MouseEvent) => { if (!contenedor.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, []);

  const ir = (href: string) => {
    setAbierto(false);
    setTexto('');
    router.push(href);
  };

  const teclado = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { setAbierto(false); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setAbierto(true); setActivo((a) => Math.min(datos.length - 1, a + 1)); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((a) => Math.max(0, a - 1)); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (q.length < 2) return;
    // Enter abre el resultado resaltado; sin resultados, busca el texto en Clientes
    const elegido = datos[activo];
    ir(elegido ? elegido.href : `/clientes?buscar=${encodeURIComponent(texto.trim())}`);
  };

  // Atajo: ⌘K / Ctrl+K o "/" enfocan el buscador desde cualquier pantalla
  useEffect(() => {
    const alTeclear = (e: globalThis.KeyboardEvent) => {
      const enCampo = e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !enCampo)) {
        if (!campo.current || campo.current.offsetParent === null) return;
        e.preventDefault();
        campo.current.focus();
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, []);

  const agrupado = useMemo(
    () => GRUPOS.map((g) => ({ ...g, items: datos.filter((d) => d.tipo === g.tipo) })).filter((g) => g.items.length > 0),
    [datos],
  );

  const mostrarPanel = abierto && q.length >= 2;

  return (
    <div ref={contenedor} className="relative w-full max-w-md" role="search">
      {cargando ? (
        <Loader2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-text-secondary" />
      ) : (
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
      )}
      <input
        ref={campo}
        type="text"
        value={texto}
        onFocus={() => setAbierto(true)}
        onKeyDown={teclado}
        onChange={(e) => { setTexto(e.target.value); setAbierto(true); }}
        placeholder="Buscar clientes, órdenes…"
        aria-label="Buscar clientes, cotizaciones, órdenes y técnicos"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={mostrarPanel}
        aria-controls="buscador-resultados"
        autoComplete="off"
        className="h-10 w-full rounded-full border border-border-subtle bg-white/5 pl-10 pr-12 text-sm transition-colors placeholder:text-text-secondary/80 focus:border-brand-copper/50 focus:bg-white/[0.07] focus:outline-none"
      />
      {!texto && (
        <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-border-subtle px-1.5 py-0.5 font-mono text-[10px] text-text-secondary lg:block">
          ⌘K
        </kbd>
      )}
      {texto && (
        <button type="button" onClick={() => { setTexto(''); setDatos([]); }} aria-label="Limpiar búsqueda" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-text-secondary hover:bg-white/5">
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      {mostrarPanel && (
        <div id="buscador-resultados" className="animar-menu absolute left-0 right-0 top-12 z-50 max-h-[70vh] min-w-[320px] overflow-y-auto rounded-2xl border border-border-subtle bg-bg-sidebar p-2 shadow-xl">
          {agrupado.length === 0 && !cargando && (
            <div className="px-3 py-3 text-sm text-text-secondary">
              <p>Sin resultados para «{texto.trim()}».</p>
              {!esTecnico && (
                <button type="button" onClick={() => ir(`/clientes?buscar=${encodeURIComponent(texto.trim())}`)} className="mt-1 text-brand-copper hover:underline">
                  Buscar «{texto.trim()}» en toda la lista de clientes
                </button>
              )}
            </div>
          )}
          {agrupado.length === 0 && cargando && <p className="px-3 py-3 text-sm text-text-secondary">Buscando…</p>}
          {agrupado.map((g) => (
            <div key={g.tipo} className="mb-1">
              <p className="px-3 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-text-secondary">{g.titulo}</p>
              {g.items.map((item) => {
                const Icono = g.icono;
                const resaltado = datos[activo]?.clave === item.clave;
                return (
                  <button
                    key={item.clave}
                    type="button"
                    onMouseEnter={() => setActivo(datos.indexOf(item))}
                    onClick={() => ir(item.href)}
                    className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left', resaltado ? 'bg-white/10' : 'hover:bg-white/5')}
                  >
                    <Icono className="h-4 w-4 shrink-0 text-brand-copper" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-text-primary">{item.titulo}</span>
                      <span className="block truncate text-xs text-text-secondary">{item.detalle}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
