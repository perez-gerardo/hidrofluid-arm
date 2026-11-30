'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckSquare, Crosshair, Globe, Loader2, Mail, MapPin, Phone, Search, Send, Square, X } from 'lucide-react';
import api, { clearApiCache } from '@/lib/api';
import { cn, mensajeDeError } from '@/lib/utils';
import Paginacion, { usePaginacion } from '@/components/ui/Paginacion';
import { iconoDeRubro } from './iconosRubro';
import type { ResultadoBusquedaGeo } from '@/types/domain';

const MapaProspectos = dynamic(() => import('./MapaProspectos'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[420px] items-center justify-center text-text-secondary">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  ),
});

interface RubroOpcion {
  id: string;
  nombre: string;
  motivo: string;
  prioridad: 'ALTA' | 'MEDIA' | 'BAJA';
  grupo: 'INDUSTRIAL' | 'COMERCIAL';
}

type Resultado = ResultadoBusquedaGeo & { fuente: 'OVERPASS' | 'NOMINATIM' };

// Rubro objetivo + cercanía ya dan ~35; 40 exige además un dato de contacto para llamar
const PUNTAJE_CALIFICADO = 40;

// Plantilla del correo de presentación; {negocio} se reemplaza por el nombre de cada destinatario
const ASUNTO_PRESENTACION = 'Mantenimiento y reparación de equipos para {negocio} — Hidrofluid Service';
const MENSAJE_PRESENTACION = `Estimados señores de {negocio}:

Los saludamos de HIDROFLUID SERVICE S.A.C., empresa con más de 10 años de experiencia y taller propio en Santa Anita, Lima.

Ofrecemos los siguientes servicios:
- Mantenimiento y reparación de hidrolavadoras industriales (Kärcher y multimarca)
- Reparación de gatas hidráulicas, prensas y plumas
- Mantenimiento de estocas, transpaletas y montacargas
- Mantenimiento de pistolas de impacto y calibración de torquímetros
- Fabricación de equipos para taller a medida
- Venta de equipos hidráulicos para taller

Atendemos en nuestro taller o directamente en su planta, con garantía por escrito.

Si desea una cotización o una visita técnica sin costo, puede responder este correo o escribirnos por WhatsApp al 971 537 667.

Atentamente,
Área Comercial — Hidrofluid Service S.A.C.`;

function colorBadge(puntaje: number) {
  if (puntaje >= PUNTAJE_CALIFICADO) return 'bg-emerald-500/15 text-emerald-500';
  if (puntaje >= 30) return 'bg-amber-500/15 text-amber-500';
  return 'bg-white/10 text-text-secondary';
}


export default function ProspeccionView() {
  const [rubros, setRubros] = useState<RubroOpcion[]>([]);
  const [ubicacion, setUbicacion] = useState('Santa Anita, Lima');
  const [rubro, setRubro] = useState('lavadero');
  const [radioKm, setRadioKm] = useState(3);
  const [miUbicacion, setMiUbicacion] = useState<{ lat: number; lng: number } | null>(null);
  const [localizando, setLocalizando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [activoId, setActivoId] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [presentacion, setPresentacion] = useState(false);
  const [asunto, setAsunto] = useState(ASUNTO_PRESENTACION);
  const [cuerpo, setCuerpo] = useState(MENSAJE_PRESENTACION);
  const [enviandoCorreo, setEnviandoCorreo] = useState(false);

  useEffect(() => {
    api.get<RubroOpcion[]>('/api/v1/prospeccion/rubros').then((r) => setRubros(r.data)).catch(() => setRubros([]));
  }, []);

  const negocios = useMemo(() => resultado?.negocios ?? [], [resultado]);
  const pag = usePaginacion(negocios, resultado?.busquedaId);
  const calificados = negocios.filter((n) => n.puntaje >= PUNTAJE_CALIFICADO && !n.yaEnCrm);
  const rubroActual = rubros.find((r) => r.id === rubro);

  const buscar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBuscando(true);
    setError('');
    setMensaje('');
    try {
      const destino = miUbicacion ? { lat: miUbicacion.lat, lng: miUbicacion.lng } : { ubicacion };
      const { data } = await api.post<Resultado>('/api/v1/prospeccion/buscar', { ...destino, rubro, radioKm });
      setResultado(data);
      setSeleccion(new Set(data.negocios.filter((n) => n.puntaje >= PUNTAJE_CALIFICADO && !n.yaEnCrm).map((n) => n.osmId)));
      setActivoId(null);
      if (data.negocios.length === 0) setMensaje('No se encontraron negocios de ese rubro en la zona. Prueba ampliando el radio.');
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo completar la búsqueda.'));
    } finally {
      setBuscando(false);
    }
  };

  const usarMiUbicacion = () => {
    if (!navigator.geolocation) {
      setError('Tu navegador no permite obtener la ubicación. Escribe la dirección.');
      return;
    }
    setLocalizando(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMiUbicacion({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setUbicacion('Mi ubicación actual');
        setLocalizando(false);
      },
      (err) => {
        setLocalizando(false);
        setError(
          err.code === err.PERMISSION_DENIED
            ? 'Permiso de ubicación denegado. Actívalo en el candado de la barra de direcciones o escribe la dirección.'
            : 'No se pudo obtener tu ubicación. Escribe la dirección.',
        );
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  };

  const alternar = (osmId: string) => {
    setSeleccion((prev) => {
      const nueva = new Set(prev);
      if (nueva.has(osmId)) nueva.delete(osmId);
      else nueva.add(osmId);
      return nueva;
    });
  };

  const importar = async () => {
    if (!resultado || seleccion.size === 0) return;
    setImportando(true);
    setError('');
    try {
      const { data } = await api.post<{ importados: number; omitidos: number }>('/api/v1/prospeccion/importar', {
        busquedaId: resultado.busquedaId,
        osmIds: [...seleccion],
      });
      setResultado({
        ...resultado,
        negocios: resultado.negocios.map((n) => (seleccion.has(n.osmId) ? { ...n, yaEnCrm: true } : n)),
      });
      setSeleccion(new Set());
      clearApiCache('/api/v1/clientes');
      setMensaje(
        `${data.importados} prospecto(s) enviados al CRM${data.omitidos ? ` (${data.omitidos} ya estaban registrados)` : ''}. Los verás en Clientes → Prospectos.`,
      );
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudieron enviar los prospectos al CRM.'));
    } finally {
      setImportando(false);
    }
  };

  // Negocios elegidos que tienen correo público (los demás se contactan por teléfono o visita)
  const elegidos = negocios.filter((n) => seleccion.has(n.osmId));
  const conCorreo = elegidos.filter((n) => n.email);

  const enviarPresentacion = async () => {
    if (conCorreo.length === 0) return;
    setEnviandoCorreo(true);
    setError('');
    try {
      const { data } = await api.post<{ enviados: number; fallidos: { email: string; error?: string }[] }>('/api/v1/prospeccion/presentacion', {
        destinatarios: conCorreo.map((n) => ({ nombre: n.nombre, email: n.email })),
        asunto,
        mensaje: cuerpo,
      });
      setMensaje(`Presentación enviada a ${data.enviados} negocio(s)${data.fallidos.length ? `; ${data.fallidos.length} no se pudieron enviar` : ''}.`);
      setPresentacion(false);
    } catch (err: unknown) {
      setError(mensajeDeError(err, 'No se pudo enviar la presentación.'));
    } finally {
      setEnviandoCorreo(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">Ventas · Reclutamiento de clientes</p>
        <h1 className="mt-3 text-3xl font-semibold md:text-[34px] tracking-tight text-text-primary">Reclutamiento de clientes</h1>
        <p className="mt-1 text-text-secondary">
          Encuentra empresas de la zona que usan los equipos que Hidrofluid atiende y envía las mejor puntuadas al CRM.
        </p>
      </div>
      <Link href="/leads" className="btn-accent">
        Continuar al CRM <ArrowRight className="h-4 w-4" />
      </Link>
      </div>

      <form onSubmit={buscar} className="glass-card grid grid-cols-1 gap-4 p-4 md:grid-cols-[1.4fr_1.2fr_1fr_auto] md:items-end">
        <label className="block space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Ubicación</span>
          <div className="flex gap-2">
            <input
              value={ubicacion}
              onChange={(e) => { setUbicacion(e.target.value); setMiUbicacion(null); }}
              placeholder="Ej. Ate, Lima"
              className={cn(
                'w-full rounded-xl border bg-white/5 px-3 py-2.5 text-sm text-text-primary',
                miUbicacion ? 'border-red-400/60' : 'border-border-subtle',
              )}
            />
            <button
              type="button"
              onClick={usarMiUbicacion}
              disabled={localizando}
              title="Usar mi ubicación actual (GPS)"
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold',
                miUbicacion ? 'border-red-400/60 bg-red-500/10 text-red-400' : 'border-border-subtle text-text-secondary hover:bg-white/5',
              )}
            >
              {localizando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />}
              <span className="hidden sm:inline">Cerca de mí</span>
            </button>
          </div>
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Tipo de negocio</span>
          <select
            value={rubro}
            onChange={(e) => setRubro(e.target.value)}
            className="w-full rounded-xl border border-border-subtle bg-white/5 px-3 py-2.5 text-sm text-text-primary"
          >
            {rubros.length === 0 && <option value="lavadero">Lavaderos de autos</option>}
            {(['COMERCIAL', 'INDUSTRIAL'] as const).map((grupo) => (
              <optgroup key={grupo} label={grupo === 'INDUSTRIAL' ? 'Industria y logística' : 'Talleres y negocios automotrices'}>
                {rubros.filter((r) => r.grupo === grupo).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nombre}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Radio: {radioKm} km</span>
          <input
            type="range"
            min={1}
            max={20}
            value={radioKm}
            onChange={(e) => setRadioKm(Number(e.target.value))}
            className="w-full accent-[var(--accent-primary)]"
          />
        </label>
        <button
          type="submit"
          disabled={buscando || (!miUbicacion && ubicacion.trim().length < 2)}
          className="flex items-center justify-center gap-2 rounded-xl bg-brand-copper px-5 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
        >
          {buscando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {buscando ? 'Buscando…' : 'Buscar'}
        </button>
        {rubroActual && (
          <p className="text-xs text-text-secondary md:col-span-4">
            Por qué es cliente potencial: <span className="text-text-primary">{rubroActual.motivo}</span>
          </p>
        )}
      </form>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
          <span>{error}</span>
          <button onClick={() => setError('')}><X className="h-4 w-4" /></button>
        </div>
      )}
      {mensaje && (
        <div className="flex items-center justify-between rounded-xl border border-brand-copper/20 bg-brand-copper/10 p-3 text-sm text-brand-copper">
          <span>{mensaje}</span>
          <button onClick={() => setMensaje('')}><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="glass-card overflow-hidden lg:col-span-3" style={{ height: 520 }}>
          <MapaProspectos
            centro={resultado?.centro ?? null}
            miUbicacion={miUbicacion}
            radioMetros={radioKm * 1000}
            negocios={negocios}
            rubros={rubros}
            seleccion={seleccion}
            activoId={activoId}
            onToggle={alternar}
          />
        </div>

        <div className="glass-card flex flex-col lg:col-span-2" style={{ height: 520 }}>
          <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-text-primary">Resultados · {negocios.length} negocios</p>
              {resultado && (
                <>
                  <p className="max-w-[260px] truncate text-xs text-text-secondary" title={resultado.ubicacion}>{resultado.ubicacion}</p>
                  <p className="text-xs text-text-secondary">
                    Fuente: OpenStreetMap ({resultado.fuente === 'OVERPASS' ? 'Overpass' : 'Nominatim, respaldo'})
                  </p>
                </>
              )}
            </div>
            {negocios.length > 0 && (
              <button
                onClick={() => setSeleccion(new Set(calificados.map((n) => n.osmId)))}
                className="rounded-lg border border-border-subtle px-2.5 py-1 text-xs text-text-secondary hover:bg-white/5"
              >
                Marcar calificados ({calificados.length})
              </button>
            )}
          </div>

          <ul className="flex-1 divide-y divide-border-subtle overflow-y-auto">
            {!resultado && (
              <li className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-sm text-text-secondary">
                <MapPin className="h-8 w-8 opacity-40" />
                Elige una ubicación y un tipo de negocio para empezar.
              </li>
            )}
            {pag.visibles.map((n) => {
              const elegido = seleccion.has(n.osmId);
              const { icono: IconoRubro, etiqueta } = iconoDeRubro(n.rubro, rubros);
              return (
                <li
                  key={n.osmId}
                  onMouseEnter={() => setActivoId(n.osmId)}
                  className={cn('px-4 py-3 transition-colors', n.osmId === activoId && 'bg-white/5')}
                >
                  <div className="flex items-start gap-3">
                    <button
                      disabled={n.yaEnCrm}
                      onClick={() => alternar(n.osmId)}
                      title={n.yaEnCrm ? 'Ya está en el CRM' : elegido ? 'Quitar de la selección' : 'Seleccionar'}
                      className="mt-0.5 text-text-secondary disabled:opacity-30"
                    >
                      {elegido ? <CheckSquare className="h-4 w-4 text-brand-copper" /> : <Square className="h-4 w-4" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold text-text-primary"><IconoRubro className="h-3.5 w-3.5 shrink-0 text-brand-copper" aria-label={etiqueta} title={etiqueta} /><span className="truncate">{n.nombre}</span></p>
                        <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-bold', colorBadge(n.puntaje))}>
                          {n.puntaje}/50
                        </span>
                      </div>
                      <p className="text-xs text-text-secondary">
                        {n.distrito ?? 'Distrito sin dato'} · a {n.distanciaKm} km {resultado?.porGps ? 'de ti' : 'del punto'}
                        {n.yaEnCrm && <span className="ml-2 font-semibold text-emerald-500">En CRM</span>}
                      </p>
                      <div className="mt-1 flex flex-wrap gap-3 text-xs text-text-secondary">
                        {n.telefono && (
                          <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{n.telefono}</span>
                        )}
                        {n.sitioWeb && (
                          <a href={n.sitioWeb} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 hover:text-text-primary">
                            <Globe className="h-3 w-3" />Web
                          </a>
                        )}
                      </div>
                      <details className="mt-1">
                        <summary className="cursor-pointer text-xs text-brand-copper">¿Por qué este puntaje?</summary>
                        <ul className="mt-1 space-y-0.5">
                          {n.razones.map((r) => (
                            <li key={r.regla} className="text-xs text-text-secondary">
                              <span className="font-semibold text-text-primary">+{r.puntos}</span> {r.detalle}
                            </li>
                          ))}
                        </ul>
                      </details>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {negocios.length > 0 && <Paginacion compacto className="border-t border-border-subtle px-4" pagina={pag.pagina} totalPaginas={pag.totalPaginas} total={pag.total} onCambiar={pag.setPagina} etiqueta="negocios" />}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-4 py-3">
            <p className="text-xs text-text-secondary">{seleccion.size} seleccionado(s)</p>
            <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPresentacion(true)}
              disabled={seleccion.size === 0}
              title={seleccion.size && !conCorreo.length ? 'Ninguno de los elegidos tiene correo público' : 'Correo de presentación con plantilla'}
              className="flex items-center gap-2 rounded-xl border border-border-subtle px-4 py-2 text-sm font-semibold text-text-primary hover:bg-white/5 disabled:opacity-50"
            >
              <Mail className="h-4 w-4" />
              Enviar presentación
            </button>
            <button
              onClick={importar}
              disabled={importando || seleccion.size === 0}
              className="flex items-center gap-2 rounded-xl bg-brand-copper px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
            >
              {importando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Enviar seleccionados al CRM
            </button>
            </div>
          </div>
        </div>
      </div>

      {presentacion && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setPresentacion(false)} />
          <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col rounded-3xl border border-border-subtle bg-bg-sidebar shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-border-subtle p-5">
              <div>
                <h2 className="text-lg font-semibold text-text-primary">Correo de presentación</h2>
                <p className="text-xs text-text-secondary">
                  Se enviará a {conCorreo.length} de {elegidos.length} negocio(s) elegido(s): los demás no tienen correo público y se contactan por teléfono o visita.
                </p>
              </div>
              <button onClick={() => setPresentacion(false)} aria-label="Cerrar" className="rounded-full border border-border-subtle p-2 text-text-secondary hover:bg-white/5"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-3 overflow-y-auto p-5">
              {conCorreo.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {conCorreo.map((n) => <span key={n.osmId} className="rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-text-secondary">{n.nombre} · {n.email}</span>)}
                </div>
              )}
              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Asunto</span>
                <input value={asunto} onChange={(e) => setAsunto(e.target.value)} maxLength={150} className="input-clean" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-text-secondary">Mensaje</span>
                <textarea value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} rows={14} maxLength={4000} className="input-clean resize-y font-sans leading-relaxed" />
              </label>
              <p className="text-[11px] text-text-secondary">{'{negocio}'} se reemplaza por el nombre de cada negocio. Al final se agrega el pie de Hidrofluid con la opción de darse de baja.</p>
            </div>
            <div className="flex justify-end gap-2 border-t border-border-subtle p-4">
              <button onClick={() => setPresentacion(false)} className="rounded-full border border-border-subtle px-4 py-2 text-sm text-text-secondary hover:bg-white/5">Cancelar</button>
              <button onClick={enviarPresentacion} disabled={enviandoCorreo || conCorreo.length === 0} className="btn-accent disabled:opacity-50">
                {enviandoCorreo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                Enviar a {conCorreo.length}
              </button>
            </div>
          </div>
        </div>
      )}

      <p className="text-xs text-text-secondary">
        Primer contacto: llamada, correo o visita. La política de WhatsApp Business no permite escribir por WhatsApp a quien no dio su
        consentimiento; esos contactos se captan con anuncios de Meta que invitan a escribir.
      </p>
    </div>
  );
}
