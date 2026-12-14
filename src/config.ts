// Todos los números de balance viven aquí. Cambiar el ritmo del juego = editar este archivo.

export type SistemaId = 'goteo' | 'aspersion' | 'pivote' | 'canon';
export type EquipoId = 'terreno' | 'bomba';
export type Familia = 'flor' | 'hortaliza' | 'cereal' | 'tropical';

/** Cuánto se encarece cada nivel respecto del anterior. */
export const CRECIMIENTO = 1.11;

/** Cada tantos niveles, un equipo rinde el doble. */
export const NIVELES_POR_DUPLICACION = 10;

/** Un cultivo en el sistema de riego que le acomoda vale esto más. */
export const BONO_FAMILIA = 3;

export interface Equipo {
  costoBase: number;
  /** Parcelas o litros por segundo que suma cada nivel, antes de duplicaciones. */
  aporte: number;
  nivelInicial: number;
}

export interface Mejora {
  nombre: string;
  ayuda: string;
  costo: number;
  /** Multiplica la ganancia por parcela. */
  valor?: number;
  /** Multiplica el agua que pide cada parcela. */
  agua?: number;
}

export interface Sistema {
  nombre: string;
  ayuda: string;
  familia: Familia;
  /** Lo que cuesta abrir el campo. */
  costo: number;
  /** Agua que gasta comparado con un gotero. */
  gasto: number;
  equipos: Record<EquipoId, Equipo>;
  mejoras: Mejora[];
}

// Cada campo tiene un solo sistema de riego. Se abren en este orden.
export const SISTEMAS: Record<SistemaId, Sistema> = {
  goteo: {
    nombre: 'Goteo',
    ayuda: 'Gota a gota, sin perder agua',
    familia: 'flor',
    costo: 0,
    gasto: 1,
    equipos: {
      terreno: { costoBase: 20, aporte: 1, nivelInicial: 1 },
      bomba: { costoBase: 200, aporte: 5, nivelInicial: 0 },
    },
    mejoras: [
      { nombre: 'Goteros regulados', ayuda: 'Todas las plantas reciben lo mismo', costo: 5e3, valor: 2 },
      { nombre: 'Fertirriego', ayuda: 'El abono viaja con el agua', costo: 5e6, valor: 3 },
      { nombre: 'Sensores de humedad', ayuda: 'Riega solo cuando hace falta', costo: 5e11, agua: 0.4 },
      { nombre: 'Goteo enterrado', ayuda: 'El agua llega directo a la raíz', costo: 5e19, valor: 5, agua: 0.5 },
    ],
  },
  aspersion: {
    nombre: 'Aspersores',
    ayuda: 'Lluvia pareja para terrenos medianos',
    familia: 'hortaliza',
    costo: 5e5,
    gasto: 1.3,
    equipos: {
      terreno: { costoBase: 2e4, aporte: 60, nivelInicial: 1 },
      bomba: { costoBase: 2e4, aporte: 400, nivelInicial: 1 },
    },
    mejoras: [
      { nombre: 'Boquillas de gota gruesa', ayuda: 'El viento se lleva menos agua', costo: 2e7, agua: 0.5 },
      { nombre: 'Cobertura traslapada', ayuda: 'Ya no quedan esquinas secas', costo: 5e9, valor: 3 },
      { nombre: 'Riego nocturno', ayuda: 'Con el fresco se evapora menos', costo: 5e14, agua: 0.4 },
      { nombre: 'Control de heladas', ayuda: 'Cosechas también en invierno', costo: 5e22, valor: 6 },
    ],
  },
  pivote: {
    nombre: 'Pivote central',
    ayuda: 'Un brazo gigante que gira sobre ruedas',
    familia: 'cereal',
    costo: 2e10,
    gasto: 1.1,
    equipos: {
      terreno: { costoBase: 5e8, aporte: 2e4, nivelInicial: 1 },
      bomba: { costoBase: 5e8, aporte: 4e6, nivelInicial: 1 },
    },
    mejoras: [
      { nombre: 'Brazo extendido', ayuda: 'Alcanza las orillas del círculo', costo: 1e12, valor: 3 },
      { nombre: 'Bajantes a ras de suelo', ayuda: 'El agua cae justo sobre la planta', costo: 1e15, agua: 0.4 },
      { nombre: 'Guía por satélite', ayuda: 'Cada zona recibe su medida exacta', costo: 1e19, valor: 4 },
      { nombre: 'Brazo de esquinas', ayuda: 'Riega el cuadrado completo', costo: 1e27, valor: 6 },
    ],
  },
  canon: {
    nombre: 'Cañón viajero',
    ayuda: 'Un chorro enorme que recorre el campo',
    familia: 'tropical',
    costo: 2e16,
    gasto: 1.6,
    equipos: {
      terreno: { costoBase: 5e14, aporte: 2e9, nivelInicial: 1 },
      bomba: { costoBase: 5e14, aporte: 5e12, nivelInicial: 1 },
    },
    mejoras: [
      { nombre: 'Carrete hidráulico', ayuda: 'Avanza solo, sin parar', costo: 1e18, valor: 3 },
      { nombre: 'Chorro de alta presión', ayuda: 'Llega más lejos con menos', costo: 1e21, agua: 0.4 },
      { nombre: 'Cañones gemelos', ayuda: 'Dos pasadas al mismo tiempo', costo: 1e25, valor: 4 },
      { nombre: 'Flota de cañones', ayuda: 'Cubre el valle completo', costo: 1e32, valor: 8 },
    ],
  },
};

export const SISTEMA_IDS = Object.keys(SISTEMAS) as SistemaId[];
export const EQUIPO_IDS: EquipoId[] = ['terreno', 'bomba'];

export interface Cultivo {
  nombre: string;
  familia: Familia;
  /** Dinero por segundo de una parcela regada. */
  valor: number;
  /** Litros por segundo que pide una parcela. */
  agua: number;
  costo: number;
  color: string;
}

// En orden de desbloqueo. Cada uno paga más por parcela, pero menos por litro.
export const CULTIVOS = {
  trigo: { nombre: 'Trigo', familia: 'cereal', valor: 1, agua: 1, costo: 0, color: '#f2c230' },
  tomate: { nombre: 'Tomates', familia: 'hortaliza', valor: 5, agua: 6, costo: 2.5e3, color: '#d8392b' },
  tulipan: { nombre: 'Tulipanes', familia: 'flor', valor: 30, agua: 45, costo: 1e5, color: '#e0559f' },
  pina: { nombre: 'Piñas', familia: 'tropical', valor: 180, agua: 320, costo: 5e7, color: '#e8952e' },
  maiz: { nombre: 'Maíz morado', familia: 'cereal', valor: 1.1e3, agua: 2.3e3, costo: 2e10, color: '#6a3fa0' },
  wasabi: { nombre: 'Wasabi', familia: 'hortaliza', valor: 7e3, agua: 1.7e4, costo: 5e12, color: '#a6d96a' },
  azafran: { nombre: 'Azafrán', familia: 'flor', valor: 4.5e4, agua: 1.3e5, costo: 2e15, color: '#9a6be0' },
  pitahaya: { nombre: 'Pitahaya', familia: 'tropical', valor: 3e5, agua: 1e6, costo: 5e17, color: '#f0368b' },
  arroz: { nombre: 'Arroz negro', familia: 'cereal', valor: 2e6, agua: 8e6, costo: 2e20, color: '#2b2433' },
  trufa: { nombre: 'Trufas', familia: 'hortaliza', valor: 1.4e7, agua: 6.5e7, costo: 5e22, color: '#c9a27e' },
  orquidea: { nombre: 'Orquídea fantasma', familia: 'flor', valor: 1e8, agua: 5.5e8, costo: 1e25, color: '#eef6ea' },
  vainilla: { nombre: 'Vainilla', familia: 'tropical', valor: 7e8, agua: 4.5e9, costo: 1e28, color: '#f5e6a8' },
} satisfies Record<string, Cultivo>;

export type CultivoId = keyof typeof CULTIVOS;
export const CULTIVO_IDS = Object.keys(CULTIVOS) as CultivoId[];

// La cosecha se vende barata en el campo. Cada transporte la lleva a un mercado
// que paga mejor, hasta donde alcance su carga. Se compran en este orden.
export interface Vehiculo {
  nombre: string;
  destino: string;
  /** Veces que paga ese mercado comparado con vender en el campo. */
  precio: number;
  costoBase: number;
  /** Cosecha por segundo (a precio de campo) que mueve cada nivel. */
  aporte: number;
}

export const VEHICULOS: Vehiculo[] = [
  { nombre: 'Van', destino: 'Pueblo vecino', precio: 1.5, costoBase: 1e6, aporte: 2e3 },
  { nombre: 'Camión', destino: 'La ciudad', precio: 2, costoBase: 5e9, aporte: 5e6 },
  { nombre: 'Tren de carga', destino: 'Otras regiones', precio: 3, costoBase: 1e13, aporte: 5e9 },
  { nombre: 'Barco carguero', destino: 'Otros continentes', precio: 4, costoBase: 1e17, aporte: 2e13 },
  { nombre: 'Avión de carga', destino: 'El mundo en un día', precio: 6, costoBase: 1e21, aporte: 1e17 },
  { nombre: 'Cohete', destino: 'Estación orbital', precio: 8, costoBase: 1e24, aporte: 5e19 },
  { nombre: 'Nave espacial', destino: 'Colonias de la Luna', precio: 12, costoBase: 1e27, aporte: 3e22 },
  { nombre: 'Nave nuclear', destino: 'Colonias de Marte', precio: 16, costoBase: 1e42, aporte: 3e38 },
  { nombre: 'Velero solar', destino: 'Lunas de Júpiter', precio: 20, costoBase: 1e58, aporte: 3e54 },
  { nombre: 'Nave de fusión', destino: 'Lunas de Saturno', precio: 25, costoBase: 1e74, aporte: 3e70 },
  { nombre: 'Nave de curvatura', destino: 'Otras estrellas', precio: 30, costoBase: 1e90, aporte: 3e86 },
];

// Cada planeta tiene los mismos cuatro campos que la Tierra, a otra escala.
export interface Planeta {
  nombre: string;
  ayuda: string;
  costo: number;
  /** Transporte (índice en VEHICULOS) que hace falta para llegar. */
  nave: number;
  /** Multiplica todos los costos del planeta. */
  escala: number;
  /** Multiplica lo que aporta cada nivel de terreno y de bomba. */
  rinde: number;
  /** Multiplica el agua que pide cada parcela. */
  agua?: number;
  /** Esta familia vale BONO_FAMILIA veces más en el planeta. */
  familia?: Familia;
  colores: { fondo: string; seca: string; mojada: string };
}

export const PLANETAS: Planeta[] = [
  {
    nombre: 'Tierra',
    ayuda: '',
    costo: 0,
    nave: 0,
    escala: 1,
    rinde: 1,
    colores: { fondo: '#a5c97a', seca: '#a0714a', mojada: '#6b4129' },
  },
  {
    nombre: 'Luna',
    ayuda: 'Con poca gravedad se gasta la mitad del agua',
    costo: 3e28,
    nave: 6,
    escala: 1e26,
    rinde: 2e24,
    agua: 0.5,
    colores: { fondo: '#c9ced1', seca: '#8d9398', mojada: '#555c63' },
  },
  {
    nombre: 'Marte',
    ayuda: 'El suelo rojo favorece a los cereales',
    costo: 1e44,
    nave: 7,
    escala: 1e42,
    rinde: 2e40,
    familia: 'cereal',
    colores: { fondo: '#e5a97f', seca: '#b35c37', mojada: '#74331f' },
  },
  {
    nombre: 'Europa',
    ayuda: 'Un océano bajo el hielo: se gasta un quinto del agua',
    costo: 1e60,
    nave: 8,
    escala: 1e58,
    rinde: 2e56,
    agua: 0.2,
    colores: { fondo: '#b9d9e6', seca: '#8fa3ad', mojada: '#4b6675' },
  },
  {
    nombre: 'Titán',
    ayuda: 'Su neblina cálida favorece a los tropicales',
    costo: 1e76,
    nave: 9,
    escala: 1e74,
    rinde: 2e72,
    familia: 'tropical',
    colores: { fondo: '#e6c667', seca: '#a97f35', mojada: '#6b4d1d' },
  },
  {
    nombre: 'Kepler-442 b',
    ayuda: 'Otro sol, mucha lluvia y flores por todas partes',
    costo: 1e92,
    nave: 10,
    escala: 1e90,
    rinde: 2e88,
    agua: 0.5,
    familia: 'flor',
    colores: { fondo: '#9fd0b5', seca: '#8a6a86', mojada: '#553a58' },
  },
];

// Antes de la primera bomba se riega con estas herramientas.
export const HERRAMIENTAS = [
  { nombre: 'Balde', ayuda: 'Riega 1 parcela por viaje', parcelas: 1, costo: 0 },
  { nombre: 'Regadera', ayuda: 'Riega hasta 3 parcelas por pasada', parcelas: 3, costo: 25 },
  { nombre: 'Manguera', ayuda: 'Riega hasta 8 parcelas por pasada', parcelas: 8, costo: 180 },
];

/** Regar a mano suma también esta fracción de lo que ganas por segundo. */
export const FRACCION_MANUAL = 0.02;

/** Riegos por segundo al mantener apretado el botón. */
export const RIEGOS_POR_SEGUNDO = 3;

/** Máximo de horas que se acumulan con el juego cerrado. */
export const HORAS_MAX_AUSENTE = 8;
