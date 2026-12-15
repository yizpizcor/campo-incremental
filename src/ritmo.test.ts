import type Decimal from 'break_infinity.js';
import { expect, it } from 'vitest';
import { CULTIVO_IDS, CULTIVOS, HERRAMIENTAS, MAX_FLOTA, PLANETAS, SISTEMAS, VEHICULOS } from './config';
import { dinero } from './formato';
import {
  abrirCampo,
  avanzar,
  calcularRiego,
  colonizar,
  comprar,
  comprarVehiculo,
  cosechaTotal,
  costo,
  costoCampo,
  estadoInicial,
  hayLogistica,
  hayNave,
  ingresoTotal,
  mejorar,
  mejorarHerramienta,
  mejorCultivo,
  plantar,
  precioEquipo,
  precioVehiculo,
  regarAMano,
  siguienteCampo,
  siguienteMejora,
  vehiculosVisibles,
  vender,
} from './juego';

// Simula a un jugador razonable y muestra cuándo llega a cada cosa.
// Ver la tabla: npm run ritmo
it('ritmo del juego', () => {
  const HORAS = 168;
  const e = estadoInicial();
  const tierra = e.planetas[0];
  const hitos: [number, string][] = [];
  let s = 0;
  const hito = (que: string) => hitos.push([s, `${que.padEnd(38)} ${dinero(ingresoTotal(e))}/s`]);

  while (s < HORAS * 3600) {
    // Pasada la primera hora basta con mirar cada 20 segundos.
    const salto = s < 3600 ? 1 : 20;
    s += salto;
    avanzar(e, salto);
    const conBomba = tierra[0].bomba > 0;
    if (s < 600) for (let i = 0; i < 3; i++) regarAMano(e);

    for (let i = 0; i < 300; i++) {
      if (!conBomba) {
        // Al inicio: herramienta, luego terreno para aprovecharla, luego bomba.
        const alcanza = HERRAMIENTAS[e.herramienta].parcelas;
        if (tierra[0].terreno < alcanza) {
          if (comprar(e, tierra[0], 'terreno', 1)) continue;
        } else if (e.herramienta < HERRAMIENTAS.length - 1) {
          if (mejorarHerramienta(e)) {
            hito(HERRAMIENTAS[e.herramienta].nombre);
            continue;
          }
        } else if (comprar(e, tierra[0], 'bomba', 1)) hito('Primera bomba');
        break;
      }
      const campos = e.planetas.flat();
      const metas: (Decimal | number)[] = [];

      e.planetas.forEach((_, p) => {
        const sistema = siguienteCampo(e, p);
        if (!sistema) return;
        if (abrirCampo(e, p)) hito(`== ${PLANETAS[p].nombre}: ${SISTEMAS[sistema].nombre}`);
        else metas.push(costoCampo(sistema, p));
      });
      const p = e.planetas.length;
      if (p < PLANETAS.length && hayNave(e, p)) {
        if (colonizar(e)) hito(`==== PLANETA ${PLANETAS[p].nombre}`);
        else metas.push(PLANETAS[p].costo);
      }
      const nuevo = CULTIVO_IDS[e.cultivos];
      if (nuevo) {
        if (plantar(e, tierra[0], nuevo)) hito(CULTIVOS[nuevo].nombre);
        else metas.push(CULTIVOS[nuevo].costo);
      }
      for (const c of campos) {
        const m = siguienteMejora(c);
        if (m) {
          if (mejorar(e, c)) hito(`   mejora: ${m.nombre}`);
          else metas.push(m.costo);
        }
        c.cultivo = mejorCultivo(e, c);
      }
      if (hayLogistica(e)) {
        const v = vehiculosVisibles(e) - 1;
        if (e.flota[v] === 0) {
          if (comprarVehiculo(e, v, 1)) hito(`>> ${VEHICULOS[v].nombre}`);
          else metas.push(precioVehiculo(e, v));
        }
      }
      // Ahorra si lo próximo importante está a menos de un minuto.
      const enUnMinuto = e.dinero.plus(ingresoTotal(e).times(60));
      if (metas.some((m) => enUnMinuto.gte(m))) break;

      // Compra lo que se paga más rápido entre los cuellos de botella.
      const cosecha = cosechaTotal(e);
      const { ingreso } = vender(e.flota, cosecha);
      const opciones = campos.map((c) => {
        const r = calcularRiego(c);
        // Mira 10 niveles de ambos: de a uno, un campo casi parejo parecería no rendir nada.
        const precio = costo(precioEquipo(c, 'terreno'), 10).plus(costo(precioEquipo(c, 'bomba'), 10));
        const sube = calcularRiego({ ...c, terreno: c.terreno + 10, bomba: c.bomba + 10 }).cosecha.minus(r.cosecha);
        return {
          comprar: () => comprar(e, c, r.falta, 1),
          razon: vender(e.flota, cosecha.plus(sube)).ingreso.minus(ingreso).div(precio),
        };
      });
      e.flota.forEach((nivel, v) => {
        if (!nivel || nivel >= MAX_FLOTA) return;
        const conMas = e.flota.map((n, k) => (k === v ? n + 1 : n));
        opciones.push({
          comprar: () => comprarVehiculo(e, v, 1),
          razon: vender(conMas, cosecha).ingreso.minus(ingreso).div(precioVehiculo(e, v)),
        });
      });
      const mejor = opciones.reduce((a, b) => (b.razon.gt(a.razon) ? b : a));
      if (!mejor.comprar()) break;
    }
  }

  const reloj = (t: number) => (t < 3600 ? `${(t / 60).toFixed(1)} min` : `${(t / 3600).toFixed(1)} h`);
  console.log(hitos.map(([t, q]) => `${reloj(t).padStart(9)}  ${q}`).join('\n'));
  console.log(`Ganancia a las ${HORAS} h: ${dinero(ingresoTotal(e))}/s. Flota: ${e.flota}`);
  for (const c of e.planetas.flat()) console.log(JSON.stringify(c), dinero(calcularRiego(c).cosecha));

  const cuando = (que: string) => hitos.find(([, q]) => q.includes(que))?.[0] ?? Infinity;
  expect(cuando('Primera bomba')).toBeGreaterThan(45);
  expect(cuando('Primera bomba')).toBeLessThan(150);
  expect(cuando('Tierra: Aspersores')).toBeLessThan(20 * 60);
  expect(cuando('Tierra: Pivote')).toBeLessThan(2 * 3600);
  expect(cuando('Tierra: Cañón')).toBeLessThan(10 * 3600);
  expect(cuando('PLANETA Luna')).toBeLessThan(24 * 3600);
}, 120_000);
