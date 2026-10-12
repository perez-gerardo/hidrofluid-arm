'use client';

import dynamic from 'next/dynamic';

/** Marcador mientras se descarga el gráfico (ocupa el alto del contenedor, sin saltos de diseño) */
const Esqueleto = () => <div className="h-full w-full animate-pulse rounded-xl bg-white/5" />;

// Cada gráfico es un trozo aparte: Recharts solo se descarga cuando la pantalla llega a necesitarlo.
// (Next exige que las opciones de dynamic() sean un objeto literal, por eso se repiten en cada una.)
export const ContactosPorMes = dynamic(() => import('./Graficos').then((m) => m.ContactosPorMes), { ssr: false, loading: Esqueleto });
export const ContactosPorFuente = dynamic(() => import('./Graficos').then((m) => m.ContactosPorFuente), { ssr: false, loading: Esqueleto });
export const CotizadoVsAprobado = dynamic(() => import('./Graficos').then((m) => m.CotizadoVsAprobado), { ssr: false, loading: Esqueleto });
export const GastoVsLeadsArea = dynamic(() => import('./Graficos').then((m) => m.GastoVsLeadsArea), { ssr: false, loading: Esqueleto });
export const LeadsPorCampana = dynamic(() => import('./Graficos').then((m) => m.LeadsPorCampana), { ssr: false, loading: Esqueleto });
export const GastoVsLeadsBarras = dynamic(() => import('./Graficos').then((m) => m.GastoVsLeadsBarras), { ssr: false, loading: Esqueleto });
export const ClicsPorDia = dynamic(() => import('./Graficos').then((m) => m.ClicsPorDia), { ssr: false, loading: Esqueleto });
