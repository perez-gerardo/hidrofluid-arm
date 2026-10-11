import { randomInt } from 'node:crypto';

const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

/** Completa 10 dígitos con su dígito verificador de SUNAT (módulo 11) para obtener un RUC válido */
export function rucConDigito(base10: string): string {
  const suma = PESOS.reduce((acc, peso, i) => acc + peso * Number(base10[i]), 0);
  const resto = 11 - (suma % 11);
  return base10 + (resto === 10 ? 0 : resto === 11 ? 1 : resto);
}

const digitos = (n: number) => String(randomInt(0, 10 ** n)).padStart(n, '0');

/** RUC de empresa (20…) válido y distinto en cada corrida: la base de pruebas conserva datos entre ejecuciones */
export function rucEmpresaAleatorio(): string {
  return rucConDigito(`20${digitos(8)}`);
}

/** DNI de 8 dígitos, distinto en cada corrida */
export function dniAleatorio(): string {
  return digitos(8);
}
