// Efectos en mundo del combate: poderes (en tinta de la fase), botín y portadores (verde flúor
// #19E68C / #0B9E5C), corros de la horda, anillo de ira, tanqueta averiada y secuencias bestiales
// en espacio de mundo. Cumple docs/TRANSICIONES.md, docs/REVISION-ARTE.md y docs/art/NEGRO.md:
//   · Botín siempre visible: la caducidad recorta segmentos del aro (máx. 2 pulsos/s), sin apagado.
//   · Movimiento reducido: fija altura, destello, giro de aros, etiquetas y suprime estelas bestiales.
//   · Textos pequeños en tinta oscura de la fase sobre papel; verde reservado a borde, símbolo y señal.
//   · Áreas bestiales (Hostia/Bomba) con rayos, contorno y huecos para no borrar el rayado del grabado.
import { W, ART, LOOT, LOOT_INK, POWERS, BESTIAL } from '../config.js';
import { world } from '../world.js';
import { view } from '../view.js';
import { getCel, PALS, celDPR } from './cels.js';
import { oval, burin, printTone, sheet, silhouette } from './print.js';
import { icon } from './fx.js';
import { BLACK, BONE } from './negro.js';
import { poseOf } from '../entities.js';
import * as Pw from '../powers.js';
import * as L from '../loot.js';
import * as B from '../bestial.js';
import * as H from '../horde.js';
import { SANS } from '../hud.js';
import { PI, TAU, clamp, clamp01 } from '../util.js';

export const INK = LOOT_INK.ink;
export const SHADE = LOOT_INK.shade;
const DEEP_GREEN = '#072C20';

const DASH = [4, 3], DASH_WIDE = [7, 5], DASH_CON = [8, 6], DASH_PATH = [6, 5], NODASH = [];
const hasSpacing = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;

const widthCache = new Map();
let measurer = null;
function textWidth(font, s, spacing = 0) {
  const key = font + '|' + spacing + '|' + s;
  let w = widthCache.get(key);
  if (w === undefined) {
    if (!measurer) measurer = document.createElement('canvas').getContext('2d');
    measurer.font = font;
    w = measurer.measureText(s).width + (hasSpacing ? spacing * s.length : 0);
    if (widthCache.size > 128) widthCache.clear();
    widthCache.set(key, w);
  }
  return w;
}

function drawText(c, s, x, y, font, color, align = 'center', spacing = 0) {
  c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  if (hasSpacing) c.letterSpacing = spacing + 'px';
  c.fillText(s, x, y);
  if (hasSpacing) c.letterSpacing = '0px';
}

function drawTextHalo(c, s, x, y, font, color, haloColor = BONE, haloW = 3.2, spacing = 0) {
  c.font = font; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  if (hasSpacing) c.letterSpacing = spacing + 'px';
  c.lineJoin = 'round'; c.strokeStyle = haloColor; c.lineWidth = haloW; c.strokeText(s, x, y);
  c.fillStyle = color; c.fillText(s, x, y);
  if (hasSpacing) c.letterSpacing = '0px';
}

const GREEN_PAL = { ink: INK, mid: '#5CF2B0', dark: SHADE, paper: BONE, hot: false };

// Iconos grabados propios de los nuevos botines ('iman' y 'nova'), horneados con la misma trama
// y reserva de papel que art/fx.js para mantener coherencia visual al 100 %.
const EXTRA_ICONS = {
  iman: b => { // herradura magnética grabada con arcos de atracción
    b.P('M-20 -20H-8V2C-8 10 8 10 8 2V-20H20V2C20 22 -20 22 -20 2Z', 165, 2, 15);
    b.P('M-20 -20H-8V-10H-20Z', 245, 1.8, 15);
    b.P('M8 -20H20V-10H8Z', 245, 1.8, 15);
    b.hatch([-17, 4, -8, 15, 8, 15], [-12, 2, -6, 10, 6, 10], 4, 45, 0.9);
    // Arcos de campo magnético entre los polos
    b.L('M-7 -24C-3 -28 3 -28 7 -24', 1.6, 15);
    b.L('M-13 -28C-5 -33 5 -33 13 -28', 1.3, 45);
    b.L('M-14 -15H-10M10 -15H14', 1.5, 20);
  },
  nova: b => { // estrella nova radiante de ocho puntas con anillo interior
    b.P('M0 -28L6 -9L20 -20L9 -6L28 0L9 6L20 20L6 9L0 28L-6 9L-20 20L-9 6L-28 0L-9 -6L-20 -20L-6 -9Z', 225, 2, 15);
    b.E(0, 0, 9.5, 9.5, 90);
    b.E(0, 0, 4.6, 4.6, 250);
    b.L('M0 -24V-11M0 11V24M-24 0H-11M11 0H24', 1.4, 20);
    b.L('M-15 -15L-8 -8M15 -15L8 -8M-15 15L-8 8M15 15L8 8', 1.1, 35);
  },
};
const extraIconCache = new Map();
let extraIconDPR = 0;

function extraIcon(name, size = 26) {
  const d = celDPR() || 2;
  if (d !== extraIconDPR) { extraIconCache.clear(); extraIconDPR = d; }
  const key = name + '|' + size;
  let ic = extraIconCache.get(key);
  if (ic) return ic;
  const n = Math.ceil(size * d) + 6, a = sheet(n), g = a.getContext('2d'), f = size * d / 64;
  g.setTransform(f, 0, 0, f, n / 2, n / 2);
  EXTRA_ICONS[name](burin(g));
  const tone = printTone(a, GREEN_PAL, ART.GS, 911), out = sheet(n), o = out.getContext('2d'), halo = silhouette(tone, BONE), r = 1.6 * d;
  for (let j = 0; j < 10; j++) o.drawImage(halo, r * Math.cos(j * TAU / 10), r * Math.sin(j * TAU / 10));
  o.drawImage(tone, 0, 0);
  ic = { a: out, s: n / d };
  extraIconCache.set(key, ic);
  return ic;
}

function lootIconName(th, type) {
  if (EXTRA_ICONS[type]) return type;
  const mapped = th && th[type];
  if (mapped && EXTRA_ICONS[mapped]) return mapped;
  return mapped || type;
}

function putIcon(c, name, x, y, size, alpha = 1) {
  const ic = EXTRA_ICONS[name] ? extraIcon(name, size) : icon(name, size);
  const a = c.globalAlpha;
  c.globalAlpha = a * alpha;
  c.drawImage(ic.a, x - ic.s / 2, y - ic.s / 2, ic.s, ic.s);
  c.globalAlpha = a;
}

// Destello de cuatro puntas en tinta de botín con filete de sombra.
function glint(c, x, y, r, rot = 0) {
  c.save(); c.translate(x, y); c.rotate(rot); c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4, l = i % 2 ? r * 0.28 : r;
    c.lineTo(Math.cos(a) * l, Math.sin(a) * l);
  }
  c.closePath();
  c.fillStyle = INK; c.fill();
  c.lineWidth = 0.9; c.strokeStyle = SHADE; c.stroke();
  c.restore();
}

const showCombat = () => {
  const ph = world.phase;
  return ph === 'red' || ph === 'flight' || ph === 'lucid' || ph === 'snap';
};

// ════════════════════════════ Capa en tinta de fase (bajo inversión) ════════════════════════════

// Horda: el corro se da la mano.
function drawCorroHands(c, pal) {
  const P = PALS[pal];
  for (const { m, step } of H.rings()) {
    c.beginPath();
    for (let i = 0; i < m.length; i++) {
      const a = m[i], b = m[(i + 1) % m.length];
      if (m.length < 3 && i) break;
      let gap = b.ang - a.ang; if (gap <= 0) gap += TAU;
      if (gap > step * 1.6) continue;
      c.moveTo(a.x, a.y - 8);
      c.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 2, b.x, b.y - 8);
    }
    c.strokeStyle = P.paper; c.lineWidth = 4; c.stroke();
    c.setLineDash([3, 3]); c.strokeStyle = P.dark; c.lineWidth = 1.6; c.stroke();
    c.setLineDash(NODASH);
  }
}

// VII · AURA: corona de espinas en el suelo alrededor del protagonista; muerde al contacto.
function drawAura(c, pal, t) {
  const p = world.player; if (!p) return;
  const P = PALS[pal], bite = Pw.S.auraHit > 0, R = p.r + POWERS.aura.reach + 12;
  const rot = view.reduced ? 0 : t * 2.4;
  c.save(); c.translate(p.x, p.y + 12); c.scale(1, 0.5);
  c.beginPath(); c.arc(0, 0, R, 0, TAU);
  c.strokeStyle = P.paper; c.lineWidth = 5; c.stroke();
  c.strokeStyle = P.dark; c.lineWidth = 1.6; c.stroke();
  const n = 22;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + i * TAU / n;
    const l = (bite ? 12 : 7) + (view.reduced ? 1.5 : 3 * Math.sin(t * 9 + i * 1.7));
    const w = 0.11;
    c.moveTo(Math.cos(a - w) * R, Math.sin(a - w) * R);
    c.lineTo(Math.cos(a) * (R + l), Math.sin(a) * (R + l));
    c.lineTo(Math.cos(a + w) * R, Math.sin(a + w) * R);
  }
  c.fillStyle = bite ? P.dark : P.ink; c.fill();
  c.lineWidth = 0.8; c.strokeStyle = P.paper; c.stroke();
  c.restore();
}

export function drawPhaseGround(c, pal, t, blackOn = false) {
  if (world.phase !== 'red') return;
  drawCorroHands(c, pal);
  // Durante Éxtasis los poderes pasivos quedan suspendidos y manda el aro de siega de 70 px.
  if (!blackOn && Pw.has('aura')) drawAura(c, pal, t);
}

// Humo de tanqueta averiada (en tinta de la fase; las chispas verdes van tras la inversión).
export function drawTankSmoke(c, pal, t) {
  const P = PALS[pal];
  for (const v of world.vehicles) if (v.out > 0) {
    for (let i = 0; i < 6; i++) {
      const k = view.reduced ? (i + 0.5) / 6 : ((t * 0.7 + i / 6) % 1);
      const x = v.x + (view.reduced ? (i - 2.5) * 5 : Math.sin(i * 2.1 + t) * 10 + (i - 3) * 4);
      const y = v.y - 10 - k * 46, r = 5 + 12 * k;
      c.globalAlpha = 0.52 * (1 - k);
      oval(c, x, y, r, r * 0.85, i % 2 ? P.dark : P.ink);
    }
    c.globalAlpha = 1;
  }
}

function ghostFig(c, pal, g, alpha, tint) {
  const cell = getCel(pal, 0, g.view, poseOf(g)); if (!cell) return;
  const s = cell.s, h = s / 2;
  const prev = c.globalAlpha;
  c.globalAlpha = prev * alpha;
  c.save(); c.translate(g.x, g.y); c.scale(g.flip ? -1 : 1, 1);
  c.drawImage(tint ? cell.shadow : (cell.bare || cell.art), -h, -h, s, s);
  c.restore();
  c.globalAlpha = prev;
}

// II · ACOMETIDA: fantasmas y líneas de velocidad tras el protagonista.
export function drawLungeFX(c, pal) {
  if (world.phase !== 'red' || !Pw.tier()) return;
  if (!view.reduced) {
    for (const g of Pw.S.ghosts) ghostFig(c, pal, g, 0.42 * (1 - g.t / 0.22), false);
  }
  if (Pw.S.lunge && world.player) {
    const p = world.player, l = Pw.S.lunge, a = Math.atan2(l.e.y - p.y, l.e.x - p.x), P = PALS[pal];
    c.save(); c.lineCap = 'round';
    const lo = view.reduced ? -1 : -2, hi = view.reduced ? 1 : 2;
    for (let i = lo; i <= hi; i++) {
      const ox = -Math.sin(a) * i * 7, oy = Math.cos(a) * i * 7 - 18;
      const len = 26 + 10 * (2 - Math.abs(i));
      const x0 = p.x + ox - Math.cos(a) * 12, y0 = p.y + oy - Math.sin(a) * 12;
      const x1 = p.x + ox - Math.cos(a) * (12 + len), y1 = p.y + oy - Math.sin(a) * (12 + len);
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
      c.strokeStyle = P.paper; c.lineWidth = 3; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = 1.3; c.stroke();
    }
    c.restore();
  }
}

// VI · ESPEJO: aro discontinuo de rebote alrededor del protagonista en frenesí.
export function drawMirrorHalo(c, pal, t, blackOn = false) {
  if (world.phase !== 'red' || !Pw.has('espejo') || !world.frenzy || !world.player) return;
  const p = world.player, P = PALS[pal];
  const outer = blackOn ? BLACK : P.paper, inner = blackOn ? BONE : P.dark;
  c.save(); c.translate(p.x, p.y - 20 - (p.lift || 0));
  if (!view.reduced) c.rotate(t * 1.5);
  c.setLineDash(DASH_WIDE);
  c.beginPath(); c.arc(0, 0, 34, 0, TAU);
  c.strokeStyle = outer; c.lineWidth = 4; c.stroke();
  c.strokeStyle = inner; c.lineWidth = 1.5; c.stroke();
  c.setLineDash(NODASH);
  c.restore();
}

// V · CUATRO BRAZOS: segundo par que sale de los hombros y barre con el golpe alterno.
// Recibe la paleta explícita (PALS[pal] en rojo, BLACK_PAL sobre el protagonista positivo en negro).
export function drawPlayerArms(c, P, t) {
  const p = world.player;
  if (!p || world.phase !== 'red' || !Pw.has('brazos')) return;
  const st = world.strike, swing = st && st.t < 0.14 && st.side;
  for (const side of [-1, 1]) {
    const sx = p.x + side * 8, sy = p.y - 30 - (p.lift || 0);
    const sway = view.reduced ? 0 : 0.12 * Math.sin(t * 3 + side);
    let a = PI / 2 + side * (1.25 + sway), reach = 1;
    if (swing === side) { const u = st.t / 0.14; a = st.dir + side * (0.9 - 1.8 * u); reach = 1.25; }
    const l1 = 15 * reach, l2 = 15 * reach;
    const ax = sx + Math.cos(a) * l1, ay = sy + Math.sin(a) * l1 * 0.9 - 4;
    const b = a - side * 0.6, hx = ax + Math.cos(b) * l2, hy = ay + Math.sin(b) * l2 * 0.9;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ax, ay); c.lineTo(hx, hy);
    c.strokeStyle = P.paper; c.lineWidth = 7.5; c.stroke();
    c.strokeStyle = P.dark; c.lineWidth = 4.6; c.stroke();
    c.strokeStyle = P.ink; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ax, ay); c.stroke();
    // Garra de tres dedos
    for (let k = -1; k <= 1; k++) {
      const g = b + k * 0.5;
      c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + Math.cos(g) * 7, hy + Math.sin(g) * 7);
      c.strokeStyle = P.paper; c.lineWidth = 3.6; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = 1.8; c.stroke();
    }
    c.restore();
  }
}

// Arco del golpe: respeta sector/alcance reales (base 132°/55, SIEGA 200°/62, Éxtasis 360°/70).
export function drawStrikeArc(c, pal, blackOn = false) {
  const pl = world.player, st = world.strike;
  if (pal !== 1 || !st || !pl) return;
  const full360 = (st.sector || 0) >= TAU - 0.05;
  const dur = full360 ? 0.11 : 0.09;
  if (st.t >= dur) return;
  const u = st.t / dur, a = st.dir, R = st.range || 55, h = st.sector ? st.sector / 2 : 66 * PI / 180;
  const P = PALS[pal];
  const outer = blackOn ? BLACK : P.paper, inner = blackOn ? BONE : P.dark;
  const px = pl.x, py = pl.y - (pl.lift || 0);
  c.save(); c.lineCap = 'round';
  if (full360) {
    // Barrido circular de Éxtasis (70 px): anillo de hueso con doble muesca direccional.
    const rNow = R * (0.86 + 0.14 * u);
    c.globalAlpha = 1 - u * u;
    c.beginPath(); c.arc(px, py, rNow, 0, TAU);
    c.strokeStyle = outer; c.lineWidth = 4.6 * (1 - u) + 2; c.stroke();
    c.strokeStyle = inner; c.lineWidth = 2.6 * (1 - u) + 0.8; c.stroke();
    // Dos medias lunas opuestas de buril
    for (const off of [0, PI]) {
      c.beginPath(); c.arc(px, py, rNow - 7, a + off - 0.85, a + off + 0.85);
      c.strokeStyle = inner; c.lineWidth = 1.3 * (1 - u) + 0.4; c.stroke();
    }
    c.restore();
    return;
  }
  const wide = h > 1.35; // SIEGA (200°) o arco ampliado
  c.beginPath(); c.arc(px, py, R, a - h, a + h);
  c.strokeStyle = outer; c.lineWidth = (wide ? 3.8 : 3) * (1 - u) + 2.2; c.stroke();
  c.strokeStyle = inner; c.lineWidth = (wide ? 3.4 : 3) * (1 - u); c.stroke();
  if (wide) {
    // Estriado interior de SIEGA para distinguir al instante el arco de 200°.
    c.beginPath(); c.arc(px, py, R - 7, a - h * 0.88, a + h * 0.88);
    c.strokeStyle = outer; c.lineWidth = 2.4 * (1 - u) + 1; c.stroke();
    c.strokeStyle = blackOn ? BONE : P.ink; c.lineWidth = 1.4 * (1 - u); c.stroke();
  }
  if (st.side) {
    // Punta direccional del brazo activo en CUATRO BRAZOS.
    const tip = a + st.side * h * (0.4 + 0.55 * u);
    c.beginPath(); c.arc(px, py, R + 3.5, tip - 0.35, tip + 0.35);
    c.strokeStyle = inner; c.lineWidth = 2.2 * (1 - u); c.stroke();
  }
  c.restore();
}

// Efectos de poderes sobre los vuelos (en tinta de fase): LANZA, TRUENO y chispas de ESPEJO.
export function drawPhaseTop(c, pal) {
  if (!showCombat()) return;
  const P = PALS[pal];
  // III · LANZA: espina de tinta a lo largo de la línea de perforación.
  for (const s of Pw.S.strokes) {
    const u = clamp01(s.t / POWERS.lanza.show);
    const ux = Math.cos(s.dir), uy = Math.sin(s.dir), nx = -uy, ny = ux;
    const w = (s.hit ? 6 : 3.5) * (1 - u * 0.6);
    const x0 = s.x + ux * 20, y0 = s.y - 14 + uy * 20, x1 = s.x + ux * s.len, y1 = s.y - 14 + uy * s.len;
    c.save(); c.globalAlpha = 1 - u * u;
    c.beginPath();
    c.moveTo(x0 + nx * w, y0 + ny * w); c.lineTo(x1, y1); c.lineTo(x0 - nx * w, y0 - ny * w);
    c.closePath();
    c.fillStyle = P.dark; c.fill();
    c.lineWidth = 1.5; c.strokeStyle = P.paper; c.stroke();
    for (let d = 40; d < s.len - 10; d += 26) {
      const x = s.x + ux * d, y = s.y - 14 + uy * d;
      c.beginPath(); c.moveTo(x + nx * 7, y + ny * 7); c.lineTo(x - nx * 7, y - ny * 7);
      c.strokeStyle = P.ink; c.lineWidth = 1; c.stroke();
    }
    c.restore();
  }
  // IV · TRUENO: onda de choque elíptica con dientes radiales de grabado.
  for (const w of Pw.S.waves) {
    const K = POWERS.trueno, u = clamp01(w.r / K.R);
    const fade = w.done ? 1 - clamp01((w.t - K.R / K.speed) / 0.25) : 1;
    c.save(); c.globalAlpha = fade; c.translate(w.x, w.y); c.scale(1, 0.62);
    c.beginPath(); c.arc(0, 0, w.r, 0, TAU);
    c.strokeStyle = P.paper; c.lineWidth = 9 * (1 - u) + 3; c.stroke();
    c.strokeStyle = P.dark; c.lineWidth = 6 * (1 - u) + 1.2; c.stroke();
    if (w.r > 24) {
      c.beginPath(); c.arc(0, 0, w.r * 0.82, 0, TAU);
      c.strokeStyle = P.ink; c.lineWidth = 1.2 * (1 - u * 0.5); c.stroke();
    }
    const rot = view.reduced ? 0 : w.t;
    c.beginPath();
    for (let i = 0; i < 28; i++) {
      const a = i * TAU / 28 + rot;
      c.moveTo(Math.cos(a) * (w.r - 4), Math.sin(a) * (w.r - 4));
      c.lineTo(Math.cos(a) * (w.r + 10 + 6 * (i % 2)), Math.sin(a) * (w.r + 10 + 6 * (i % 2)));
    }
    c.strokeStyle = P.ink; c.lineWidth = 1.4; c.stroke();
    c.restore();
  }
  // VI · ESPEJO: estrella de chispa en el punto de rebote.
  for (const f of Pw.S.flashes) {
    const u = clamp01(f.t / 0.2);
    c.save(); c.globalAlpha = 1 - u; c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = f.a + i * PI / 4, l = 6 + 12 * u * (i % 2 ? 0.6 : 1);
      c.moveTo(f.x + Math.cos(a) * 3, f.y + Math.sin(a) * 3);
      c.lineTo(f.x + Math.cos(a) * l, f.y + Math.sin(a) * l);
    }
    c.strokeStyle = P.paper; c.lineWidth = 3.2; c.stroke();
    c.strokeStyle = P.dark; c.lineWidth = 1.6; c.stroke();
    c.restore();
  }
}

// ════════════════════════════ Negativo rojo de ataques bestiales ════════════════════════════
// Sólo fuera de Éxtasis (NEGRO.md: nunca superponer Hostia sobre el modo negro).
export function applyRedNegative(c, pal, k = 1) {
  const cv = c.canvas;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = clamp01(k);
  c.globalCompositeOperation = 'difference';
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'color';
  c.fillStyle = PALS[pal].mid; c.fillRect(0, 0, cv.width, cv.height);
  c.restore();
}

// ════════════════════════════ Capa verde flúor (#19E68C / #0B9E5C) ════════════════════════════
// Siempre fuera de la conversión de negro / negativo rojo para preservar la pureza del verde.

function itemPos(it) {
  const u = clamp01(it.t / LOOT.pop), e = 1 - (1 - u) ** 2;
  const h = !view.reduced && u < 1 ? 22 * Math.sin(PI * u) : 0;
  return { x: it.x0 + (it.x - it.x0) * e, y: it.y0 + (it.y - it.y0) * e, h };
}

// Suelo verde: aros segmentados del botín (sin apagado total al caducar), aros de portadores,
// anillo de ira y marcas de Matanza.
export function drawGreenGround(c, pal, t, blackOn = false) {
  if (!showCombat()) return;
  const P = PALS[pal];
  // 1. Objetos caídos: sombra y aro segmentado de recogida (8 arcos; en los últimos 2 s pierde segmentos).
  const SEGS = 8, ARC_SPAN = (TAU / SEGS) * 0.64;
  for (const it of L.S.items) {
    const q = itemPos(it);
    const rem = LOOT.life - it.t, expiring = rem < LOOT.blink;
    const shown = expiring ? Math.max(1, Math.ceil(clamp01(rem / LOOT.blink) * SEGS)) : SEGS;
    // Máximo 2 pulsos por segundo al caducar; estable con movimiento reducido.
    const pulse = !view.reduced && expiring ? 0.72 + 0.28 * Math.cos(t * 2 * TAU) : 1;
    const paused = blackOn && (it.type === 'locura' || it.type === 'ira');
    const a = view.reduced ? 0 : it.t * 1.4;
    if (!blackOn) {
      c.globalAlpha = 0.22; oval(c, q.x, it.y + 3, 9, 3.2, P.dark); c.globalAlpha = 1;
    }
    c.save();
    c.globalAlpha = (paused ? 0.58 : 1) * pulse;
    c.translate(it.x, it.y + 2); c.scale(1, 0.42); c.rotate(a);
    c.lineCap = 'round';
    // Reserva de papel bajo los arcos visibles
    c.beginPath();
    for (let i = 0; i < shown; i++) {
      const a0 = i * TAU / SEGS;
      c.moveTo(Math.cos(a0) * LOOT.radius, Math.sin(a0) * LOOT.radius);
      c.arc(0, 0, LOOT.radius, a0, a0 + ARC_SPAN);
    }
    c.strokeStyle = BONE; c.lineWidth = 4.4; c.stroke();
    c.strokeStyle = expiring ? INK : SHADE; c.lineWidth = 2.2; c.stroke();
    if (it.type === 'iman' || it.type === 'nova') {
      // Halo distintivo para botines especiales ('iman' y 'nova') en verde puro
      const r2 = LOOT.radius + (view.reduced ? 4 : 4 + 1.8 * Math.sin(t * 6 + it.id));
      c.setLineDash(DASH);
      c.beginPath(); c.arc(0, 0, r2, 0, TAU);
      c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke();
      c.setLineDash(NODASH);
    }
    c.restore();
  }
  // 2. Portadores de botín: aro verde con reserva y cuatro marcas cardinales de registro.
  for (const e of world.ents) if (e.alive && e.loot && !(e.entering > 0)) {
    const r = 14 + e.r * 0.3;
    c.save(); c.translate(e.x, e.y + 19); c.scale(1, 0.42);
    c.beginPath(); c.arc(0, 0, r, 0, TAU);
    c.strokeStyle = BONE; c.lineWidth = 5; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const ang = i * PI / 2;
      c.moveTo(Math.cos(ang) * (r - 2), Math.sin(ang) * (r - 2));
      c.lineTo(Math.cos(ang) * (r + 5), Math.sin(ang) * (r + 5));
    }
    c.strokeStyle = SHADE; c.lineWidth = 1.6; c.stroke();
    c.restore();
  }
  // 3. Anillo de ira a los pies del protagonista.
  if (world.phase === 'red' || world.phase === 'flight') drawRageRing(c, t, blackOn);
}

function drawRageRing(c, t, blackOn) {
  const p = world.player, r = B.S.rage;
  if (!p || (r <= 0 && !B.S.ready)) return;
  const full = B.S.ready || r >= 1;
  const pulse = full && !view.reduced && !blackOn ? 1 + 0.055 * Math.sin(t * 11) : 1;
  c.save(); c.translate(p.x, p.y + 21); c.scale(pulse, 0.44 * pulse);
  if (blackOn) c.globalAlpha = 0.72;
  const a0 = -PI / 2, end = a0 + TAU * Math.min(1, r || (full ? 1 : 0));
  c.beginPath(); c.arc(0, 0, 33, a0, end);
  c.strokeStyle = BONE; c.lineWidth = 6.2; c.stroke();
  c.strokeStyle = full ? INK : SHADE; c.lineWidth = full ? 3.8 : 2.8; c.stroke();
  if (!full && r > 0.04) {
    c.beginPath(); c.arc(Math.cos(end) * 33, Math.sin(end) * 33, 3.2, 0, TAU);
    c.fillStyle = INK; c.fill();
  }
  c.restore();
}

function drawMatanzaMarks(c, q, t) {
  if (!q.path) return;
  const K = BESTIAL.matanza;
  for (let i = 0; i < q.path.length; i++) {
    if (q.t < i * K.mark || i < q.hop) continue;
    const e = q.path[i], x = e.x, y = e.y - 18;
    const s = view.reduced ? 16 : 16 + 2.5 * Math.sin(t * 14 + i);
    const k = clamp01((q.t - i * K.mark) / 0.08);
    const z = view.reduced ? 1 : 1 + (1 - k) * 0.6;
    c.save(); c.translate(x, y); c.scale(z, z); c.lineCap = 'square';
    c.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      c.moveTo(sx * s, sy * s - sy * 6);
      c.lineTo(sx * s, sy * s);
      c.lineTo(sx * s - sx * 6, sy * s);
    }
    c.strokeStyle = BONE; c.lineWidth = 4.8; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke();
    drawTextHalo(c, String(i + 1), 0, -s - 4, 'bold 12px ' + SANS, DEEP_GREEN, BONE, 3.4);
    c.restore();
  }
}

// Objetos de botín, iconos sobre portadores y chispas verdes de la tanqueta.
export function drawGreenLiving(c, pal, t, blackOn = false) {
  if (!showCombat()) return;
  const th = L.theme();
  // 1. Botín en el suelo: siempre visible, sin apagado total (TRANSICIONES.md).
  for (const it of L.S.items) {
    const q = itemPos(it);
    const rem = LOOT.life - it.t, expiring = rem < LOOT.blink;
    const bob = view.reduced ? 3 : 3 + 2.5 * Math.sin(t * 4.4 + it.id);
    const paused = blackOn && (it.type === 'locura' || it.type === 'ira');
    const alpha = paused ? 0.72 : 1;
    const iy = q.y - 10 - bob - q.h;
    putIcon(c, lootIconName(th, it.type), q.x, iy, 26, alpha);
    const gr = view.reduced ? 3.5 : (expiring ? 2.8 + 1.8 * Math.abs(Math.cos(t * 2 * PI)) : 3 + 1.4 * Math.sin(t * 6 + it.id));
    glint(c, q.x + 10, iy - 11, gr * alpha, view.reduced ? 0 : t * 2);
    if (it.type === 'nova' && !view.reduced) {
      glint(c, q.x - 10, iy + 8, gr * 0.72 * alpha, -t * 2.5);
    }
  }
  // 2. Portadores: icono verde flotando sobre la cabeza con destello.
  for (const e of world.ents) if (e.alive && e.loot) {
    const y = e.y - 46 - (view.reduced ? 0 : 2 * Math.sin(t * 5 + e.id));
    const a = e.entering > 0 ? 0.45 : 1;
    putIcon(c, lootIconName(th, e.loot), e.x, y, 15, a);
    const gr = (view.reduced ? 3.2 : 2.5 + 1.6 * Math.abs(Math.sin(t * 5.5 + e.id))) * a;
    glint(c, e.x + 8, y - 7, gr, view.reduced ? 0 : t * 2.5 + e.id);
  }
  // 3. Chispas verdes sobre la tanqueta fuera de combate.
  for (const v of world.vehicles) if (v.out > 0) {
    for (let i = 0; i < 3; i++) {
      const dx = view.reduced ? (i - 1) * 14 : Math.sin(t * 13 + i * 2) * 18;
      const dy = view.reduced ? (i % 2 ? -10 : 12) : Math.cos(t * 11 + i) * 22;
      const r = view.reduced ? 3 : 2 + 2 * Math.abs(Math.sin(t * 17 + i));
      glint(c, v.x + dx, v.y + dy, r, view.reduced ? i * 0.6 : t * 5 + i);
    }
  }
}

// Etiquetas y anillos de recogida del botín (TRANSICIONES.md: texto oscuro de fase sobre papel, verde en borde y símbolo).
export function drawLootLabels(c, pal, blackOn = false) {
  if (!showCombat()) return;
  const inkText = blackOn ? BLACK : PALS[pal].dark;
  const font = 'bold 11px ' + SANS;
  for (const lb of L.S.labels) {
    const u = clamp01(lb.t / 0.9);
    if (lb.puff) {
      c.save(); c.globalAlpha = 1 - u; c.setLineDash(DASH);
      c.beginPath(); c.arc(lb.x, lb.y - 8, view.reduced ? 14 : 6 + 16 * u, 0, TAU);
      c.strokeStyle = SHADE; c.lineWidth = 1.5; c.stroke();
      c.setLineDash(NODASH); c.restore();
      continue;
    }
    const alpha = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
    c.save(); c.globalAlpha = alpha;
    // Anillo de recogida (270 ms = 0,3 de 0,9 s)
    if (u < 0.3) {
      const k = u / 0.3, r = view.reduced ? 22 : 8 + 40 * u;
      c.beginPath(); c.arc(lb.x, lb.y + 8, r, 0, TAU);
      c.strokeStyle = BONE; c.lineWidth = 4.5 * (1 - k) + 1.2; c.stroke();
      c.strokeStyle = INK; c.lineWidth = 2.6 * (1 - k) + 0.6; c.stroke();
    }
    const dy = view.reduced ? 10 : 22 * (1 - (1 - u) ** 2);
    const tw = textWidth(font, lb.text, 0.7);
    const bw = tw + 20, bh = 18;
    const x = clamp(lb.x, view.L + bw / 2 + 6, W - view.R - bw / 2 - 6);
    const y = lb.y - dy;
    // Cartela de papel con borde verde, rombo símbolo verde y letra en tinta oscura de la fase.
    c.fillStyle = BONE; c.fillRect(x - bw / 2, y - 13, bw, bh);
    c.strokeStyle = INK; c.lineWidth = 1.6; c.strokeRect(x - bw / 2 + 0.5, y - 12.5, bw - 1, bh - 1);
    c.fillStyle = SHADE; c.fillRect(x - bw / 2, y + 4.5, bw, 1.2);
    // Rombo verde a la izquierda
    const dx = x - bw / 2 + 7, dm = y - 4;
    c.beginPath(); c.moveTo(dx, dm - 3.5); c.lineTo(dx + 3.5, dm); c.lineTo(dx, dm + 3.5); c.lineTo(dx - 3.5, dm); c.closePath();
    c.fillStyle = INK; c.fill(); c.strokeStyle = SHADE; c.lineWidth = 0.8; c.stroke();
    drawText(c, lb.text, x + 5, y, font, inkText, 'center', 0.7);
    c.restore();
  }
}

// ════════════════════════════ Ataques bestiales en mundo (verde flúor) ════════════════════════════
// REVISION-ARTE.md #7: preferir rayos, contorno y huecos para el área de efecto (no masas opacas que borren el rayado).

function conePath(c, x, y, dir, half, len) {
  c.beginPath(); c.moveTo(x, y); c.arc(x, y, len, dir - half, dir + half); c.closePath();
}

function drawHostiaFx(c, t, q) {
  const K = BESTIAL.hostia, p = world.player; if (!p) return;
  const ux = Math.cos(q.dir), uy = Math.sin(q.dir);
  const fx = p.x + ux * 16, fy = p.y - 22 + uy * 10;
  if (q.t < K.stop) {
    const u = q.t / K.stop;
    // Cono de aviso discontinuo en verde con reserva
    c.save();
    c.setLineDash(DASH_CON);
    if (!view.reduced) c.lineDashOffset = -t * 60;
    conePath(c, p.x, p.y - 12, q.dir, K.half, K.len * (view.reduced ? 1 : 0.45 + 0.55 * u));
    c.strokeStyle = BONE; c.lineWidth = 4.2; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.2; c.stroke();
    c.setLineDash(NODASH);
    c.restore();
    // Rayos convergentes hacia el puño (con contorno de sombra para destacar sobre negativo rojo)
    c.save(); c.lineCap = 'round';
    const rays = view.reduced ? 8 : 16;
    for (let i = 0; i < rays; i++) {
      const a = i * TAU / rays + i * 0.37;
      const k = view.reduced ? 0.55 : ((u * 2.2 + i * 0.13) % 1);
      const r0 = 110 * (1 - k) + 8, r1 = r0 + 24 * (1 - k);
      c.beginPath(); c.moveTo(fx + Math.cos(a) * r0, fy + Math.sin(a) * r0); c.lineTo(fx + Math.cos(a) * r1, fy + Math.sin(a) * r1);
      c.strokeStyle = DEEP_GREEN; c.lineWidth = 2.4 * k + 2.4; c.stroke();
      c.strokeStyle = INK; c.lineWidth = 2.2 * k + 0.9; c.stroke();
    }
    const r = 4 + 12 * u + (view.reduced ? 0 : 1.5 * Math.sin(t * 40));
    c.beginPath(); c.arc(fx, fy, r + 3, 0, TAU); c.fillStyle = SHADE; c.fill();
    c.beginPath(); c.arc(fx, fy, r, 0, TAU); c.fillStyle = INK; c.fill();
    c.beginPath(); c.arc(fx - r * 0.3, fy - r * 0.3, r * 0.35, 0, TAU); c.fillStyle = BONE; c.fill();
    c.restore();
    return;
  }
  // Suelta: lavado mínimo + rayos de buril + arcos de choque + frente limpio (conserva el rayado debajo).
  const s = q.t - K.stop, u = clamp01(s / 0.45), front = Math.min(K.len, s * K.front);
  c.save();
  // Lavado suave (16 %) para leer el volumen del cono sin tapar los restos ni el grabado
  c.globalAlpha = 0.16 * (1 - u);
  conePath(c, p.x, p.y - 12, q.dir, K.half, front); c.fillStyle = INK; c.fill();
  // Cantos del cono
  c.globalAlpha = 0.95 * (1 - u * 0.8);
  c.lineCap = 'round';
  for (const sg of [-1, 1]) {
    const a = q.dir + sg * K.half;
    c.beginPath(); c.moveTo(p.x, p.y - 12); c.lineTo(p.x + Math.cos(a) * front, p.y - 12 + Math.sin(a) * front);
    c.strokeStyle = BONE; c.lineWidth = 4.6 * (1 - u) + 1.4; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2.4 * (1 - u) + 0.8; c.stroke();
  }
  // Rayos radiales internos y costillas de choque huecas
  for (let i = -6; i <= 6; i++) {
    const a = q.dir + i * K.half / 6.5;
    const l0 = 28 + (((i * 37) % 50) + 50) % 50;
    const l1 = Math.min(front, l0 + 64 + (Math.abs(i) % 3) * 28);
    if (l1 <= l0) continue;
    c.beginPath(); c.moveTo(p.x + Math.cos(a) * l0, p.y - 12 + Math.sin(a) * l0); c.lineTo(p.x + Math.cos(a) * l1, p.y - 12 + Math.sin(a) * l1);
    c.strokeStyle = i % 2 ? SHADE : INK; c.lineWidth = i % 2 ? 1.6 : 2.1; c.stroke();
  }
  for (const frac of [0.55, 0.8]) {
    const rr = front * frac;
    if (rr < 36) continue;
    c.beginPath(); c.arc(p.x, p.y - 12, rr, q.dir - K.half * 0.92, q.dir + K.half * 0.92);
    c.strokeStyle = SHADE; c.lineWidth = 1.6 * (1 - u); c.stroke();
  }
  // Frente de onda
  c.beginPath(); c.arc(p.x, p.y - 12, front, q.dir - K.half, q.dir + K.half);
  c.strokeStyle = BONE; c.lineWidth = 11 * (1 - u) + 2.4; c.stroke();
  c.strokeStyle = INK; c.lineWidth = 6.5 * (1 - u) + 1.4; c.stroke();
  c.strokeStyle = SHADE; c.lineWidth = 1.5; c.stroke();
  c.restore();
}

function drawBombaFx(c, pal, t, q) {
  const K = BESTIAL.bomba, p = world.player, P = PALS[pal]; if (!p) return;
  if (q.t < K.implode) {
    const u = q.t / K.implode, r = (K.R * 1.15) * (1 - u * u);
    c.save();
    // Oscuridad exterior sutil que cierra sobre el protagonista (omitida con movimiento reducido)
    if (!view.reduced) {
      c.globalAlpha = 0.38 * u;
      c.beginPath(); c.rect(-60, -60, W + 120, view.H + 120);
      c.arc(p.x, p.y - 10, Math.max(4, r), 0, TAU, true);
      c.fillStyle = P.dark; c.fill();
      c.globalAlpha = 1;
    }
    // Un solo aro de radio que contrae + rayos de arrastre (TRANSICIONES.md: mostrar el radio una sola vez)
    const R = view.reduced ? K.R : Math.max(4, r);
    c.beginPath(); c.arc(p.x, p.y - 10, R, 0, TAU);
    c.strokeStyle = BONE; c.lineWidth = 6; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke();
    c.lineCap = 'round';
    const n = view.reduced ? 16 : 24;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + (view.reduced ? 0 : u * 2);
      const r0 = Math.max(6, R - 6), r1 = r0 + (view.reduced ? 16 : 28 * (1 - u));
      c.beginPath(); c.moveTo(p.x + Math.cos(a) * r0, p.y - 10 + Math.sin(a) * r0); c.lineTo(p.x + Math.cos(a) * r1, p.y - 10 + Math.sin(a) * r1);
      c.strokeStyle = SHADE; c.lineWidth = 1.5; c.stroke();
    }
    const g = 6 + 9 * u + (view.reduced ? 0 : 1.6 * Math.sin(t * 45));
    c.beginPath(); c.arc(p.x, p.y - 20 - (p.lift || 0), g, 0, TAU); c.fillStyle = INK; c.fill();
    c.strokeStyle = SHADE; c.lineWidth = 1.4; c.stroke();
    c.restore();
    return;
  }
  const s = q.t - K.implode, u = clamp01(s / 0.6);
  const r = view.reduced ? K.R : Math.min(K.R + 24, s * K.ring);
  c.save(); c.translate(p.x, p.y - 4); c.scale(1, 0.82);
  // Anillo hueco con rayos radiales para dejar visible el cráter y los restos.
  if (!view.reduced) {
    c.globalAlpha = 0.12 * (1 - u);
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = INK; c.fill();
  }
  c.globalAlpha = 1 - u;
  c.beginPath(); c.arc(0, 0, r, 0, TAU);
  c.strokeStyle = BONE; c.lineWidth = (view.reduced ? 6 : 14 * (1 - u) + 3); c.stroke();
  c.strokeStyle = INK; c.lineWidth = (view.reduced ? 3 : 9 * (1 - u) + 1.5); c.stroke();
  c.strokeStyle = SHADE; c.lineWidth = 1.5; c.stroke();
  // Rayos radiales huecos en la corona exterior
  const spokes = view.reduced ? 24 : 40;
  c.beginPath();
  for (let i = 0; i < spokes; i++) {
    const a = i * TAU / spokes, l = r + 8 + (i % 3) * 10;
    c.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
    c.lineTo(Math.cos(a) * l, Math.sin(a) * l);
  }
  c.strokeStyle = SHADE; c.lineWidth = 1.8; c.stroke();
  c.restore();
}

function drawMatanzaFx(c, pal, t, q) {
  const K = BESTIAL.matanza;
  if (q.path && q.t < K.lead + 0.1 && q.path.length) {
    c.save(); c.setLineDash(DASH_PATH);
    if (!view.reduced) c.lineDashOffset = -t * 80;
    c.beginPath(); c.moveTo(q.x0, q.y0 - 10);
    for (let i = 0; i < q.path.length && i * K.mark <= q.t; i++) c.lineTo(q.path[i].x, q.path[i].y - 10);
    c.strokeStyle = BONE; c.lineWidth = 4; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.setLineDash(NODASH); c.restore();
  }
  // Estelas omitidas en movimiento reducido (TRANSICIONES.md)
  if (!view.reduced) {
    for (const g of q.ghosts || []) ghostFig(c, pal, g, 0.52 * (1 - g.t / 0.2), true);
  }
  // Tajos en media luna verde con nervio de papel
  for (const s of q.slashes || []) {
    const u = clamp01(s.t / 0.35), len = 46 + 10 * (s.i % 3);
    const ux = Math.cos(s.a), uy = Math.sin(s.a), nx = -uy, ny = ux, w = 7 * (1 - u);
    c.save(); c.globalAlpha = 1 - u * u;
    c.beginPath();
    c.moveTo(s.x - ux * len, s.y - 18 - uy * len);
    c.quadraticCurveTo(s.x + nx * w * 2, s.y - 18 + ny * w * 2, s.x + ux * len, s.y - 18 + uy * len);
    c.quadraticCurveTo(s.x + nx * w * 0.5, s.y - 18 + ny * w * 0.5, s.x - ux * len, s.y - 18 - uy * len);
    c.fillStyle = INK; c.fill();
    c.strokeStyle = SHADE; c.lineWidth = 1.3; c.stroke();
    // Nervio central hueso
    c.beginPath();
    c.moveTo(s.x - ux * len * 0.72, s.y - 18 - uy * len * 0.72);
    c.quadraticCurveTo(s.x + nx * w * 1.2, s.y - 18 + ny * w * 1.2, s.x + ux * len * 0.72, s.y - 18 + uy * len * 0.72);
    c.strokeStyle = BONE; c.lineWidth = 1.2 * (1 - u); c.stroke();
    c.restore();
  }
  if (q.landed && world.player) {
    const s = q.t - q.landT, u = clamp01(s / 0.35);
    c.save(); c.globalAlpha = 1 - u;
    c.translate(world.player.x, world.player.y + 18); c.scale(1, 0.45);
    const r = view.reduced ? 64 : 20 + 90 * u;
    c.beginPath(); c.arc(0, 0, r, 0, TAU);
    c.strokeStyle = BONE; c.lineWidth = 7 * (1 - u) + 2; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 4.5 * (1 - u) + 1; c.stroke();
    c.restore();
  }
}

export function drawBestialWorld(c, pal, t) {
  const q = B.S.seq;
  if (!q || world.phase !== 'red') return;
  if (q.kind === 'hostia') drawHostiaFx(c, t, q);
  else if (q.kind === 'bomba') drawBombaFx(c, pal, t, q);
  else { drawMatanzaFx(c, pal, t, q); drawMatanzaMarks(c, q, t); }
}
