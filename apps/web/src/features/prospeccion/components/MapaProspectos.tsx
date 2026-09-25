'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { Circle, CircleMarker, MapContainer, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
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
  seleccion: Set<string>;
  activoId: string | null;
  onToggle: (osmId: string) => void;
}

function Encuadre({ centro, radioMetros }: { centro: { lat: number; lng: number } | null; radioMetros: number }) {
  const map = useMap();
  useEffect(() => {
    if (!centro) return;
    const zoom = radioMetros <= 3000 ? 14 : radioMetros <= 7000 ? 13 : radioMetros <= 12000 ? 12 : 11;
    map.flyTo([centro.lat, centro.lng], zoom, { duration: 0.6 });
  }, [centro, radioMetros, map]);
  return null;
}

function EnfocarActivo({ negocio }: { negocio: NegocioEncontrado | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (negocio) map.panTo([negocio.lat, negocio.lng], { animate: true });
  }, [negocio, map]);
  return null;
}

export default function MapaProspectos({ centro, miUbicacion, radioMetros, negocios, seleccion, activoId, onToggle }: Props) {
  const activo = negocios.find((n) => n.osmId === activoId);

  return (
    <MapContainer center={[SEDE.lat, SEDE.lng]} zoom={12} scrollWheelZoom className="h-full w-full" style={{ minHeight: 420 }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Encuadre centro={centro ?? miUbicacion} radioMetros={radioMetros} />
      <EnfocarActivo negocio={activo} />

      {centro && (
        <Circle
          center={[centro.lat, centro.lng]}
          radius={radioMetros}
          pathOptions={{ color: '#3B82F6', weight: 1, fillOpacity: 0.05 }}
        />
      )}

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
        const color = colorPuntaje(n.puntaje);
        return (
          <CircleMarker
            key={n.osmId}
            center={[n.lat, n.lng]}
            radius={n.osmId === activoId ? 11 : 7}
            pathOptions={{
              color: elegido ? '#111827' : color,
              weight: elegido ? 3 : 1.5,
              fillColor: color,
              fillOpacity: n.yaEnCrm ? 0.35 : 0.85,
            }}
            eventHandlers={{ click: () => !n.yaEnCrm && onToggle(n.osmId) }}
          >
            <Popup>
              <strong>{n.nombre}</strong>
              <br />
              {n.distrito ?? 'Distrito sin dato'} · a {n.distanciaKm} km
              <br />
              Puntaje: <strong>{n.puntaje}</strong>/50{n.yaEnCrm ? ' · ya está en el CRM' : ''}
              {n.telefono && (
                <>
                  <br />Tel: {n.telefono}
                </>
              )}
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
