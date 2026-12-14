// Horda (DESIGN «Ampliación 2 · Horda»): índice espacial, separación, director de altas con tabla de sala
// intercambiable y grupos con forma (manifestación, estampida, corro).
//
// Coste: con 60 civiles + 12 policías la separación por pares (n²/2 = 2 600 pares por paso, hasta 4 pasos
// por cuadro) y las balas contra todos los cuerpos eran lo que crecía con la horda. Una rejilla uniforme
// de HORDE.cell px, rehecha una vez por paso (O(n)), deja la separación, el golpe, las balas, el aura y la
// lanza en vecinos de 3 × 3 celdas.
//
// API para salas (rooms.js) — ver docs/HOOKS.md «Combate → salas»:
//   setSpawnTable(t)   cambia la tabla de altas (formato en STREET) y reinicia el calendario de grupos.
//   spawnTable()       tabla vigente.            spawnGroup(form)   fuerza un grupo ('marcha'|'estampida'|'corro').
//   reset()            partida nueva (lo llama combat.reset).
import { HORDE, CIVIL, SPAWN, FLIGHT, WALK, W, ECSTASY } from './config.js';
import { world } from './world.js';
import { view, confine, inField } from './view.js';
import * as E from './entities.js';
import { S as ecstasy } from './ecstasy.js';
import { sfx } from './sfxgate.js';
import { clamp, angDiff, TAU } from './util.js';

// ════════════════════════════ Índice espacial ════════════════════════════
// Celdas de HORDE.cell px (≥ dos radios máximos: un par que se toca está en celdas vecinas), con 40 px de
// margen alrededor del lienzo. Listas enlazadas en arrays tipados: nada se reserva por paso.
const OFF = 40;
const grid = { cols: 0, rows: 0, head: new Int32Array(0), next: new Int32Array(256), list: [] };
const cellX = x => { const i = Math.floor((x + OFF) / HORDE.cell); return i < 0 ? 0 : i >= grid.cols ? grid.cols - 1 : i; };
const cellY = y => { const j = Math.floor((y + OFF) / HORDE.cell); return j < 0 ? 0 : j >= grid.rows ? grid.rows - 1 : j; };
export function rebuild() {
  const c = HORDE.cell, cols = Math.ceil((W + 2 * OFF) / c), rows = Math.ceil((view.H + 2 * OFF) / c);
  if (grid.head.length < cols * rows) grid.head = new Int32Array(cols * rows);
  grid.cols = cols; grid.rows = rows; grid.head.fill(-1, 0, cols * rows);
  const L = grid.list; L.length = 0;
  for (const e of world.ents) {
    if (!e.alive || e.kind === 'walker') continue;
    const i = L.length; L.push(e); e._gi = i;
    if (grid.next.length <= i) { const n = new Int32Array(grid.next.length * 2); n.set(grid.next); grid.next = n; }
    const q = cellX(e.x) + cellY(e.y) * cols; grid.next[i] = grid.head[q]; grid.head[q] = i;
  }
}
// Candidatos (vivos, sin filtrar distancia) cuyo centro está en las celdas que cubre el círculo (x, y, r).
// `out` se reutiliza: quien anide consultas pasa su propio array.
const shared = [];
export function gather(x, y, r, out = shared) {
  out.length = 0;
  if (!grid.cols) return out;
  const x0 = cellX(x - r), x1 = cellX(x + r), y0 = cellY(y - r), y1 = cellY(y + r), h = grid.head, nx = grid.next, L = grid.list, C = grid.cols;
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (let k = h[i + j * C]; k >= 0; k = nx[k]) { const e = L[k]; if (e.alive) out.push(e); }
  return out;
}
// Primer cuerpo vivo (en orden de alta, como el recorrido original) que toca el círculo (x, y, r).
const hitTmp = [];
export function hitAt(x, y, r, owner) {
  let best = null, bi = Infinity;
  for (const e of gather(x, y, r + 24, hitTmp)) {
    if (e === owner || e.entering > 0 || e._gi >= bi) continue;
    const dx = e.x - x, dy = e.y - y, m = e.r + r;
    if (dx * dx + dy * dy <= m * m) { best = e; bi = e._gi; }
  }
  return best;
}

// Separación entre enemigos: una vez por paso, mitad del solapamiento cada uno, orden de alta (DESIGN «Combate»).
// Igual que la original pero sólo entre vecinos de la rejilla. Rehace el índice con las posiciones del paso.
export function separate(flight = false) {
  rebuild();
  const L = grid.list, nx = grid.next, h = grid.head, C = grid.cols, R = grid.rows;
  for (let i = 0; i < L.length; i++) {
    const e = L[i]; if (e.entering > 0) continue;
    const gx = cellX(e.x), gy = cellY(e.y);
    for (let j = gy > 0 ? gy - 1 : 0, j1 = gy < R - 1 ? gy + 1 : gy; j <= j1; j++)
      for (let q = gx > 0 ? gx - 1 : 0, q1 = gx < C - 1 ? gx + 1 : gx; q <= q1; q++)
        for (let k = h[q + j * C]; k >= 0; k = nx[k]) {
          if (k <= i) continue;
          const o = L[k]; if (o.entering > 0 || !o.alive) continue;
          let dx = o.x - e.x, dy = o.y - e.y; const m = e.r + o.r, d2 = dx * dx + dy * dy;
          if (d2 >= m * m) continue;
          const d = Math.sqrt(d2);
          if (d < 1e-6) { dx = 1; dy = 0; } else { dx /= d; dy /= d; }
          const hh = (m - d) / 2;
          e.x -= dx * hh; e.y -= dy * hh; o.x += dx * hh; o.y += dy * hh;
          if (!flight || e.kind === 'cop') confine(e);
          if (!flight || o.kind === 'cop') confine(o);
        }
  }
}

// ════════════════════════════ Tabla de altas ════════════════════════════
// Formato (todo opcional salvo mix):
//   id      nombre de la sala.
//   mix     [[segundo del reloj rojo, {tipo: peso}], …] por tramos, como SPAWN.brackets.
//   defs    {tipo: {k, r, v, hp, dmg, pts, ai, gore}}: figura (k), disco, px/s, vida, daño, puntos; ai = conducta
//           de la calle que hereda ('A' persigue, 'B' carrera, 'C' lento, 'D' desvío); gore = fila de despiece
//           (gorelib.butchery). Sin defs[tipo] se usa CIVIL[tipo].
//   cap     topes de civiles vivos por nivel de busca 0–5 (por defecto HORDE.cap).
//   forms   pesos de grupos por tramo como HORDE.forms ([] = sólo goteo).
//   edges   bordes por los que entran ('NSWE' por defecto); points: [[fx, fy], …] puntos de entrada fijos en
//           fracciones del campo (puertas), que sustituyen al perímetro para el goteo.
export const STREET = {
  id: 'calle',
  mix: SPAWN.brackets.map(([t, w]) => [t, { A: w[0], B: w[1], C: w[2], D: w[3] }]),
};
const D = { next: SPAWN.first, groupNext: HORDE.group.first, avalancheT: 0, avalancheEdge: 0, gid: 1, table: STREET, force: 0, circle: 0, queue: [], groups: new Map() };
export function setCircle(n) { D.circle = clamp((n | 0), 0, 9); }
export function setSpawnTable(t) {
  D.table = t && t.mix ? t : STREET;
  clearGroups();
  D.groupNext = world.t + HORDE.group.first;
  D.next = world.t + SPAWN.first;
  D.avalancheT = 0; D.avalancheEdge = 0;
}
export const spawnTable = () => D.table;
export function reset() {
  clearGroups();
  D.next = SPAWN.first; D.groupNext = HORDE.group.first; D.avalancheT = 0; D.avalancheEdge = 0; D.gid = 1; D.force = 0; D.circle = 0;
  D.table = STREET;
  grid.list.length = 0; grid.cols = grid.rows = 0;
}
export function clearGroups() {
  D.queue.length = 0;
  for (const g of D.groups.values()) breakGroup(g);
  D.groups.clear();
}
export function resize(pt) {
  for (const g of D.groups.values()) { pt(g, 'x', 'y'); pt(g, 'tx', 'ty'); }
}
// Depuración y relojes: sincronizar con un salto del reloj rojo.
export function syncTime() { D.next = world.t; D.groupNext = world.t + 1; }

const rnd = () => E.random();
const span = (a, b) => a + (b - a) * rnd();
function mixAt(T, t) { let m = T.mix[0][1]; for (const [from, w] of T.mix) if (t >= from) m = w; return m; }
function pickType(T, t, bias) {
  const m = mixAt(T, t); let sum = 0;
  for (const k in m) sum += m[k] * ((bias && bias[k]) || 1);
  let r = rnd() * sum;
  for (const k in m) { r -= m[k] * ((bias && bias[k]) || 1); if (r < 0) return k; }
  return Object.keys(m)[0];
}
function defOf(T, type) {
  const d = (T.defs && T.defs[type]) || CIVIL[type] || CIVIL.A;
  return { ...d, type: d.ai || (CIVIL[type] ? type : 'A') };
}
// Tope de civiles vivos: el de la tabla para el nivel de busca, escalado por círculo (0..9).
export function cap(flight = world.phase !== 'red') {
  if (D.force) return D.force;
  const isBossArena = D.circle === 9 || D.table.id === 'cocito';
  if (isBossArena) {
    if (!flight && world.phase === 'red' && (ecstasy.active || ecstasy.charge >= ecstasy.avalancheAt)) return 22;
    return 14;
  }
  const base = (D.table.cap || HORDE.cap)[Math.min(5, world.level)];
  const c = Math.min(78, base + D.circle * 3);
  if (!flight && world.phase === 'red' && (ecstasy.active || ecstasy.charge >= ecstasy.avalancheAt)) {
    return Math.min(96, c + ECSTASY.capBonus);
  }
  return Math.min(c, Math.floor(HORDE.ramp.from + D.circle * 2 + HORDE.ramp.per * world.t));
}
export function civilCount() { let n = 0; for (const e of world.ents) if (e.alive && e.kind === 'civil') n++; return n; }
const queued = () => { let n = 0; for (const q of D.queue) n += q.n; return n; };

function make(T, type, x, y) {
  const def = defOf(T, type), e = E.make('civil', def, x, y);
  e.ctype = type; e.rk = def.rk || type; // rk: tipo de la sala (rooms.js)
  if (world.player) E.face(e, world.player.x - x, world.player.y - y, 0, true);
  return e;
}
export function spawnMinion(x, y, type = null) {
  const T = D.table;
  const chosen = type || pickType(T, world.t);
  const e = make(T, chosen, x, y);
  confine(e);
  e.entering = SPAWN.entry * 0.7;
  sfx('alta_' + e.type, { x: e.x, y: e.y, type: e.type });
  return e;
}
const EDGE_IN = { N: [0, 1], S: [0, -1], W: [1, 0], E: [-1, 0] };
function edgeAt(ed, u) {
  const f = view.field;
  if (ed === 'N') return { x: f.x0 + u * (f.x1 - f.x0), y: f.y0 };
  if (ed === 'S') return { x: f.x0 + u * (f.x1 - f.x0), y: f.y1 };
  if (ed === 'W') return { x: f.x0, y: f.y0 + u * (f.y1 - f.y0) };
  return { x: f.x1, y: f.y0 + u * (f.y1 - f.y0) };
}
function farEdge(edges) {
  const p = world.player; let best = edges[0], bd = -1;
  for (const ed of edges) { const m = edgeAt(ed, 0.5), d = Math.hypot(m.x - p.x, m.y - p.y) + rnd() * 60; if (d > bd) { bd = d; best = ed; } }
  return best;
}
// Punto de alta del goteo: puntos fijos de la tabla o perímetro de los bordes permitidos, a ≥ SPAWN.minDist.
function spawnPoint(T) {
  const p = world.player, f = view.field;
  if (T.points && T.points.length) {
    const pts = T.points.map(([fx, fy]) => ({ x: f.x0 + fx * (f.x1 - f.x0), y: f.y0 + fy * (f.y1 - f.y0) }));
    const far = pts.filter(q => Math.hypot(q.x - p.x, q.y - p.y) >= SPAWN.minDist);
    const list = far.length ? far : pts; return list[Math.floor(rnd() * list.length)];
  }
  const edges = T.edges || 'NSWE';
  if (edges === 'NSWE') return E.spawnPoint();
  for (let i = 0; i < SPAWN.tries; i++) { const q = edgeAt(edges[Math.floor(rnd() * edges.length)], rnd()); if (Math.hypot(q.x - p.x, q.y - p.y) >= SPAWN.minDist) return q; }
  return edgeAt(farEdge(edges), rnd());
}
function spawnOne(T, flight) {
  const pt = spawnPoint(T), e = make(T, pickType(T, world.t), pt.x, pt.y);
  if (flight) { e.st = 'cross'; e.sx = e.x; e.sy = e.y; e.tx = 2 * view.C.x - e.x; e.ty = 2 * view.C.y - e.y; }
  else sfx('alta_' + e.type, { x: e.x, y: e.y, type: e.type });
  return e;
}
function avalanchePoint(T) {
  const p = world.player, f = view.field;
  if (T.points && T.points.length) {
    const pts = T.points.map(([fx, fy]) => ({ x: f.x0 + fx * (f.x1 - f.x0), y: f.y0 + fy * (f.y1 - f.y0) }));
    const far = pts.filter(q => Math.hypot(q.x - p.x, q.y - p.y) >= 90);
    const list = far.length ? far : pts;
    return list[(D.avalancheEdge++) % list.length];
  }
  const edges = T.edges || 'NSWE';
  const ed = edges[(D.avalancheEdge++) % edges.length];
  let best = null, bd = -1;
  for (let i = 0; i < 4; i++) {
    const q = edgeAt(ed, span(0.08, 0.92)), d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d >= 90) return q;
    if (d > bd) { bd = d; best = q; }
  }
  return best;
}
function spawnAvalanche(T, count, entering) {
  for (let i = 0; i < count; i++) {
    const pt = avalanchePoint(T), e = make(T, pickType(T, world.t), pt.x, pt.y);
    e.entering = entering;
    e.rush = true;
    if (i === 0) sfx('alta_' + e.type, { x: e.x, y: e.y, type: e.type });
  }
}

// ════════════════════════════ Director ════════════════════════════
// Goteo de una alta cada max(min, base − slope·t) s y, desde HORDE.group.first, un grupo con forma cada
// max(min, base − slope·t) s. Nada se debe: lo que no cabe bajo el tope se descarta.
export function directorStep(dt, flight) {
  const t = world.t, T = D.table, limit = cap(flight);
  for (let i = 0; i < D.queue.length; i++) {
    const q = D.queue[i]; if (t < q.t) continue;
    D.queue.splice(i--, 1);
    const available = Math.min(q.n, limit - civilCount());
    if (available > 0) q.fn(available);
  }
  const isBossArena = D.circle === 9 || T.id === 'cocito';
  const pace = isBossArena ? 1.35 : 1 / (1 + D.circle * 0.05);
  if (t >= D.next) {
    if (civilCount() + queued() < limit) spawnOne(T, flight);
    const k = HORDE.trickle; D.next = t + Math.max(k.min, (k.base - k.slope * t) * pace);
  }
  if (t >= D.groupNext) {
    const g = HORDE.group; D.groupNext = t + Math.max(g.min, (g.base - g.slope * t) * pace);
    const room = limit - civilCount() - queued(), n = Math.min(room, Math.floor(HORDE.size.base + D.circle * 0.5 + HORDE.size.per * t), HORDE.size.max);
    const form = pickForm(T, t, flight);
    if (!isBossArena && form && n >= 4) spawnGroup(form, { n, flight });
  }
  if (!flight && world.phase === 'red') {
    const activeRush = ecstasy.active && ecstasy.t < ECSTASY.time - 0.75;
    const preRush = !ecstasy.active && ecstasy.charge >= ecstasy.avalancheAt;
    if (activeRush || preRush) {
      const rate = activeRush ? ECSTASY.activeRate : ECSTASY.preRate;
      const entering = activeRush ? 0.12 : 0.16;
      D.avalancheT = Math.min(D.avalancheT, rate) - dt;
      if (D.avalancheT <= 0) {
        D.avalancheT = rate;
        const room = limit - civilCount() - queued();
        if (room > 0) spawnAvalanche(T, Math.min(room, rnd() < 0.5 ? 2 : 3), entering);
      }
    } else {
      D.avalancheT = 0;
    }
  } else {
    D.avalancheT = 0;
  }
  groupsStep(dt, flight);
}
function pickForm(T, t, flight) {
  const rows = T.forms || HORDE.forms; if (!rows.length) return null;
  let w = rows[0][1]; for (const [from, ws] of rows) if (t >= from) w = ws;
  let sum = 0; for (const k in w) if (!(flight && k === 'corro')) sum += w[k];
  let r = rnd() * sum;
  for (const k in w) { if (flight && k === 'corro') continue; r -= w[k]; if (r < 0) return k; }
  return null;
}

// ════════════════════════════ Grupos con forma ════════════════════════════
export function spawnGroup(form, o = {}) {
  const flight = o.flight ?? world.phase === 'flight', T = D.table;
  const n = Math.max(1, o.n ?? Math.min(HORDE.size.max, Math.floor(HORDE.size.base + HORDE.size.per * world.t)));
  if (form === 'corro' && !flight) return ring(T, n);
  if (form === 'estampida') return stampede(T, n, flight);
  return march(T, n, flight);
}

// Manifestación: entra fila a fila por el borde más lejano, en carriles, y avanza hacia el jugador girando
// despacio, como una sola masa; se disuelve al acercarse. En la huida cruza la calle recta a paso de paseo.
function march(T, n, flight) {
  const K = HORDE.marcha, p = world.player, edges = T.edges || 'NSWE', ed = farEdge(edges);
  const lanes = Math.min(K.lanes, n), rows = Math.ceil(n / lanes), half = (lanes - 1) / 2 * K.lane;
  const f = view.field, along = ed === 'N' || ed === 'S';
  const u = along ? clamp((p.x - f.x0) / (f.x1 - f.x0) + span(-0.2, 0.2), 0.15, 0.85) : clamp((p.y - f.y0) / (f.y1 - f.y0) + span(-0.2, 0.2), 0.15, 0.85);
  const e0 = edgeAt(ed, u), [ix, iy] = EDGE_IN[ed];
  let hx = ix, hy = iy;
  if (!flight) { const dx = p.x - e0.x, dy = p.y - e0.y, l = Math.hypot(dx, dy) || 1; hx = dx / l * 0.7 + ix * 0.3; hy = dy / l * 0.7 + iy * 0.3; const m = Math.hypot(hx, hy); hx /= m; hy /= m; }
  const types = []; for (let i = 0; i < n; i++) types.push(pickType(T, world.t));
  let vmin = Infinity; for (const ty of types) vmin = Math.min(vmin, defOf(T, ty).v);
  const v = flight ? WALK.speed : vmin * E.speedMul() * K.speed;
  const g = { id: D.gid++, form: 'marcha', x: e0.x, y: e0.y, hx, hy, v, t: 0, red: !flight, members: [], n };
  D.groups.set(g.id, g);
  for (let r = 0; r < rows; r++) {
    const inRow = Math.min(lanes, n - r * lanes);
    D.queue.push({ t: world.t + r * K.gap / v, n: inRow, group: g, fn: count => {
      if (!D.groups.has(g.id) || g.broken) return;
      const field = view.field;
      for (let l = 0; l < count; l++) {
        const lane = l * K.lane - half, x = g.x - g.hx * r * K.gap - g.hy * lane, y = g.y - g.hy * r * K.gap + g.hx * lane;
        const e = make(T, types[r * lanes + l], clamp(x, field.x0, field.x1), clamp(y, field.y0, field.y1));
        e.grp = g.id; e.rank = r; e.lane = lane; e.st = 'g-march'; e.entering = SPAWN.entry * 0.7;
        g.members.push(e);
      }
    } });
  }
  sfx('horda_marcha', { n, x: e0.x, y: e0.y, edge: ed, flight });
  return g;
}
// Estampida: una cuña de corredores entra por un costado recta hacia donde estaba el jugador (en la huida,
// gente que huye cruzando la calle); quien la ve venir se aparta.
function stampede(T, n, flight) {
  const K = HORDE.estampida, p = world.player, f = view.field;
  const allowed = T.edges || 'NSWE', sides = [...allowed].filter(c => c === 'W' || c === 'E');
  const ed = farEdge(sides.length ? sides : [...allowed]);
  const along = ed === 'N' || ed === 'S';
  const u = along ? clamp((p.x - f.x0) / (f.x1 - f.x0), 0.2, 0.8) : clamp((p.y - f.y0) / (f.y1 - f.y0), 0.2, 0.8);
  const c0 = edgeAt(ed, u), [ix, iy] = EDGE_IN[ed];
  let tx = p.x, ty = p.y;
  if (flight) { tx = c0.x + ix * (f.x1 - f.x0 + f.y1 - f.y0); ty = c0.y + iy * (f.x1 - f.x0 + f.y1 - f.y0); }
  const dx = tx - c0.x, dy = ty - c0.y, l = Math.hypot(dx, dy) || 1, hx = dx / l, hy = dy / l;
  const g = { id: D.gid++, form: 'estampida', hx, hy, tx, ty, t: 0, red: !flight, members: [], n };
  D.groups.set(g.id, g);
  for (let i = 0; i < n; i++) {
    // cuña: los de los lados entran un poco después (pantalla de entrada más larga), la punta primero
    const s = (i % 2 ? 1 : -1) * Math.ceil(i / 2) / Math.max(1, Math.ceil((n - 1) / 2)), back = Math.abs(s) * 26 + rnd() * 10;
    const x = c0.x - hy * s * K.spread, y = c0.y + hx * s * K.spread;
    const e = make(T, pickType(T, world.t, K.bias), clamp(x, f.x0, f.x1), clamp(y, f.y0, f.y1));
    e.grp = g.id; e.st = 'g-stampede'; e.entering = SPAWN.entry * 0.5 + back / 400;
    e.sv = flight ? Math.min(K.vMax, e.v * FLIGHT.fleeMul * 1.25) : Math.min(K.vMax, e.v * E.speedMul() * K.speed);
    E.face(e, hx, hy, 0, true);
    g.members.push(e);
  }
  sfx('horda_estampida', { n, x: c0.x, y: c0.y, edge: ed, flight });
  return g;
}
// Corro: aparecen a la vez en un anillo alrededor del jugador, agarrados de la mano, y se cierran.
function ring(T, n) {
  const K = HORDE.corro, p = world.player, a0 = rnd() * TAU;
  const g = { id: D.gid++, form: 'corro', R: K.R, t: 0, red: true, members: [], n };
  D.groups.set(g.id, g);
  for (let i = 0; i < n; i++) {
    const a = a0 + i * TAU / n, e = make(T, pickType(T, world.t), p.x + Math.cos(a) * K.R, p.y + Math.sin(a) * K.R);
    confine(e); e.grp = g.id; e.ang = a; e.st = 'g-ring';
    g.members.push(e);
  }
  sfx('horda_corro', { n, x: p.x, y: p.y });
  return g;
}
function breakGroup(g) {
  g.broken = true;
  for (const e of g.members) if (e.alive && e.grp === g.id) {
    e.grp = 0; e.stT = 0; e.squash = 1;
    if (g.red) e.st = 'chase';
    else if (e.st !== 'flee') { e.st = 'cross'; e.sx = e.x - (g.hx || 0) * 100; e.sy = e.y - (g.hy || 0) * 100; e.tx = e.x + (g.hx || 0) * 600; e.ty = e.y + (g.hy || 0) * 600; }
  }
}
function groupsStep(dt, flight) {
  const p = world.player;
  for (const g of D.groups.values()) {
    g.t += dt;
    let alive = 0; for (const e of g.members) if (e.alive && e.grp === g.id) alive++;
    const pending = D.queue.some(q => q.group === g);
    if (g.red === flight) { breakGroup(g); D.groups.delete(g.id); continue; } // cambio de fase: cada uno a lo suyo
    if (!alive && !pending) { D.groups.delete(g.id); continue; }
    if (g.form === 'marcha') {
      const K = HORDE.marcha;
      if (g.red) {
        const want = Math.atan2(p.y - g.y, p.x - g.x), cur = Math.atan2(g.hy, g.hx), a = cur + clamp(angDiff(want, cur), -K.turn * dt, K.turn * dt);
        g.hx = Math.cos(a); g.hy = Math.sin(a);
      }
      g.x += g.hx * g.v * dt; g.y += g.hy * g.v * dt;
      if (g.red && (Math.hypot(p.x - g.x, p.y - g.y) < K.breakAt || g.t > K.maxT || !inField(g.x, g.y) && g.t > 1.5)) { breakGroup(g); D.groups.delete(g.id); }
    } else if (g.form === 'corro') {
      const K = HORDE.corro;
      g.R = Math.max(K.breakAt, g.R - K.close * E.speedMul() * dt);
      if (g.R <= K.breakAt || (alive < K.minN && g.t > 0.5)) { breakGroup(g); D.groups.delete(g.id); }
    } else if (g.form === 'estampida') {
      if (g.t > HORDE.estampida.maxT + 1) { breakGroup(g); D.groups.delete(g.id); }
    }
  }
}

// Conducta de un miembro de grupo. Devuelve false si la figura no está en un grupo (sigue su conducta normal).
export function groupStep(e, dt, flight) {
  if (!e.grp) return false;
  const g = D.groups.get(e.grp);
  if (!g || g.broken) { e.grp = 0; if (!flight) e.st = 'chase'; return false; }
  const p = world.player;
  if (flight) { // gente asustada: quien tiene al jugador cerca huye por su cuenta
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < FLIGHT.scare) { e.grp = 0; e.st = 'flee-start'; return false; }
  }
  if (g.form === 'marcha') {
    const K = HORDE.marcha, tx = g.x - g.hx * e.rank * K.gap - g.hy * e.lane, ty = g.y - g.hy * e.rank * K.gap + g.hx * e.lane;
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
    if (d > 0.8) E.move(e, dx, dy, Math.min(g.v * 1.4, d / dt), dt, e.v); else E.gait(e, g.v, e.v, dt);
    E.face(e, g.hx, g.hy, dt);
    if (flight) leaveIfOut(e);
    return true;
  }
  if (g.form === 'estampida') {
    const K = HORDE.estampida;
    E.move(e, g.hx, g.hy, e.sv, dt, e.v);
    if (flight) { leaveIfOut(e); return true; }
    const past = (e.x - g.tx) * g.hx + (e.y - g.ty) * g.hy, f = view.field;
    const wall = (g.hx > 0.3 && e.x >= f.x1 - 0.5) || (g.hx < -0.3 && e.x <= f.x0 + 0.5) || (g.hy > 0.3 && e.y >= f.y1 - 0.5) || (g.hy < -0.3 && e.y <= f.y0 + 0.5);
    if (past > K.past || wall || g.t > K.maxT) { e.grp = 0; e.st = 'chase'; e.stT = 0; }
    return true;
  }
  if (g.form === 'corro') {
    const tx = clamp(p.x + Math.cos(e.ang) * g.R, view.field.x0, view.field.x1), ty = clamp(p.y + Math.sin(e.ang) * g.R, view.field.y0, view.field.y1);
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
    if (d > 0.8) E.move(e, dx, dy, Math.min(e.v * E.speedMul() * 1.6, d / dt), dt, e.v); else E.gait(e, 0, e.v, dt);
    E.face(e, p.x - e.x, p.y - e.y, dt);
    return true;
  }
  return false;
}
function leaveIfOut(e) {
  const P = view.play;
  if (e.x < P.x0 - 30 || e.x > P.x1 + 30 || e.y < P.y0 - 30 || e.y > P.y1 + 30) { e.alive = false; e.gone = true; }
}

// Corros vivos para el dibujo (las manos): miembros ordenados por ángulo.
export function rings() {
  const out = [];
  for (const g of D.groups.values()) if (g.form === 'corro' && !g.broken) {
    const m = g.members.filter(e => e.alive && e.grp === g.id && !(e.entering > 0));
    if (m.length >= 2) { m.sort((a, b) => a.ang - b.ang); out.push({ g, m, step: TAU / g.n }); }
  }
  return out;
}
export const groupCount = () => D.groups.size;

// Depuración: tope forzado y relleno inmediato hasta n civiles.
export function force(n) {
  D.force = n || 0;
  if (!n) return;
  const T = D.table, f = view.field, p = world.player;
  for (let c = civilCount(); c < n; c++) {
    let x, y, k = 0; do { x = span(f.x0, f.x1); y = span(f.y0, f.y1); } while (Math.hypot(x - p.x, y - p.y) < 140 && ++k < 30);
    make(T, pickType(T, Math.max(60, world.t)), x, y).entering = 0;
  }
}
