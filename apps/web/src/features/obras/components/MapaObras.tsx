'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Link from 'next/link';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { SEDE } from '@/features/prospeccion/components/MapaProspectos';
import { ESTADO_OBRA, type ObraEnMapa } from '../tipos';

/** Pin con el color del estado; el activo se ve más grande */
function iconoObra(color: string, activo: boolean) {
  const tam = activo ? 22 : 16;
  const html = renderToStaticMarkup(
    <div style={{ position: 'relative', width: tam, height: tam }}>
      <span style={{ position: 'absolute', inset: -6, borderRadius: 9999, background: color, opacity: 0.25 }} />
      <span style={{ position: 'absolute', inset: 0, borderRadius: 9999, background: color, border: '3px solid #fff', boxShadow: '0 2px 8px rgba(0,0,0,.45)' }} />
    </div>,
  );
  return L.divIcon({ html, className: 'marcador-obra', iconSize: [tam, tam], iconAnchor: [tam / 2, tam / 2], popupAnchor: [0, -tam / 2] });
}

const ICONO_TALLER = L.divIcon({
  html: renderToStaticMarkup(
    <div style={{ width: 34, height: 34, borderRadius: 12, background: 'linear-gradient(135deg,#6D5BFF,#C77DFF)', border: '3px solid #fff', boxShadow: '0 4px 14px rgba(109,91,255,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 13 }}>
      HF
    </div>,
  ),
  className: 'marcador-taller',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

/** Encuadra la sede y todas las obras con ubicación */
function Encuadre({ puntos }: { puntos: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (puntos.length === 0) return;
    map.fitBounds(L.latLngBounds([[SEDE.lat, SEDE.lng], ...puntos]), { padding: [40, 40], maxZoom: 13 });
  }, [puntos, map]);
  return null;
}

function EnfocarActiva({ obra }: { obra: ObraEnMapa | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (obra?.lat != null && obra.lng != null) map.flyTo([obra.lat, obra.lng], 13, { duration: 0.6 });
  }, [obra, map]);
  return null;
}

export default function MapaObras({ obras, enTaller, activaId, onElegir }: { obras: ObraEnMapa[]; enTaller: number; activaId: string | null; onElegir: (id: string) => void }) {
  const conPunto = obras.filter((o) => o.lat !== null && o.lng !== null);
  const puntos = conPunto.map((o) => [o.lat as number, o.lng as number] as [number, number]);

  return (
    <MapContainer center={[SEDE.lat, SEDE.lng]} zoom={11} scrollWheelZoom className="h-full w-full" style={{ minHeight: 460 }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Encuadre puntos={puntos} />
      <EnfocarActiva obra={obras.find((o) => o.id === activaId)} />

      <Marker position={[SEDE.lat, SEDE.lng]} icon={ICONO_TALLER}>
        <Tooltip direction="top" offset={[0, -16]} permanent>
          Taller Santa Anita{enTaller > 0 ? ` · ${enTaller} en taller` : ''}
        </Tooltip>
      </Marker>

      {conPunto.map((o) => (
        <Marker
          key={o.id}
          position={[o.lat as number, o.lng as number]}
          icon={iconoObra(ESTADO_OBRA[o.estado].color, o.id === activaId)}
          eventHandlers={{ click: () => onElegir(o.id) }}
        >
          <Tooltip direction="top" offset={[0, -10]}>{o.cliente.nombre}</Tooltip>
          <Popup>
            <strong>{o.cliente.nombre}</strong>
            <br />
            {o.problemaReportado}
            <br />
            <span style={{ color: ESTADO_OBRA[o.estado].color, fontWeight: 700 }}>{ESTADO_OBRA[o.estado].etiqueta}</span> · {o.numero} · {o.tecnico.nombre}
            <br />
            {o.direccionServicio}
            <br />
            <Link href={`/ordenes?id=${o.id}`}>Abrir orden →</Link>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
