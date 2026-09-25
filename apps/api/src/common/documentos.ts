/**
 * Validaciones de documentos de identidad peruanos (SUNAT / RENIEC).
 * RUC: 11 dígitos; prefijo 20 = persona jurídica, 10 = persona natural con negocio,
 * 15/17 = casos especiales; el último dígito es verificador (módulo 11).
 */
const PESOS_RUC = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

export function rucValido(ruc: string): boolean {
  if (!/^(10|15|17|20)\d{9}$/.test(ruc)) return false;
  const suma = PESOS_RUC.reduce((acc, peso, i) => acc + peso * Number(ruc[i]), 0);
  const resto = 11 - (suma % 11);
  const verificador = resto === 10 ? 0 : resto === 11 ? 1 : resto;
  return verificador === Number(ruc[10]);
}

export function dniValido(dni: string): boolean {
  return /^\d{8}$/.test(dni);
}
