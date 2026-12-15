import Decimal from 'break_infinity.js';
import {
  BONO_FAMILIA,
  CRECIMIENTO,
  CRECIMIENTO_FLOTA,
  MAX_FLOTA,
  CULTIVO_IDS,
  CULTIVOS,
  FRACCION_MANUAL,
  HERRAMIENTAS,
  NIVELES_POR_DUPLICACION,
  PLANETAS,
  SISTEMA_IDS,
  SISTEMAS,
  VEHICULOS,
  type CultivoId,
  type EquipoId,
  type SistemaId,
} from './config';

// Reglas del juego. No sabe nada de la pantalla, así se puede probar y simular sola.

export interface Campo {
  /** Índice en PLANETAS. */
  planeta: number;
  sistema: SistemaId;
  terreno: number;
  bomba: number;
  /** Cuántas mejoras del sistema tiene; se compran en orden. */
  mejoras: number;
  cultivo: CultivoId;
}

export interface Estado {
  dinero: Decimal;
  /** Índice en HERRAMIENTAS. */
  herramienta: number;
  /** Campos abiertos de cada planeta colonizado, en el orden de SISTEMA_IDS. */
  planetas: Campo[][];
  /** Nivel de cada transporte, en el orden de VEHICULOS. */
  flota: number[];
  /** Cuántos cultivos se conocen, en el orden de CULTIVO_IDS. */
  cultivos: number;
}

export interface Riego {
  parcelas: Decimal;
  regadas: Decimal;
  oferta: Decimal;
  demanda: Decimal;
  /** Lo que vale lo producido por segundo, a precio de campo. */
  cosecha: Decimal;
  /** Lo que frena la ganancia de este campo. */
  falta: EquipoId;
}

export function campoNuevo(sistema: SistemaId, cultivo: CultivoId, planeta = 0): Campo {
  const { terreno, bomba } = SISTEMAS[sistema].equipos;
  // Fuera de la Tierra no se riega a mano: se llega con la primera bomba puesta.
  const bombas = planeta ? Math.max(1, bomba.nivelInicial) : bomba.nivelInicial;
  return { planeta, sistema, terreno: terreno.nivelInicial, bomba: bombas, mejoras: 0, cultivo };
}

export function estadoInicial(): Estado {
  return {
    dinero: new Decimal(0),
    herramienta: 0,
    planetas: [[campoNuevo('goteo', 'trigo')]],
    flota: VEHICULOS.map(() => 0),
    cultivos: 1,
  };
}

/** Los niveles crecen parejo, pero cada tantos se duplica el total. */
const acumulado = (nivel: number) =>
  Decimal.pow(2, Math.floor(nivel / NIVELES_POR_DUPLICACION)).times(nivel);

export const total = (campo: Campo, equipo: EquipoId): Decimal =>
  acumulado(campo[equipo]).times(SISTEMAS[campo.sistema].equipos[equipo].aporte * PLANETAS[campo.planeta].rinde);

/** Cuánto más vale un cultivo por gustarle el sistema de riego y el planeta. */
export function bono({ sistema, planeta }: Campo, cultivo: CultivoId): number {
  const { familia } = CULTIVOS[cultivo];
  return (
    (SISTEMAS[sistema].familia === familia ? BONO_FAMILIA : 1) *
    (PLANETAS[planeta].familia === familia ? BONO_FAMILIA : 1)
  );
}

/** Lo que vale y lo que pide cada parcela, con los bonos y las mejoras incluidos. */
export function porParcela(campo: Campo) {
  const { sistema, cultivo, mejoras, planeta } = campo;
  let valor = CULTIVOS[cultivo].valor * bono(campo, cultivo);
  let agua = CULTIVOS[cultivo].agua * SISTEMAS[sistema].gasto * (PLANETAS[planeta].agua ?? 1);
  for (const m of SISTEMAS[sistema].mejoras.slice(0, mejoras)) {
    valor *= m.valor ?? 1;
    agua *= m.agua ?? 1;
  }
  return { valor, agua };
}

export function calcularRiego(campo: Campo): Riego {
  const { valor, agua } = porParcela(campo);
  const parcelas = total(campo, 'terreno');
  const oferta = total(campo, 'bomba');
  const demanda = parcelas.times(agua);
  const regadas = Decimal.min(parcelas, oferta.div(agua));
  return {
    parcelas,
    regadas,
    oferta,
    demanda,
    cosecha: regadas.times(valor),
    falta: oferta.lt(demanda) ? 'bomba' : 'terreno',
  };
}

export const cosechaTotal = (estado: Estado) =>
  estado.planetas.flat().reduce((suma, c) => suma.plus(calcularRiego(c).cosecha), new Decimal(0));

// --- Logística ---

/** Cuántas veces multiplica las ventas un transporte con esas unidades. */
export const multiplicador = (vehiculo: number, nivel: number) => 1 + VEHICULOS[vehiculo].suma * nivel;

export interface Venta {
  ingreso: Decimal;
  /** Cuántas veces multiplica la flota completa lo cosechado. */
  multiplicador: Decimal;
}

/** Cada transporte multiplica todas las ventas, y entre ellos se multiplican. */
export function vender(flota: number[], cosecha: Decimal): Venta {
  const total = new Decimal(flota.reduce((m, nivel, i) => m * multiplicador(i, nivel), 1));
  return { ingreso: cosecha.times(total), multiplicador: total };
}
export const ingresoTotal = (estado: Estado) => vender(estado.flota, cosechaTotal(estado)).ingreso;

/** La logística aparece junto con el segundo campo. */
export const hayLogistica = (estado: Estado) => estado.planetas[0].length > 1;

/** Cuántos transportes se conocen: los que ya se tienen y el siguiente. */
export const vehiculosVisibles = (estado: Estado) =>
  Math.min(VEHICULOS.length, estado.flota.filter((n) => n > 0).length + 1);
// --- Compras ---

function pagar(estado: Estado, precio: Decimal | number): boolean {
  if (estado.dinero.lt(precio)) return false;
  estado.dinero = estado.dinero.minus(precio);
  return true;
}

/** Precio del siguiente nivel de algo. Con esto basta para calcular compras de a varios. */
export const precioEquipo = (campo: Campo, equipo: EquipoId): Decimal => {
  const { costoBase, nivelInicial } = SISTEMAS[campo.sistema].equipos[equipo];
  return Decimal.pow(CRECIMIENTO, campo[equipo] - nivelInicial).times(costoBase * PLANETAS[campo.planeta].escala);
};

export const precioVehiculo = (estado: Estado, i: number): Decimal =>
  Decimal.pow(CRECIMIENTO_FLOTA, estado.flota[i]).times(VEHICULOS[i].costoBase);

/** Lo que cuestan varios niveles seguidos, partiendo de un precio. */
export function costo(precio: Decimal, cantidad: number, crecimiento = CRECIMIENTO): Decimal {
  if (cantidad === 1) return precio;
  return precio.times(Decimal.pow(crecimiento, cantidad).minus(1)).div(crecimiento - 1);
}

/** Cuántos niveles alcanzan con ese dinero. */
export function maximoComprable(precio: Decimal, dinero: Decimal, crecimiento = CRECIMIENTO): number {
  if (dinero.lt(precio)) return 0;
  const razon = dinero.div(precio).times(crecimiento - 1).plus(1);
  let n = Math.max(1, Math.floor(razon.log10() / Math.log10(crecimiento)));
  // El logaritmo puede errar por uno en el borde: se corrige con el costo exacto.
  while (n > 1 && costo(precio, n, crecimiento).gt(dinero)) n--;
  while (costo(precio, n + 1, crecimiento).lte(dinero)) n++;
  return n;
}
export function comprar(estado: Estado, campo: Campo, equipo: EquipoId, cantidad: number): boolean {
  if (cantidad < 1 || !pagar(estado, costo(precioEquipo(campo, equipo), cantidad))) return false;
  campo[equipo] += cantidad;
  return true;
}

export function comprarVehiculo(estado: Estado, i: number, cantidad: number): boolean {
  if (!hayLogistica(estado) || i >= vehiculosVisibles(estado)) return false;
  if (cantidad < 1 || estado.flota[i] + cantidad > MAX_FLOTA) return false;
  if (!pagar(estado, costo(precioVehiculo(estado, i), cantidad, CRECIMIENTO_FLOTA))) return false;
  estado.flota[i] += cantidad;
  return true;
}

export function siguienteMejora(campo: Campo) {
  const mejora = SISTEMAS[campo.sistema].mejoras[campo.mejoras];
  return mejora && { ...mejora, costo: mejora.costo * PLANETAS[campo.planeta].escala };
}

export function mejorar(estado: Estado, campo: Campo): boolean {
  const mejora = siguienteMejora(campo);
  if (!mejora || !pagar(estado, mejora.costo)) return false;
  campo.mejoras++;
  return true;
}

export const costoCampo = (sistema: SistemaId, planeta: number) => SISTEMAS[sistema].costo * PLANETAS[planeta].escala;

export const siguienteCampo = (estado: Estado, planeta = 0): SistemaId | undefined =>
  SISTEMA_IDS[estado.planetas[planeta].length];

/** Un campo nuevo, plantado con lo que más rinde entre lo que ya se conoce. */
function sembrar(estado: Estado, sistema: SistemaId, planeta: number): Campo {
  const nuevo = campoNuevo(sistema, 'trigo', planeta);
  nuevo.cultivo = mejorCultivo(estado, nuevo);
  return nuevo;
}

export function abrirCampo(estado: Estado, planeta = 0): boolean {
  const sistema = siguienteCampo(estado, planeta);
  if (!sistema || !pagar(estado, costoCampo(sistema, planeta))) return false;
  estado.planetas[planeta].push(sembrar(estado, sistema, planeta));
  return true;
}

export const hayNave = (estado: Estado, planeta: number) => estado.flota[PLANETAS[planeta].nave] > 0;

/** Coloniza el siguiente planeta, que parte con su campo de goteo. */
export function colonizar(estado: Estado): boolean {
  const i = estado.planetas.length;
  if (i >= PLANETAS.length || !hayNave(estado, i) || !pagar(estado, PLANETAS[i].costo)) return false;
  estado.planetas.push([sembrar(estado, 'goteo', i)]);
  return true;
}

export function mejorCultivo(estado: Estado, campo: Campo): CultivoId {
  const cosecha = (cultivo: CultivoId) => calcularRiego({ ...campo, cultivo }).cosecha;
  return CULTIVO_IDS.slice(0, estado.cultivos).reduce((mejor, c) => (cosecha(c).gt(cosecha(mejor)) ? c : mejor));
}
/** Planta un cultivo conocido, o compra las semillas si es el siguiente de la lista. */
export function plantar(estado: Estado, campo: Campo, id: CultivoId): boolean {
  const orden = CULTIVO_IDS.indexOf(id);
  if (orden > estado.cultivos) return false;
  if (orden === estado.cultivos) {
    if (!pagar(estado, CULTIVOS[id].costo)) return false;
    estado.cultivos++;
  }
  campo.cultivo = id;
  return true;
}

export function mejorarHerramienta(estado: Estado): boolean {
  const siguiente = HERRAMIENTAS[estado.herramienta + 1];
  if (!siguiente || !pagar(estado, siguiente.costo)) return false;
  estado.herramienta++;
  return true;
}

/** Parcelas que alcanza a mojar una pasada a mano en el primer campo. */
export const parcelasAMano = (estado: Estado) =>
  Decimal.min(total(estado.planetas[0][0], 'terreno'), HERRAMIENTAS[estado.herramienta].parcelas);

export function gananciaManual(estado: Estado): Decimal {
  return parcelasAMano(estado)
    .times(porParcela(estado.planetas[0][0]).valor)
    .plus(ingresoTotal(estado).times(FRACCION_MANUAL));
}

export function regarAMano(estado: Estado) {
  estado.dinero = estado.dinero.plus(gananciaManual(estado));
}

export function avanzar(estado: Estado, segundos: number): Decimal {
  const ganado = ingresoTotal(estado).times(Math.max(0, segundos));
  estado.dinero = estado.dinero.plus(ganado);
  return ganado;
}
