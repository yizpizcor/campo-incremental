import Decimal from 'break_infinity.js';

// Escala del español: billón = 1e12, trillón = 1e18.
const SUFIJOS = ['', ' mil', ' M', ' mil M', ' B', ' mil B', ' T', ' mil T'];

const entero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0, useGrouping: 'always' } as never);
const conDecimal = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 });

// Se trunca en vez de redondear: nunca se muestra más dinero del que hay.
const truncar = (n: number, decimales: number) => {
  const f = 10 ** decimales;
  return Math.floor(n * f + 1e-6) / f;
};

const tresCifras = (n: number) => {
  const decimales = n >= 100 ? 0 : n >= 10 ? 1 : 2;
  return truncar(n, decimales).toFixed(decimales).replace('.', ',');
};

export function numero(valor: Decimal | number): string {
  const d = new Decimal(valor);
  if (d.lt(1_000)) return conDecimal.format(truncar(d.toNumber(), 1));
  if (d.lt(1_000_000)) return entero.format(truncar(d.toNumber(), 0));
  const grupo = Math.floor(d.exponent / 3);
  if (grupo < SUFIJOS.length) {
    return tresCifras(d.mantissa * 10 ** (d.exponent - grupo * 3)) + SUFIJOS[grupo];
  }
  return `${tresCifras(d.mantissa)}e${entero.format(d.exponent)}`;
}

export const dinero = (valor: Decimal | number) => `$${numero(valor)}`;

export function duracion(segundos: number): string {
  if (segundos < 60) return `${Math.floor(segundos)} s`;
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `${minutos} min`;
  const resto = minutos % 60;
  return `${Math.floor(minutos / 60)} h${resto ? ` ${resto} min` : ''}`;
}
