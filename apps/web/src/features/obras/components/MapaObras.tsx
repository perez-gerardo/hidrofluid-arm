'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Link from 'next/link';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { SEDE } from '@/features/prospeccion/components/MapaProspectos';
import { comoLlegar, cuandoVisita, diaLocal, ESTADO_OBRA, estadoVisita, ID_VISITA, type ObraEnMapa, type VisitaEnMapa } from '../tipos';

/** Pin redondo con el color del estado de la orden; el activo se ve más grande */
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

/** Rombo para las visitas técnicas: se distinguen de las órdenes por la forma, no solo por el color */
function iconoVisita(color: string, activo: boolean) {
  const tam = activo ? 20 : 15;
  const html = renderToStaticMarkup(
    <div style={{ position: 'relative', width: tam, height: tam, transform: 'rotate(45deg)' }}>
      <span style={{ position: 'absolute', inset: -5, borderRadius: 5, background: color, opacity: 0.22 }} />
      <span style={{ position: 'absolute', inset: 0, borderRadius: 4, background: color, border: '3px solid #fff', boxShadow: '0 2px 8px rgba(0,0,0,.45)' }} />
    </div>,
  );
  return L.divIcon({ html, className: 'marcador-visita', iconSize: [tam, tam], iconAnchor: [tam / 2, tam / 2], popupAnchor: [0, -tam / 2] });
}

const ICONO_TALLER = L.divIcon({
  html: renderToStaticMarkup(
    <div style={{ width: 34, height: 34, borderRadius: 12, background: 'linear-gradient(135deg,#1D6FE0,#22B8CF)', border: '3px solid #fff', boxShadow: '0 4px 14px rgba(29,111,224,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 13 }}>
      HF
    </div>,
  ),
  className: 'marcador-taller',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

type Punto = [number, number];
const conUbicacion = <T extends { lat: number | null; lng: number | null }>(x: T): x is T & { lat: number; lng: number } =>
  x.lat !== null && x.lng !== null;

/** Encuadra la sede y todo lo que se ve; solo se mueve cuando cambian los puntos (no en cada render) */
function Encuadre({ puntos }: { puntos: Punto[] }) {
  const map = useMap();
  const clave = puntos.map((p) => p.join(',')).join(';');
  useEffect(() => {
    if (!clave) return;
    const lista = clave.split(';').map((p) => p.split(',').map(Number) as Punto);
    map.fitBounds(L.latLngBounds([[SEDE.lat, SEDE.lng], ...lista]), { padding: [40, 40], maxZoom: 13 });
  }, [clave, map]);
  return null;
}

function EnfocarActiva({ punto }: { punto: Punto | null }) {
  const map = useMap();
  const [lat, lng] = punto ?? [null, null];
  useEffect(() => {
    if (lat !== null && lng !== null) map.flyTo([lat, lng], 14, { duration: 0.6 });
  }, [lat, lng, map]);
  return null;
}

export default function MapaObras({
  obras,
  visitas,
  enTaller,
  activaId,
  onElegir,
}: {
  obras: ObraEnMapa[];
  visitas: VisitaEnMapa[];
  enTaller: number;
  activaId: string | null;
  onElegir: (id: string) => void;
}) {
  const obrasConPunto = obras.filter(conUbicacion);
  const visitasConPunto = visitas.filter(conUbicacion);
  const puntos: Punto[] = [...obrasConPunto, ...visitasConPunto].map((x) => [x.lat, x.lng]);

  const activa = activaId?.startsWith(ID_VISITA)
    ? visitasConPunto.find((v) => ID_VISITA + v.id === activaId)
    : obrasConPunto.find((o) => o.id === activaId);

  return (
    <MapContainer center={[SEDE.lat, SEDE.lng]} zoom={11} scrollWheelZoom className="h-full w-full" style={{ minHeight: 360 }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Encuadre puntos={puntos} />
      <EnfocarActiva punto={activa ? [activa.lat, activa.lng] : null} />

      <Marker position={[SEDE.lat, SEDE.lng]} icon={ICONO_TALLER}>
        <Tooltip direction="top" offset={[0, -16]} permanent>
          Taller Santa Anita{enTaller > 0 ? ` · ${enTaller} en taller` : ''}
        </Tooltip>
      </Marker>

      {obrasConPunto.map((o) => (
        <Marker
          key={o.id}
          position={[o.lat, o.lng]}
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

      {visitasConPunto.map((v) => {
        const estado = estadoVisita(v);
        const id = ID_VISITA + v.id;
        return (
          <Marker
            key={id}
            position={[v.lat, v.lng]}
            icon={iconoVisita(estado.color, id === activaId)}
            eventHandlers={{ click: () => onElegir(id) }}
          >
            <Tooltip direction="top" offset={[0, -10]}>Visita · {v.cliente?.nombre ?? v.titulo}</Tooltip>
            <Popup>
              <strong>{v.cliente?.nombre ?? 'Visita técnica'}</strong>
              <br />
              {v.titulo}
              <br />
              <span style={{ color: estado.color, fontWeight: 700 }}>{estado.etiqueta}</span> · {cuandoVisita(v.inicio)} · {v.responsable}
              {v.direccion && (
                <>
                  <br />
                  {v.direccion}
                </>
              )}
              <br />
              <Link href={`/calendario?dia=${diaLocal(v.inicio)}`}>Ver en el calendario →</Link>
              {' · '}
              <a href={comoLlegar(v.lat, v.lng)} target="_blank" rel="noreferrer">
                Cómo llegar
              </a>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
