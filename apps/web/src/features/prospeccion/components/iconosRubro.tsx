import type { IconType } from 'react-icons';
import {
  FaBoxes, FaBreadSlice, FaCarSide, FaCoffee, FaDumbbell, FaGasPump, FaGraduationCap, FaHospital,
  FaHotel, FaIndustry, FaMapMarkerAlt, FaPills, FaShoppingCart, FaTools, FaUtensils, FaWrench,
} from 'react-icons/fa';

/** Icono de Font Awesome por rubro de prospección (ids de apps/api/src/modules/prospeccion/rubros.ts) */
export const ICONO_RUBRO: Record<string, { icono: IconType; etiqueta: string }> = {
  lavadero: { icono: FaCarSide, etiqueta: 'Lavadero de autos' },
  taller: { icono: FaWrench, etiqueta: 'Taller mecánico' },
  industria: { icono: FaIndustry, etiqueta: 'Industria o fábrica' },
  grifo: { icono: FaGasPump, etiqueta: 'Grifo' },
  salud: { icono: FaHospital, etiqueta: 'Clínica u hospital' },
  logistica: { icono: FaBoxes, etiqueta: 'Almacén o logística' },
  restaurante: { icono: FaUtensils, etiqueta: 'Restaurante' },
  cafeteria: { icono: FaCoffee, etiqueta: 'Cafetería' },
  panaderia: { icono: FaBreadSlice, etiqueta: 'Panadería' },
  supermercado: { icono: FaShoppingCart, etiqueta: 'Supermercado' },
  hotel: { icono: FaHotel, etiqueta: 'Hotel u hostal' },
  gimnasio: { icono: FaDumbbell, etiqueta: 'Gimnasio' },
  farmacia: { icono: FaPills, etiqueta: 'Farmacia' },
  colegio: { icono: FaGraduationCap, etiqueta: 'Colegio' },
  ferreteria: { icono: FaTools, etiqueta: 'Ferretería' },
};

export const ICONO_POR_DEFECTO = { icono: FaMapMarkerAlt, etiqueta: 'Negocio' };

/** El resultado trae el nombre del rubro ("Lavaderos de autos"), no su id: se resuelve con la lista de rubros */
export function iconoDeRubro(nombreRubro: string, rubros: { id: string; nombre: string }[]) {
  const id = rubros.find((r) => r.nombre === nombreRubro)?.id;
  return (id && ICONO_RUBRO[id]) || ICONO_POR_DEFECTO;
}
