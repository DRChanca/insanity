// La calle como registro de la partida (DESIGN) con los sellos de ART.
// Tres lienzos persistentes por tinta (seca, fresca, restos). Todo se estampa en ambas tintas
// a la vez con las mismas transformaciones; sólo un trío es visible.
//
// Una baja, en el tiempo:
//   0 ms     la estampa se sustituye por sus piezas en su sitio anatómico (cabeza arriba, brazos a
//            los lados) y una niebla estalla en el aire: es lo que se ve durante la congelación.
//   0–240    el torso cae y se arrastra 18 px en d; las mitades se abren (longitudinal) o el tronco
//            se parte por la cintura (transversal); chorros en tres latidos; los conos crecen.
//   0–480    piezas en dos botes con estela de gotas, derrape al rebotar y charquito al aterrizar.
//   0–1200   el charco crece y se sella en cuatro pasos.
// Cada 8 bajas la sangre fresca y los restos se hunden en la capa seca, que se perfora: lo viejo
// retrocede en trama y lo reciente queda legible encima.
import { GORE, W } from './config.js';
import { library, put, butchery, PART, dry as perforate } from './art/gorelib.js';
import { PALS } from './art/cels.js';
import { oval } from './art/print.js';
import { rng, clamp, PI, TAU, canvas } from './util.js';
import { view } from './view.js';

const P = GORE;
// Valores propios del registro que DESIGN fija y config todavía no recoge (o recoge con otro tope).
const Q = {
  caps: { big: 32, frag: 48, drops: 160, grow: 24, burst: 8 },
  jetDrops: 16, pulses: [1, 0.78, 0.58], pulseGap: 0.11,
  force: { per: 35, max: 0.7, frenzy: 1.15 },            // fuerza = 1 + min(0,7, exceso/35)
  sink: [{ a: 0.16 }, { a: 0.3 }],                         // velo de tinta al hundir restos (azul, rojo)
  trail: 3, skid: 0.75, air: 0.22,
};
export const layers = [null, null];
let H = 844, gw = 0, gh = 0, grid = null, RES = 2;
const ops = [];      // {t, fn}
const flights = [];  // piezas y fragmentos en vuelo, torsos que caen, intestinos que se despliegan
const drops = [];    // gotas de chorro y estelas
const pools = [];    // charcos creciendo
const grows = [];    // sellos que crecen antes de fijarse (conos, arteriales, niebla)
const bursts = [];   // niebla en el aire durante el impacto
export const lens = [];
let now = 0, killsSinceDry = 0, ver = 0;
export const events = { onBounce: null, onLand: null, onSeal: null };

function mk(w, h, res) { const a = canvas(w * res, h * res), c = a.getContext('2d'); c.scale(res, res); return { a, c }; }

// Sangre y restos a la densidad de la pantalla (máximo 2): el punto de la trama se ve igual que en
// las figuras. Seis lienzos de 780 × 1688 ≈ 31,6 MiB.
export function initLayers(h) {
  H = h; RES = Math.min(2, Math.max(1, view.s || view.dpr || 2));
  for (let i = 0; i < 2; i++) layers[i] = { dry: mk(W, H, RES), fresh: mk(W, H, RES), rest: mk(W, H, RES) };
  ver++;
  gw = Math.ceil(W / P.grid); gh = Math.ceil(H / P.grid); grid = new Float32Array(gw * gh);
}

function wipe({ a, c }) { c.save(); c.resetTransform(); c.clearRect(0, 0, a.width, a.height); c.restore(); }
export function clearAll() {
  for (const L of layers) for (const k of ['dry', 'fresh', 'rest']) wipe(L[k]);
  grid.fill(0); ops.length = flights.length = drops.length = pools.length = grows.length = bursts.length = lens.length = 0;
  killsSinceDry = 0; now = 0; ver++; dryHold = false;
}

// Cambio de tamaño: transformar capas por fracciones del rectángulo anterior.
export function resizeLayers(h, from, to) {
  const old = layers.map(L => L && { ...L });
  initLayers(h);
  if (!old[0]) return;
  const sx = (to.x1 - to.x0) / (from.x1 - from.x0), sy = (to.y1 - to.y0) / (from.y1 - from.y0);
  for (let i = 0; i < 2; i++) for (const k of ['dry', 'fresh', 'rest']) {
    const src = old[i][k], dst = layers[i][k].c;
    dst.save(); dst.translate(to.x0, to.y0); dst.scale(sx, sy); dst.translate(-from.x0, -from.y0);
    dst.drawImage(src.a, 0, 0, W, src.a.height / (src.a.width / W)); dst.restore();
  }
  ver++;
}

// Ambas tintas, mismas transformaciones.
function both(layer, fn) { for (let i = 0; i < 2; i++) fn(layers[i][layer].c, library(PALS[i]), PALS[i]); }
function stampBlood(name, idx, x, y, r, s = 1, a = 1, sy = s) { both('fresh', (c, L) => put(c, L[name][idx], x, y, r, s, a, sy)); }
function stampPart(name, x, y, r, s, sy = s) { both('rest', (c, L) => put(c, L.part[name], x, y, r, s, 1, sy)); ver++; }
function at(t, fn) { ops.push({ t: now + t, fn }); }

export function coverage(x, y) {
  const i = Math.floor(x / P.grid), j = Math.floor(y / P.grid);
  return i < 0 || j < 0 || i >= gw || j >= gh ? 0 : grid[i + j * gw];
}
function cover(x, y, r, a) {
  const i0 = Math.max(0, Math.floor((x - r) / P.grid)), i1 = Math.min(gw - 1, Math.floor((x + r) / P.grid));
  const j0 = Math.max(0, Math.floor((y - r) / P.grid)), j1 = Math.min(gh - 1, Math.floor((y + r) / P.grid));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const cx = (i + 0.5) * P.grid, cy = (j + 0.5) * P.grid;
    if ((cx - x) ** 2 + (cy - y) ** 2 <= r * r) { const q = i + j * gw; grid[q] = 1 - (1 - grid[q]) * (1 - a); }
  }
}

// ── Charcos: radio 8→32 en 1,2 s con tres latidos, sellado en cuatro pasos ──
function addPool(x, y, rot, idx, scale, quiet, flip = 1) {
  if (pools.length >= P.caps.pools) finishPool(pools[0]);
  const pl = { x, y, rot, idx, scale, flip, t: 0, next: 0, quiet };
  pools.push(pl);
  return pl;
}
function poolScale(pl, t) {
  const u = clamp(t / P.pool.time, 0, 1), e = 1 - (1 - u) ** 3 + 0.05 * Math.sin(u * 6 * PI) * (1 - u);
  return pl.scale * (P.pool.r0 + (P.pool.r1 - P.pool.r0) * clamp(e, 0, 1)) / P.pool.r1;
}
function seal(pl, t) {
  const s = poolScale(pl, t);
  stampBlood('pool', pl.idx, pl.x, pl.y, pl.rot, s * 1.1, P.pool.halo, s * 1.1 * pl.flip);
  stampBlood('pool', pl.idx, pl.x, pl.y, pl.rot, s, P.pool.alpha, s * pl.flip);
  cover(pl.x, pl.y, 44 * s * 0.8, P.pool.alpha);
  if (events.onSeal && !pl.quiet) events.onSeal(pl.next, pl);
}
function finishPool(pl) {
  while (pl.next < 4) { seal(pl, P.pool.seals[pl.next]); pl.next++; }
  const i = pools.indexOf(pl); if (i >= 0) pools.splice(i, 1);
}

// ── Sellos que crecen: el cono se alarga en d, el arterial se desenrolla; al final se fijan ──
function grow(name, idx, x, y, r, s, sy, T, delay = 0) {
  if (grows.length >= Q.caps.grow) fixGrow(grows[0]);
  grows.push({ name, idx, x, y, r, s, sy, T, t: -delay });
}
function fixGrow(g) {
  stampBlood(g.name, g.idx, g.x, g.y, g.r, g.s, 1, g.sy);
  const i = grows.indexOf(g); if (i >= 0) grows.splice(i, 1);
}
function burst(x, y, r, s, idx) {
  if (bursts.length >= Q.caps.burst) bursts.shift();
  bursts.push({ x, y, r, s, idx, t: 0 });
}

// ── Vuelos ──
function addFlight(f) {
  if (f.kind === 'hop') {
    const cap = f.frag ? Q.caps.frag : Q.caps.big;
    let n = 0, oldest = null;
    for (const g of flights) if (!!g.frag === !!f.frag && g.kind === 'hop') { n++; if (!oldest) oldest = g; }
    if (n >= cap && oldest) landFlight(oldest, true);
  }
  f.t = -(f.delay || 0); f.flip = f.flip || 1; flights.push(f);
  return f;
}
function landFlight(f, forced) {
  if (f.kind === 'hop') {
    if (!f.bounced) bounce(f, true);
    if (!f.frag) stampBlood('pool', f.poolIdx, f.x1, f.y1, f.poolRot, f.poolS);
    if (events.onLand && f.sound != null && !forced) events.onLand(f);
  }
  stampPart(f.name, f.x1, f.y1, f.r1, f.s * f.flip, f.s);
  const i = flights.indexOf(f); if (i >= 0) flights.splice(i, 1);
}
// Rebote: goterón y, en piezas grandes, derrape hacia el destino.
function bounce(f, quiet) {
  f.bounced = true;
  const k = P.flight1Frac, bx = f.x0 + (f.x1 - f.x0) * k, by = f.y0 + (f.y1 - f.y0) * k;
  stampBlood('drops', f.dropIdx, bx, by, f.dropRot, f.frag ? 0.4 : 0.6);
  if (!f.frag) {
    const l = Math.hypot(f.x1 - bx, f.y1 - by);
    if (l > 3) stampBlood('smear', f.dropIdx, bx, by, Math.atan2(f.y1 - by, f.x1 - bx), Math.min(1.5, l / 18), Q.skid, 0.55);
  }
  if (events.onBounce && f.sound != null && !quiet) events.onBounce(f);
}
const ease3 = u => u * u * (3 - 2 * u);
function flightPose(f, t = f.t) {
  if (f.kind === 'hop') {
    const T1 = f.T1 || P.flight1; // combate: T1 propio = vuelo largo de los ataques bestiales (lluvia de restos)
    let k, h;
    if (t < T1) {
      const u = clamp(t / T1, 0, 1); k = P.flight1Frac * u; h = f.hop1 * Math.sin(PI * u);
    } else {
      const u = clamp((t - T1) / P.flight2, 0, 1); k = P.flight1Frac + (1 - P.flight1Frac) * u; h = f.hop2 * Math.sin(PI * u);
    }
    const e = clamp(t / (T1 + P.flight2), 0, 1);
    return { x: f.x0 + (f.x1 - f.x0) * k, y: f.y0 + (f.y1 - f.y0) * k, h, r: f.r0 + (f.r1 - f.r0) * e, s: f.s * (1 + h / P.hopScale) };
  }
  if (f.kind === 'slide') {
    // caída: posición con salida rápida, giro acelerado (el cuerpo se vence) hasta tumbarse en d
    const u = clamp(t / (f.T || P.slideTime), 0, 1), e = 1 - (1 - u) ** 2, g = ease3(u);
    return { x: f.x0 + (f.x1 - f.x0) * e, y: f.y0 + (f.y1 - f.y0) * e, h: f.h0 * (1 - g), r: f.r0 + (f.r1 - f.r0) * g, s: f.s };
  }
  const u = clamp(t / P.gutsTime, 0, 1); // despliegue
  return { x: f.x1, y: f.y1, h: 0, r: f.r1, s: f.s * (0.15 + 0.85 * (1 - (1 - u) ** 2)) };
}
function flightDone(f) { return f.t >= (f.kind === 'hop' ? (f.T1 || P.flight1) + P.flight2 : f.kind === 'slide' ? (f.T || P.slideTime) : P.gutsTime); }

// ── Gotas: vuelo recto de 0,22 s con caída desde la altura de la herida ──
function addDrop(d) {
  if (drops.length >= Q.caps.drops) landDrop(drops[0]);
  drops.push(d);
}
// Chorro en tres latidos: 16 gotas r1–3 en 0,30 s, ±13°, 360 × (1−0,8u) px/s por la fuerza del latido.
// El origen acompaña a la herida mientras el torso se arrastra (de x0,y0 a x1,y1).
function jet(x0, y0, x1, y1, ang, seed, scale = 1, h0 = 12, lod = 1) {
  const rnd = rng(seed), n = Math.max(4, Math.round(Q.jetDrops * lod)), np = Q.pulses.length; // lod: matanzas en masa (combate)
  for (let i = 0; i < n; i++) {
    const p = Math.floor(i * np / n), q = (i * np / n) - p, u = i / n;
    const te = p * Q.pulseGap + q * 0.05 * (0.6 + 0.8 * rnd()), str = Q.pulses[p];
    const a = ang + (rnd() * 2 - 1) * P.jetSpread, v = P.jetV * (1 - 0.8 * u) * scale * str * (0.85 + 0.3 * rnd());
    const e = 1 - (1 - clamp(te / P.slideTime, 0, 1)) ** 2;
    addDrop({ x0: x0 + (x1 - x0) * e, y0: y0 + (y1 - y0) * e, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: -te, r: (0.7 + 1.6 * rnd() ** 1.5) * (0.75 + 0.3 * str), h0: h0 * (0.7 + 0.5 * rnd()), arc: 3 + 6 * rnd() });
  }
}
function dropPos(d, t = d.t) {
  const u = clamp(t / P.jetFlight, 0, 1);
  return { x: d.x0 + d.vx * t, y: d.y0 + d.vy * t, h: d.h0 * (1 - u * u) + d.arc * Math.sin(PI * u) };
}
// Al caer: lágrima alargada en la dirección del vuelo, con núcleo oscuro y satélite.
function landDrop(d) {
  const x = d.x0 + d.vx * P.jetFlight, y = d.y0 + d.vy * P.jetFlight, a = Math.atan2(d.vy, d.vx);
  const v = Math.hypot(d.vx, d.vy), el = 1 + Math.min(1.2, v / 220), ca = Math.cos(a), sa = Math.sin(a);
  both('fresh', (c, L, p) => {
    oval(c, x, y, d.r * 0.85 * el, d.r * 0.7, p.ink, a);
    if (d.r > 1.2) oval(c, x - ca * d.r * 0.3, y - sa * d.r * 0.3, d.r * 0.4, d.r * 0.32, p.dark, a);
    if (d.r > 1.5) oval(c, x + ca * d.r * (1.4 + el), y + sa * d.r * (1.4 + el), d.r * 0.3, d.r * 0.26, p.ink);
  });
  const i = drops.indexOf(d); if (i >= 0) drops.splice(i, 1);
}

// Impacto ordinario: sello r6 y 5 gotas.
export function impact(x, y, dir, seed) {
  const rnd = rng(seed);
  stampBlood('pool', Math.floor(rnd() * 3), x, y, rnd() * TAU, P.seal / 44);
  for (let i = 0; i < P.sealDrops; i++) {
    const a = dir + (rnd() - 0.5) * 1.4, v = 120 + rnd() * 140;
    addDrop({ x0: x, y0: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: -rnd() * 0.05, r: 1 + rnd() * 1.5, h0: 10, arc: 3 });
  }
}

const clampX = v => clamp(v, 24, W - 24);
const clampY = v => clamp(v, view.play.y0 + 8, view.play.y1 - 8);

// Sitio de cada pieza en la figura de pie (px lógicos desde el centro de la estampa, lado = sx).
const HEADS = ['cabeza', 'visera', 'casco', 'moño', 'gorra'];
const LIMBS = ['brazo', 'arma', 'cartera', 'pierna', 'muslo', 'pantalón', 'zapato'];
function anat(name, sx) {
  if (HEADS.includes(name)) return [0, -22];
  if (name === 'brazo' || name === 'arma' || name === 'cartera') return [sx * 9, -13];
  if (name === 'pierna' || name === 'muslo' || name === 'pantalón') return [sx * 4, 2];
  if (name === 'zapato') return [sx * 4, 21];
  if (name === 'mochila') return [0, -9];
  if (name === 'escudo') return [sx * 9, -6];
  return [sx * 10, -14]; // paraguas, ala
}
const LEGS = ['pierna', 'muslo', 'pantalón'];
// Tronco partido por la cintura (DESIGN): corredora y repartidor; el resto, a lo largo.
const TRANSVERSAL = [2, 3];

// Una baja. o = {x, y, dir, type (fila de butchery), variant, seed, side, frenzy, remate, bullet, over}
// over = daño menos vida previa (exceso). Sin él se estima por la variante.
export function kill(o) {
  if (!butchery[o.type]) o = { ...o, type: 1 }; // fila de despiece desconocida: la del oficinista, nunca un error
  const rnd = rng(o.seed), pick = a => a[Math.floor(rnd() * a.length)], jit = (a, b) => a + (b - a) * rnd();
  const { x, y, dir, type, variant } = o, rip = variant === 'desgarro', side = o.side || 1;
  // Combate (Ampliación 2): lod 0–1 aligera las bajas de una matanza en masa (menos gotas, trozos y piezas);
  // fling alarga el recorrido de las piezas y air su vuelo (altura y tiempo): la lluvia de restos de la bomba.
  const lod = o.lod ?? 1, fling = o.fling ?? 1, air = o.air ?? 1, T1 = air > 1 ? P.flight1 * (0.55 + 0.45 * air) : undefined;
  const dx = Math.cos(dir), dy = Math.sin(dir), nx = -dy, ny = dx;
  const over = o.over != null ? o.over : rip ? 14 : 4;
  const F = (1 + Math.min(Q.force.max, Math.max(0, over) / Q.force.per)) * (o.frenzy ? Q.force.frenzy : 1);
  const cx = x + P.slide * dx, cy = y + P.slide * dy;
  const R = (type === 3 || butchery[type].pool === 'big' ? P.pool.rC : P.pool.r1) * (rip ? 1.12 : 1) * (o.remate ? P.pool.remate : 1) / 44 * jit(0.9, 1.08) * (1 + 0.2 * (F - 1));
  const kind = rip ? 3 : variant === 'frontal' ? 2 : 1, mir = () => (rnd() < 0.5 ? -1 : 1);
  const rLie = dir + PI / 2; // tumbado con la cabeza hacia d

  // ── sangre en el suelo ──
  stampBlood('smear', Math.floor(rnd() * 3), x, y, dir, 1, 1, mir() * P.furrow / 14);
  addPool(cx, cy, dir + (kind === 1 ? side * 1.2 : 0) + (rnd() - 0.5) * 0.4, kind * 3 + Math.floor(rnd() * 3), R, false, kind === 2 ? 1 : mir());
  const cs = jit(0.8, 1.15) * Math.sqrt(F);
  grow('cone', Math.floor(rnd() * 3), cx, cy, dir + (rnd() - 0.5) * 0.3, cs, cs * mir(), P.jetFlight);
  const as = jit(0.8, 1.1) * Math.sqrt(F);
  grow('arterial', Math.floor(rnd() * 3), cx, cy, dir - side * PI / 2 + (rnd() - 0.5) * 0.5, as, side * jit(0.8, 1.1), P.jetFlight + 0.12, 0.04);
  if (!o.bullet) stampBlood('castoff', Math.floor(rnd() * 3), x - 45 * dx, y - 45 * dy, dir, 0.92, 1, side);
  if (rip) {
    grow('cone', Math.floor(rnd() * 3), cx, cy, dir + P.jetExtra * 1.0, 0.7 * F, 0.7 * F * mir(), P.jetFlight, 0.03);
    grow('cone', Math.floor(rnd() * 3), cx, cy, dir - P.jetExtra * 1.0, 0.7 * F, 0.7 * F * mir(), P.jetFlight, 0.05);
    grow('arterial', Math.floor(rnd() * 3), cx, cy, dir + side * PI / 2, 0.9, -side, P.jetFlight + 0.15, 0.1);
    grow('mist', Math.floor(rnd() * 3), cx, cy, dir + PI, 0.8, 0.8 * mir(), 0.2, 0.1);
  } else grow('mist', Math.floor(rnd() * 3), cx, cy, dir + (rnd() - 0.5), 0.7, 0.7 * mir(), 0.2, 0.1);
  // niebla en el aire durante la congelación
  if (lod >= 0.5) burst(x, y - 12, dir, (rip ? 0.95 : 0.6) * Math.sqrt(F), Math.floor(rnd() * 3));
  // chorros: principal en d, segundo en −n, extras en ±d girados 35° (frenesí)
  jet(x, y - 4, cx, cy - 4, dir, o.seed + 1, Math.sqrt(F) * Math.sqrt(fling), 12, lod);
  if (!o.bullet && lod >= 0.6) jet(x, y - 4, cx, cy - 4, Math.atan2(-ny, -nx), o.seed + 2, 0.9, 12, lod);
  if (o.frenzy && lod >= 0.8) { jet(x, y - 4, cx, cy - 4, dir + P.jetExtra, o.seed + 3); jet(x, y - 4, cx, cy - 4, dir - P.jetExtra, o.seed + 4); }

  // ── piezas que salen despedidas (tabla de DESIGN; en frenesí toda extremidad que siguiera unida) ──
  const B = butchery[type];
  const list = [...B[variant]];
  let legsLeft = B.torso.filter(n => LEGS.includes(n)).length;
  const armLeft = !rip && !list.some(n => n === 'brazo' || n === 'cartera' || n === 'arma');
  if (o.frenzy) {
    if (!list.includes('brazo') && !list.includes('arma') && !list.includes('cartera')) list.push(B.acc === 'cartera' ? 'cartera' : 'brazo');
    list.push('brazo');
    const flying = list.filter(n => LEGS.includes(n)).length;
    for (let i = flying; i < Math.max(2, legsLeft); i++) list.push('pierna');
  }
  if (lod < 0.5 && list.length > 2) list.length = 2;
  legsLeft = Math.max(0, legsLeft - list.filter(n => LEGS.includes(n)).length);
  list.forEach((n, i) => {
    const sg = (i % 2 ? -1 : 1) * side, f = F * jit(0.85, 1.2);
    const along = (P.piecesBase + P.piecesStep * i) * f * fling, across = (P.sideBase + P.sideStep * i) * f * jit(0.8, 1.2) * Math.sqrt(fling);
    const px = clampX(x + dx * along + nx * sg * across), py = clampY(y + dy * along + ny * sg * across);
    const sx = Math.sign(nx * sg) || sg, [ax, ay] = B.at && B.at[n] ? [sx * B.at[n][0], B.at[n][1]] : anat(n, sx); // B.at: sitio de las piezas propias de una sala
    const flip = LIMBS.includes(n) && sx < 0 ? -1 : 1, spin = sg * (P.rotBase + P.rotStep * i) * PI / 180 * jit(0.85, 1.15);
    const fl = addFlight({ kind: 'hop', name: n, x0: x + ax + dx * 3, y0: y + ay + dy * 3, x1: px, y1: py, r0: 0, r1: spin, s: PART * 1.08 * jit(0.95, 1.05), flip,
      hop1: P.hop1 * f * jit(0.85, 1.15) * air, hop2: P.hop2 * jit(0.7, 1.3), T1,
      dropIdx: Math.floor(rnd() * 3), dropRot: rnd() * TAU, poolIdx: Math.floor(rnd() * 3), poolRot: rnd() * TAU, poolS: 0.2 + rnd() * 0.08,
      sound: i < 3 ? i : null, part: n });
    if (lod >= 0.75) trail(fl, rnd);
  });

  // ── torso residual: cae de pie a tumbado en d mientras se arrastra 18 px ──
  const slide = (name, ax, ay, x1, y1, r1, extra = {}) => addFlight({ kind: 'slide', name, x0: x + ax, y0: y + ay, x1, y1, r0: 0, r1, s: PART, h0: 0, ...extra });
  const cut = rip ? ((B.cut ? B.cut === 'trans' : TRANSVERSAL.includes(type)) ? 'trans' : 'long') : null; // B.cut: fila de sala
  const open = cut === 'long' ? P.halves : 0, up = cut === 'trans' ? P.halves : 0, down = cut === 'trans' ? 6 : 0;
  const hipX = cx - 8 * dx - down * dx, hipY = cy - 8 * dy - down * dy;
  const legR = rLie + PI; // pierna: el eje local +y apunta a −d
  let legI = 0;
  for (const n of B.torso) {
    if (LEGS.includes(n)) {
      if (legI >= legsLeft) continue;
      const s = legI++ ? 1 : -1, splay = s * jit(0.15, 0.4);
      slide(n, s * 4, 2, hipX + s * 4 * nx, hipY + s * 4 * ny, legR + splay, { flip: s, T: P.slideTime * 1.1 });
    }
  }
  if (B.torso[0] === 'costillar') {
    slide('costillar', 0, -8, cx + up * dx, cy + up * dy, rLie + (rnd() - 0.5) * 0.3);
    if (rip) slide('columna', 0, -4, cx - 6 * dx + 6 * nx, cy - 6 * dy + 6 * ny, rLie + 0.8 + rnd() * 0.6, { T: P.slideTime * 1.3 });
  } else {
    const ox = (4 + open) * nx, oy = (4 + open) * ny, bx = cx + (2 + up) * dx, by = cy + (2 + up) * dy, wob = rip ? 0.45 : 0.06;
    slide('izquierda', -4, -8, bx - ox, by - oy, rLie - wob - rnd() * 0.15);
    slide('derecha', 4, -8, bx + ox, by + oy, rLie + wob + rnd() * 0.15);
    if (cut === 'long') slide('columna', 0, -6, cx + 2 * dx, cy + 2 * dy, rLie + (rnd() - 0.5) * 0.2, { T: P.slideTime * 1.2 });
  }
  if (armLeft) {
    const s = -side, st = B.acc === 'cartera' && !list.includes('cartera') ? 'cartera' : 'brazo';
    slide(st, s * 9, -13, cx + 2 * dx + s * 12 * nx, cy + 2 * dy + s * 12 * ny, rLie + PI + s * jit(0.5, 1.1), { flip: s, T: P.slideTime * 1.15 });
  }
  // vísceras: el intestino une las mitades y se despliega en 0,28 s
  if (rip) {
    const gx = cx + (up ? 4 * dx : 0), gy = cy + (up ? 4 * dy : 0);
    addFlight({ kind: 'unfold', name: cut === 'trans' ? 'tripa' : pick(['vísceras', 'lazo', 'tripa']), x1: gx, y1: gy, r1: cut === 'trans' ? dir + (rnd() - 0.5) * 0.4 : rLie + (rnd() - 0.5), s: 0.31, delay: 0.12 });
    const organs = lod < 0.5 ? 0 : (rnd() < 0.6 ? 1 : 0) + (F > 1.3 ? 1 : 0);
    for (let i = 0; i < organs; i++) {
      const a = dir + (rnd() - 0.5) * 2.4, l = 10 + rnd() * 18 * F;
      addFlight({ kind: 'unfold', name: pick(['corazón', 'hígado']), x1: cx + Math.cos(a) * l, y1: cy + Math.sin(a) * l, r1: rnd() * TAU, s: PART * jit(0.85, 1), delay: 0.16 + 0.05 * i });
    }
  }

  // ── fragmentos carnosos en abanico de 180° centrado en d ──
  const nf = Math.round(((rip ? 9 : P.fragments) + (F - 1) * 4) * (o.frenzy ? 2 : 1) * lod);
  for (let i = 0; i < nf; i++) {
    const a = dir + (rnd() - 0.5) * PI, l = (P.fragMin + rnd() * (P.fragMax - P.fragMin)) * F * fling;
    const organ = rip && i % 4 === 3, n = organ ? pick(['mano', 'corazón', 'hígado', 'mano']) : pick(['carne0', 'carne1', 'carne2']);
    const s0 = PART * (organ ? 0.9 : jit(0.6, 0.95));
    const r0 = rnd() * TAU;
    addFlight({ kind: 'hop', frag: true, name: n, x0: x + (rnd() - 0.5) * 8, y0: y - 6 + (rnd() - 0.5) * 10, x1: clampX(cx + l * Math.cos(a)), y1: clampY(cy + l * Math.sin(a)),
      r0, r1: r0 + (rnd() - 0.5) * 6 * F, s: s0, flip: mir(), hop1: P.hop1 * jit(0.6, 1.4) * air, hop2: P.hop2 * jit(0.5, 1.2), T1: T1 && T1 * jit(0.8, 1.25), dropIdx: Math.floor(rnd() * 3), dropRot: rnd() * TAU, sound: null });
  }
  // Secado: cada 8 bajas la capa fresca y los restos se hunden en la seca, perforada (no a mitad de una matanza).
  if (++killsSinceDry >= P.dryEvery && !dryHold) { killsSinceDry = 0; dryNow(); }
  return [];
}
export function massLOD(i, [full, medium]) { return i < full ? 1 : i < medium ? 0.6 : 0.35; }

// Combate (Ampliación 2): una matanza en masa (ataque bestial) no seca la sangre a mitad. Al empezar se hunde de
// una vez lo anterior (la carnicería se lee entera encima) y al acabar la tanda cuenta como una sola baja.
let dryHold = false;
export function holdDry(on) {
  if (!!on === dryHold) return;
  dryHold = !!on;
  if (dryHold) { if (killsSinceDry > 0) { killsSinceDry = 0; dryNow(); } } else killsSinceDry = 1;
}
// Cráter de la bomba: estallido grande y conos radiales, fijados al instante en la sangre fresca.
export function crater(x, y, seed) {
  const rnd = rng(seed);
  stampBlood('pool', 9 + Math.floor(rnd() * 3), x, y, rnd() * TAU, 1.9, 0.9, 1.9);
  for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + rnd() * 0.4, s = 1.2 + rnd() * 0.6; stampBlood('cone', Math.floor(rnd() * 3), x + Math.cos(a) * 16, y + Math.sin(a) * 16, a, s, 1, s * (rnd() < 0.5 ? -1 : 1)); }
  cover(x, y, 64, 0.9);
}
// Estela: gotas que salen de la herida a lo largo del primer vuelo de una pieza grande.
function trail(f, rnd) {
  for (let j = 0; j < Q.trail; j++) {
    const tj = 0.04 + 0.09 * j + 0.03 * rnd(), q = flightPose(f, tj), dx = f.x1 - f.x0, dy = f.y1 - f.y0, l = Math.hypot(dx, dy) || 1;
    const v = 40 + 60 * rnd();
    addDrop({ x0: q.x, y0: q.y, vx: dx / l * v + (rnd() - 0.5) * 30, vy: dy / l * v + (rnd() - 0.5) * 30, t: -tj, r: 0.8 + 1.2 * rnd(), h0: q.h, arc: 1 });
  }
}

// Secado: lo fresco se vuelca en la capa seca; los restos se velan con su tinta y bajan también, y la
// seca se perfora con la trama de ART. Lo reciente queda legible encima de lo viejo.
export function dryNow() {
  for (let i = 0; i < 2; i++) {
    const L = layers[i], d = L.dry, f = L.fresh, r = L.rest, p = PALS[i];
    r.c.save(); r.c.resetTransform(); r.c.globalCompositeOperation = 'source-atop'; r.c.globalAlpha = Q.sink[i].a;
    r.c.fillStyle = p.ink; r.c.fillRect(0, 0, r.a.width, r.a.height); r.c.restore();
    d.c.save(); d.c.resetTransform(); d.c.drawImage(f.a, 0, 0, d.a.width, d.a.height); d.c.drawImage(r.a, 0, 0, d.a.width, d.a.height); d.c.restore();
    perforate(d.c, d.a.width, d.a.height);
    wipe(f); wipe(r);
  }
  ver++;
}

// Charco del protagonista al caer.
export function bleed(x, y) { addPool(x, y, 0.4, 0, 0.8, true); }

// ── Pisadas: cada 14 px de marcha, suela alterna a ±4 del eje ──
export function tread(e, dist) {
  if (coverage(e.x, e.y) >= P.soakCover) e.charges = P.charges;
  if (!e.charges) { e.soleAcc = 0; return; }
  e.soleAcc = (e.soleAcc || 0) + dist;
  if (e.soleAcc < P.soleStep) return;
  e.soleAcc -= P.soleStep;
  e.soleSide = e.soleSide ? 0 : 1;
  const a = Math.atan2(e.hy, e.hx), o = (e.soleSide ? P.soleSide : -P.soleSide);
  const sx = e.x - Math.sin(a) * o, sy = e.y + Math.cos(a) * o, alpha = P.soleAlpha * e.charges + P.soleBase;
  both('fresh', (c, L) => put(c, L.sole[e.soleSide], sx, sy, a + PI / 2, 1, alpha));
  e.charges--;
}
// Retroceso sobre sangre: raya de ancho 8.
export function slip(x, y, dir) {
  if (coverage(x, y) < P.soakCover) return false;
  both('fresh', (c, L) => put(c, L.smear[0], x, y, dir, 0.9, 0.8, P.slipWidth / 14));
  return true;
}

// Manchas de lente: 5 en la franja exterior de 42 px.
export function lensBurst(seed) {
  const rnd = rng(seed), b = P.lens.band;
  for (let i = 0; i < P.lens.n; i++) {
    if (lens.length >= P.caps.lens) lens.shift();
    const edge = Math.floor(rnd() * 4), u = rnd(), d = rnd() * b;
    const x = edge === 0 ? d : edge === 1 ? W - d : u * W, y = edge === 2 ? view.T + 68 + d : edge === 3 ? view.H - d : view.T + 68 + u * (view.H - view.T - 68);
    lens.push({ x, y, r: P.lens.rMin + rnd() * (P.lens.rMax - P.lens.rMin), rot: rnd() * TAU, idx: Math.floor(rnd() * 3), t: 0 });
  }
}

export function update(dt) {
  now += dt;
  for (let i = 0; i < ops.length; i++) if (ops[i].t <= now) { const o = ops[i]; ops.splice(i--, 1); o.fn(); }
  for (let i = pools.length - 1; i >= 0; i--) {
    const pl = pools[i]; pl.t += dt;
    while (pl.next < 4 && pl.t >= P.pool.seals[pl.next]) { seal(pl, P.pool.seals[pl.next]); pl.next++; }
    if (pl.next >= 4) pools.splice(i, 1);
  }
  for (let i = grows.length - 1; i >= 0; i--) { const g = grows[i]; g.t += dt; if (g.t >= g.T) fixGrow(g); }
  for (let i = bursts.length - 1; i >= 0; i--) { const b = bursts[i]; b.t += dt; if (b.t >= Q.air) bursts.splice(i, 1); }
  for (let i = flights.length - 1; i >= 0; i--) {
    const f = flights[i]; f.t += dt;
    if (f.kind === 'hop' && !f.bounced && f.t >= (f.T1 || P.flight1)) bounce(f);
    if (flightDone(f)) landFlight(f);
  }
  for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t += dt; if (d.t >= P.jetFlight) landDrop(d); }
}
export function updateLens(dt) {
  for (let i = lens.length - 1; i >= 0; i--) { lens[i].t += dt; if (lens[i].t > P.lens.hold + P.lens.fade) lens.splice(i, 1); }
}

// Resolver vuelos pendientes hasta reposo y completar charcos.
export function finishAll() {
  while (ops.length) ops.shift().fn();
  while (grows.length) fixGrow(grows[0]);
  bursts.length = 0;
  while (flights.length) landFlight(flights[0], true);
  while (drops.length) landDrop(drops[0]);
  while (pools.length) finishPool(pools[0]);
}
export const busy = () => flights.length + drops.length + pools.length + ops.length + grows.length;
export const clearLens = () => { lens.length = 0; };

// ── Dibujo ──
// ── Velo azul de los restos (ART, regla 1) ──
// En rojo los restos llevan velo rosado; en azul recuperan el papel, y durante la huida ese papel compite
// con los vivos. Mientras dura la partida azul se imprimen con un velo azul multiplicado (copia de las capas
// seca y de restos, recortada a su propia silueta) y el papel vuelve entero sólo en la revelación.
// Las copias se rehacen únicamente cuando cambian las capas (aterrizaje de piezas, secado, borrado).
export const BLUE_VEIL = '#A9B5EA';
const veiled = { dry: null, rest: null, ver: -1 };
function veilOf(dst, src) {
  if (!dst || dst.width !== src.width || dst.height !== src.height) dst = canvas(src.width, src.height);
  const c = dst.getContext('2d');
  c.globalCompositeOperation = 'copy'; c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'multiply'; c.fillStyle = BLUE_VEIL; c.fillRect(0, 0, dst.width, dst.height);
  c.globalCompositeOperation = 'destination-in'; c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'source-over';
  return dst;
}
function layer(ctx, plain, veil, k) {
  if (k < 1) ctx.drawImage(plain, 0, 0, W, H);
  if (k > 0) { const a = ctx.globalAlpha; ctx.globalAlpha = a * k; ctx.drawImage(veil, 0, 0, W, H); ctx.globalAlpha = a; }
}
// veil: 0 sin velo … 1 velo pleno (sólo azul).
export function drawGround(ctx, pal, veil = 0) {
  const L = layers[pal], lib = library(PALS[pal]), k = pal === 0 ? clamp(veil, 0, 1) : 0;
  if (k > 0 && veiled.ver !== ver) { veiled.dry = veilOf(veiled.dry, L.dry.a); veiled.rest = veilOf(veiled.rest, L.rest.a); veiled.ver = ver; }
  layer(ctx, L.dry.a, veiled.dry, k);
  ctx.drawImage(L.fresh.a, 0, 0, W, H);
  for (const pl of pools) { const s = poolScale(pl, pl.t); put(ctx, lib.pool[pl.idx], pl.x, pl.y, pl.rot, s, P.pool.alpha, s * pl.flip); }
  for (const g of grows) {
    if (g.t < 0) continue;
    const u = clamp(g.t / g.T, 0, 1), e = 1 - (1 - u) ** 2;
    put(ctx, lib[g.name][g.idx], g.x, g.y, g.r, g.s * (0.25 + 0.75 * e), 0.6 + 0.4 * u, g.sy * (0.55 + 0.45 * e));
  }
  layer(ctx, L.rest.a, veiled.rest, k);
}
export function drawFlights(ctx, pal) {
  const lib = library(PALS[pal]), p = PALS[pal];
  for (const f of flights) {
    if (f.t < 0 && f.kind === 'unfold') continue;
    const q = flightPose(f);
    if (q.h > 0.5) { ctx.globalAlpha = 0.2; oval(ctx, q.x, q.y, 6 * q.s / PART, 2.4 * q.s / PART, p.dark); ctx.globalAlpha = 1; }
    put(ctx, lib.part[f.name], q.x, q.y - q.h, q.r, q.s * f.flip, 1, q.s);
  }
  for (const d of drops) {
    if (d.t < 0) continue;
    const q = dropPos(d), v = Math.hypot(d.vx, d.vy);
    oval(ctx, q.x, q.y - q.h, d.r * (0.9 + Math.min(1.6, v / 200)), d.r * 0.6, p.ink, Math.atan2(d.vy, d.vx));
  }
  // niebla en el aire: estalla en d y se desvanece en 0,22 s
  for (const b of bursts) {
    const u = clamp(b.t / Q.air, 0, 1);
    put(ctx, lib.mist[b.idx], b.x, b.y - 4 * u, b.r, b.s * (0.7 + 0.6 * u), 0.9 * (1 - u * u), b.s * (0.9 + 0.5 * u));
  }
}
export function drawLens(ctx, pal) {
  const lib = library(PALS[pal]);
  for (const l of lens) {
    const a = P.lens.alpha * (l.t < P.lens.hold ? 1 : 1 - (l.t - P.lens.hold) / P.lens.fade);
    put(ctx, lib.pool[l.idx], l.x, l.y, l.rot, l.r / 44, Math.max(0, a));
  }
}
