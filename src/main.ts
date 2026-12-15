import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow/latin-700.css';
import './estilo.css';
import Decimal from 'break_infinity.js';
import { calcularVista, crearCampo } from './campo';
import { crearRutas } from './rutas';
import {
  CULTIVO_IDS,
  CULTIVOS,
  EQUIPO_IDS,
  HERRAMIENTAS,
  HORAS_MAX_AUSENTE,
  NIVELES_POR_DUPLICACION,
  PLANETAS,
  RIEGOS_POR_SEGUNDO,
  SISTEMA_IDS,
  SISTEMAS,
  CRECIMIENTO_FLOTA,
  MAX_FLOTA,
  VEHICULOS,
  type EquipoId,
  type Familia,
} from './config';
import { dinero, duracion, numero } from './formato';
import { CLAVE_PARTIDA, cargar, cobrarAusencia, guardar, leer, serializar } from './guardado';
import {
  abrirCampo,
  avanzar,
  bono,
  calcularRiego,
  multiplicador,
  colonizar,
  comprar,
  comprarVehiculo,
  cosechaTotal,
  costo,
  costoCampo,
  estadoInicial,
  gananciaManual,
  hayLogistica,
  hayNave,
  maximoComprable,
  mejorar,
  mejorarHerramienta,
  parcelasAMano,
  plantar,
  porParcela,
  precioEquipo,
  precioVehiculo,
  regarAMano,
  siguienteMejora,
  total,
  vehiculosVisibles,
  vender,
  type Campo,
  type Estado,
  type Riego,
  type Venta,
} from './juego';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// Solo toca la página cuando el texto cambió de verdad.
function texto(el: Element, valor: string) {
  if (el.textContent !== valor) el.textContent = valor;
}

const TEXTO_EQUIPO: Record<EquipoId, { nombre: string; ayuda: string }> = {
  terreno: { nombre: 'Terreno', ayuda: 'Más tierra para plantar' },
  bomba: { nombre: 'Bomba', ayuda: 'Más agua por segundo' },
};

const FAMILIAS: Record<Familia, string> = {
  flor: 'las flores',
  hortaliza: 'las hortalizas',
  cereal: 'los cereales',
  tropical: 'los tropicales',
};

const partida = cargar();
let estado = partida?.estado ?? estadoInicial();
let planeta = 0;
let elegido = 0;
let enLogistica = false;
let cantidad: number | 'max' = 1;
let ultimoRiego = 0;

// Para probar el ritmo: abrir con ?velocidad=20
const velocidad = Math.max(1, Number(new URLSearchParams(location.search).get('velocidad')) || 1);

const dibujarCampo = crearCampo($<HTMLCanvasElement>('lienzo'));
const dibujarRutas = crearRutas($<HTMLCanvasElement>('rutas'));
const campos = () => estado.planetas[planeta];
const campo = (): Campo => campos()[elegido];

function avisar(mensaje: string) {
  $('aviso').querySelector('p')!.textContent = mensaje;
  $('aviso').hidden = false;
}

$('aviso').querySelector('button')!.onclick = () => ($('aviso').hidden = true);

// --- Construcción de las listas ---

function crearPestana(donde: string, nombre: string, alElegir: () => void) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.innerHTML = `<strong>${nombre}</strong><span></span>`;
  boton.onclick = () => {
    alElegir();
    pintar();
  };
  $(donde).append(boton);
  return { boton, detalle: boton.querySelector('span')! };
}

const pestanaLogistica = crearPestana('lugares', 'Logística', () => (enLogistica = true));
pestanaLogistica.boton.className = 'logistica';

const lugares = PLANETAS.map(({ nombre }, i) =>
  crearPestana('lugares', nombre, () => {
    if (i >= estado.planetas.length && !(i === estado.planetas.length && colonizar(estado))) return;
    enLogistica = false;
    planeta = i;
    elegido = campos().length - 1;
  }),
);

const pestanas = SISTEMA_IDS.map((id, i) => ({
  id,
  ...crearPestana('campos', SISTEMAS[id].nombre, () => {
    if (i < campos().length || (i === campos().length && abrirCampo(estado, planeta))) elegido = i;
  }),
}));
function crearFila(alComprar: () => boolean, conBarra: boolean, lista = 'equipos') {
  const li = document.createElement('li');
  li.className = 'equipo';
  li.innerHTML = `
    <div>
      <h3><b></b> <span></span></h3>
      <p class="ayuda"></p>
      <p class="detalle"></p>
      ${conBarra ? '<div class="progreso"><div></div></div>' : ''}
    </div>
    <button class="comprar" type="button"><b></b><small></small></button>`;
  const boton = li.querySelector('button')!;
  boton.onclick = () => {
    if (alComprar()) pintar();
  };
  $(lista).append(li);
  return {
    li,
    boton,
    nombre: li.querySelector('h3 b')!,
    nivel: li.querySelector('h3 span')!,
    ayuda: li.querySelector('.ayuda')!,
    detalle: li.querySelector('.detalle')!,
    barra: li.querySelector<HTMLElement>('.progreso div'),
    precio: boton.querySelector('b')!,
    efecto: boton.querySelector('small')!,
  };
}

const filaHerramienta = crearFila(() => mejorarHerramienta(estado), false);
const filasEquipo = EQUIPO_IDS.map((id) => ({
  id,
  ...crearFila(() => comprar(estado, campo(), id, aComprar(id)), true),
}));
const filaMejora = crearFila(() => mejorar(estado, campo()), false);

// El transporte más nuevo va arriba: es el que más importa.
const filasFlota = VEHICULOS.map((_, i) => ({
  i,
  ...crearFila(() => comprarVehiculo(estado, i, unidades(i)), false, 'flota'),
})).reverse();
$('flota').append(...filasFlota.map((f) => f.li));

const cultivos = CULTIVO_IDS.map((id) => {
  const li = document.createElement('li');
  li.innerHTML = `
    <button class="cultivo" type="button" style="--color:${CULTIVOS[id].color}">
      <span class="semilla"></span>
      <span>
        <strong>${CULTIVOS[id].nombre}</strong><span class="acomoda"></span><br />
        <span class="ayuda"></span>
      </span>
      <span class="estado"><span></span><small></small></span>
    </button>`;
  const boton = li.querySelector('button')!;
  boton.onclick = () => {
    if (plantar(estado, campo(), id)) pintar();
  };
  $('cultivos').append(li);
  return {
    id,
    li,
    boton,
    acomoda: li.querySelector<HTMLElement>('.acomoda')!,
    ayuda: li.querySelector('.ayuda')!,
    accion: li.querySelector('.estado span')!,
    proyeccion: li.querySelector('.estado small')!,
  };
});

const cuantos = (precio: Decimal, crecimiento?: number) =>
  cantidad === 'max' ? Math.max(1, maximoComprable(precio, estado.dinero, crecimiento)) : cantidad;
/** Unidades de un transporte que se comprarían, sin pasar del máximo. */
const unidades = (i: number) =>
  Math.max(1, Math.min(MAX_FLOTA - estado.flota[i], cuantos(precioVehiculo(estado, i), CRECIMIENTO_FLOTA)));
const aComprar = (id: EquipoId) => cuantos(precioEquipo(campo(), id));
// --- Pintado ---

function diagnostico(r: Riego): string {
  if (campo().bomba === 0) return 'Sin bomba: mantén apretado para regar a mano';
  return r.falta === 'bomba' ? 'Falta agua: la bomba no da abasto' : 'Todo regado: compra más terreno';
}

const SIN_EFECTO = 'Sin efecto aún';

/** Lo que cambia la ganancia total si la cosecha del campo elegido pasa de una a otra. */
const efectoCosecha = (antes: Decimal, despues: Decimal, cosecha: Decimal, venta: Venta) =>
  efecto(venta.ingreso, vender(estado.flota, cosecha.plus(despues.minus(antes))).ingreso);

const efecto = (antes: Decimal, despues: Decimal) => {
  const mejora = despues.minus(antes);
  return mejora.gt(antes.times(1e-9)) ? `+${dinero(mejora)}/s` : SIN_EFECTO;
};

/** Lo que sumaría cada pasada a mano si el estado cambiara así. */
function efectoAMano(cambio: Partial<Estado>) {
  const mejora = gananciaManual({ ...estado, ...cambio }).minus(gananciaManual(estado));
  return mejora.gt(0) ? `+${dinero(mejora)} a mano` : '';
}

function pintarCompra(f: ReturnType<typeof crearFila>, precio: Decimal | number, n = 1) {
  texto(f.precio, n > 1 ? `${dinero(precio)} (×${n})` : dinero(precio));
  f.boton.disabled = estado.dinero.lt(precio);
}

function pintarPestana(
  { boton, detalle }: ReturnType<typeof crearPestana>,
  { visible, precio, activa, texto: t }: { visible: boolean; precio?: number; activa: boolean; texto: string },
) {
  boton.hidden = !visible;
  boton.classList.toggle('cerrado', precio !== undefined);
  boton.disabled = precio !== undefined && estado.dinero.lt(precio);
  boton.setAttribute('aria-pressed', String(activa));
  texto(detalle, precio === undefined ? t : `${t} por ${dinero(precio)}`);
}

/** promedio: cuánto se gana por cada peso de cosecha, sumando todos los mercados. */
function pintarPestanas(promedio: Decimal) {
  const conLogistica = hayLogistica(estado);
  $('lugares').hidden = !conLogistica;
  $('campos').hidden = enLogistica;
  pintarPestana(pestanaLogistica, {
    visible: true,
    activa: enLogistica,
    texto: `Vende a ×${numero(promedio)}`,
  });
  lugares.forEach((l, i) => {
    const abierto = i < estado.planetas.length;
    const suma = abierto
      ? estado.planetas[i].reduce((s, c) => s.plus(calcularRiego(c).cosecha), new Decimal(0)).times(promedio)
      : 0;
    pintarPestana(l, {
      visible: abierto || (i === estado.planetas.length && hayNave(estado, i)),
      precio: abierto ? undefined : PLANETAS[i].costo,
      activa: !enLogistica && i === planeta,
      texto: abierto ? `${dinero(suma)}/s` : 'Viajar',
    });
  });
  pestanas.forEach((p, i) => {
    const abierto = i < campos().length;
    pintarPestana(p, {
      visible: i <= campos().length && estado.planetas[0][0].bomba > 0,
      precio: abierto ? undefined : costoCampo(p.id, planeta),
      activa: i === elegido,
      texto: abierto ? `${dinero(calcularRiego(campos()[i]).cosecha.times(promedio))}/s` : 'Abrir',
    });
  });
}

function pintarLogistica(cosecha: Decimal, venta: Venta) {
  dibujarRutas(estado.flota);
  texto(
    $('diagnostico'),
    venta.multiplicador.gt(1)
      ? `Tu flota multiplica todas tus ventas ×${numero(venta.multiplicador)}`
      : 'Sin transporte: todo se vende al precio del campo',
  );
  texto($('litros'), '');
  texto($('escala'), `Cosechas ${dinero(cosecha)}/s y la vendes en ${dinero(venta.ingreso)}/s`);

  texto($('nombre-campo'), 'Logística');
  texto($('ayuda-campo'), `Cada transporte multiplica lo que ganan todos tus campos, y entre ellos se multiplican. Puedes tener ${MAX_FLOTA} unidades de cada uno.`);
  const visibles = vehiculosVisibles(estado);
  for (const f of filasFlota) {
    const { i } = f;
    const nivel = estado.flota[i];
    f.li.hidden = i >= visibles;
    if (f.li.hidden) continue;
    const { nombre, destino, suma } = VEHICULOS[i];
    const precio = precioVehiculo(estado, i);
    const n = nivel ? unidades(i) : 1;
    const completo = nivel >= MAX_FLOTA;
    const abre = PLANETAS.find((p) => p.nave === i && p.costo > 0);
    texto(f.nombre, nombre);
    texto(f.nivel, nivel ? `${nivel} de ${MAX_FLOTA}` : '');
    texto(f.ayuda, `${destino}${abre && !nivel ? `. Permite viajar a ${abre.nombre}` : ''}`);
    texto(
      f.detalle,
      nivel
        ? `Multiplica tus ventas ×${numero(multiplicador(i, nivel))}${completo ? '' : `; con ${MAX_FLOTA}, ×${numero(multiplicador(i, MAX_FLOTA))}`}`
        : `Cada unidad suma ×${numero(suma)} a todas tus ventas`,
    );
    const conMas = estado.flota.map((v, k) => (k === i ? v + n : v));
    texto(f.efecto, efecto(venta.ingreso, vender(conMas, cosecha).ingreso));
    f.boton.hidden = completo;
    if (!completo) pintarCompra(f, costo(precio, n, CRECIMIENTO_FLOTA), n);
  }
}
function pintarCampo(r: Riego) {
  // El brillo de regar a mano dura un instante y solo existe en el primer campo.
  const aMano = campo() === estado.planetas[0][0] && Date.now() - ultimoRiego < 350 ? parcelasAMano(estado) : new Decimal(0);
  dibujarCampo(campo(), r, aMano);

  texto($('diagnostico'), diagnostico(r));
  texto($('litros'), `Llegan ${numero(r.oferta)}, se piden ${numero(r.demanda)} L/s`);
  const lleno = r.oferta.gte(r.demanda) ? 1 : r.oferta.div(r.demanda).toNumber();
  $('caudal').style.transform = `scaleX(${lleno.toFixed(3)})`;

  const { parcelasPorCuadro } = calcularVista(campo().sistema, r.parcelas, r.regadas);
  const cuadro = parcelasPorCuadro.gt(1) ? `. Cada cuadro son ${numero(parcelasPorCuadro)}` : '';
  const unidad = r.parcelas.eq(1) ? 'parcela regada' : 'parcelas regadas';
  texto($('escala'), `${numero(r.regadas)} de ${numero(r.parcelas)} ${unidad}${cuadro}`);
}

function pintarEquipo(r: Riego, cosecha: Decimal, venta: Venta) {
  const c = campo();
  const { nombre, ayuda, familia } = SISTEMAS[c.sistema];
  texto($('nombre-campo'), nombre);
  const clima = PLANETAS[planeta].ayuda;
  texto($('ayuda-campo'), `${ayuda}. Ideal para ${FAMILIAS[familia]}.${clima && ` ${clima}.`}`);

  const herramienta = HERRAMIENTAS[estado.herramienta + 1];
  filaHerramienta.li.hidden = planeta !== 0 || elegido !== 0 || !herramienta;
  if (herramienta) {
    texto(filaHerramienta.nombre, herramienta.nombre);
    texto(filaHerramienta.ayuda, herramienta.ayuda);
    texto(filaHerramienta.efecto, efectoAMano({ herramienta: estado.herramienta + 1 }) || 'Falta terreno');
    pintarCompra(filaHerramienta, herramienta.costo);
  }

  for (const f of filasEquipo) {
    const n = aComprar(f.id);
    const tiene = total(c, f.id);
    const unidad = f.id === 'bomba' ? 'L/s' : tiene.eq(1) ? 'parcela' : 'parcelas';
    const enTramo = c[f.id] % NIVELES_POR_DUPLICACION;
    texto(f.nombre, TEXTO_EQUIPO[f.id].nombre);
    texto(f.ayuda, TEXTO_EQUIPO[f.id].ayuda);
    texto(f.nivel, `nivel ${c[f.id]}`);
    texto(f.detalle, `${numero(tiene)} ${unidad}, rinde el doble en ${NIVELES_POR_DUPLICACION - enTramo}`);
    f.barra!.style.transform = `scaleX(${enTramo / NIVELES_POR_DUPLICACION})`;
    const conMas = { ...c, [f.id]: c[f.id] + n };
    texto(
      f.efecto,
      (c.bomba === 0 && f.id === 'terreno' && efectoAMano({ planetas: [[conMas]] })) ||
        efectoCosecha(r.cosecha, calcularRiego(conMas).cosecha, cosecha, venta),
    );
    pintarCompra(f, costo(precioEquipo(c, f.id), n), n);
    f.li.classList.toggle('urgente', r.falta === f.id && c.bomba > 0);
  }

  const mejora = siguienteMejora(c);
  filaMejora.li.hidden = !mejora || c.bomba === 0;
  if (mejora) {
    const cambios = [
      mejora.valor && `Cada parcela gana ×${numero(mejora.valor)}`,
      mejora.agua && `${mejora.valor ? 'pide' : 'Pide'} ${Math.round((1 - mejora.agua) * 100)} % menos agua`,
    ].filter(Boolean);
    texto(filaMejora.nombre, mejora.nombre);
    texto(filaMejora.nivel, `mejora ${c.mejoras + 1} de ${SISTEMAS[c.sistema].mejoras.length}`);
    texto(filaMejora.ayuda, mejora.ayuda);
    texto(filaMejora.detalle, cambios.join(' y '));
    texto(filaMejora.efecto, efectoCosecha(r.cosecha, calcularRiego({ ...c, mejoras: c.mejoras + 1 }).cosecha, cosecha, venta));
    pintarCompra(filaMejora, mejora.costo);
  }
}

function pintarCultivos(promedio: Decimal) {
  const c = campo();
  cultivos.forEach((f, i) => {
    const conocido = i < estado.cultivos;
    f.li.hidden = i > estado.cultivos;
    if (f.li.hidden) return;
    const plantado = c.cultivo === f.id;
    const conEste = { ...c, cultivo: f.id };
    const { valor, agua } = porParcela(conEste);
    const extra = bono(c, f.id);
    f.acomoda.hidden = extra === 1;
    texto(f.acomoda, `×${extra} aquí`);
    texto(f.ayuda, `${dinero(valor)}/s y ${numero(agua)} L/s por parcela`);
    texto(f.accion, plantado ? 'Plantado' : conocido ? 'Plantar' : dinero(CULTIVOS[f.id].costo));
    texto(f.proyeccion, `${plantado ? 'da' : 'daría'} ${dinero(calcularRiego(conEste).cosecha.times(promedio))}/s`);
    f.boton.disabled = !conocido && estado.dinero.lt(CULTIVOS[f.id].costo);
    f.boton.setAttribute('aria-pressed', String(plantado));
  });
}

function pintar() {
  const cosecha = cosechaTotal(estado);
  const venta = vender(estado.flota, cosecha);
  const promedio = cosecha.gt(0) ? venta.ingreso.div(cosecha) : new Decimal(1);
  texto($('dinero'), dinero(estado.dinero));
  texto($('ingreso'), `${dinero(venta.ingreso)} por segundo`);
  texto($('herramienta'), `Regar con ${HERRAMIENTAS[estado.herramienta].nombre.toLowerCase()}`);
  texto($('manual'), `+${dinero(gananciaManual(estado))}`);

  document.body.style.setProperty('--pasto', PLANETAS[enLogistica ? 0 : planeta].colores.fondo);
  $('lienzo').hidden = $('equipos').hidden = $('siembra').hidden = enLogistica;
  $('rutas').hidden = $('flota').hidden = !enLogistica;
  $('tuberia').hidden = enLogistica;
  pintarPestanas(promedio);
  if (enLogistica) {
    pintarLogistica(cosecha, venta);
  } else {
    const r = calcularRiego(campo());
    pintarCampo(r);
    pintarEquipo(r, cosecha, venta);
    pintarCultivos(promedio);
  }  for (const b of $('cantidad').querySelectorAll('button')) {
    b.setAttribute('aria-pressed', String(b.dataset.cantidad === String(cantidad)));
  }
}

// --- Controles ---

function regar() {
  regarAMano(estado);
  ultimoRiego = Date.now();
  pintar();
}

// Se puede tocar rápido o mantener apretado.
let repetir = 0;
const soltar = () => clearInterval(repetir);
$('regar').onpointerdown = (e) => {
  if (e.button !== 0) return;
  soltar();
  regar();
  repetir = window.setInterval(regar, 1000 / RIEGOS_POR_SEGUNDO);
};
for (const evento of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(evento, soltar);
$('regar').onpointerleave = soltar;
$('regar').oncontextmenu = (e) => e.preventDefault();
// Con teclado no hay puntero: detail vale 0.
$('regar').onclick = (e) => {
  if (e.detail === 0) regar();
};

$('cantidad').onclick = (e) => {
  const valor = (e.target as HTMLElement).dataset.cantidad;
  if (!valor) return;
  cantidad = valor === 'max' ? 'max' : Number(valor);
  pintar();
};

// --- Llevar la partida a otro navegador o enlace ---

const codigo = $<HTMLTextAreaElement>('codigo');

$('copiar').onclick = async () => {
  codigo.value = btoa(serializar(estado, Date.now()));
  codigo.select();
  try {
    await navigator.clipboard.writeText(codigo.value);
    texto($('traslado'), 'Copiada. Pégala en el otro navegador.');
  } catch {
    texto($('traslado'), 'Copia tú el código de arriba y pégalo en el otro navegador.');
  }
};

$('pegar').onclick = () => {
  try {
    estado = leer(atob(codigo.value.trim())).estado;
  } catch {
    texto($('traslado'), 'Ese código no es una partida. Pégalo completo.');
    return;
  }
  planeta = elegido = 0;
  enLogistica = false;
  guardar(estado);
  const transportes = estado.flota.filter((n) => n > 0).length;
  const campos = estado.planetas.flat().length;
  texto(
    $('traslado'),
    `Partida cargada: ${dinero(estado.dinero)}, ${campos} ${campos === 1 ? 'campo' : 'campos'} y ${transportes} ${transportes === 1 ? 'transporte' : 'transportes'}.`,
  );
  pintar();
};

let confirmar = 0;
$('reiniciar').onclick = () => {
  if (!confirmar) {
    texto($('reiniciar'), 'Toca otra vez para borrar todo');
    confirmar = window.setTimeout(() => {
      confirmar = 0;
      texto($('reiniciar'), 'Empezar de cero');
    }, 4000);
    return;
  }
  clearTimeout(confirmar);
  confirmar = 0;
  texto($('reiniciar'), 'Empezar de cero');
  estado = estadoInicial();
  planeta = elegido = 0;
  enLogistica = false;
  guardar(estado);
  pintar();
};

// --- Ciclo: 10 pasos por segundo, medidos con el reloj real ---

if (partida) {
  const { segundos, ganado } = cobrarAusencia(partida, Date.now());
  if (segundos >= 60 && ganado.gt(0)) {
    const tope = segundos >= HORAS_MAX_AUSENTE * 3600 ? ' (el máximo)' : '';
    avisar(`Tus campos produjeron ${dinero(ganado)} en ${duracion(segundos)}${tope} sin ti.`);
  }
}

let antes = Date.now();
function paso() {
  const ahora = Date.now();
  avanzar(estado, ((ahora - antes) / 1000) * velocidad);
  antes = ahora;
  if (!document.hidden) pintar();
}

function guardarAhora() {
  texto($('guardado'), guardar(estado) ? 'Se guarda solo cada 10 segundos' : 'No se pudo guardar en este navegador');
}

setInterval(paso, 100);
setInterval(guardarAhora, 10_000);
document.addEventListener('visibilitychange', () => {
  paso();
  if (document.hidden) guardarAhora();
});
window.addEventListener('pagehide', guardarAhora);

// Con el juego abierto en dos pestañas, la que se quedó atrás sobrescribiría a la otra.
// Por eso cada pestaña adopta lo que guarde cualquier otra.
window.addEventListener('storage', (e) => {
  if (e.key !== CLAVE_PARTIDA || !e.newValue) return;
  try {
    estado = leer(e.newValue).estado;
  } catch {
    return;
  }
  if (planeta >= estado.planetas.length) planeta = 0;
  if (elegido >= campos().length) elegido = 0;
  pintar();
});

pintar();
