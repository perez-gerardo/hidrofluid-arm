'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import L from 'leaflet';
import { Circle, CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import type { IconType } from 'react-icons';
import { iconoDeRubro } from './iconosRubro';
import type { NegocioEncontrado } from '@/types/domain';

export const SEDE = { lat: -12.0433, lng: -76.9619 };

export function colorPuntaje(puntaje: number) {
  if (puntaje >= 40) return '#10B981';
  if (puntaje >= 30) return '#F59E0B';
  return '#94A3B8';
}

interface Props {
  centro: { lat: number; lng: number } | null;
  /** Posición del GPS del usuario, si la compartió */
  miUbicacion: { lat: number; lng: number } | null;
  radioMetros: number;
  negocios: NegocioEncontrado[];
  /** Rubros del catálogo, para elegir el ícono de cada negocio según su tipo */
  rubros: { id: string; nombre: string }[];
  seleccion: Set<string>;
  activoId: string | null;
  onToggle: (osmId: string) => void;
}

function Encuadre({ centro, radioMetros }: { centro: { lat: number; lng: number }; radioMetros: number }) {
  const map = useMap();
  useEffect(() => {
    // Encuadra el círculo completo para que se vea el alcance real, sin importar el radio elegido
    const dLat = radioMetros / 111_320;
    const dLng = radioMetros / (111_320 * Math.cos((centro.lat * Math.PI) / 180));
    map.flyToBounds(L.latLngBounds([centro.lat - dLat, centro.lng - dLng], [centro.lat + dLat, centro.lng + dLng]), { padding: [24, 24], duration: 0.6 });
  }, [centro.lat, centro.lng, radioMetros, map]);
  return null;
}

/** Punto en el borde este del círculo, donde va la etiqueta con el radio */
function bordeEste(centro: { lat: number; lng: number }, radioMetros: number): [number, number] {
  const metrosPorGradoLng = 111_320 * Math.cos((centro.lat * Math.PI) / 180);
  return [centro.lat, centro.lng + radioMetros / metrosPorGradoLng];
}

function etiquetaRadio(radioMetros: number) {
  const km = radioMetros / 1000;
  return `${Number.isInteger(km) ? km : km.toFixed(1)} km`;
}

function EnfocarActivo({ negocio }: { negocio: NegocioEncontrado | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (negocio) map.panTo([negocio.lat, negocio.lng], { animate: true });
  }, [negocio, map]);
  return null;
}

/** Marcador circular del color del puntaje, con el ícono del rubro dentro; el contorno oscuro marca los elegidos */
function crearIcono(Icono: IconType, color: string, elegido: boolean, activo: boolean, enCrm: boolean) {
  const tam = activo ? 38 : 30;
  const html = renderToStaticMarkup(
    <div
      style={{
        width: tam,
        height: tam,
        borderRadius: '9999px',
        background: color,
        opacity: enCrm ? 0.45 : 1,
        border: elegido ? '3px solid #111827' : '2px solid #FFFFFF',
        boxShadow: '0 1px 4px rgba(0,0,0,.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#FFFFFF',
      }}
    >
      <Icono size={activo ? 18 : 14} />
    </div>,
  );
  return L.divIcon({ html, className: 'marcador-rubro', iconSize: [tam, tam], iconAnchor: [tam / 2, tam / 2], popupAnchor: [0, -tam / 2] });
}

export default function MapaProspectos({ centro, miUbicacion, radioMetros, negocios, rubros, seleccion, activoId, onToggle }: Props) {
  const activo = negocios.find((n) => n.osmId === activoId);
  // Sin búsqueda previa el círculo se dibuja alrededor de tu ubicación (si la compartiste) o de la sede
  const centroCirculo = centro ?? miUbicacion ?? SEDE;
  const borde = bordeEste(centroCirculo, radioMetros);

  return (
    <MapContainer center={[SEDE.lat, SEDE.lng]} zoom={12} scrollWheelZoom className="h-full w-full" style={{ minHeight: 420 }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Encuadre centro={centroCirculo} radioMetros={radioMetros} />
      <EnfocarActivo negocio={activo} />

      {/* Área que se va a escanear: círculo azul translúcido con la medida del radio, como en los anuncios de Facebook */}
      <Circle
        center={[centroCirculo.lat, centroCirculo.lng]}
        radius={radioMetros}
        pathOptions={{ color: '#1877F2', weight: 2, fillColor: '#1877F2', fillOpacity: 0.14 }}
      />
      <Polyline positions={[[centroCirculo.lat, centroCirculo.lng], borde]} pathOptions={{ color: '#1877F2', weight: 2, dashArray: '6 6' }} />
      <CircleMarker center={borde} radius={6} pathOptions={{ color: '#FFFFFF', weight: 2, fillColor: '#1877F2', fillOpacity: 1 }}>
        <Tooltip permanent direction="top" offset={[0, -6]}>
          <strong>Radio {etiquetaRadio(radioMetros)}</strong>
        </Tooltip>
      </CircleMarker>

      <CircleMarker center={[SEDE.lat, SEDE.lng]} radius={9} pathOptions={{ color: '#1D4ED8', fillColor: '#3B82F6', fillOpacity: 1, weight: 3 }}>
        <Tooltip direction="top" permanent>Sede Hidrofluid</Tooltip>
      </CircleMarker>

      {miUbicacion && (
        <CircleMarker center={[miUbicacion.lat, miUbicacion.lng]} radius={10} pathOptions={{ color: '#FFFFFF', fillColor: '#EF4444', fillOpacity: 1, weight: 3 }}>
          <Tooltip direction="top" permanent>Estás aquí</Tooltip>
        </CircleMarker>
      )}

      {negocios.map((n) => {
        const elegido = seleccion.has(n.osmId);
        const { icono, etiqueta } = iconoDeRubro(n.rubro, rubros);
        return (
          <Marker
            key={n.osmId}
            position={[n.lat, n.lng]}
            icon={crearIcono(icono, colorPuntaje(n.puntaje), elegido, n.osmId === activoId, n.yaEnCrm)}
            eventHandlers={{ click: () => !n.yaEnCrm && onToggle(n.osmId) }}
          >
            <Popup>
              <strong>{n.nombre}</strong>
              <br />
              {etiqueta} · {n.distrito ?? 'Distrito sin dato'} · a {n.distanciaKm} km
              <br />
              Puntaje: <strong>{n.puntaje}</strong>/50{n.yaEnCrm ? ' · ya está en el CRM' : ''}
              {n.telefono && (
                <>
                  <br />Tel: {n.telefono}
                </>
              )}
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
