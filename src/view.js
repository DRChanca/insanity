// Lienzo lógico 390 × H, márgenes seguros, campo jugable y escalado (DESIGN «Espacio y entrada»).
import { W, REF_H, DPR_MAX, FIELD } from './config.js';
import { clamp } from './util.js';

// Más ancho que esto (escritorio, tableta) ya no es un teléfono: se imprime una columna de proporción
// 390 × 844 centrada sobre el papel, y el mando sigue funcionando en los márgenes.
const COLUMN = 0.62;
// Densidad del lienzo: px de lienzo por px lógico = k × min(DPR, 2), con tope 2,5 (columna grande
// de escritorio o tableta). Celdas y calle se hornean a esta misma densidad: se dibujan 1:1.
const S_MAX = 2.5;

export const view = {
  canvas: null, ctx: null,
  cssW: 390, cssH: 844, ox: 0,   // tamaño CSS del lienzo y su desplazamiento horizontal
  H: REF_H, dpr: 2, k: 1, s: 2,  // k = px CSS por px lógico; s = px de lienzo por px lógico
  T: 0, B: 0, L: 0, R: 0, landscape: false, coarse: false, column: false,
  field: { x0: 0, x1: 0, y0: 0, y1: 0 }, // rectángulo de centros (ya con márgenes 24/27)
  play: { x0: 0, x1: 0, y0: 0, y1: 0 },  // rectángulo jugable
  C: { x: 195, y: 422 },
  reduced: false,
  win: { w: 390, h: 844 },                // ventana CSS (para la pantalla de giro)
};

let probe;
function insets() {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(probe);
  }
  const s = getComputedStyle(probe);
  return { t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0, b: parseFloat(s.paddingBottom) || 0, l: parseFloat(s.paddingLeft) || 0 };
}

const mqCoarse = matchMedia('(pointer: coarse)'), mqReduced = matchMedia('(prefers-reduced-motion: reduce)');
view.reduced = mqReduced.matches;
try { mqReduced.addEventListener('change', e => { view.reduced = e.matches; }); } catch (_) { /* Safari antiguo */ }

// Ventana visible. En iOS innerHeight ya excluye la barra de direcciones; visualViewport es más fiel
// durante la animación de la barra, pero puede incluir el teclado o el zum, así que se toma el mínimo.
function viewport() {
  let w = window.innerWidth, h = window.innerHeight;
  const vv = window.visualViewport;
  // En resultado, el teclado sólo recorta la zona visible del formulario, sin girar ni rehornear el juego.
  const ranking = document.getElementById('insanity-ranking');
  if (vv && vv.scale === 1 && (!ranking || ranking.hidden)) { w = Math.min(w, Math.round(vv.width)); h = Math.min(h, Math.round(vv.height)); }
  return { w: Math.max(1, w), h: Math.max(1, h) };
}

function sizeCanvas(cssW, cssH, left, bw, bh) {
  const c = view.canvas;
  // Reasignar el lienzo lo borra y cuesta memoria: sólo si cambia de verdad.
  if (c.width !== bw) c.width = bw;
  if (c.height !== bh) c.height = bh;
  const st = c.style, w = cssW + 'px', h = cssH + 'px', l = left + 'px';
  if (st.width !== w) st.width = w;
  if (st.height !== h) st.height = h;
  if (st.left !== l) st.left = l;
}

// Devuelve { h: cambió el alto lógico, play: cambió el campo jugable, s: cambió la densidad }.
export function measure() {
  const { w: iw, h: ih } = viewport();
  view.win.w = iw; view.win.h = ih;
  view.coarse = mqCoarse.matches || navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches;
  const dpr = Math.min(DPR_MAX, Math.max(1, window.devicePixelRatio || 1));
  const was = { H: view.H, s: view.s, p: { ...view.play } };
  // Horizontal en un aparato táctil: se congela todo y se pide girar. La geometría de juego no cambia
  // (las capas no se remuestrean dos veces); sólo el lienzo cubre la ventana para el aviso.
  view.landscape = view.coarse && iw > ih;
  if (view.landscape && view.canvas.dataset.ready) {
    view.dpr = dpr;
    sizeCanvas(iw, ih, 0, Math.round(iw * dpr), Math.round(ih * dpr));
    return { h: false, play: false, s: false };
  }
  let cw = iw, ch = ih;
  if (view.landscape) { cw = ih; ch = iw; }                // primera carga ya en horizontal: suponer el giro
  view.column = !view.landscape && cw / ch > COLUMN;
  if (view.column) cw = Math.round(ch * W / REF_H);
  const ox = view.landscape ? 0 : Math.round((iw - cw) / 2);
  view.cssW = cw; view.cssH = ch; view.ox = ox; view.dpr = dpr;
  view.k = cw / W;
  view.H = Math.round(W * ch / cw);
  view.s = Math.round(W * Math.min(S_MAX, view.k * dpr)) / W;
  // Márgenes seguros en px lógicos. Los laterales sólo cuentan si la columna llega al borde.
  const ins = insets(), toL = 1 / view.k;
  view.T = ins.t * toL; view.B = ins.b * toL;
  view.L = Math.max(0, ins.l - ox) * toL; view.R = Math.max(0, ins.r - (iw - cw - ox)) * toL;
  document.body.classList.toggle('column', view.column);
  if (!view.landscape) sizeCanvas(cw, ch, ox, Math.round(W * view.s), Math.round(view.H * view.s));
  else sizeCanvas(iw, ih, 0, Math.round(iw * dpr), Math.round(ih * dpr));
  const p = view.play, f = view.field;
  p.x0 = view.L + FIELD.left; p.x1 = FIELD.right - view.R; p.y0 = view.T + FIELD.top; p.y1 = view.H - view.B - FIELD.bottom;
  f.x0 = p.x0 + FIELD.padX; f.x1 = p.x1 - FIELD.padX; f.y0 = p.y0 + FIELD.padY; f.y1 = p.y1 - FIELD.padY;
  view.C.x = (p.x0 + p.x1) / 2; view.C.y = (p.y0 + p.y1) / 2;
  const q = was.p;
  return { h: was.H !== view.H, play: q.x0 !== p.x0 || q.x1 !== p.x1 || q.y0 !== p.y0 || q.y1 !== p.y1, s: was.s !== view.s };
}

export function scaleCtx(ctx = view.ctx) {
  ctx.setTransform(view.s, 0, 0, view.s, 0, 0);
}

export const inField = (x, y) => x >= view.field.x0 && x <= view.field.x1 && y >= view.field.y0 && y <= view.field.y1;
export function confine(e) {
  e.x = clamp(e.x, view.field.x0, view.field.x1);
  e.y = clamp(e.y, view.field.y0, view.field.y1);
}

// Puntero CSS → coordenadas lógicas (sin leer el DOM: el lienzo está en (ox, 0)).
const out = { x: 0, y: 0 };
export function toLogical(clientX, clientY, o = out) {
  o.x = (clientX - view.ox) / view.k; o.y = clientY / view.k;
  return o;
}
