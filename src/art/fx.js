// Dibujo del combate de la Ampliación 2: botín, poderes, ataques bestiales y su HUD. Primeras versiones
// funcionales en el estilo de la plancha (trazo de buril, reserva de papel, trama); las afinará el arte
// (lista en docs/HOOKS.md «Combate → arte»). La tinta de botín #19E68C (sombra #0B9E5C) es la misma en azul y en
// rojo y sólo la usan el botín, quien lo lleva, la ira, el sello y los ataques bestiales; los poderes se
// imprimen con la tinta de la fase.
//
// Puntos de dibujo (ganchos de render.js y game.js):
//   ground(c, pal, t)   bajo los vivos: anillo del botín a los pies, ira y aura alrededor del protagonista,
//                       manos del corro, marcas de la matanza.
//   living(c, pal, t)   sobre los vivos: objetos, destellos de los marcados, brazos, fantasmas, tanqueta rota.
//   top(c, pal, t)      sobre los vuelos: lanza, trueno, espejo, rótulos de recogida.
//   bestialWorld / bestialScreen   secuencias bestiales (negativo, conos, anillos, sellos de nombre).
//   combatHUD(c, pal, t) ira, sello de poder, escalones y efectos del botín.
import { W, LOOT, LOOT_INK, POWERS, BESTIAL, ART } from '../config.js';
import { world } from '../world.js';
import { view } from '../view.js';
import { getCel, PALS, celDPR } from './cels.js';
import { burin, printTone, sheet, silhouette, oval } from './print.js';
import { register } from './street.js';
import { poseOf } from '../entities.js';
import * as Pw from '../powers.js';
import * as L from '../loot.js';
import * as B from '../bestial.js';
import * as H from '../horde.js';
import { S as boss } from '../boss.js';
import { S as juice } from '../juice.js';
import { SERIF, SANS } from '../hud.js';
import { PI, TAU, clamp, clamp01 } from '../util.js';

export const INK = LOOT_INK.ink, SHADE = LOOT_INK.shade;
const GREEN = { ink: INK, mid: '#5CF2B0', dark: SHADE, paper: '#F6F1E3', hot: false };
const hasSpacing = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;
function txt(c, s, x, y, font, color, align = 'center', spacing = 0) {
  c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  if (hasSpacing) c.letterSpacing = spacing + 'px';
  c.fillText(s, x, y);
  if (hasSpacing) c.letterSpacing = '0px';
}
// Texto con reserva de papel (se lee sobre sangre y calle).
function txtR(c, s, x, y, font, color, align = 'center', spacing = 0, halo = 3) {
  c.font = font; c.textAlign = align; c.textBaseline = 'alphabetic';
  if (hasSpacing) c.letterSpacing = spacing + 'px';
  c.lineJoin = 'round'; c.strokeStyle = '#F6F1E3'; c.lineWidth = halo; c.strokeText(s, x, y);
  c.fillStyle = color; c.fillText(s, x, y);
  if (hasSpacing) c.letterSpacing = '0px';
}
const DASH = [4, 3], NODASH = [];

// ════════════════════════════ Iconos del botín (horneados) ════════════════════════════
// Cada icono se modela en gris con el buril en una caja de 64 unidades y se imprime en trama con la tinta de
// botín (printTone), con reserva de papel alrededor: es una pieza más de la misma plancha.
const ICONS = {
  corazon: b => { // corazón anatómico con aorta y coronarias
    b.P('M2 -6C-2 -18 -22 -16 -21 -1C-20 12 -6 19 3 26C10 18 22 10 21 -3C20 -15 6 -17 2 -6Z', 150, 2, 20);
    b.P('M-6 -10C-8 -20 -6 -26 0 -27C6 -27 8 -22 6 -14', 120, 1.8, 20); b.P('M5 -13C8 -24 14 -26 18 -23', 170, 1.6, 20);
    b.L('M-4 -2C-1 6 2 12 3 20M-12 0C-8 6 -6 9 -3 13M10 -6C12 2 10 8 8 12', 1.3, 30);
    b.hatch([-18, 2, -14, 14, -6, 18], [-12, -6, -10, 6, -2, 12], 5, 40, 0.8); b.E(-11, -8, 3.5, 2.2, 245, -0.5);
  },
  ojo: b => { // ojo abierto con lágrima de sangre
    b.P('M-26 0C-16 -16 16 -16 26 0C16 16 -16 16 -26 0Z', 240, 2, 15);
    b.E(0, 0, 11, 11, 70); b.E(0, 0, 5, 5, 10); b.E(-3, -3, 2.4, 2.4, 255);
    b.L('M-26 0C-16 -16 16 -16 26 0', 3, 10);
    for (let i = -2; i <= 2; i++) b.L(`M${i * 9} ${-12 + Math.abs(i) * 2}L${i * 11} ${-19 + Math.abs(i) * 3}`, 1.6, 20);
    b.P('M4 12C5 18 8 22 6 27C4 29 2 27 3 22Z', 60, 1, 20);
  },
  puno: b => { // puño americano
    b.P('M-24 -6C-24 -14 24 -14 24 -6L24 6C14 14 -14 14 -24 6Z', 170, 2, 15);
    for (let i = 0; i < 4; i++) { b.E(-17 + i * 11.3, -6, 5.2, 5.2, 245); b.L(`M${-22 + i * 11.3} -6a5.2 5.2 0 1 1 10.4 0a5.2 5.2 0 1 1 -10.4 0`, 1.6, 20); }
    b.hatch([-20, 4, 0, 10, 20, 4], [-20, 8, 0, 13, 20, 8], 3, 60, 0.9); b.L('M-24 -6C-10 -11 10 -11 24 -6', 1.2, 240);
  },
  dados: b => { // dos dados que muestran el dos
    const die = (x, y, r) => { b.P(`M${x - 11} ${y - 11}h22v22h-22Z`, 240, 2, 15); b.E(x - 5, y - 5, 2.8, 2.8, 15); b.E(x + 5, y + 5, 2.8, 2.8, 15); b.L(`M${x - 11} ${y + 11}l5 5h22l-5 -5M${x + 11} ${y - 11}l5 5v22`, 1.4, 25); };
    die(-11, -6); die(8, 4);
  },
  lata: b => { // lata de bebida con rayo
    b.P('M-11 -22C-11 -26 11 -26 11 -22L12 20C12 25 -12 25 -12 20Z', 170, 2, 15);
    b.E(0, -22, 11, 3.4, 230); b.L('M-11 -16H11M-12 15H12', 1.2, 30);
    b.P('M3 -12L-6 2L0 2L-4 13L7 -2L1 -2L5 -12Z', 250, 1.4, 15);
    b.hatch([6, -18, 9, 0, 9, 18], [10, -18, 11, 0, 11, 18], 3, 50, 0.9);
  },
  fajo: b => { // fajo de billetes con faja
    for (let i = 2; i >= 0; i--) b.P(`M${-24 + i * 2} ${-12 + i * 3}h44v20h-44Z`, 200 - i * 25, 1.6, 15);
    b.E(-2, 4, 7, 7, 230); b.L('M-2 -1v10M-5 1h6M-5 7h6', 1.3, 15);
    b.P('M-8 -10h12v26h-12Z', 60, 1.2, 15);
  },
  sobre: b => { // sobre cerrado, abultado
    b.P('M-26 -15h52v32h-52Z', 235, 2, 15); b.L('M-26 -15L0 6L26 -15', 1.8, 15); b.L('M-26 17L-7 1M26 17L7 1', 1.3, 30);
    b.hatch([-24, 12, 0, 15, 24, 12], [-24, 15, 0, 17, 24, 15], 3, 60, 0.8); b.E(0, 5, 4, 4, 40);
  },
  cafe: b => { // taza de café humeante
    b.P('M-16 -6h28l-3 24c-1 4 -21 4 -22 0Z', 225, 2, 15); b.L('M12 -1c9 0 9 12 -1 12', 2.4, 15);
    b.E(-2, -6, 14, 3.2, 40); for (const x of [-7, 0, 7]) b.L(`M${x} -12c-4 -5 4 -8 0 -14`, 1.4, 50);
  },
  lingote: b => { // lingote
    b.P('M-24 10L-14 -10H14L24 10Z', 190, 2, 15); b.L('M-14 -10L-10 4H10L14 -10M-10 4L-24 10M10 4L24 10', 1.3, 30);
    b.hatch([-20, 8, 0, 9, 20, 8], [-12, 2, 0, 3, 12, 2], 3, 70, 0.8);
  },
  grapadora: b => { // grapadora abierta
    b.P('M-26 10h48l2 6h-52Z', 120, 1.6, 15); b.P('M-24 6L20 -10C24 -11 26 -8 24 -5L-20 10Z', 200, 1.8, 15); b.L('M-22 6L-22 10', 2, 15);
  },
  microfono: b => { // micrófono de mano
    b.E(0, -13, 10, 10, 210); b.L('M-10 -13a10 10 0 1 1 20 0a10 10 0 1 1 -20 0', 1.8, 15);
    b.hatch([-8, -16, 0, -22, 8, -16], [-8, -9, 0, -5, 8, -9], 4, 40, 0.8);
    b.P('M-5 -3L5 -3L3 24L-3 24Z', 90, 1.6, 15);
  },
};
const iconCache = new Map();
let iconDPR = 0;
// Icono horneado: {a, s} (lienzo y lado lógico). size = lado lógico.
export function icon(name, size = 26) {
  const d = celDPR() || 2;
  if (d !== iconDPR) { iconCache.clear(); iconDPR = d; }
  const key = name + '|' + size; let ic = iconCache.get(key);
  if (ic) return ic;
  const n = Math.ceil(size * d) + 6, a = sheet(n), g = a.getContext('2d'), f = size * d / 64;
  g.setTransform(f, 0, 0, f, n / 2, n / 2);
  (ICONS[name] || ICONS.corazon)(burin(g));
  const tone = printTone(a, GREEN, ART.GS, 911), out = sheet(n), o = out.getContext('2d'), halo = silhouette(tone, '#F6F1E3'), r = 1.6 * d;
  for (let j = 0; j < 10; j++) o.drawImage(halo, r * Math.cos(j * TAU / 10), r * Math.sin(j * TAU / 10));
  o.drawImage(tone, 0, 0);
  ic = { a: out, s: n / d };
  iconCache.set(key, ic);
  return ic;
}
// Horneado en la carga (main.js): todos los iconos de todos los temas a sus dos tamaños.
export function fxJobs() {
  const names = new Set(); for (const th of Object.values(LOOT.themes)) for (const n of Object.values(th)) names.add(n);
  const jobs = []; for (const n of names) jobs.push(() => { icon(n, 26); icon(n, 15); });
  return jobs;
}
function putIcon(c, name, x, y, size, alpha = 1) {
  const ic = icon(name, size); const a = c.globalAlpha; c.globalAlpha = a * alpha;
  c.drawImage(ic.a, x - ic.s / 2, y - ic.s / 2, ic.s, ic.s); c.globalAlpha = a;
}
// Destello de cuatro puntas (tinta de botín con filete oscuro).
function glint(c, x, y, r, rot = 0) {
  if (view.reduced) return;
  c.save(); c.translate(x, y); c.rotate(rot); c.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * PI / 4, l = i % 2 ? r * 0.28 : r; c.lineTo(Math.cos(a) * l, Math.sin(a) * l); }
  c.closePath(); c.fillStyle = INK; c.fill(); c.lineWidth = 0.9; c.strokeStyle = SHADE; c.stroke(); c.restore();
}

// ════════════════════════════ Botín en el mundo ════════════════════════════
const showLoot = () => { const ph = world.phase; return ph === 'red' || ph === 'flight' || ph === 'lucid' || ph === 'snap'; };
function itemPos(it) {
  const u = clamp01(it.t / LOOT.pop), e = 1 - (1 - u) ** 2;
  return { x: it.x0 + (it.x - it.x0) * e, y: it.y0 + (it.y - it.y0) * e, h: u < 1 ? 22 * Math.sin(PI * u) : 0 };
}
const blinkOff = (t, life) => !view.reduced && t > life - LOOT.blink && Math.floor(t * LOOT.blinkHz * 2) % 2 === 1;
function lootGround(c, pal, t) {
  const p = PALS[pal];
  // anillo de recogida en el suelo (radio de recogida) y sombra
  for (const it of L.S.items) {
    if (blinkOff(it.t, LOOT.life)) continue;
    const q = itemPos(it), a = it.t * 1.6;
    c.globalAlpha = 0.22; oval(c, q.x, it.y + 3, 9, 3.2, p.dark); c.globalAlpha = 1;
    c.save(); c.translate(it.x, it.y + 2); c.scale(1, 0.42); c.rotate(a);
    c.beginPath(); c.arc(0, 0, LOOT.radius, 0, TAU); c.strokeStyle = '#F6F1E3'; c.lineWidth = 4.2; c.stroke();
    c.setLineDash(DASH); c.strokeStyle = SHADE; c.lineWidth = 2; c.stroke(); c.setLineDash(NODASH); c.restore();
  }
  // a los pies de quien lleva botín
  for (const e of world.ents) if (e.alive && e.loot && !(e.entering > 0)) {
    c.save(); c.translate(e.x, e.y + 19); c.scale(1, 0.42);
    c.beginPath(); c.arc(0, 0, 14 + e.r * 0.3, 0, TAU); c.strokeStyle = '#F6F1E3'; c.lineWidth = 5; c.stroke(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
    c.restore();
  }
}
function lootLiving(c, pal, t) {
  const th = L.theme();
  for (const it of L.S.items) {
    if (blinkOff(it.t, LOOT.life)) continue;
    const q = itemPos(it), bob = 3 + 2.5 * Math.sin(t * 4.4 + it.id);
    putIcon(c, th[it.type], q.x, q.y - 10 - bob - q.h, 26);
    glint(c, q.x + 10, q.y - 21 - bob - q.h, 3 + 1.5 * Math.sin(t * 7 + it.id), t * 2);
  }
  // quien lleva botín: el objeto flota sobre la cabeza con un destello
  for (const e of world.ents) if (e.alive && e.loot) {
    const y = e.y - 46 - 2 * Math.sin(t * 5 + e.id), a = e.entering > 0 ? 0.4 : 1;
    putIcon(c, th[e.loot], e.x, y, 15, a);
    glint(c, e.x + 8, y - 7, (2.5 + 1.8 * Math.abs(Math.sin(t * 6 + e.id))) * a, t * 3 + e.id);
  }
}
function lootTop(c, pal, t) {
  for (const lb of L.S.labels) {
    const u = clamp01(lb.t / 0.9);
    if (lb.puff) { c.globalAlpha = 1 - u; c.setLineDash(DASH); c.beginPath(); c.arc(lb.x, lb.y - 8, 6 + 16 * u, 0, TAU); c.strokeStyle = SHADE; c.lineWidth = 1.4; c.stroke(); c.setLineDash(NODASH); c.globalAlpha = 1; continue; }
    c.globalAlpha = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
    if (u < 0.3) { c.beginPath(); c.arc(lb.x, lb.y + 8, 8 + 40 * u, 0, TAU); c.strokeStyle = INK; c.lineWidth = 3 * (1 - u / 0.3); c.stroke(); }
    txtR(c, lb.text, lb.x, lb.y - 22 * (1 - (1 - u) ** 2), 'bold 13px ' + SANS, SHADE, 'center', 0.8, 3.5);
    c.globalAlpha = 1;
  }
}

// ════════════════════════════ Poderes ════════════════════════════
function ghostFig(c, pal, g, alpha, tint) {
  const cell = getCel(pal, 0, g.view, poseOf(g)); if (!cell) return;
  const s = cell.s, h = s / 2;
  c.globalAlpha = alpha;
  c.save(); c.translate(g.x, g.y); c.scale(g.flip ? -1 : 1, 1); c.drawImage(tint ? cell.shadow : cell.bare, -h, -h, s, s); c.restore();
  c.globalAlpha = 1;
}
// CUATRO BRAZOS: un segundo par que sale de los hombros, abierto como alas; el del lado del golpe barre.
function arms(c, pal, t) {
  const p = world.player, P = PALS[pal], st = world.strike, swing = st && st.t < 0.14 && st.side;
  const fx = p.flip ? -1 : 1;
  for (const side of [-1, 1]) {
    const sx = p.x + side * 8, sy = p.y - 30 - (p.lift || 0);
    let a = PI / 2 + side * (1.25 + 0.12 * Math.sin(t * 3 + side)); // brazo alzado y abierto
    let reach = 1;
    if (swing === side) { const u = st.t / 0.14; a = st.dir + side * (0.9 - 1.8 * u); reach = 1.25; }
    const l1 = 15 * reach, l2 = 15 * reach, ex = sx + Math.cos(a - PI / 2 * 0) * 0, ax = sx + Math.cos(a) * l1, ay = sy + Math.sin(a) * l1 * 0.9 - 4;
    const b = a + side * (swing === side ? 0.2 : -0.7) * fx * 0 - side * 0.6, hx = ax + Math.cos(b) * l2, hy = ay + Math.sin(b) * l2 * 0.9;
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ax, ay); c.lineTo(hx, hy);
    c.strokeStyle = P.paper; c.lineWidth = 7.5; c.stroke(); c.strokeStyle = P.dark; c.lineWidth = 4.6; c.stroke();
    c.strokeStyle = P.ink; c.lineWidth = 1.6; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ax, ay); c.stroke();
    // garra de tres dedos
    for (let k = -1; k <= 1; k++) { const g = b + k * 0.5; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + Math.cos(g) * 7, hy + Math.sin(g) * 7); c.strokeStyle = P.paper; c.lineWidth = 3.6; c.stroke(); c.strokeStyle = P.dark; c.lineWidth = 1.8; c.stroke(); }
    void ex;
  }
}
// AURA: corona de espinas en el suelo alrededor del protagonista; muerde (más larga y oscura) al tocar.
function aura(c, pal, t) {
  const p = world.player, P = PALS[pal], bite = Pw.S.auraHit > 0, R = p.r + POWERS.aura.reach + 12;
  c.save(); c.translate(p.x, p.y + 12); c.scale(1, 0.5);
  c.beginPath(); c.arc(0, 0, R, 0, TAU); c.strokeStyle = P.paper; c.lineWidth = 5; c.stroke(); c.strokeStyle = P.dark; c.lineWidth = 1.6; c.stroke();
  const n = 22;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = t * 2.4 + i * TAU / n, l = (bite ? 12 : 7) + 3 * Math.sin(t * 9 + i * 1.7), w = 0.11;
    c.moveTo(Math.cos(a - w) * R, Math.sin(a - w) * R); c.lineTo(Math.cos(a) * (R + l), Math.sin(a) * (R + l)); c.lineTo(Math.cos(a + w) * R, Math.sin(a + w) * R);
  }
  c.fillStyle = bite ? P.dark : P.ink; c.fill(); c.lineWidth = 0.8; c.strokeStyle = P.paper; c.stroke();
  c.restore();
}
function mirror(c, pal, t) {
  const p = world.player, P = PALS[pal];
  c.save(); c.translate(p.x, p.y - 20); c.rotate(t * 1.5);
  c.setLineDash([7, 5]); c.beginPath(); c.arc(0, 0, 34, 0, TAU); c.strokeStyle = P.paper; c.lineWidth = 4; c.stroke(); c.strokeStyle = P.dark; c.lineWidth = 1.5; c.stroke(); c.setLineDash(NODASH);
  c.restore();
}
function powersGround(c, pal, t) { if (Pw.has('aura')) aura(c, pal, t); }
function powersLiving(c, pal, t) {
  if (!Pw.tier() || world.phase !== 'red') return;
  for (const g of Pw.S.ghosts) ghostFig(c, pal, g, 0.42 * (1 - g.t / 0.22), false);
  if (Pw.S.lunge) { // líneas de velocidad detrás
    const p = world.player, l = Pw.S.lunge, a = Math.atan2(l.e.y - p.y, l.e.x - p.x), P = PALS[pal];
    c.lineCap = 'round'; c.strokeStyle = P.dark; c.lineWidth = 1.2;
    for (let i = -2; i <= 2; i++) { const ox = -Math.sin(a) * i * 7, oy = Math.cos(a) * i * 7 - 18, len = 26 + 10 * (2 - Math.abs(i)); c.beginPath(); c.moveTo(p.x + ox - Math.cos(a) * 12, p.y + oy - Math.sin(a) * 12); c.lineTo(p.x + ox - Math.cos(a) * (12 + len), p.y + oy - Math.sin(a) * (12 + len)); c.stroke(); }
  }
  if (Pw.has('brazos')) arms(c, pal, t);
  if (Pw.has('espejo') && world.frenzy) mirror(c, pal, t);
}
function powersTop(c, pal, t) {
  const P = PALS[pal];
  // LANZA: espina de tinta a lo largo del golpe
  for (const s of Pw.S.strokes) {
    const u = s.t / POWERS.lanza.show, ux = Math.cos(s.dir), uy = Math.sin(s.dir), nx = -uy, ny = ux, w = (s.hit ? 6 : 3.5) * (1 - u * 0.6);
    const x0 = s.x + ux * 20, y0 = s.y - 14 + uy * 20, x1 = s.x + ux * s.len, y1 = s.y - 14 + uy * s.len;
    c.globalAlpha = 1 - u * u;
    c.beginPath(); c.moveTo(x0 + nx * w, y0 + ny * w); c.lineTo(x1, y1); c.lineTo(x0 - nx * w, y0 - ny * w); c.closePath();
    c.fillStyle = P.dark; c.fill(); c.lineWidth = 1.4; c.strokeStyle = P.paper; c.stroke();
    for (let d = 40; d < s.len - 10; d += 26) { const x = s.x + ux * d, y = s.y - 14 + uy * d; c.beginPath(); c.moveTo(x + nx * 7, y + ny * 7); c.lineTo(x - nx * 7, y - ny * 7); c.strokeStyle = P.ink; c.lineWidth = 1; c.stroke(); }
    c.globalAlpha = 1;
  }
  // TRUENO: anillo de choque con dientes
  for (const w of Pw.S.waves) {
    const K = POWERS.trueno, u = clamp01(w.r / K.R), fade = w.done ? 1 - clamp01((w.t - K.R / K.speed) / 0.25) : 1;
    c.globalAlpha = fade;
    c.save(); c.translate(w.x, w.y); c.scale(1, 0.62);
    c.beginPath(); c.arc(0, 0, w.r, 0, TAU); c.strokeStyle = P.paper; c.lineWidth = 9 * (1 - u) + 3; c.stroke();
    c.strokeStyle = P.dark; c.lineWidth = 6 * (1 - u) + 1.2; c.stroke();
    c.beginPath(); for (let i = 0; i < 28; i++) { const a = i * TAU / 28 + w.t; c.moveTo(Math.cos(a) * (w.r - 4), Math.sin(a) * (w.r - 4)); c.lineTo(Math.cos(a) * (w.r + 10 + 6 * (i % 2)), Math.sin(a) * (w.r + 10 + 6 * (i % 2))); }
    c.strokeStyle = P.ink; c.lineWidth = 1.4; c.stroke();
    c.restore(); c.globalAlpha = 1;
  }
  // ESPEJO: chispa donde rebota la bala
  for (const f of Pw.S.flashes) {
    const u = f.t / 0.2; c.globalAlpha = 1 - u; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = f.a + i * PI / 4, l = 6 + 12 * u * (i % 2 ? 0.6 : 1); c.moveTo(f.x + Math.cos(a) * 3, f.y + Math.sin(a) * 3); c.lineTo(f.x + Math.cos(a) * l, f.y + Math.sin(a) * l); }
    c.strokeStyle = P.dark; c.lineWidth = 1.6; c.stroke(); c.globalAlpha = 1;
  }
}

// ════════════════════════════ Horda: el corro se da la mano ════════════════════════════
function hands(c, pal) {
  const P = PALS[pal];
  for (const { m, step } of H.rings()) {
    c.beginPath();
    for (let i = 0; i < m.length; i++) {
      const a = m[i], b = m[(i + 1) % m.length]; if (m.length < 3 && i) break;
      let gap = b.ang - a.ang; if (gap <= 0) gap += TAU; if (gap > step * 1.6) continue;
      c.moveTo(a.x, a.y - 8); c.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 + 2, b.x, b.y - 8);
    }
    c.strokeStyle = P.paper; c.lineWidth = 4; c.stroke(); c.setLineDash([3, 3]); c.strokeStyle = P.dark; c.lineWidth = 1.6; c.stroke(); c.setLineDash(NODASH);
  }
}

// ════════════════════════════ Ira alrededor del protagonista ════════════════════════════
function rageRing(c, pal, t) {
  const p = world.player, r = B.S.rage; if (!p || (r <= 0 && !B.S.ready)) return;
  const full = B.S.ready || r >= 1, pulse = full ? 1 + 0.06 * Math.sin(t * 12) : 1;
  c.save(); c.translate(p.x, p.y + 21); c.scale(pulse, 0.44 * pulse);
  const a0 = -PI / 2;
  c.beginPath(); c.arc(0, 0, 33, a0, a0 + TAU * Math.min(1, r)); c.strokeStyle = '#F6F1E3'; c.lineWidth = 6.5; c.stroke();
  c.strokeStyle = full ? INK : SHADE; c.lineWidth = full ? 4.2 : 3; c.stroke();
  c.restore();
}

// ════════════════════════════ Tanqueta fuera de combate ════════════════════════════
function tankSmoke(c, pal, t) {
  const P = PALS[pal];
  for (const v of world.vehicles) if (v.out > 0) {
    for (let i = 0; i < 6; i++) {
      const k = ((t * 0.7 + i / 6) % 1), x = v.x + Math.sin(i * 2.1 + t) * 10 + (i - 3) * 4, y = v.y - 10 - k * 46, r = 5 + 12 * k;
      c.globalAlpha = 0.55 * (1 - k); oval(c, x, y, r, r * 0.85, i % 2 ? P.dark : P.ink); c.globalAlpha = 1;
    }
    // chispas en tinta de botín: el golpe bestial la ha dejado así
    for (let i = 0; i < 3; i++) glint(c, v.x + Math.sin(t * 13 + i * 2) * 18, v.y + Math.cos(t * 11 + i) * 22, 2 + 2 * Math.abs(Math.sin(t * 17 + i)), t * 5 + i);
  }
}

// ════════════════════════════ Ganchos de render.js ════════════════════════════
export function ground(c, pal, t) {
  if (!showLoot()) return;
  lootGround(c, pal, t);
  if (world.phase === 'red') { hands(c, pal); powersGround(c, pal, t); rageRing(c, pal, t); }
  else if (world.phase === 'flight') rageRing(c, pal, t);
  if (B.S.seq && B.S.seq.kind === 'matanza') matanzaMarks(c, B.S.seq, t);
}
export function living(c, pal, t) {
  if (!showLoot()) return;
  lootLiving(c, pal, t);
  powersLiving(c, pal, t);
  tankSmoke(c, pal, t);
}
export function top(c, pal, t) {
  if (!showLoot()) return;
  powersTop(c, pal, t);
  lootTop(c, pal, t);
}

// ════════════════════════════ Ataques bestiales ════════════════════════════
// Negativo de imprenta: diferencia con blanco (invierte el valor) y color de la tinta de la fase (el papel se
// vuelve tinta saturada, la tinta se vuelve papel rosado). Dos rellenos de pantalla, sin copiar el lienzo.
export function negative(c, pal, k = 1) {
  const cv = c.canvas; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = clamp01(k);
  c.globalCompositeOperation = 'difference'; c.fillStyle = '#ffffff'; c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'color'; c.fillStyle = PALS[pal].mid; c.fillRect(0, 0, cv.width, cv.height);
  c.restore();
}
// El protagonista en positivo sobre el negativo: la única figura con papel.
function playerPositive(c, pal) {
  const p = world.player; if (!p) return;
  let pose = poseOf(p);
  if (pal === 1 && p.strikeT < 0.09) pose = 3; else if (pal === 1 && p.strikeT < 0.23) pose = 4;
  const cell = getCel(pal, 0, p.view, pose); if (!cell) return;
  const s = cell.s, h = s / 2, y = p.y - (p.lift || 0);
  register(c, PALS[pal], p.x, p.y);
  c.save(); c.translate(p.x, y + cell.foot); c.scale(p.flip ? -1 : 1, p.squash || 1); c.translate(0, -cell.foot);
  c.drawImage(cell.art, -h, -h, s, s); c.restore();
}
function cone(c, x, y, dir, half, len) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, len, dir - half, dir + half); c.closePath(); }
function hostiaFx(c, pal, t, q) {
  const K = BESTIAL.hostia, p = world.player, ux = Math.cos(q.dir), uy = Math.sin(q.dir), fx = p.x + ux * 16, fy = p.y - 22 + uy * 10;
  if (q.t < K.stop) {
    const u = q.t / K.stop;
    // el cono que va a recorrer el puño, a trazos
    c.save(); c.setLineDash([8, 6]); c.lineDashOffset = -t * 60; cone(c, p.x, p.y - 12, q.dir, K.half, K.len * (0.4 + 0.6 * u));
    c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); c.restore();
    // líneas que convergen en el puño
    c.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16 + i * 0.37, k = ((u * 2.2 + i * 0.13) % 1), r0 = 110 * (1 - k) + 8, r1 = r0 + 22 * (1 - k);
      c.beginPath(); c.moveTo(fx + Math.cos(a) * r0, fy + Math.sin(a) * r0); c.lineTo(fx + Math.cos(a) * r1, fy + Math.sin(a) * r1);
      c.strokeStyle = INK; c.lineWidth = 2.2 * k + 0.6; c.stroke();
    }
    const r = 4 + 12 * u + 1.5 * Math.sin(t * 40);
    c.beginPath(); c.arc(fx, fy, r + 3, 0, TAU); c.fillStyle = SHADE; c.fill();
    c.beginPath(); c.arc(fx, fy, r, 0, TAU); c.fillStyle = INK; c.fill();
    c.beginPath(); c.arc(fx - r * 0.3, fy - r * 0.3, r * 0.35, 0, TAU); c.fillStyle = '#F6F1E3'; c.fill();
    return;
  }
  // suelta: el cono entero en tinta de botín, rayas de velocidad y el frente
  const s = q.t - K.stop, u = clamp01(s / 0.45), front = Math.min(K.len, s * K.front);
  c.globalAlpha = 0.75 * (1 - u);
  cone(c, p.x, p.y - 12, q.dir, K.half, front); c.fillStyle = INK; c.fill();
  c.globalAlpha = 1 - u * 0.8;
  c.lineCap = 'round';
  for (let i = -6; i <= 6; i++) {
    const a = q.dir + i * K.half / 6.5, l0 = 30 + ((i * 37) % 50 + 50) % 50, l1 = Math.min(front, l0 + 60 + (i % 3) * 30);
    if (l1 <= l0) continue;
    c.beginPath(); c.moveTo(p.x + Math.cos(a) * l0, p.y - 12 + Math.sin(a) * l0); c.lineTo(p.x + Math.cos(a) * l1, p.y - 12 + Math.sin(a) * l1);
    c.strokeStyle = SHADE; c.lineWidth = 2; c.stroke();
  }
  c.beginPath(); c.arc(p.x, p.y - 12, front, q.dir - K.half, q.dir + K.half);
  c.strokeStyle = '#F6F1E3'; c.lineWidth = 12 * (1 - u) + 2; c.stroke(); c.strokeStyle = INK; c.lineWidth = 8 * (1 - u) + 1; c.stroke();
  c.globalAlpha = 1;
}
function bombaFx(c, pal, t, q) {
  const K = BESTIAL.bomba, p = world.player, P = PALS[pal];
  if (q.t < K.implode) {
    const u = q.t / K.implode, r = (K.R * 1.25) * (1 - u * u);
    // oscuridad que se cierra sobre él
    c.save(); c.globalAlpha = 0.5 * u; c.beginPath(); c.rect(-40, -40, W + 80, view.H + 80); c.arc(p.x, p.y - 10, Math.max(4, r), 0, TAU, true); c.fillStyle = P.dark; c.fill(); c.restore();
    c.beginPath(); c.arc(p.x, p.y - 10, Math.max(2, r), 0, TAU); c.strokeStyle = '#F6F1E3'; c.lineWidth = 7; c.stroke(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
    c.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const a = i * TAU / 24 + u * 2, r0 = Math.max(6, r - 6), r1 = r0 + 30 * (1 - u);
      c.beginPath(); c.moveTo(p.x + Math.cos(a) * r0, p.y - 10 + Math.sin(a) * r0); c.lineTo(p.x + Math.cos(a) * r1, p.y - 10 + Math.sin(a) * r1); c.strokeStyle = SHADE; c.lineWidth = 1.6; c.stroke();
    }
    const g = 6 + 10 * u + 2 * Math.sin(t * 50);
    c.beginPath(); c.arc(p.x, p.y - 20 - (p.lift || 0), g, 0, TAU); c.fillStyle = INK; c.fill();
    return;
  }
  const s = q.t - K.implode, r = Math.min(K.R + 30, s * K.ring), u = clamp01(s / 0.6);
  c.globalAlpha = 1 - u;
  c.save(); c.translate(p.x, p.y - 4); c.scale(1, 0.8);
  c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = INK; c.globalAlpha = 0.35 * (1 - u); c.fill(); c.globalAlpha = 1 - u;
  c.strokeStyle = '#F6F1E3'; c.lineWidth = 16 * (1 - u) + 3; c.stroke(); c.strokeStyle = INK; c.lineWidth = 11 * (1 - u) + 1.5; c.stroke();
  c.beginPath(); for (let i = 0; i < 40; i++) { const a = i * TAU / 40, l = r + 8 + (i % 3) * 10; c.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); }
  c.strokeStyle = SHADE; c.lineWidth = 2; c.stroke();
  c.restore(); c.globalAlpha = 1;
}
function matanzaMarks(c, q, t) {
  if (!q.path) return;
  const K = BESTIAL.matanza;
  for (let i = 0; i < q.path.length; i++) {
    if (q.t < i * K.mark || i < q.hop) continue;
    const e = q.path[i], x = e.x, y = e.y - 18, s = 16 + 3 * Math.sin(t * 14 + i), k = clamp01((q.t - i * K.mark) / 0.08), z = 1 + (1 - k) * 0.8;
    c.save(); c.translate(x, y); c.scale(z, z); c.lineCap = 'square';
    c.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { c.moveTo(sx * s, sy * s + -sy * 6); c.lineTo(sx * s, sy * s); c.lineTo(sx * s + -sx * 6, sy * s); }
    c.strokeStyle = '#F6F1E3'; c.lineWidth = 5; c.stroke(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
    txtR(c, String(i + 1), 0, -s - 4, 'bold 12px ' + SANS, SHADE, 'center', 0, 3);
    c.restore();
  }
}
function matanzaFx(c, pal, t, q) {
  const K = BESTIAL.matanza;
  if (q.path && q.t < K.lead + 0.1 && q.path.length) { // el recorrido a trazos
    c.save(); c.setLineDash([6, 5]); c.lineDashOffset = -t * 80; c.beginPath(); c.moveTo(q.x0, q.y0 - 10);
    for (let i = 0; i < q.path.length && i * K.mark <= q.t; i++) c.lineTo(q.path[i].x, q.path[i].y - 10);
    c.strokeStyle = '#F6F1E3'; c.lineWidth = 4; c.stroke(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.restore();
  }
  for (const g of q.ghosts || []) ghostFig(c, pal, g, 0.55 * (1 - g.t / 0.2), true);
  for (const s of q.slashes || []) { // tajo en tinta de botín
    const u = s.t / 0.35, L = 46 + 10 * (s.i % 3), ux = Math.cos(s.a), uy = Math.sin(s.a), nx = -uy, ny = ux, w = 7 * (1 - u);
    c.globalAlpha = 1 - u * u;
    c.beginPath(); c.moveTo(s.x - ux * L, s.y - 18 - uy * L); c.quadraticCurveTo(s.x + nx * w * 2, s.y - 18 + ny * w * 2, s.x + ux * L, s.y - 18 + uy * L);
    c.quadraticCurveTo(s.x + nx * w * 0.6, s.y - 18 + ny * w * 0.6, s.x - ux * L, s.y - 18 - uy * L);
    c.fillStyle = INK; c.fill(); c.strokeStyle = SHADE; c.lineWidth = 1.2; c.stroke(); c.globalAlpha = 1;
  }
  if (q.landed) { const s = q.t - q.landT, u = clamp01(s / 0.35); c.globalAlpha = 1 - u; c.save(); c.translate(world.player.x, world.player.y + 18); c.scale(1, 0.45); c.beginPath(); c.arc(0, 0, 20 + 90 * u, 0, TAU); c.strokeStyle = INK; c.lineWidth = 6 * (1 - u) + 1; c.stroke(); c.restore(); c.globalAlpha = 1; }
}
// Mundo (con la cámara): negativo, protagonista en positivo encima y efectos de la secuencia.
export function bestialWorld(c, pal, t, q, S) {
  if (S.neg > 0) { negative(c, pal, S.neg); playerPositive(c, pal); }
  if (q.kind === 'hostia') hostiaFx(c, pal, t, q);
  else if (q.kind === 'bomba') bombaFx(c, pal, t, q);
  else matanzaFx(c, pal, t, q);
  if (S.neg > 0) playerPositive(c, pal);
}
// Pantalla (sin cámara): destello de papel y nombre del ataque estampado.
export function bestialScreen(c, pal, t, S) {
  if (world.phase !== 'red') return;
  const s = view.s;
  if (S.flash > 0 && !view.reduced) { c.save(); c.setTransform(s, 0, 0, s, 0, 0); c.globalAlpha = clamp01(S.flash / 0.07); c.fillStyle = '#F6F1E3'; c.fillRect(-30, -30, W + 60, view.H + 60); c.restore(); }
  if (S.stamp) {
    const st = S.stamp, u = st.t, k = !view.reduced && u < 0.1 ? 1 + 0.12 * (1 - u / 0.1) ** 2 : 1, a = u > 0.95 ? 1 - (u - 0.95) / 0.3 : 1;
    c.save(); c.setTransform(s, 0, 0, s, 0, 0); c.translate(W / 2, view.H * (world.player.y < view.H * 0.5 ? 0.72 : 0.32));
    c.font = 'italic bold 64px ' + SERIF;
    const scale = Math.min(1, (W - view.L - view.R - 32) / (c.measureText(st.text).width + 12) / 1.12);
    c.rotate(view.reduced ? 0 : -0.07); c.scale(k * scale, k * scale);
    c.globalAlpha = clamp01(a);
    const f = 'italic bold 64px ' + SERIF;
    if (u < 0.12 && !view.reduced) txt(c, st.text, 5, 4, f, SHADE);
    c.font = f; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = '#F6F1E3'; c.strokeText(st.text, 0, 0);
    txt(c, st.text, 0, 0, f, INK);
    c.lineWidth = 1.4; c.strokeStyle = SHADE; c.strokeText(st.text, 0, 0);
    if (st.sub) txtR(c, st.sub, 0, 40, 'bold 26px ' + SERIF, SHADE, 'center', 0, 6);
    c.restore();
  }
}

// ════════════════════════════ HUD del combate ════════════════════════════
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
// Sello de poder: 1 s bajo la banda del HUD, con doble registro al entrar.
function powerStamp(c, pal, northOpen) {
  const st = Pw.S.stamp; if (!st) return;
  const T = Pw.tiers[st.i], P = PALS[pal], u = st.t, dur = POWERS.stamp;
  const k = !view.reduced && u < 0.09 ? 1 + 0.12 * (1 - u / 0.09) : 1, a = u > dur - 0.25 ? clamp01(1 - (u - (dur - 0.25)) / 0.35) : 1;
  // Dejar libre la puerta norte y la cartela de racha, incluso si ambas llegan en el mismo golpe.
  const top = view.T + (northOpen ? 174 : boss.active ? 148 : 126);
  const x = W / 2, y = juice.banner
    ? (world.player.y < view.H * 0.6 ? view.H * 0.84 : top + 90)
    : (world.player.y < top + 75 ? view.H * 0.56 : top);
  c.save(); c.translate(x, y); c.rotate(-0.05); c.scale(k, k); c.globalAlpha = a;
  const draw = (dx, dy, col) => {
    c.fillStyle = P.paper; c.fillRect(-118 + dx, -27 + dy, 236, 54);
    c.strokeStyle = col; c.lineWidth = 2.2; c.strokeRect(-118 + dx, -27 + dy, 236, 54); c.lineWidth = 0.8; c.strokeRect(-113 + dx, -22 + dy, 226, 44);
    txt(c, 'POTESTAS ' + ROMAN[st.i] + ' · ' + T.at + ' CAEDES', dx, -9 + dy, 'bold 8px ' + SANS, col, 'center', 1.6);
    txt(c, T.name, dx, 13 + dy, 'bold 24px ' + SERIF, col, 'center', 0.5);
  };
  if (u < 0.12 && !view.reduced) { c.globalAlpha = a * 0.45; draw(3, -2, P.ink); c.globalAlpha = a; }
  draw(0, 0, P.dark);
  txtR(c, T.line, 0, 40, 'italic 15px ' + SERIF, P.dark);
  c.restore();
}
// Escalones ganados: siete marcas junto a VITA.
function powerPips(c, pal) {
  const n = Pw.tier(); if (!n) return;
  const P = PALS[pal], y = view.T + 18, x0 = view.L + 79;
  for (let i = 0; i < 7; i++) { const x = x0 + i * 6; c.fillStyle = P.dark; if (i < n) c.fillRect(x, y, 5, 5); else { c.fillRect(x, y, 5, 0.8); c.fillRect(x, y + 4.2, 5, 0.8); c.fillRect(x, y, 0.8, 5); c.fillRect(x + 4.2, y, 0.8, 5); } }
}
// Ira: regla al pie de la página, en tinta de botín (la INSANIA va arriba).
function rageRule(c, pal, t) {
  const r = B.S.rage, full = B.S.ready, x0 = view.L + 16, x1 = 374 - view.R, y = view.H - view.B - 9;
  if (r <= 0 && !full) return;
  c.fillStyle = '#F6F1E3'; c.globalAlpha = 0.85; c.fillRect(x0 - 3, y - 12, x1 - x0 + 6, 17); c.globalAlpha = 1;
  c.fillStyle = SHADE; c.fillRect(x0, y + 1, x1 - x0, 0.8);
  const blink = !view.reduced && full && Math.floor(t * 8) % 2;
  if (!blink) { c.fillStyle = full ? INK : SHADE; c.fillRect(x0, y, (x1 - x0) * Math.min(1, r || (full ? 1 : 0)), 3); if (full) { c.fillStyle = SHADE; c.fillRect(x0, y + 2.4, x1 - x0, 0.6); } }
  txt(c, full ? 'IRA · ' + ({ hostia: 'IVDICIVM', bomba: 'FVLMEN', matanza: 'STRAGES' })[B.nextKind()] : 'IRA', x1, y - 3, 'bold 8px ' + SANS, SHADE, 'right', 0.8);
}
// Efectos del botín activos: insignias con segundos, bajo la banda.
function lootBadges(c, pal, northOpen) {
  const S = L.S, list = [];
  if (S.x2 > 0) list.push('PVNCTA ×2 · ' + Math.ceil(S.x2));
  if (S.furia > 0) list.push('FVROR · ' + Math.ceil(S.furia));
  if (S.iman > 0) list.push('MAGNES · ' + Math.ceil(S.iman));
  if (!list.length) return;
  // Con salida norte, dejar libres la flecha y el destino.
  const y = northOpen ? view.H - view.B - 46 : view.T + (boss.active ? 112 : 90), gap = 10, f = 'bold 10px ' + SANS;
  c.font = f; const ws = list.map(s => c.measureText(s).width + 16), tot = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
  let x = W / 2 - tot / 2;
  list.forEach((s, i) => {
    c.fillStyle = '#F6F1E3'; c.fillRect(x, y - 11, ws[i], 15); c.fillStyle = INK; c.fillRect(x + 1.5, y - 9.5, ws[i] - 3, 12);
    txt(c, s, x + ws[i] / 2, y, f, '#072C20', 'center', 0.6); x += ws[i] + gap;
  });
}
export function combatHUD(c, pal, t, northOpen = false) {
  rageRule(c, pal, t);
  if (world.phase === 'red') { powerPips(c, pal); powerStamp(c, pal, northOpen); }
  if (!Pw.S.stamp || world.phase !== 'red') lootBadges(c, pal, northOpen);
}
