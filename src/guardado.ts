import Decimal from 'break_infinity.js';
import {
  CULTIVO_IDS,
  HERRAMIENTAS,
  HORAS_MAX_AUSENTE,
  MAX_FLOTA,
  PLANETAS,
  SISTEMA_IDS,
  SISTEMAS,
  VEHICULOS,
} from './config';
import { avanzar, estadoInicial, type Estado } from './juego';

export const CLAVE_PARTIDA = 'campo-incremental';
const CLAVE_RESPALDO = 'campo-incremental-danado';
const VERSION = 3;

export interface Partida {
  estado: Estado;
  guardadoEn: number;
}

export function serializar(estado: Estado, ahora: number): string {
  return JSON.stringify({ version: VERSION, guardadoEn: ahora, ...estado, dinero: estado.dinero.toString() });
}

// La versión 1 tenía un solo campo que mezclaba goteros y aspersores.
function desdeVersion1(d: any) {
  return {
    version: 2,
    guardadoEn: d.guardadoEn,
    dinero: d.dinero,
    herramienta: d.niveles?.bomba > 0 ? HERRAMIENTAS.length - 1 : 0,
    cultivos: Array.isArray(d.desbloqueados) ? d.desbloqueados.length : 1,
    campos: [
      { sistema: 'goteo', terreno: d.niveles?.parcela, bomba: d.niveles?.bomba, mejoras: 0, cultivo: d.cultivo },
    ],
  };
}

// La versión 2 no tenía transportes ni planetas.
const desdeVersion2 = (d: any) => ({ ...d, version: 3, planetas: [d.campos], flota: [] });

function entero(valor: unknown, min: number, max: number, nombre: string): number {
  if (!Number.isSafeInteger(valor) || (valor as number) < min || (valor as number) > max) {
    throw new Error(`Partida inválida: ${nombre}`);
  }
  return valor as number;
}

/** Lanza un error si el texto no es una partida válida. */
export function leer(texto: string): Partida {
  let datos = JSON.parse(texto);
  if (datos?.version === 1) datos = desdeVersion1(datos);
  if (datos?.version === 2) datos = desdeVersion2(datos);
  if (datos?.version !== VERSION) throw new Error('Versión de partida desconocida');

  const dinero = new Decimal(datos.dinero);
  if (!Number.isFinite(dinero.mantissa) || !Number.isFinite(dinero.exponent) || dinero.lt(0)) {
    throw new Error('Partida inválida: dinero');
  }
  if (!Array.isArray(datos.planetas)) throw new Error('Partida inválida: planetas');
  entero(datos.planetas.length, 1, PLANETAS.length, 'cantidad de planetas');
  if (!Array.isArray(datos.flota)) throw new Error('Partida inválida: flota');

  const cultivos = entero(datos.cultivos, 1, CULTIVO_IDS.length, 'cultivos');
  const conocidos = CULTIVO_IDS.slice(0, cultivos);
  const estado: Estado = {
    ...estadoInicial(),
    dinero,
    cultivos,
    herramienta: entero(datos.herramienta, 0, HERRAMIENTAS.length - 1, 'herramienta'),
    // Lo que falte en la lista son transportes agregados después de guardar. Antes no había
    // tope de unidades: lo que sobre se descarta.
    flota: VEHICULOS.map((_, i) =>
      Math.min(MAX_FLOTA, entero(datos.flota[i] ?? 0, 0, Number.MAX_SAFE_INTEGER, 'flota')),
    ),
    planetas: datos.planetas.map((campos: any, planeta: number) => {
      if (!Array.isArray(campos)) throw new Error('Partida inválida: campos');
      entero(campos.length, 1, SISTEMA_IDS.length, 'cantidad de campos');
      return campos.map((c: any, i: number) => {
        const sistema = SISTEMA_IDS[i];
        return {
          planeta,
          sistema,
          terreno: entero(c?.terreno, 1, Number.MAX_SAFE_INTEGER, 'terreno'),
          bomba: entero(c?.bomba, 0, Number.MAX_SAFE_INTEGER, 'bomba'),
          mejoras: entero(c?.mejoras, 0, SISTEMAS[sistema].mejoras.length, 'mejoras'),
          cultivo: conocidos.includes(c?.cultivo) ? c.cultivo : 'trigo',
        };
      });
    }),
  };
  return { estado, guardadoEn: Number(datos.guardadoEn) || 0 };
}

/** Suma lo producido con el juego cerrado y devuelve cuánto fue. */
export function cobrarAusencia(partida: Partida, ahora: number) {
  const ausente = Math.max(0, (ahora - partida.guardadoEn) / 1000);
  const segundos = Math.min(ausente, HORAS_MAX_AUSENTE * 3600);
  return { segundos, ganado: avanzar(partida.estado, segundos) };
}

export function guardar(estado: Estado): boolean {
  try {
    localStorage.setItem(CLAVE_PARTIDA, serializar(estado, Date.now()));
    return true;
  } catch {
    return false;
  }
}

export function cargar(): Partida | null {
  let texto: string | null = null;
  try {
    texto = localStorage.getItem(CLAVE_PARTIDA);
    return texto ? leer(texto) : null;
  } catch (error) {
    console.error('No se pudo leer la partida; se guarda una copia aparte.', error);
    if (texto) localStorage.setItem(CLAVE_RESPALDO, texto);
    return null;
  }
}
