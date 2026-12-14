// Salas (DESIGN «Ampliación 2 · Salas»). Guía de autoría completa en docs/ROOMS.md.
//
// Una sala es DATOS + funciones de dibujo en src/rooms/<id>.js, registrada en src/rooms/index.js. Este
// módulo lleva la sala activa y todo lo que la rodea:
//   · cuota de bajas propias → salidas abiertas: flechas en tinta de botín en los bordes y aviso en el HUD;
//   · cruce: empujar el mando contra una puerta abierta inicia el barrido de página, en tiempo visible y con
//     la simulación en espera:
//       tapar    una hoja de papel barre la sala vieja en la dirección de la marcha; el jugador sale por la
//                puerta y las piezas en el aire terminan de caer;
//       ficha    la hoja lleva el nombre de la sala nueva mientras se hornean sus fondos, figuras y piezas,
//                por partes, sin pasar de ROOMS.bake ms por cuadro (dura lo que dure el horneado, mínimo hold);
//       destapar la hoja sigue y descubre la sala nueva; el jugador entra por el borde opuesto.
//   · memoria: al acabar «tapar» se liberan fondos, figuras y piezas de la sala vieja y se vacían las capas
//     de sangre (se reutilizan, mismo tamaño). Después se hornea la nueva: nunca hay dos salas horneadas.
//   · reparto de civiles (tabla para horde.js y ganchos del director de entities.js), población inicial,
//     colisión simple del atrezo, bocas y cinta de la policía y su llegada en persecución;
//   · ficha de sala, chiste de la revelación, resumen para el resultado y depuración (?debug&room=id).
//   · marea azul: abierto el camino (nunca en Cocito), tras ROOMS.blueWarn s de aviso el azul barre la pantalla
//     en ROOMS.blueTimeout s desde el extremo opuesto a la salida ('N' de abajo arriba, 'E' de izquierda a
//     derecha). blueWave() la describe; render.js la dibuja y game.js aplica sus consecuencias.
// Todas las salas del descenso salen sólo por arriba ('N', at 195) o por la derecha ('E', at 420), alternas;
// se entra por el borde opuesto ('S' o 'W').
import { W, UI, CIVIL, PLAYER, LOOT, ROOMS as CFG } from './config.js';
import { world } from './world.js';
import { view, confine } from './view.js';
import { joy } from './input.js';
import * as E from './entities.js';
import * as Pz from './police.js';
import * as G from './gore.js';
import { buildFloor, freeFloors, floors, PALS, figureJobs, freeFigure, figureReady, ROOM_K, roomStats, getCel } from './art/cels.js';
import { butchery, library, partCel, partNames, put, stats as partStats } from './art/gorelib.js';
import { drawWorld } from './render.js';
import { SERIF, SANS } from './hud.js';
import { snd } from './audio/sfx.js';
import { music } from './audio/music.js';
import { clamp, clamp01, PI } from './util.js';
import LIST from './rooms/index.js';

export const HOME = 'calle';
export const TOTAL_CIRCLES = 9;
export const totalCircles = TOTAL_CIRCLES;
export const LEGACY_ALIAS = {
  oficinas: 'limbo',
  plato: 'lujuria',
  banco: 'avaricia',
  congreso: 'fraude',
};
export const REG = {};
for (const r of LIST) REG[r.id] = r;
export const resolveId = id => (typeof id === 'string' ? LEGACY_ALIAS[id] || id : id);
export const get = id => {
  if (!id) return null;
  if (typeof id === 'object' && id.id) return REG[resolveId(id.id)] || id;
  return REG[resolveId(id)] || null;
};

const DIRS = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] };
const OPP = { E: 'W', W: 'E', N: 'S', S: 'N' };

const R = {
  cur: null,          // definición de la sala activa (en «ficha» y «destapar», ya la nueva)
  enterT: 0,          // world.t al entrar
  killsAt: 0,         // world.kills al entrar
  visits: 0,          // salas cruzadas en la partida: la cuota sube ROOMS.quotaStep por cada una
  open: false, openT: 9, push: 0, sirened: false, blueT: 0,
  trail: [HOME], kills: {}, quotaSet: null, start: HOME,
  civ: {}, order: [], figs: [], mix: null, clockRoom: false,
  shapes: [], shapesKey: '',
  trans: null, last: null, listeners: [],
};

// ── Llamadas defensivas a módulos de otros (audio, combate): un nombre que aún no existe no rompe nada ──
function play(name, o) { try { snd(name, o); } catch (_) { /* el sonido nunca bloquea */ } }
function call(fn, ...a) { if (typeof fn === 'function') try { return fn(...a); } catch (e) { console.error('salas', e); } }
function callM(o, name, ...a) { if (o && typeof o[name] === 'function') try { return o[name](...a); } catch (e) { console.error('salas', e); } }
// game.js enlaza horde y loot. Cada entrada instala la tabla de altas y el tema del lugar.
const combat = { horde: null, loot: null };
export function linkCombat(mods) { Object.assign(combat, mods); if (R.cur) pushCombat(R.cur); }
function pushCombat(room) {
  if (combat.horde) callM(combat.horde, 'setSpawnTable', spawnTable(room));
  if (combat.loot) callM(combat.loot, 'setTheme', room.id);
}

function roomMeta(room) {
  if (!room) return null;
  return {
    id: room.id,
    name: room.name,
    short: room.short,
    circle: room.circle ?? 0,
    roman: room.roman ?? '',
    phenomenon: room.phenomenon || '',
    bossRoom: !!room.bossRoom,
    quota: room.bossRoom ? 0 : (typeof room.quota === 'number' ? room.quota : CFG.quota),
    totalCircles: TOTAL_CIRCLES,
    visits: R.visits,
  };
}
function notifyMusicRoom(room) {
  if (!room) return;
  try {
    music?.setRoom?.(room.id, {
      circle: room.circle ?? 0,
      roman: room.roman ?? '',
      phenomenon: room.phenomenon || '',
      bossRoom: !!room.bossRoom,
      totalCircles: TOTAL_CIRCLES,
      visits: R.visits,
      name: room.name,
    });
  } catch (e) { console.error('salas', e); }
}

// ════════════════════════════ Consulta ════════════════════════════
export const current = () => R.cur;
export const info = (room = R.cur) => roomMeta(typeof room === 'string' ? get(room) : room);
export const transitioning = () => !!R.trans;
export const exitsOpen = () => R.open;
// Lado de llegada por defecto (puertas de entrada alineadas con los arcos: 'S'/'N' en x 195, 'W'/'E' en y 420).
const SIDE_AT = { N: 195, S: 195, E: 420, W: 420 };
export const EXIT_SIDES = ['N', 'E'];

// ════════════════════════════ Marea azul ════════════════════════════
// { active, side, u, front, inBlue, urgent }: u 0…1 del barrido; front, posición del frente en pantalla
// (y para 'N', x para 'E'); inBlue, el jugador queda detrás del frente. Sin salida abierta, inactiva.
const BLUE_PHASES = new Set(['red', 'flight', 'snap', 'lucid', 'fall']);
export function blueWave() {
  const ex = R.cur && !R.cur.bossRoom && R.open && !R.trans && R.cur.exits && R.cur.exits[0];
  if (!ex || !BLUE_PHASES.has(world.phase)) return { active: false, side: ex ? ex.side : null, u: 0, front: null, inBlue: false, urgent: false };
  const u = clamp01((R.blueT - CFG.blueWarn) / CFG.blueTimeout), side = ex.side === 'E' ? 'E' : 'N';
  const top = view.T + UI.band, front = side === 'N' ? view.H - u * (view.H - top) : u * W;
  const p = world.player;
  const inBlue = !!p && u > 0 && (side === 'N' ? p.y > front : p.x < front);
  return { active: true, side, u, front, inBlue, urgent: u >= CFG.blueUrgent, warn: R.blueT < CFG.blueWarn };
}
export function quota(room = R.cur) {
  const target = typeof room === 'string' ? get(room) : room;
  if (!target || target.bossRoom) return 0;
  if (target === R.cur && R.quotaSet != null) return R.quotaSet;
  if (typeof target.quota === 'number') return target.quota;
  return CFG.quota + CFG.quotaStep * R.visits;
}
export const roomKills = () => world.kills - R.killsAt;
// Suscripción a la entrada en sala (combate: tema de botín, tablas propias…). fn(room, info) se llama al
// empezar la ficha de la sala nueva, cuando ya es la activa, y en reset() con la sala de inicio.
export function onEnter(fn) { R.listeners.push(fn); return () => { R.listeners = R.listeners.filter(f => f !== fn); }; }
export function lootTheme(room = R.cur) {
  const target = typeof room === 'string' ? get(room) : room;
  const themes = (LOOT && LOOT.themes) || {};
  return target ? themes[target.id] || themes[HOME] || null : null;
}

// ════════════════════════════ Reparto de civiles ════════════════════════════
// Figuras: las de la sala reciben k = ROOM_K, ROOM_K + 1… por orden (like: 'id' comparte la de otra entrada);
// las de la calle traen su k (< ROOM_K), horneadas al cargar y nunca liberadas. La fila de despiece de una
// figura de sala se registra en gorelib.butchery[k].
function roster(room) {
  const civ = {}, order = [], figs = [];
  let next = ROOM_K;
  for (const c of room.civilians || []) {
    let k = c.k;
    if (k == null && c.like && civ[c.like]) k = civ[c.like].k;
    if (k == null) { k = next++; figs.push({ k, c }); }
    civ[c.id] = { ...c, k };
    order.push(c.id);
  }
  return { civ, order, figs };
}
function mixAt(t) { const M = R.mix; let w = M[0][1]; for (const [from, ws] of M) if (t >= from) w = ws; return w; }
// Mismo cálculo y mismo consumo de random() que entities.pickType: con los datos de la calle, mismo resultado.
function pick(t, random) {
  const w = mixAt(R.clockRoom ? world.t - R.enterT : t);
  let sum = 0; for (const id of R.order) sum += w[id] || 0;
  let r = random() * sum;
  for (const id of R.order) { r -= w[id] || 0; if (r < 0) return id; }
  return R.order[0];
}
export function civilDef(id) {
  const c = R.civ[id] || R.civ[R.order[0]], ai = c.ai || 'A';
  const d = { ...(CIVIL[ai] || CIVIL.A), ...(c.stats || {}), k: c.k, type: ai, rk: c.id };
  if (c.k >= ROOM_K) d.gore = c.k;
  return d;
}
export const pickCivil = (random = E.random) => pick(world.t, random);
// Punto de alta del director de entities.js: una de las bocas de la sala (rectángulos en su espacio), a
// minDist del jugador y fuera del atrezo. null = perímetro del campo (la calle).
function point(random, minDist) {
  const S = R.cur && R.cur.spawns; if (!S || !S.length) return null;
  const p = world.player, f = view.field;
  for (let i = 0; i < 8; i++) {
    const a = S[Math.floor(random() * S.length)], q = E.mapStreet(a[0] + random() * (a[2] || 0), a[1] + random() * (a[3] || 0));
    const x = clamp(q.x, f.x0, f.x1), y = clamp(q.y, f.y0, f.y1);
    if (Math.hypot(x - p.x, y - p.y) >= minDist && !inProp(x, y, 12)) return { x, y };
  }
  return null;
}
// Tabla de altas para horde.js (formato en horde.js «Tabla de altas»): mezcla por tramos en el reloj rojo
// (los tramos de una sala cuentan desde que se entra), fichas de las figuras de sala, bocas como puntos en
// fracciones del campo, bordes de los grupos, formas y topes propios si la sala los trae.
export function spawnTable(room = R.cur) {
  const target = typeof room === 'string' ? get(room) : (room && room.id ? get(room.id) || room : R.cur);
  if (!target) return null;
  const isCur = target === R.cur && R.order.length > 0;
  const rs = isCur ? { civ: R.civ, order: R.order } : roster(target);
  const mix = isCur ? R.mix : (target.mix && target.mix.length ? target.mix : [[0, Object.fromEntries(rs.order.map(id => [id, 1]))]]);
  const clockRoom = isCur ? R.clockRoom : (target.clock || 'room') === 'room';
  const t0 = clockRoom ? (isCur ? R.enterT : 0) : 0;
  const T = { id: target.id, mix: mix.map(([s, w]) => [t0 + s, w]) };
  const defs = {};
  for (const id of rs.order) {
    const c = rs.civ[id];
    if (c.k === CIVIL[id]?.k && c.ai === id && (!c.stats || c.stats === CIVIL[id])) continue;
    const ai = c.ai || 'A';
    const d = { ...(CIVIL[ai] || CIVIL.A), ...(c.stats || {}), k: c.k, type: ai, rk: c.id };
    if (c.k >= ROOM_K) d.gore = c.k;
    const { k, r, v, hp, dmg, pts, type, gore } = d;
    defs[id] = { k, r, v, hp, dmg, pts, ai: type, gore };
  }
  if (Object.keys(defs).length) T.defs = defs;
  if (target.spawns && target.spawns.length) {
    // Las fracciones se leen con el encuadre vigente, sin reiniciar los grupos al redimensionar.
    let key, points;
    Object.defineProperty(T, 'points', { enumerable: true, get() {
      const { x0, x1, y0, y1 } = view.field;
      const a = E.mapStreet(0, 0), b = E.mapStreet(1, 0);
      const fit = [x0, x1, y0, y1, a.x, a.y, b.x].join('|');
      if (key === fit) return points;
      key = fit; points = [];
      const raw = [];
      for (const [x, y, w = 0, h = 0] of target.spawns) for (const u of w > 60 || h > 60 ? [0.2, 0.5, 0.8] : [0.5]) {
        const q = E.mapStreet(x + w * (w >= h ? u : 0.5), y + h * (h > w ? u : 0.5));
        const cx = clamp(q.x, x0, x1), cy = clamp(q.y, y0, y1);
        raw.push({ cx, cy, pt: [clamp01((cx - x0) / (x1 - x0)), clamp01((cy - y0) / (y1 - y0))] });
      }
      const clear = raw.filter(o => !inProp(o.cx, o.cy, 18));
      points = (clear.length ? clear : raw).map(o => o.pt);
      return points;
    } });
  }
  if (target.edges) T.edges = target.edges;
  if (target.forms) T.forms = target.forms.map(([s, w]) => [t0 + s, w]);
  if (target.cap) T.cap = target.cap;
  return T;
}

// ════════════════════════════ Atrezo: colisión simple ════════════════════════════
// props: [{ id, rect: [x, y, w, h] | circle: [x, y, r], solid = true, draw(c, p) }] en el espacio 390 × 844
// de la sala. Los sólidos empujan fuera al jugador y a los vivos (no a las balas) tras la separación.
function shapes() {
  const f = view.field, a = E.mapStreet(0, 0), b = E.mapStreet(1, 0), s = b.x - a.x;
  const key = [R.cur && R.cur.id, a.x, a.y, s, f.x0, f.x1, f.y0, f.y1].join('|');
  if (key === R.shapesKey) return R.shapes;
  const out = [], edgeGap = 22;
  for (const pr of (R.cur && R.cur.props) || []) {
    if (pr.solid === false) continue;
    if (pr.rect) {
      const [x, y, w, h] = pr.rect, x0 = a.x + x * s, y0 = a.y + y * s, x1 = a.x + (x + w) * s, y1 = a.y + (y + h) * s;
      // Si el encuadre o el área segura acercan un atrezo al borde del campo, no bloquea altas ni avalanchas.
      if (x0 < f.x0 + edgeGap || x1 > f.x1 - edgeGap || y0 < f.y0 + edgeGap || y1 > f.y1 - edgeGap) continue;
      out.push({ c: false, x0, y0, x1, y1 });
    } else if (pr.circle) {
      const [x, y, r] = pr.circle, cx = a.x + x * s, cy = a.y + y * s, Rr = r * s;
      if (cx - Rr < f.x0 + edgeGap || cx + Rr > f.x1 - edgeGap || cy - Rr < f.y0 + edgeGap || cy + Rr > f.y1 - edgeGap) continue;
      out.push({ c: true, x: cx, y: cy, R: Rr });
    }
  }
  R.shapes = out; R.shapesKey = key;
  return out;
}
function inProp(x, y, m) {
  for (const S of shapes()) {
    if (S.c ? Math.hypot(x - S.x, y - S.y) < S.R + m : x > S.x0 - m && x < S.x1 + m && y > S.y0 - m && y < S.y1 + m) return true;
  }
  return false;
}
function pushOut(e, r, S) {
  if (S.c) {
    let dx = e.x - S.x, dy = e.y - S.y; const d = Math.hypot(dx, dy), m = S.R + r;
    if (d >= m) return null;
    if (d < 1e-6) { dx = 0; dy = 1; } else { dx /= d; dy /= d; }
    e.x = S.x + dx * m; e.y = S.y + dy * m; return [dx, dy];
  }
  const cx = clamp(e.x, S.x0, S.x1), cy = clamp(e.y, S.y0, S.y1), dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy);
  if (d >= r) return null;
  if (d > 1e-6) { const nx = dx / d, ny = dy / d; e.x = cx + nx * r; e.y = cy + ny * r; return [nx, ny]; }
  // centro dentro del rectángulo: sale por el lado más cercano
  const l = e.x - S.x0, rr = S.x1 - e.x, t = e.y - S.y0, b = S.y1 - e.y, m = Math.min(l, rr, t, b);
  if (m === l) { e.x = S.x0 - r; return [-1, 0]; }
  if (m === rr) { e.x = S.x1 + r; return [1, 0]; }
  if (m === t) { e.y = S.y0 - r; return [0, -1]; }
  e.y = S.y1 + r; return [0, 1];
}
function skirtProp(e, S, nx, ny) {
  // En huida, rodear el atrezo por el extremo más cercano (desempate hacia el borde más próximo).
  let tx = -ny, ty = nx;
  const cx = S.c ? S.x : (S.x0 + S.x1) / 2, cy = S.c ? S.y : (S.y0 + S.y1) / 2;
  const off = (e.x - cx) * tx + (e.y - cy) * ty;
  const side = Math.abs(off) > 0.5 ? (off > 0 ? 1 : -1) : ((e.x - view.C.x) * tx + (e.y - view.C.y) * ty >= 0 ? 1 : -1);
  tx *= side; ty *= side;
  if (e.st === 'flee') {
    const dot = (e.fx || 0) * nx + (e.fy || 0) * ny;
    if (dot < 0) {
      const fx = (e.fx || 0) - dot * nx + tx * 0.65, fy = (e.fy || 0) - dot * ny + ty * 0.65;
      const l = Math.hypot(fx, fy) || 1;
      e.fx = fx / l; e.fy = fy / l;
    }
  } else {
    e.x += tx * 2.5; e.y += ty * 2.5;
  }
}
export function collide() {
  if (!R.cur || !R.cur.props || !R.cur.props.length) return;
  const S = shapes(); if (!S.length) return;
  const p = world.player, flight = world.phase === 'flight', f = view.field;
  for (const s of S) {
    if (p) pushOut(p, p.r, s);
    for (const e of world.ents) {
      if (!e.alive || e.entering > 0 || e.kind === 'walker') continue;
      if (flight && e.kind === 'civil' && (e.x < f.x0 || e.x > f.x1 || e.y < f.y0 || e.y > f.y1)) continue;
      const hit = pushOut(e, e.r, s);
      if (hit && flight && e.kind === 'civil') skirtProp(e, s, hit[0], hit[1]);
    }
  }
  if (p) confine(p);
  // En huida los civiles tienen que poder rebasar el campo para salir de escena.
  for (const e of world.ents) if (e.alive && !(e.entering > 0) && (e.kind === 'cop' || (world.phase === 'red' && e.kind === 'civil'))) confine(e);
}

// ════════════════════════════ Instalar, hornear, liberar ════════════════════════════
const floorDraw = room => (c, p) => { c.save(); room.floor(c, p); c.restore(); for (const pr of room.props || []) if (pr.draw) { c.save(); pr.draw(c, p); c.restore(); } };
const floorJob = (room, pal, onDone) => () => { buildFloor(pal, view.H, view.s, floorDraw(room)); if (onDone) onDone(pal, view.H, view.s); };
const floorJobs = (room, onDone) => [0, 1].map(pal => floorJob(room, pal, onDone));
// Nombres de pieza desconocidos (erratas de una sala) se cambian por carne: un error de arte no tumba la partida.
function goreRow(room, c) {
  const own = room.parts || {}, ok = n => partNames.includes(n) || own[n], fix = a => (a || []).map(n => (ok(n) ? n : 'carne1'));
  const g = c.gore || {};
  const at = {}; for (const [n, d] of Object.entries(own)) if (d.at) at[n] = d.at;
  return { frontal: fix(g.frontal || ['cabeza']), lateral: fix(g.lateral || ['brazo', 'pierna']), desgarro: fix(g.desgarro || ['cabeza', 'brazo', 'brazo']),
    torso: fix(g.torso || ['izquierda', 'derecha', 'muslo', 'pantalón']), acc: g.acc || null, cut: g.cut || null, pool: g.pool || null, at: { ...at, ...(g.at || {}) } };
}
function install(room) {
  const rs = roster(room);
  R.civ = rs.civ; R.order = rs.order; R.figs = rs.figs;
  R.mix = room.mix && room.mix.length ? room.mix : [[0, Object.fromEntries(rs.order.map(id => [id, 1]))]];
  R.clockRoom = (room.clock || 'room') === 'room';
  for (const { k, c } of rs.figs) butchery[k] = goreRow(room, c);
  E.setSpawnHooks({ pick, def: civilDef, point });
  Pz.setRoomPolice(room.police || null);
  R.shapesKey = '';
}
function figJobs() {
  const jobs = [];
  for (const { k, c } of R.figs) jobs.push(...figureJobs(k, { form: (g, p, pose) => (p.hot ? c.delirium : c.human)(g, p, pose), scale: c.scale || 0.28 }));
  return jobs;
}
function partJobs(room) {
  const jobs = [];
  for (const [name, d] of Object.entries(room.parts || {})) for (let i = 0; i < 2; i++)
    jobs.push(() => { if (R.cur !== room) return; const p = PALS[i]; library(p).part[name] = partCel(p, name, (g, pp) => d.draw(g, pp)); });
  return jobs;
}
function unload() {
  if (!R.cur) return;
  for (const { k } of R.figs) { freeFigure(k); butchery[k] = undefined; }
  for (const name of Object.keys(R.cur.parts || {})) for (let i = 0; i < 2; i++) {
    const L = library(PALS[i]), s = L.part[name];
    if (s && !partNames.includes(name)) {
      partStats.bytes -= s.a.width * s.a.height * 4;
      partStats.stamps--;
      s.a.width = s.a.height = 0;
      delete L.part[name];
    }
  }
  freeFloors();
  R.figs = [];
}
function bakeAll(room) {
  const t0 = performance.now();
  for (const j of [...floorJobs(room), ...figJobs(), ...partJobs(room)]) try { j(); } catch (e) { console.error('sala ' + room.id, e); }
  return performance.now() - t0;
}
function emit(room) {
  const meta = {
    visits: R.visits,
    quota: quota(room),
    circle: room.circle ?? 0,
    roman: room.roman ?? '',
    phenomenon: room.phenomenon || '',
    bossRoom: !!room.bossRoom,
    totalCircles: TOTAL_CIRCLES,
  };
  for (const f of R.listeners) call(f, room, meta);
}
function enterState(room, enterT = world.t) {
  R.cur = room; R.enterT = enterT; R.killsAt = world.kills;
  R.open = false; R.openT = 9; R.push = 0; R.sirened = false; R.blueT = 0;
  install(room);
  pushCombat(room);
  notifyMusicRoom(room);
  emit(room);
}

// Arranque (main.js, tras el horneado de carga): la calle ya está horneada.
export function init() {
  R.cur = get(HOME); install(R.cur); R.trail = [R.cur.id];
  pushCombat(R.cur);
  notifyMusicRoom(R.cur);
  const q = new URLSearchParams(location.search);
  const req = q.has('debug') ? get(q.get('room')) : null;
  if (req) R.start = req.id;
}
// Partida nueva, reintento o portada: vuelve a la sala de inicio (la calle). Si hace falta hornearla se hace
// aquí mismo, de una vez (unos 80 ms en un portátil): es el instante de un botón, no de juego.
export function reset() {
  const home = get(R.start) || get(HOME);
  const baking = R.trans?.stage === 'hold';
  if (baking) callM(music, 'roomCard', false);
  R.trans = null;
  const bake = baking || R.cur !== home || !floors[0] || !floors[1];
  if (bake) unload();
  R.visits = 0; R.kills = {}; R.trail = [home.id];
  enterState(home, 0);
  if (bake) bakeAll(home);
}
// Cambio de tamaño (main.js, 150 ms después del último): fondos de la sala activa a la geometría nueva.
// En la ficha los fondos son trabajos pendientes: se repiten si ya se habían hecho.
export function rebake() {
  if (!R.cur) return;
  const T = R.trans;
  if (T && T.stage === 'hold') {
    const mark = (pal, H, s) => { T.floorKey[pal] = H + '|' + s; };
    T.floorKey = [null, null];
    T.jobs.splice(0, T.nFloor, ...floorJobs(R.cur, mark));
    T.total += 2 - T.nFloor;
    T.nFloor = 2;
    return;
  }
  for (const j of floorJobs(R.cur)) j();
}

// ════════════════════════════ Cuota, salidas y cruce ════════════════════════════
function gatePos(ex) {
  const f = view.field, pl = view.play, m = CFG.gate + 4;
  if (ex.side === 'E' || ex.side === 'W') {
    const y = clamp(ex.at != null ? E.mapStreet(0, ex.at).y : view.C.y, f.y0 + m, f.y1 - m);
    return { x: ex.side === 'E' ? pl.x1 : pl.x0, y };
  }
  const x = clamp(ex.at != null ? E.mapStreet(ex.at, 0).x : view.C.x, f.x0 + m, f.x1 - m);
  return { x, y: ex.side === 'N' ? pl.y0 : pl.y1 };
}
function pushing(ex, p) {
  if (!joy.active || joy.mag < 0.15 || !p) return false;
  // Basta con rozar el hueco con el cuerpo. Se sigue exigiendo empujar hacia fuera en el borde.
  const f = view.field, g = gatePos(ex), m = CFG.gate + PLAYER.r, k = 0.35;
  switch (ex.side) {
    case 'E': return p.x >= f.x1 - 0.5 && Math.abs(p.y - g.y) <= m && joy.dx > k;
    case 'W': return p.x <= f.x0 + 0.5 && Math.abs(p.y - g.y) <= m && joy.dx < -k;
    case 'N': return p.y <= f.y0 + 0.5 && Math.abs(p.x - g.x) <= m && joy.dy < -k;
    default: return p.y >= f.y1 - 0.5 && Math.abs(p.x - g.x) <= m && joy.dy > k;
  }
}
function openExits() {
  if (!R.cur || R.cur.bossRoom || !(R.cur.exits && R.cur.exits.length)) return;
  R.open = true; R.openT = 0; R.blueT = 0;
  play('sala_abre', { room: R.cur.id, quota: quota(), exits: R.cur.exits.length, to: R.cur.exits.map(x => resolveId(x.to)) });
}
// Paso de simulación en rojo y en la huida (game.js runStep, al final).
export function step(dt) {
  if (R.trans || !R.cur) return;
  const ph = world.phase; if (ph !== 'red' && ph !== 'flight') return;
  const exits = R.cur.bossRoom ? [] : (R.cur.exits || []);
  if (!R.open && !R.cur.bossRoom && exits.length && roomKills() >= quota()) openExits();
  if (R.openT < 9) R.openT += dt;
  // marea azul: corre sólo aquí (game.js no llama a step durante el barrido, el Modo Demonio ni un bestial)
  if (R.open && !R.cur.bossRoom && exits.length) R.blueT = Math.min(CFG.blueWarn + CFG.blueTimeout, R.blueT + dt);
  // la policía que viene detrás: sirena ROOMS.siren s antes del coche
  const due = Pz.followDue();
  if (due != null && !R.sirened && world.t >= due - CFG.siren) { R.sirened = true; play('sala_sigue', { level: world.level, room: R.cur.id }); }
  if (!R.open || R.cur.bossRoom) return;
  let hit = null; for (const ex of exits) if (pushing(ex, world.player)) { hit = ex; break; }
  if (!hit) { R.push = 0; return; }
  R.push += dt;
  if (R.push >= CFG.push) start(hit);
}
function start(ex) {
  const to = get(ex && ex.to); if (!to) return;
  const p = world.player;
  R.trans = { stage: 'out', t: 0, side: ex.side, from: R.cur, to, jobs: [], total: 0, w0: performance.now(), bakeMs: 0, frames: 0 };
  R.push = 0; R.blueT = 0; // la marea se reinicia limpia al cruzar
  world.bullets.length = 0; world.flashes.length = 0; world.sniper = null; world.strike = null; world.hitstop = 0; world.doubleT = 0;
  world.shake = { amp: 0, t: 0, dur: 0 };
  p.push = null; p.strikeT = 9; p.hurtT = 9; p.invuln = 0; p.bulletImm = 0;
  notifyMusicRoom(to);
  play('sala_cruza', { from: R.cur.id, to: to.id, side: ex.side, ink: world.ink });
  play('sala_pagina', { stage: 'out', side: ex.side });
}
const dur = s => (view.reduced ? CFG.fade : CFG[s]);
// Final de «tapar»: la sala vieja se queda atrás y la nueva pasa a ser la activa (sin hornear todavía).
function swap(T) {
  const old = R.cur;
  const to = get(T.to); if (!to) return;
  T.to = to;
  R.kills[old.id] = (R.kills[old.id] || 0) + roomKills();
  G.clearAll();
  if (combat.loot) callM(combat.loot, 'clear'); // el botín del suelo se queda atrás con los restos
  Object.assign(world, { ents: [], bullets: [], flashes: [], vehicles: [], tape: false, tank: false, sniper: null, strike: null, hitstop: 0, doubleT: 0 });
  unload();
  R.visits++; R.trail.push(to.id);
  enterState(to);
  T.floorKey = [null, null];
  const mark = (pal, H, s) => { T.floorKey[pal] = H + '|' + s; };
  T.jobs = [...floorJobs(to, mark), ...figJobs(), ...partJobs(to)]; T.total = T.jobs.length; T.nFloor = 2;
  Pz.followInto(CFG.follow);
  E.director.next = world.t + 0.8;
  callM(music, 'roomCard', true, to.id);
}
function arrive(T) {
  const to = get(T.to) || T.to;
  populate(to);
  notifyMusicRoom(to);
  callM(music, 'roomCard', false, to.id);
  play('sala_pagina', { stage: 'in', side: T.side });
}
function finish(T) {
  const p = world.player, tgt = inside(OPP[T.side], T.to);
  p.x = tgt.x; p.y = tgt.y; confine(p); E.gait(p, 0, PLAYER.speed, 0);
  R.last = { ms: Math.round(performance.now() - T.w0), bakeMs: Math.round(T.bakeMs), holdMs: Math.round(T.holdMs || 0), jobs: T.total, frames: T.frames, from: T.from.id, to: T.to.id };
  R.trans = null;
  play('sala_entra', { room: T.to.id, visits: R.visits, ink: world.ink });
}
// Puntos de la entrada en la sala nueva: fuera del borde y walkIn px dentro del campo, a la altura de su puerta.
function edgePoint(side, room, out) {
  const ex = (room.exits || []).find(x => x.side === side) || { side, at: SIDE_AT[side] }, g = gatePos(ex), f = view.field, pl = view.play, k = CFG.walkIn;
  if (side === 'W') return out ? { x: pl.x0 - 20, y: g.y } : { x: f.x0 + k, y: g.y };
  if (side === 'E') return out ? { x: pl.x1 + 20, y: g.y } : { x: f.x1 - k, y: g.y };
  if (side === 'N') return out ? { x: g.x, y: pl.y0 - 20 } : { x: g.x, y: f.y0 + k };
  return out ? { x: g.x, y: pl.y1 + 20 } : { x: g.x, y: f.y1 - k };
}
const inside = (side, room) => edgePoint(side, room, false);
// Población inicial (diputados en sus escaños, jubilados en la cola…): en su sitio desde el primer cuadro.
function populate(room) {
  const P = room.population; if (!P || !P.n || !P.at) return;
  const f = view.field, pts = [...P.at], q0 = inside(OPP[R.trans.side], room);
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(E.random() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  let n = 0;
  for (const [rx, ry, type] of pts) {
    if (n >= P.n) break;
    const q = E.mapStreet(rx, ry), x = clamp(q.x, f.x0, f.x1), y = clamp(q.y, f.y0, f.y1);
    if (Math.hypot(x - q0.x, y - q0.y) < 110) continue;
    const id = type || pick(world.t, E.random), d = civilDef(id);
    if (inProp(x, y, d.r)) continue;
    const e = E.make('civil', d, x, y);
    e.rk = d.rk; e.ctype = id; if (d.gore != null) e.gore = d.gore; e.entering = 0;
    E.face(e, q0.x - x, q0.y - y, 0, true); n++;
  }
}

// Paso del barrido (game.js tick, en lugar de la simulación): tiempo visible.
export function transStep(dt) {
  const T = R.trans; if (!T) return;
  T.t += dt; T.frames++;
  const p = world.player;
  if (T.stage === 'out') {
    const [dx, dy] = DIRS[T.side];
    p.x += dx * PLAYER.speed * dt; p.y += dy * PLAYER.speed * dt;
    E.face(p, dx, dy, dt, true); E.gait(p, PLAYER.speed, PLAYER.speed, dt);
    G.update(dt);
    if (T.t >= dur('out')) { swap(T); T.stage = 'hold'; T.t = 0; T.h0 = performance.now(); const a = edgePoint(OPP[T.side], T.to, true); p.x = a.x; p.y = a.y; }
  } else if (T.stage === 'hold') {
    const t0 = performance.now();
    while (T.jobs.length && performance.now() - t0 < CFG.bake) {
      const j = T.jobs.shift();
      try { j(); } catch (e) { console.error('sala ' + T.to.id, e); }
      if (T.nFloor > 0) T.nFloor--;
    }
    T.bakeMs += performance.now() - t0;
    if (!T.jobs.length) {
      const want = view.H + '|' + view.s;
      if (T.floorKey[0] !== want || T.floorKey[1] !== want) {
        const mark = (pal, H, s) => { T.floorKey[pal] = H + '|' + s; }, redo = [];
        for (let pal = 0; pal < 2; pal++) if (T.floorKey[pal] !== want) redo.push(floorJob(T.to, pal, mark));
        T.jobs.unshift(...redo); T.total += redo.length; T.nFloor += redo.length;
      } else if (T.t >= dur('hold')) {
        T.holdMs = performance.now() - T.h0; arrive(T); T.stage = 'in'; T.t = 0;
      }
    }
  } else {
    const side = OPP[T.side], a = edgePoint(side, T.to, true), b = inside(side, T.to), u = clamp01(T.t / dur('in')), e = 1 - (1 - u) ** 2;
    p.x = a.x + (b.x - a.x) * e; p.y = a.y + (b.y - a.y) * e;
    E.face(p, b.x - a.x, b.y - a.y, dt, true); E.gait(p, PLAYER.speed, PLAYER.speed, dt);
    if (T.t >= dur('in')) finish(T);
  }
}

// ════════════════════════════ Dibujo ════════════════════════════
const ease = u => u * u * (3 - 2 * u);
// Hoja de papel con el filo dentado de la plancha (bandas de 3 px desplazadas 3((17i) mod 5), como la ruptura).
// covering: la hoja entra por el lado de la salida; si no, sigue y destapa. Devuelve el desplazamiento de la ficha.
function sweep(c, p, side, covering, u) {
  const horiz = side === 'E' || side === 'W', S = horiz ? W : view.H, O = horiz ? view.H : W, sgn = side === 'E' || side === 'S' ? -1 : 1;
  // e: posición del filo de cada banda a lo largo del eje de la marcha
  const base = sgn < 0 ? S * (1 - u) - 12 * u : S * u + 12 * u;
  c.save(); c.beginPath();
  const edges = [];
  for (let i = 0, o = 0; o < O; i++, o += 3) {
    const j = 3 * ((17 * i) % 5), e = base + (sgn < 0 ? j : -j);
    edges.push(e);
    // tramo tapado: hacia el lado por el que entró la hoja (tapar) o el contrario (destapar)
    const lo = (sgn < 0) === covering ? e : 0, hi = (sgn < 0) === covering ? S : e;
    if (hi > lo) { if (horiz) c.rect(lo, o, hi - lo, 3); else c.rect(o, lo, 3, hi - lo); }
  }
  c.fillStyle = p.paper; c.fill();
  // filo: una raya oscura y una sombra rayada sobre la plancha de debajo
  c.fillStyle = p.dark;
  const sh = covering === (sgn < 0) ? -1 : 1; // lado de la sombra respecto al filo
  for (let i = 0, o = 0; o < O; i++, o += 3) {
    const e = edges[i]; if (e < -2 || e > S + 2) continue;
    if (horiz) c.fillRect(e - 0.5, o, 1, 3); else c.fillRect(o, e - 0.5, 3, 1);
  }
  c.globalAlpha = 0.14; c.fillStyle = p.ink;
  for (let i = 0, o = 0; o < O; i++, o += 3) {
    const e = edges[i]; if (e < -8 || e > S + 8) continue;
    if (i % 2) continue;
    if (horiz) c.fillRect(sh < 0 ? e - 7 : e, o, 7, 1.2); else c.fillRect(o, sh < 0 ? e - 7 : e, 1.2, 7);
  }
  c.restore();
  // la ficha viaja con la hoja
  const off = covering ? (sgn < 0 ? S * (1 - u) : -S * (1 - u)) : (sgn < 0 ? -S * u : S * u);
  return horiz ? [off, 0] : [0, off];
}
export function drawTransition(c, pal, t) {
  const T = R.trans, p = PALS[pal];
  if (T.stage === 'hold') { card(c, p, T, 0, 0, true); return; }
  drawWorld(c, pal, t);
  const u = clamp01(T.t / dur(T.stage)), covering = T.stage === 'out';
  if (view.reduced) {
    c.save(); c.globalAlpha = covering ? u : 1 - u; c.fillStyle = p.paper; c.fillRect(-30, -30, W + 60, view.H + 60); c.restore();
    return;
  }
  const [ox, oy] = sweep(c, p, T.side, covering, ease(u));
  // texto de la ficha recortado a la hoja
  c.save(); c.beginPath();
  const horiz = T.side === 'E' || T.side === 'W';
  if (horiz) c.rect(ox, 0, W, view.H); else c.rect(0, oy, W, view.H);
  c.clip(); card(c, p, T, ox, oy, false); c.restore();
}

// Ficha: rótulo de la sala en la hoja (y aviso de horneado si tarda).
const widths = new Map();
let meter = null;
function fitFont(style, size, s, maxW, family = SERIF) {
  const key = style + size + s + maxW;
  let f = widths.get(key);
  if (!f) {
    if (!meter) meter = document.createElement('canvas').getContext('2d');
    meter.font = `${style} ${size}px ${family}`;
    const w = meter.measureText(s).width, px = Math.floor(size * Math.min(1, maxW / w) * 2) / 2;
    f = `${style} ${px}px ${family}`;
    if (widths.size > 200) widths.clear();
    widths.set(key, f);
  }
  return f;
}
function txt(c, s, x, y, font, color, align = 'center', spacing = 0) {
  c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  if ('letterSpacing' in c) c.letterSpacing = spacing + 'px';
  c.fillText(s, x, y);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
}
function card(c, p, T, ox, oy, full) {
  const room = T.to, H = view.H, cy = H * 0.45, cd = room.card || {};
  if (full) { c.fillStyle = p.paper; c.fillRect(-30, -30, W + 60, H + 60); }
  c.save(); c.translate(ox, oy);
  txt(c, (cd.kicker || 'CELLA').toUpperCase(), W / 2, cy - 52, 'bold 10px ' + SANS, p.dark, 'center', 2.2);
  txt(c, room.name, W / 2, cy, fitFont('italic', 36, room.name, 330 - view.L - view.R), p.dark);
  c.fillStyle = p.ink; c.fillRect(W / 2 - 30, cy + 16, 60, 0.8);
  if (cd.line) txt(c, cd.line, W / 2, cy + 48, fitFont('italic', 19, cd.line, 320), p.dark);
  // cruz de registro
  const rx = W / 2, ry = cy + 84;
  c.strokeStyle = p.ink; c.lineWidth = 0.7; c.beginPath(); c.arc(rx, ry, 5, 0, 2 * PI); c.moveTo(rx - 9, ry); c.lineTo(rx + 9, ry); c.moveTo(rx, ry - 9); c.lineTo(rx, ry + 9); c.stroke();
  // horneado largo (teléfono lento): «IMPRIMENS» y la barra, como la carga
  if (full && T.stage === 'hold' && T.t > dur('hold') && T.total) {
    const w = 120, x = W / 2 - w / 2, y = H * 0.66, u = 1 - T.jobs.length / T.total;
    txt(c, 'IMPRIMENS', W / 2, y - 8, 'bold 9px ' + SANS, p.dark, 'center', 1.6);
    c.fillStyle = p.ink; c.fillRect(x, y, w, 5); c.fillStyle = p.paper; c.fillRect(x + 1, y + 1, w - 2, 3); c.fillStyle = p.ink; c.fillRect(x, y, w * u, 5);
  }
  c.restore();
}

// Flechas de salida (render.js drawWorld, sobre los vivos): tinta de botín con reserva de papel, nombre del
// destino hacia dentro y filete discontinuo en el umbral. Laten 1,4 Hz salvo con movimiento reducido.
let ARROW = null;
const DASH = [5, 4], NO_DASH = [];
export function drawExits(c, pal, t) {
  if (!R.open || !R.cur || R.cur.bossRoom || !(R.cur.exits && R.cur.exits.length) || (R.trans && R.trans.stage !== 'out')) return;
  const ph = world.phase; if (ph !== 'red' && ph !== 'flight' && ph !== 'snap' && ph !== 'lucid') return;
  if (!ARROW) ARROW = new Path2D('M0 0L-15 -12L-15 -4.6L-30 -4.6L-30 4.6L-15 4.6L-15 12Z');
  const p = PALS[pal], wob = view.reduced ? 0 : 2.5 * Math.sin(t * 2 * PI * 1.4), born = view.reduced || R.blueT >= CFG.blueWarn ? 1 : clamp01(R.openT / 0.3);
  for (const ex of R.cur.exits) {
    const g = gatePos(ex), [dx, dy] = DIRS[ex.side], tx = g.x - dx * 3 + dx * wob, ty = g.y - dy * 3 + dy * wob;
    const s = view.reduced ? 1 : 1 + 0.6 * (1 - born) ** 2;
    const passes = born < 1 && !view.reduced ? [[2, -1, 0.35], [0, 0, 1]] : [[0, 0, 1]];
    for (const [ox, oy, a] of passes) {
      c.save(); c.globalAlpha = a * (0.25 + 0.75 * born); c.translate(tx + ox, ty + oy); c.rotate(Math.atan2(dy, dx)); c.scale(s, s);
      c.lineJoin = 'round';
      c.strokeStyle = p.paper; c.lineWidth = 4; c.stroke(ARROW);
      c.fillStyle = CFG.ink; c.fill(ARROW);
      c.strokeStyle = '#072C20'; c.lineWidth = 1.6; c.stroke(ARROW);
      c.restore();
    }
    // Galones a ambos lados del umbral: siguen visibles aunque el jugador tape la flecha.
    c.save(); c.translate(g.x, g.y); c.rotate(Math.atan2(dy, dx));
    c.globalAlpha = born; c.lineJoin = 'round'; c.beginPath();
    for (const side of [-1, 1]) {
      const offset = side * (CFG.gate - 9);
      for (const d of [7, 17]) {
        c.moveTo(-d - 7 + wob, offset - 8); c.lineTo(-d + wob, offset); c.lineTo(-d - 7 + wob, offset + 8);
      }
    }
    c.strokeStyle = '#072C20'; c.lineWidth = 6; c.stroke();
    c.strokeStyle = CFG.ink; c.lineWidth = 3; c.stroke(); c.restore();
    // umbral
    c.save(); c.globalAlpha = 0.9 * born; c.setLineDash(DASH); c.strokeStyle = CFG.ink; c.lineWidth = 2; c.beginPath();
    const m = CFG.gate, e = 1.5;
    if (dx) { const x = g.x - dx * e; c.moveTo(x, g.y - m); c.lineTo(x, g.y + m); } else { const y = g.y - dy * e; c.moveTo(g.x - m, y); c.lineTo(g.x + m, y); }
    c.stroke(); c.setLineDash(NO_DASH); c.restore();
    // rótulo del destino
    const to = get(ex.to), name = to ? (to.toward || 'AD ' + to.short) : ex.to, font = 'bold 9px ' + SANS;
    let lx, ly, al;
    if (ex.side === 'E') { lx = g.x - 40; ly = g.y + 3; al = 'right'; }
    else if (ex.side === 'W') { lx = g.x + 40; ly = g.y + 3; al = 'left'; }
    else if (ex.side === 'N') { lx = g.x; ly = g.y + 46; al = 'center'; }
    else { lx = g.x; ly = g.y - 40; al = 'center'; }
    if (!meter) meter = document.createElement('canvas').getContext('2d');
    meter.font = font; const w = meter.measureText(name).width + name.length * 1.4 + 8;
    const bx = al === 'right' ? lx - w + 4 : al === 'left' ? lx - 4 : lx - w / 2;
    c.save(); c.globalAlpha = born;
    c.fillStyle = p.paper; c.globalAlpha = 0.92 * born; c.fillRect(bx, ly - 10, w, 14);
    c.globalAlpha = born; c.fillStyle = CFG.inkDark; c.fillRect(bx, ly + 4, w, 1);
    txt(c, name, lx, ly, font, '#072C20', al, 1.4);
    c.restore();
  }
}

// Fila propia entre la cadena (hasta T+44) y la regla de fase (T+64).
export function drawHUD(c, p, alpha, t) {
  if (!R.cur || R.cur.bossRoom || !R.cur.exits?.length || R.trans) return;
  const x = W / 2, y = view.T + 58;
  if (!R.open) {
    const title = R.cur.roman ? `${R.cur.roman} · ${R.cur.short}` : R.cur.short;
    txt(c, `${title} · ${Math.min(roomKills(), quota())} / ${quota()}`, x, y, 'bold 9px ' + SANS, p.dark, 'center', 0.6);
    return;
  }
  const bw = blueWave(), fuge = bw.active && !bw.warn;
  const urgent = bw.inBlue || bw.urgent;
  const label = fuge ? 'EXITVS PATET · FVGE' : 'EXITVS PATET';
  const half = fuge ? 65 : 48;
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = '#072C20';
  c.fillRect(x - half, y - 11, 2 * half, 15);
  txt(c, label, x - 8, y, 'bold 9.5px ' + SANS, urgent ? CFG.ink : p.paper, 'center', 0.5);
  // Flecha dibujada a mano para no depender de glifos diminutos en el teléfono.
  c.translate(x + half - 10, y - 3.5);
  if (R.cur.exits[0].side === 'N') c.rotate(-PI / 2);
  if (urgent && !view.reduced) c.translate(1.5 * Math.sin(t * PI * 3), 0);
  c.beginPath(); c.moveTo(-5, 0); c.lineTo(4, 0); c.moveTo(0, -4); c.lineTo(4, 0); c.lineTo(0, 4);
  c.strokeStyle = CFG.ink; c.lineWidth = 2; c.stroke();
  c.restore();
}

// Chiste de la revelación (game.js draw, sobre el mundo y bajo la banda): aparece con «Eran personas.».
export function drawReveal(c, seqT) {
  const room = R.cur; if (!room || !room.reveal) return;
  const u = clamp01((seqT - 2.4) / 0.4); if (u <= 0) return;
  c.save();
  try { room.reveal(c, PALS[0], u, KIT); } catch (e) { console.error('revelación ' + room.id, e); }
  c.restore();
}
// Lo que una sala puede usar al dibujar en tiempo de juego (revelación, vista de depuración).
export const KIT = { map: (x, y) => E.mapStreet(x, y), get s() { return E.mapStreet(1, 0).x - E.mapStreet(0, 0).x; }, view, get SERIF() { return SERIF; }, get SANS() { return SANS; }, txt, ink: CFG.ink, inkDark: CFG.inkDark };

// Resultado: salas en orden de primera visita con sus bajas y progreso de círculos.
export function summary() {
  const k = { ...R.kills }; if (R.cur) k[R.cur.id] = (k[R.cur.id] || 0) + roomKills();
  const ids = [...new Set(R.trail)];
  const rooms = ids.map(id => {
    const rm = get(id);
    return {
      id,
      short: rm ? rm.short : id,
      kills: k[id] || 0,
      circle: rm ? (rm.circle ?? 0) : 0,
      roman: rm ? (rm.roman ?? '') : '',
      phenomenon: rm ? (rm.phenomenon || '') : '',
      bossRoom: !!(rm && rm.bossRoom),
    };
  });
  const circle = R.cur ? (R.cur.circle ?? 0) : 0;
  return {
    visits: R.visits,
    totalCircles: TOTAL_CIRCLES,
    circle,
    roman: R.cur ? (R.cur.roman ?? '') : '',
    phenomenon: R.cur ? (R.cur.phenomenon || '') : '',
    bossRoom: !!(R.cur && R.cur.bossRoom),
    rooms,
  };
}

// ════════════════════════════ Depuración (?debug) ════════════════════════════
// Revisión de una definición: lista de problemas (vacía si está bien). insanity.rooms.check('fraude').
export function check(room) {
  const r = typeof room === 'string' ? get(room) || {} : (room || {});
  const out = [], need = ['id', 'name', 'short', 'floor', 'card', 'population', 'edges', 'parts', 'exits'];
  for (const k of need) if (r[k] == null) out.push('falta ' + k);
  if (r.floor && typeof r.floor !== 'function') out.push('floor no es función');
  if (r.card && (!r.card.kicker || !r.card.line)) out.push('card debe tener kicker y line');
  if (typeof r.circle !== 'number' || r.circle < 0 || r.circle > TOTAL_CIRCLES) out.push(`circle inválido (${r.circle})`);
  if (typeof r.roman !== 'string') out.push('falta roman');
  if (!r.phenomenon) out.push('falta phenomenon');
  if (r.population && !Array.isArray(r.population.at)) out.push('population.at debe ser lista');
  if (r.bossRoom) {
    if (r.exits && r.exits.length) out.push('bossRoom no debe tener salidas');
    if (r.quota !== 0) out.push('bossRoom debe tener quota 0');
  } else if (r.exits && r.exits.length && (typeof r.quota !== 'number' || r.quota < 20)) {
    out.push(`quota debe ser >= 20 para salas con salida (es ${r.quota})`);
  }
  const figs = (r.civilians || []).filter(c => c.k == null && !c.like);
  if (figs.length > CFG.figures) out.push(`${figs.length} figuras propias: el tope es ${CFG.figures}`);
  for (const c of r.civilians || []) {
    if (!c.id) out.push('civil sin id');
    if (c.k == null && !c.like && (typeof c.human !== 'function' || typeof c.delirium !== 'function')) out.push(c.id + ': faltan human/delirium');
    if (c.ai && !'ABCD'.includes(c.ai)) out.push(c.id + ': ai debe ser A, B, C o D');
    const own = r.parts || {};
    for (const v of ['frontal', 'lateral', 'desgarro', 'torso']) for (const n of (c.gore && c.gore[v]) || []) if (!partNames.includes(n) && !own[n]) out.push(`${c.id}: pieza desconocida «${n}»`);
  }
  for (const [n, d] of Object.entries(r.parts || {})) if (!d || typeof d.draw !== 'function') out.push(`pieza «${n}»: falta draw`);
  for (const [s, w] of r.mix || []) for (const id of Object.keys(w)) if (!(r.civilians || []).some(c => c.id === id)) out.push(`mix ${s}: tipo desconocido «${id}»`);
  for (const pt of (r.population && r.population.at) || []) if (pt[2] && !(r.civilians || []).some(c => c.id === pt[2])) out.push(`population: tipo desconocido «${pt[2]}»`);
  if (r.edges && [...r.edges].some(e => !'NSWE'.includes(e))) out.push('edges contiene borde desconocido: ' + r.edges);
  for (const [s, w] of r.forms || []) for (const f of Object.keys(w)) if (!['marcha', 'estampida', 'corro'].includes(f)) out.push(`forms ${s}: forma desconocida «${f}»`);
  if (r.id && !(LOOT && LOOT.themes && LOOT.themes[r.id])) out.push('falta tema de botín para ' + r.id);
  for (const ex of r.exits || []) {
    if (!DIRS[ex.side]) out.push('salida con lado ' + ex.side);
    if (!get(ex.to)) out.push('salida a sala desconocida ' + ex.to);
    // descenso: toda sala no-jefe sale sólo por arriba ('N', at 195) o por la derecha ('E', at 420)
    if (!r.bossRoom && !EXIT_SIDES.includes(ex.side)) out.push(`salida ${ex.side}: sólo se admite 'N' o 'E'`);
    if (!r.bossRoom && ex.at != null && ex.at !== SIDE_AT[ex.side]) out.push(`salida ${ex.side}: at debe ser ${SIDE_AT[ex.side]} (es ${ex.at})`);
    if (!r.bossRoom && EXIT_SIDES.includes(ex.side)) for (const pr of r.props || []) if (pr.solid !== false && blocksGate(pr, ex)) out.push(`atrezo «${pr.id}» obstruye la salida ${ex.side}`);
  }
  if (r.police) for (const m of ['N', 'S', 'W', 'E']) if (!r.police.mouths || !r.police.mouths[m]) out.push('policía: falta la boca ' + m);
  return out;
}
// ¿Ocupa el atrezo el umbral de una salida? Franja de 140 px hacia dentro desde el borde, ±(gate + 12) en el eje.
function blocksGate(pr, ex) {
  const m = CFG.gate + 12, depth = 140, at = ex.at ?? SIDE_AT[ex.side];
  const zone = ex.side === 'N' ? [at - m, 0, at + m, depth] : [390 - depth, at - m, 390, at + m];
  let b;
  if (pr.rect) { const [x, y, w, h] = pr.rect; b = [x, y, x + w, y + h]; }
  else if (pr.circle) { const [x, y, r] = pr.circle; b = [x - r, y - r, x + r, y + r]; }
  else return false;
  return b[0] < zone[2] && b[2] > zone[0] && b[1] < zone[3] && b[3] > zone[1];
}
export const debug = {
  list: () => Object.keys(REG),
  aliases: () => ({ ...LEGACY_ALIAS }),
  totalCircles: TOTAL_CIRCLES,
  get,
  info,
  state: () => ({
    room: R.cur && R.cur.id,
    circle: R.cur ? (R.cur.circle ?? 0) : 0,
    roman: R.cur ? (R.cur.roman ?? '') : '',
    phenomenon: R.cur ? (R.cur.phenomenon || '') : '',
    bossRoom: !!(R.cur && R.cur.bossRoom),
    totalCircles: TOTAL_CIRCLES,
    kills: roomKills(), quota: quota(), open: R.open, visits: R.visits,
    stage: R.trans && R.trans.stage, trail: [...R.trail], last: R.last,
    figures: R.figs.map(f => f.k), ready: R.figs.every(f => figureReady(f.k)),
    roomCels: roomStats.cels, roomMiB: +(roomStats.bytes / 1048576).toFixed(2),
    linked: { horde: !!combat.horde, loot: !!combat.loot },
  }),
  open() { if (R.cur && !R.cur.bossRoom && R.cur.exits && R.cur.exits.length && !R.open && !R.trans) openExits(); },
  // Marea azul al instante en u (0…1): abre la salida si hace falta. insanity.debug.blueWave(0.5).
  blueWave(u = 0.5) {
    if (!R.cur || R.cur.bossRoom || !(R.cur.exits && R.cur.exits.length) || R.trans) return blueWave();
    if (!R.open) openExits();
    R.blueT = CFG.blueWarn + clamp01(u) * CFG.blueTimeout;
    return blueWave();
  },
  quota(n = null) { R.quotaSet = n; },
  // Cruce inmediato a la sala id (en rojo o en la huida), por la puerta que lleva a ella o por el lado dado.
  go(id, side) {
    const target = get(id);
    if (R.trans || !target || (world.phase !== 'red' && world.phase !== 'flight')) return false;
    const ex = (R.cur.exits || []).find(x => resolveId(x.to) === target.id) || { side: side || 'N', to: target.id };
    start(ex); return true;
  },
  start(id) { const target = get(id); if (target) R.start = target.id; },
  check: id => check(get(id) || {}),
  // Vista de figuras y atrezo de una sala, horneándola al momento (main.js ?debug&room=id&lineup).
  lineup(id) { const room = get(id); if (!room) return 0; unload(); R.trans = null; enterState(room); return bakeAll(room); },
};
// Lámina de comprobación para quien dibuja la sala: fondo, colisiones, bocas, puertas, cada civil en sus tres
// vistas y en paso, y sus piezas propias. Tinta pal.
export function drawLineup(c, pal, t, opts = {}) {
  const room = R.cur, p = PALS[pal], H = view.H;
  c.drawImage(floors[pal], 0, 0, W, H);
  if (opts.shapes !== false) {
    c.save(); c.lineWidth = 1; c.setLineDash([3, 3]);
    for (const S of shapes()) { c.strokeStyle = p.dark; c.beginPath(); if (S.c) c.arc(S.x, S.y, S.R, 0, 2 * PI); else c.rect(S.x0, S.y0, S.x1 - S.x0, S.y1 - S.y0); c.stroke(); }
    c.strokeStyle = CFG.inkDark;
    for (const [x, y, w = 0, h = 0] of room.spawns || []) { const a = E.mapStreet(x, y), b = E.mapStreet(x + w, y + h); c.strokeRect(a.x, a.y, Math.max(2, b.x - a.x), Math.max(2, b.y - a.y)); }
    c.setLineDash([]);
    for (const [x, y] of (room.population && room.population.at) || []) { const a = E.mapStreet(x, y); c.fillStyle = CFG.inkDark; c.fillRect(a.x - 2, a.y - 2, 4, 4); }
    const m = (room.police && room.police.mouths) || {};
    for (const k of Object.keys(m)) { const a = E.mapStreet(m[k][0], m[k][1]); txt(c, 'P' + k, clamp(a.x, 8, W - 8), clamp(a.y, view.T + 80, H - 8), 'bold 9px ' + SANS, p.dark); }
    c.restore();
    const was = R.open; R.open = true; R.openT = 9; const ph = world.phase; world.phase = 'red';
    drawExits(c, pal, 0); R.open = was; world.phase = ph;
  }
  // banda con las figuras
  c.save(); c.globalAlpha = 0.9; c.fillStyle = p.paper; const y0 = H - 104 * Math.min(R.order.length, 5) - 30; c.fillRect(0, y0, W, H - y0); c.restore();
  let row = 0;
  for (const id of R.order) {
    const civ = R.civ[id]; if (row >= 5) break;
    const y = y0 + 22 + row * 104 + 66;
    txt(c, (civ.name || id) + ' · ' + (civ.ai || 'A'), 12, y - 76, 'bold 9px ' + SANS, p.dark, 'left', 0.8);
    const poses = [[0, 1, false], [0, 0, false], [1, 1, false], [2, 1, false], [0, 2, true]];
    poses.forEach(([v, ps, flip], i) => {
      const cell = getCel(pal, civ.k, v, ps); if (!cell) return;
      const x = 40 + i * 76, h = cell.s / 2;
      c.save(); c.translate(x, y); c.scale(flip ? -1 : 1, 1); c.drawImage(cell.art, -h, -h - cell.foot + 30, cell.s, cell.s); c.restore();
    });
    row++;
  }
  // piezas propias
  const L = library(p); let i = 0;
  for (const name of Object.keys(room.parts || {})) { if (!L.part[name]) continue; put(c, L.part[name], W - 30 - i * 50, y0 - 30, 0, 0.29); i++; }
}
