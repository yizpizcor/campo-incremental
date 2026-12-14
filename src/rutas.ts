import { VEHICULOS } from './config';
import type { Venta } from './juego';

// Dibuja las rutas: un carril por transporte, del camino de tierra al espacio.
// Igual que el campo, solo redibuja cuando algo visible cambia.

const MAX_CARRILES = 6;
const TINTA = '#16301d';
const METAL = '#e9eef0';
const VIDRIO = '#4fb0ea';

type Dibujo = (ctx: CanvasRenderingContext2D) => void;

const rect = (ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

const ruedas = (ctx: CanvasRenderingContext2D, ...xs: number[]) => {
  ctx.fillStyle = TINTA;
  for (const x of xs) {
    ctx.beginPath();
    ctx.arc(x, 0.4, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
};

const forma = (ctx: CanvasRenderingContext2D, color: string, ...puntos: [number, number][]) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [x, y] of puntos) ctx.lineTo(x, y);
  ctx.fill();
};

const nave =
  (color: string, motores: number): Dibujo =>
  (ctx) => {
    for (let i = 0; i < motores; i++) {
      const y = motores === 1 ? 0 : -0.2 + (0.4 * i) / (motores - 1);
      forma(ctx, '#f2c230', [-0.6, y - 0.1], [-0.95, y], [-0.6, y + 0.1]);
    }
    forma(ctx, color, [-0.65, -0.42], [-0.15, 0], [-0.65, 0.42]);
    forma(ctx, METAL, [-0.6, -0.2], [0.35, -0.2], [0.85, 0], [0.35, 0.2], [-0.6, 0.2]);
    rect(ctx, VIDRIO, 0.2, -0.1, 0.2, 0.2);
  };

// Cada transporte mira a la derecha y mide cerca de 2 x 1, centrado en el origen.
const FORMAS: Dibujo[] = [
  (ctx) => {
    forma(ctx, '#f7faf3', [-0.6, -0.3], [0.3, -0.3], [0.6, 0.02], [0.6, 0.35], [-0.6, 0.35]);
    forma(ctx, VIDRIO, [0.1, -0.22], [0.28, -0.22], [0.48, 0.02], [0.1, 0.02]);
    ruedas(ctx, -0.35, 0.35);
  },
  (ctx) => {
    rect(ctx, '#d8392b', -0.9, -0.4, 1.2, 0.75);
    forma(ctx, METAL, [0.35, -0.2], [0.65, -0.2], [0.85, 0.05], [0.85, 0.35], [0.35, 0.35]);
    rect(ctx, VIDRIO, 0.5, -0.12, 0.15, 0.18);
    ruedas(ctx, -0.65, -0.35, 0.6);
  },
  (ctx) => {
    for (const x of [-1, -0.35]) rect(ctx, '#a0714a', x, -0.2, 0.58, 0.52);
    rect(ctx, '#f2c230', 0.3, -0.35, 0.65, 0.67);
    rect(ctx, VIDRIO, 0.65, -0.25, 0.2, 0.2);
    ruedas(ctx, -0.85, -0.55, -0.2, 0.1, 0.45, 0.8);
  },
  (ctx) => {
    for (const [i, c] of ['#d8392b', '#f2c230', '#2d6a35', '#e8952e'].entries()) {
      rect(ctx, c, -0.45 + i * 0.28, -0.25, 0.25, 0.3);
    }
    rect(ctx, METAL, -0.8, -0.42, 0.28, 0.47);
    forma(ctx, TINTA, [-0.95, 0.05], [1, 0.05], [0.75, 0.4], [-0.8, 0.4]);
  },
  (ctx) => {
    forma(ctx, '#d8392b', [-0.95, -0.45], [-0.7, -0.45], [-0.45, 0], [-0.85, 0]);
    forma(ctx, METAL, [-0.9, -0.12], [0.6, -0.17], [0.95, 0.05], [0.6, 0.17], [-0.6, 0.17]);
    forma(ctx, TINTA, [-0.1, 0.02], [0.25, 0.02], [-0.2, 0.42], [-0.4, 0.42]);
  },
  nave('#d8392b', 1),
  nave('#4fb0ea', 2),
  nave('#a6d96a', 2),
  // Velero solar: una vela enorme que empuja la luz.
  (ctx) => {
    forma(ctx, '#f2c230', [-0.15, -0.48], [0.3, 0], [-0.15, 0.48], [-0.6, 0]);
    rect(ctx, METAL, -0.15, -0.06, 1, 0.12);
  },
  nave('#e8952e', 3),
  nave('#e0559f', 3),
];

/** Por dónde viaja cada transporte: fondo del carril y línea de la ruta. */
const ambiente = (i: number) =>
  i < 2
    ? { fondo: '#8bb35f', ruta: '#5d6b5f', texto: TINTA }
    : i === 2
      ? { fondo: '#c2a878', ruta: '#6b4129', texto: TINTA }
      : i === 3
        ? { fondo: '#2f82bd', ruta: '#4fb0ea', texto: '#fff' }
        : i === 4
          ? { fondo: '#b9e0f5', ruta: '#e6f5fd', texto: TINTA }
          : { fondo: '#1a2340', ruta: '#33406b', texto: '#fff' };

export function crearRutas(lienzo: HTMLCanvasElement) {
  const ctx = lienzo.getContext('2d')!;
  let ultima = '';
  let ancho = lienzo.clientWidth;
  let alto = lienzo.clientHeight;
  let repetir = () => {};

  new ResizeObserver(([entrada]) => {
    ancho = entrada.contentRect.width;
    alto = entrada.contentRect.height;
    ultima = '';
    repetir();
  }).observe(lienzo);
  // Los nombres de las rutas usan la letra del juego, que puede llegar después.
  void document.fonts?.ready.then(() => {
    ultima = '';
    repetir();
  });

  return function dibujar(flota: number[], venta: Venta) {
    repetir = () => dibujar(flota, venta);
    if (!ancho || !alto) return;
    const carriles = flota
      .map((nivel, i) => ({ i, cuantos: Math.min(5, 1 + Math.floor(nivel / 10)), conCarga: venta.llevado[i].gt(0), nivel }))
      .filter((c) => c.nivel > 0)
      .slice(-MAX_CARRILES)
      .reverse();
    const clave = carriles.map((c) => [c.i, c.cuantos, c.conCarga].join()).join(';');
    if (clave === ultima) return;
    ultima = clave;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    lienzo.width = Math.round(ancho * dpr);
    lienzo.height = Math.round(alto * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!carriles.length) {
      ctx.fillStyle = TINTA;
      ctx.font = "500 18px Barlow, 'Segoe UI', sans-serif";
      ctx.fillText('Compra una van para abrir tu primera ruta', 0, 28, ancho);
      return;
    }

    const h = Math.min(alto / carriles.length, 120);
    carriles.forEach(({ i, cuantos, conCarga }, fila) => {
      const y = fila * h;
      const a = ambiente(i);
      // Un píxel de más evita rendijas entre carriles.
      rect(ctx, a.fondo, 0, y, ancho, h + 1);
      if (i > 4) {
        ctx.fillStyle = '#fff';
        for (let n = 0; n < 24; n++) ctx.fillRect((n * 137 + i * 53) % ancho, y + ((n * 61 + i * 17) % h), 1.5, 1.5);
      }
      const letra = Math.min(15, h * 0.27);
      const centro = y + h * 0.62;
      const tam = Math.min(h * 0.52, ancho / 13);
      rect(ctx, a.ruta, 0, centro + tam * 0.48, ancho, Math.max(2, h * 0.05));

      ctx.fillStyle = a.texto;
      ctx.font = `600 ${letra}px Barlow, 'Segoe UI', sans-serif`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(VEHICULOS[i].destino, 10, y + h * 0.06);
      ctx.textAlign = 'right';
      ctx.fillText(`paga ×${String(VEHICULOS[i].precio).replace('.', ',')}`, ancho - 10, y + h * 0.06);

      // Sin carga se ven apagados: ya no hacen falta.
      ctx.globalAlpha = conCarga ? 1 : 0.35;
      for (let n = 0; n < cuantos; n++) {
        ctx.save();
        ctx.translate(ancho * ((n + 0.5) / cuantos), centro);
        ctx.scale(tam, tam);
        FORMAS[i](ctx);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    });
  };
}
