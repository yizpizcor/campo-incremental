import Decimal from 'break_infinity.js';
import { describe, expect, it } from 'vitest';
import { CULTIVO_IDS, EQUIPO_IDS, HERRAMIENTAS, PLANETAS, SISTEMA_IDS, SISTEMAS, VEHICULOS } from './config';
import { dinero, numero } from './formato';
import { cobrarAusencia, leer, serializar } from './guardado';
import {
  abrirCampo,
  calcularRiego,
  colonizar,
  comprar,
  comprarVehiculo,
  costo,
  estadoInicial,
  gananciaManual,
  maximoComprable,
  mejorar,
  mejorarHerramienta,
  plantar,
  porParcela,
  precioEquipo,
  siguienteCampo,
  total,
  vender,
  type Campo,
} from './juego';

const campo = (cambios: Partial<Campo> = {}): Campo => ({
  planeta: 0,
  sistema: 'goteo',
  terreno: 1,
  bomba: 0,
  mejoras: 0,
  cultivo: 'trigo',
  ...cambios,
});

describe('riego', () => {
  it('sin bomba no se gana nada', () => {
    const r = calcularRiego(campo());
    expect(r.cosecha.toNumber()).toBe(0);
    expect(r.falta).toBe('bomba');
  });

  it('gana según lo que se alcanza a regar', () => {
    const conPocaAgua = calcularRiego(campo({ terreno: 8, bomba: 1 })); // 5 L/s para 8 parcelas
    expect(conPocaAgua.cosecha.toNumber()).toBe(5);
    expect(conPocaAgua.falta).toBe('bomba');
    const conAguaDeSobra = calcularRiego(campo({ terreno: 3, bomba: 1 }));
    expect(conAguaDeSobra.cosecha.toNumber()).toBe(3);
    expect(conAguaDeSobra.falta).toBe('terreno');
  });

  it('el cultivo que le acomoda al sistema vale el triple', () => {
    expect(porParcela(campo({ cultivo: 'tulipan' })).valor).toBe(90);
    expect(porParcela(campo({ sistema: 'aspersion', cultivo: 'tulipan' })).valor).toBe(30);
  });

  it('ninguna compra ni mejora baja la ganancia', () => {
    for (const sistema of SISTEMA_IDS)
      for (const cultivo of CULTIVO_IDS)
        for (const [terreno, bomba] of [[1, 1], [9, 9], [12, 40]]) {
          const base = campo({ sistema, cultivo, terreno, bomba });
          const minimo = calcularRiego(base).cosecha.times(1 - 1e-12);
          for (const id of EQUIPO_IDS) {
            expect(calcularRiego({ ...base, [id]: base[id] + 1 }).cosecha.gte(minimo)).toBe(true);
          }
          expect(calcularRiego({ ...base, mejoras: 4 }).cosecha.gte(minimo)).toBe(true);
        }
  });

  it('duplica el rendimiento cada 10 niveles', () => {
    expect(total(campo({ terreno: 9 }), 'terreno').toNumber()).toBe(9);
    expect(total(campo({ terreno: 10 }), 'terreno').toNumber()).toBe(20);
    expect(total(campo({ terreno: 20 }), 'terreno').toNumber()).toBe(80);
  });
});

describe('compras', () => {
  it('comprar 10 juntos cuesta lo mismo que de a uno', () => {
    let suma = new Decimal(0);
    for (let i = 0; i < 10; i++) suma = suma.plus(costo(precioEquipo(campo({ bomba: 5 + i }), 'bomba'), 1));
    expect(costo(precioEquipo(campo({ bomba: 5 }), 'bomba'), 10).div(suma).toNumber()).toBeCloseTo(1, 9);
  });

  it('el máximo siempre alcanza y uno más no, aun con números enormes', () => {
    for (const plata of ['150', '149.9', '12345', '1e15', '1e400', '1e5000']) {
      const d = new Decimal(plata);
      const n = maximoComprable(precioEquipo(campo(), 'bomba'), d);
      if (n) expect(costo(precioEquipo(campo(), 'bomba'), n).lte(d)).toBe(true);
      expect(costo(precioEquipo(campo(), 'bomba'), n + 1).gt(d)).toBe(true);
    }
  });

  it('sin dinero no cambia nada', () => {
    const e = estadoInicial();
    expect(comprar(e, e.planetas[0][0], 'bomba', 1)).toBe(false);
    expect(plantar(e, e.planetas[0][0], 'tomate')).toBe(false);
    expect(mejorar(e, e.planetas[0][0])).toBe(false);
    expect(mejorarHerramienta(e)).toBe(false);
    expect(abrirCampo(e)).toBe(false);
    expect(e).toEqual(estadoInicial());
  });

  it('los cultivos se compran en orden y una sola vez', () => {
    const e = estadoInicial();
    e.dinero = new Decimal(1e6);
    expect(plantar(e, e.planetas[0][0], 'tulipan')).toBe(false);
    expect(plantar(e, e.planetas[0][0], 'tomate')).toBe(true);
    const resto = e.dinero;
    plantar(e, e.planetas[0][0], 'trigo');
    plantar(e, e.planetas[0][0], 'tomate');
    expect(e.dinero.eq(resto)).toBe(true);
  });

  it('los campos y mejoras se terminan sin errores', () => {
    const e = estadoInicial();
    e.dinero = new Decimal('1e100');
    while (abrirCampo(e));
    expect(e.planetas[0].map((c) => c.sistema)).toEqual(SISTEMA_IDS);
    while (mejorar(e, e.planetas[0][3]));
    expect(e.planetas[0][3].mejoras).toBe(SISTEMAS.canon.mejoras.length);
  });

  it('a mano se riega según la herramienta y el terreno que haya', () => {
    const e = estadoInicial();
    e.planetas[0][0].terreno = 5;
    expect(gananciaManual(e).toNumber()).toBe(1);
    e.herramienta = 1;
    expect(gananciaManual(e).toNumber()).toBe(3);
    e.herramienta = 2;
    expect(gananciaManual(e).toNumber()).toBe(5);
  });
});

describe('logística y planetas', () => {
  const flota = (cambios: Record<number, number>) => VEHICULOS.map((_, i) => cambios[i] ?? 0);

  it('sin transporte la cosecha se vende a precio de campo', () => {
    expect(vender(flota({}), new Decimal(500)).ingreso.toNumber()).toBe(500);
  });

  it('cada transporte multiplica todo y entre ellos se multiplican', () => {
    // 10 vans: ×2. 5 camiones: ×1,5. Juntos: ×3.
    const { ingreso, multiplicador } = vender(flota({ 0: 10, 1: 5 }), new Decimal(500));
    expect(multiplicador.toNumber()).toBeCloseTo(3, 9);
    expect(ingreso.toNumber()).toBeCloseTo(1500, 6);
  });

  it('no se pasa de 10 unidades por transporte', () => {
    const e = estadoInicial();
    e.dinero = new Decimal('1e200');
    abrirCampo(e);
    expect(comprarVehiculo(e, 0, 11)).toBe(false);
    expect(comprarVehiculo(e, 0, 10)).toBe(true);
    expect(comprarVehiculo(e, 0, 1)).toBe(false);
  });
  it('los transportes se conocen de a uno y después del segundo campo', () => {
    const e = estadoInicial();
    e.dinero = new Decimal('1e200');
    expect(comprarVehiculo(e, 0, 1)).toBe(false);
    abrirCampo(e);
    expect(comprarVehiculo(e, 1, 1)).toBe(false);
    expect(comprarVehiculo(e, 0, 1)).toBe(true);
    expect(comprarVehiculo(e, 1, 1)).toBe(true);
  });

  it('cada planeta pide su nave y trae los mismos campos', () => {
    const e = estadoInicial();
    e.dinero = new Decimal('1e200');
    expect(colonizar(e)).toBe(false);
    e.flota = VEHICULOS.map(() => 1);
    while (colonizar(e));
    expect(e.planetas.length).toBe(PLANETAS.length);
    e.planetas.forEach((campos, p) => {
      while (siguienteCampo(e, p)) expect(abrirCampo(e, p)).toBe(true);
      expect(campos.map((c) => c.sistema)).toEqual(SISTEMA_IDS);
      expect(campos.every((c) => c.planeta === p)).toBe(true);
    });
  });
});

describe('guardado', () => {
  it('conserva la partida, incluso más allá de 1e308', () => {
    const e = estadoInicial();
    e.dinero = new Decimal('1e400');
    abrirCampo(e);
    plantar(e, e.planetas[0][1], 'tomate');
    mejorar(e, e.planetas[0][1]);
    e.flota = VEHICULOS.map(() => 2);
    colonizar(e);
    const vuelta = leer(serializar(e, 123));
    expect(vuelta.estado.dinero.eq(e.dinero)).toBe(true);
    expect({ ...vuelta.estado, dinero: 0 }).toEqual({ ...e, dinero: 0 });
    expect(vuelta.guardadoEn).toBe(123);
  });

  it('convierte las partidas del primer prototipo', () => {
    const { estado } = leer(
      '{"version":1,"guardadoEn":5,"dinero":"1e8","niveles":{"parcela":95,"bomba":124,"gotero":93,"aspersor":65},"cultivo":"tulipan","desbloqueados":["trigo","tomate","tulipan"]}',
    );
    expect(estado.cultivos).toBe(3);
    expect(estado.herramienta).toBe(HERRAMIENTAS.length - 1);
    expect(estado.planetas[0]).toEqual([campo({ terreno: 95, bomba: 124, cultivo: 'tulipan' })]);
    expect(estado.dinero.eq(1e8)).toBe(true);
  });

  it('convierte las partidas anteriores a los transportes', () => {
    const { estado } = leer(
      '{"version":2,"guardadoEn":5,"dinero":"7e9","herramienta":2,"cultivos":3,"campos":[{"sistema":"goteo","terreno":100,"bomba":143,"mejoras":1,"cultivo":"tulipan"},{"sistema":"aspersion","terreno":4,"bomba":6,"mejoras":0,"cultivo":"tomate"}]}',
    );
    expect(estado.planetas).toEqual([
      [
        campo({ terreno: 100, bomba: 143, mejoras: 1, cultivo: 'tulipan' }),
        campo({ sistema: 'aspersion', terreno: 4, bomba: 6, cultivo: 'tomate' }),
      ],
    ]);
    expect(estado.flota).toEqual(VEHICULOS.map(() => 0));
    expect(estado.dinero.eq(7e9)).toBe(true);
  });

  it.each([
    '{',
    '{"version":3,"dinero":"5","cultivos":1,"herramienta":0,"planetas":[]}',
    '{"version":3,"dinero":"5","cultivos":1,"herramienta":0,"flota":[-1],"planetas":[[{"terreno":1,"bomba":0,"mejoras":0}]]}',
    '{"version":9}',
    '{"version":2,"dinero":"abc"}',
    '{"version":2,"dinero":"5","cultivos":1,"herramienta":0,"campos":[]}',
    '{"version":2,"dinero":"5","cultivos":1,"herramienta":0,"campos":[{"terreno":-1}]}',
  ])('rechaza la partida dañada %s', (texto) => expect(() => leer(texto)).toThrow());

  it('limita la ausencia a 8 horas e ignora relojes atrasados', () => {
    const e = estadoInicial();
    e.planetas[0][0].bomba = 1;
    expect(cobrarAusencia({ estado: e, guardadoEn: 0 }, 1e12).ganado.toNumber()).toBe(8 * 3600);
    expect(cobrarAusencia({ estado: e, guardadoEn: 5000 }, 0).ganado.toNumber()).toBe(0);
  });
});

describe('formato', () => {
  it.each([
    [0, '0'],
    [9.99, '9,9'],
    [1234, '1.234'],
    [999_999, '999.999'],
    [1_230_000, '1,23 M'],
    [4.56e9, '4,56 mil M'],
    [1e12, '1,00 B'],
  ])('%d se muestra como %s', (n, texto) => expect(numero(n)).toBe(texto));

  it('usa notación científica para lo gigante', () => {
    expect(dinero(new Decimal('1.234e5678'))).toBe('$1,23e5.678');
  });
});
