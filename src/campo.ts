import Decimal from 'break_infinity.js';
import { CULTIVOS, PLANETAS, type SistemaId } from './config';
import type { Campo, Riego } from './juego';

// Dibuja el campo visto desde arriba. Solo redibuja cuando algo visible cambia,
// así el juego en reposo no gasta tarjeta gráfica.

// Los sistemas grandes se dibujan con menos cuadros, pero más grandes.
const MAX_CUADROS: Record<SistemaId, number> = { goteo: 150, aspersion: 96, pivote: 40, canon: 40 };
const ALEJAR = 4;

const TINTA = '#16301d';
const HOJA = '#3f8f3c';
const HOJA_SEDIENTA = '#b39a4e';
const AGUA = '#4fb0ea';
const METAL = '#e9eef0';

export function calcularVista(sistema: SistemaId, parcelas: Decimal, regadas: Decimal) {
  const exceso = parcelas.div(MAX_CUADROS[sistema]);
  const saltos = exceso.gt(1) ? Math.ceil(exceso.log10() / Math.log10(ALEJAR) - 1e-9) : 0;
  const parcelasPorCuadro = Decimal.pow(ALEJAR, saltos);
  const aCuadros = (d: Decimal) => Math.round(d.div(parcelasPorCuadro).toNumber());
  return { parcelasPorCuadro, cuadros: Math.max(1, aCuadros(parcelas)), regados: aCuadros(regadas) };
}

export function crearCampo(lienzo: HTMLCanvasElement) {
  const ctx = lienzo.getContext('2d')!;
  let ultima = '';
  let ancho = lienzo.clientWidth;
  let alto = lienzo.clientHeight;
  let repetir = () => {};
  let { seca, mojada } = PLANETAS[0].colores;

  new ResizeObserver(([entrada]) => {
    ancho = entrada.contentRect.width;
    alto = entrada.contentRect.height;
    ultima = '';
    repetir();
  }).observe(lienzo);

  /** aMano: parcelas recién mojadas con la herramienta, aunque no haya bomba. */
  return function dibujar(campo: Campo, riego: Riego, aMano: Decimal) {
    const { planeta, sistema, cultivo } = campo;
    repetir = () => dibujar(campo, riego, aMano);
    if (!ancho || !alto) return;
    const v = calcularVista(sistema, riego.parcelas, Decimal.max(riego.regadas, aMano));
    const clave = [planeta, sistema, cultivo, v.cuadros, v.regados].join();
    if (clave === ultima) return;
    ultima = clave;
    ({ seca, mojada } = PLANETAS[planeta].colores);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    lienzo.width = Math.round(ancho * dpr);
    lienzo.height = Math.round(alto * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Cuadrícula que mejor llena el espacio disponible.
    let columnas = 1;
    let lado = 0;
    for (let c = 1; c <= v.cuadros; c++) {
      const l = Math.min((ancho - 12) / c, alto / Math.ceil(v.cuadros / c));
      if (l > lado) {
        lado = l;
        columnas = c;
      }
    }
    lado = Math.min(lado, 130);
    const hueco = Math.max(1.5, lado * 0.06);

    const parcela = { goteo, aspersion, pivote, canon }[sistema];
    for (let i = 0; i < v.cuadros; i++) {
      const x = 12 + (i % columnas) * lado;
      const y = Math.floor(i / columnas) * lado;
      parcela(x, y, lado - hueco, i < v.regados, CULTIVOS[cultivo].color, i);
    }

    // Matriz de riego que une las filas con la bomba.
    const filas = Math.ceil(v.cuadros / columnas);
    ctx.fillStyle = TINTA;
    ctx.fillRect(2, 0, 5, filas * lado - hueco);
    for (let f = 0; f < filas; f++) ctx.fillRect(2, f * lado + (lado - hueco) / 2 - 1.5, 10, 3);
  };

  function goteo(x: number, y: number, l: number, regado: boolean, color: string) {
    suelo(x, y, l, regado);
    const n = surcos(l);
    if (l > 14) {
      ctx.fillStyle = regado ? AGUA : TINTA;
      const grosor = Math.max(1, l * 0.024);
      for (let s = 0; s < n; s++) ctx.fillRect(x, y + (l / n) * (s + 0.5) - grosor / 2, l, grosor);
    }
    plantas(x, y, l, n, regado, color);
  }

  function aspersion(x: number, y: number, l: number, regado: boolean, color: string) {
    suelo(x, y, l, regado);
    plantas(x, y, l, surcos(l), regado, color);
    const cx = x + l / 2;
    const cy = y + l / 2;
    ctx.strokeStyle = regado ? AGUA : TINTA;
    ctx.lineWidth = Math.max(1, l * 0.03);
    for (const radio of regado ? [0.22, 0.42] : [0.1]) {
      ctx.beginPath();
      ctx.arc(cx, cy, l * radio, 0, Math.PI * 2);
      ctx.stroke();
    }
    circulo(cx, cy, l * 0.05, METAL);
  }

  // Círculo cultivado con anillos y un brazo con torres, como se ve desde un avión.
  function pivote(x: number, y: number, l: number, regado: boolean, color: string, i: number) {
    const cx = x + l / 2;
    const cy = y + l / 2;
    const radio = l / 2;
    circulo(cx, cy, radio, regado ? mojada : seca);
    ctx.lineWidth = radio * 0.13;
    for (let a = 1; a <= 4; a++) {
      ctx.strokeStyle = !regado ? HOJA_SEDIENTA : a % 2 ? HOJA : color;
      ctx.beginPath();
      ctx.arc(cx, cy, radio * a * 0.215, 0, Math.PI * 2);
      ctx.stroke();
    }
    const angulo = i * 2.4; // cada brazo apunta a un lado distinto
    const dx = Math.cos(angulo) * radio;
    const dy = Math.sin(angulo) * radio;
    if (regado) {
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = AGUA;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radio, angulo - 0.45, angulo);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = METAL;
    ctx.lineWidth = Math.max(1.5, l * 0.035);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.stroke();
    for (const t of [0, 0.35, 0.65, 0.95]) circulo(cx + dx * t, cy + dy * t, l * 0.03, TINTA);
  }

  // Franjas largas con un pasillo por donde avanza el cañón lanzando un abanico de agua.
  function canon(x: number, y: number, l: number, regado: boolean, color: string, i: number) {
    suelo(x, y, l, regado);
    const franja = l / 7;
    for (let f = 0; f < 7; f++) {
      if (f === 3) continue;
      ctx.fillStyle = !regado ? HOJA_SEDIENTA : f % 2 ? color : HOJA;
      ctx.fillRect(x, y + franja * (f + 0.2), l, franja * 0.6);
    }
    const cx = x + l * (0.12 + ((i * 0.37) % 0.4));
    const cy = y + l / 2;
    ctx.fillStyle = TINTA;
    ctx.fillRect(x, cy - l * 0.012, cx - x, Math.max(1, l * 0.024));
    if (regado) {
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = AGUA;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, l * 0.46, -0.9, 0.9);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = METAL;
    ctx.fillRect(cx - l * 0.06, cy - l * 0.05, l * 0.12, l * 0.1);
  }

  function surcos(l: number) {
    return l > 60 ? 4 : l > 26 ? 3 : 2;
  }

  function suelo(x: number, y: number, l: number, regado: boolean) {
    ctx.fillStyle = regado ? mojada : seca;
    ctx.fillRect(x, y, l, l);
  }

  function circulo(x: number, y: number, r: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function plantas(x: number, y: number, l: number, n: number, regado: boolean, color: string) {
    const paso = l / n;
    for (const [r, tono] of regado
      ? ([[0.3, HOJA], [0.18, color]] as const)
      : ([[0.3, HOJA_SEDIENTA]] as const)) {
      ctx.fillStyle = tono;
      ctx.beginPath();
      for (let f = 0; f < n; f++) {
        for (let c = 0; c < n; c++) {
          const cx = x + paso * (c + 0.5);
          const cy = y + paso * (f + 0.5);
          ctx.moveTo(cx + paso * r, cy);
          ctx.arc(cx, cy, paso * r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    }
  }
}
