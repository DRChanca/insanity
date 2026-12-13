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
import { W, CIVIL, PLAYER, LOOT, ROOMS as CFG } from './config.js';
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
export const REG = {};
for (const r of LIST) REG[r.id] = r;

const DIRS = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] };
const OPP = { E: 'W', W: 'E', N: 'S', S: 'N' };

const R = {
  cur: null,          // definición de la sala activa (en «ficha» y «destapar», ya la nueva)
  enterT: 0,          // world.t al entrar
  killsAt: 0,         // world.kills al entrar
  visits: 0,          // salas cruzadas en la partida: la cuota sube ROOMS.quotaStep por cada una
  open: false, openT: 9, push: 0, sirened: false,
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

// ════════════════════════════ Consulta ════════════════════════════
export const current = () => R.cur;
export const transitioning = () => !!R.trans;
export const exitsOpen = () => R.open;
export const quota = () => (R.quotaSet != null ? R.quotaSet : CFG.quota + CFG.quotaStep * R.visits);
export const roomKills = () => world.kills - R.killsAt;
// Suscripción a la entrada en sala (combate: tema de botín, tablas propias…). fn(room, info) se llama al
// empezar la ficha de la sala nueva, cuando ya es la activa, y en reset() con la sala de inicio.
export function onEnter(fn) { R.listeners.push(fn); return () => { R.listeners = R.listeners.filter(f => f !== fn); }; }
export function lootTheme() { return R.cur ? LOOT.themes[R.cur.id] || LOOT.themes[HOME] : null; }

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
  const t0 = R.clockRoom ? R.enterT : 0, T = { id: room.id, mix: R.mix.map(([s, w]) => [t0 + s, w]) };
  const defs = {};
  for (const id of R.order) {
    const c = R.civ[id];
    if (c.k === CIVIL[id]?.k && c.ai === id && (!c.stats || c.stats === CIVIL[id])) continue;
    const { k, r, v, hp, dmg, pts, type: ai, gore } = civilDef(id);
    defs[id] = { k, r, v, hp, dmg, pts, ai, gore };
  }
  if (Object.keys(defs).length) T.defs = defs;
  if (room.spawns && room.spawns.length) {
    // Las fracciones se leen con el encuadre vigente, sin reiniciar los grupos al redimensionar.
    let key, points;
    Object.defineProperty(T, 'points', { enumerable: true, get() {
      const { x0, x1, y0, y1 } = view.field;
      const a = E.mapStreet(0, 0), b = E.mapStreet(1, 0);
      const fit = [x0, x1, y0, y1, a.x, a.y, b.x].join('|');
      if (key === fit) return points;
      key = fit; points = [];
      const raw = [];
      for (const [x, y, w = 0, h = 0] of room.spawns) for (const u of w > 60 || h > 60 ? [0.2, 0.5, 0.8] : [0.5]) {
        const q = E.mapStreet(x + w * (w >= h ? u : 0.5), y + h * (h > w ? u : 0.5));
        const cx = clamp(q.x, x0, x1), cy = clamp(q.y, y0, y1);
        raw.push({ cx, cy, pt: [clamp01((cx - x0) / (x1 - x0)), clamp01((cy - y0) / (y1 - y0))] });
      }
      const clear = raw.filter(o => !inProp(o.cx, o.cy, 18));
      points = (clear.length ? clear : raw).map(o => o.pt);
      return points;
    } });
  }
  if (room.edges) T.edges = room.edges;
  if (room.forms) T.forms = room.forms.map(([s, w]) => [t0 + s, w]);
  if (room.cap) T.cap = room.cap;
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
function emit(room) { for (const f of R.listeners) call(f, room, { visits: R.visits, quota: quota() }); }
function enterState(room, enterT = world.t) {
  R.cur = room; R.enterT = enterT; R.killsAt = world.kills;
  R.open = false; R.openT = 9; R.push = 0; R.sirened = false;
  install(room);
  pushCombat(room);
  callM(music, 'setRoom', room.id, { visits: R.visits, name: room.name });
  emit(room);
}

// Arranque (main.js, tras el horneado de carga): la calle ya está horneada.
export function init() {
  R.cur = REG[HOME]; install(R.cur); R.trail = [HOME];
  pushCombat(R.cur);
  const q = new URLSearchParams(location.search);
  if (q.has('debug') && REG[q.get('room')]) R.start = q.get('room');
}
// Partida nueva, reintento o portada: vuelve a la sala de inicio (la calle). Si hace falta hornearla se hace
// aquí mismo, de una vez (unos 80 ms en un portátil): es el instante de un botón, no de juego.
export function reset() {
  const home = REG[R.start] || REG[HOME];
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
  const f = view.field, g = gatePos(ex), m = CFG.gate, k = 0.35;
  switch (ex.side) {
    case 'E': return p.x >= f.x1 - 0.5 && Math.abs(p.y - g.y) <= m && joy.dx > k;
    case 'W': return p.x <= f.x0 + 0.5 && Math.abs(p.y - g.y) <= m && joy.dx < -k;
    case 'N': return p.y <= f.y0 + 0.5 && Math.abs(p.x - g.x) <= m && joy.dy < -k;
    default: return p.y >= f.y1 - 0.5 && Math.abs(p.x - g.x) <= m && joy.dy > k;
  }
}
function openExits() {
  R.open = true; R.openT = 0;
  play('sala_abre', { room: R.cur.id, quota: quota(), exits: R.cur.exits.length, to: R.cur.exits.map(x => x.to) });
}
// Paso de simulación en rojo y en la huida (game.js runStep, al final).
export function step(dt) {
  if (R.trans || !R.cur) return;
  const ph = world.phase; if (ph !== 'red' && ph !== 'flight') return;
  const exits = R.cur.exits || [];
  if (!R.open && exits.length && roomKills() >= quota()) openExits();
  if (R.openT < 9) R.openT += dt;
  // la policía que viene detrás: sirena ROOMS.siren s antes del coche
  const due = Pz.followDue();
  if (due != null && !R.sirened && world.t >= due - CFG.siren) { R.sirened = true; play('sala_sigue', { level: world.level, room: R.cur.id }); }
  if (!R.open) return;
  let hit = null; for (const ex of exits) if (pushing(ex, world.player)) { hit = ex; break; }
  if (!hit) { R.push = 0; return; }
  R.push += dt;
  if (R.push >= CFG.push) start(hit);
}
function start(ex) {
  const to = REG[ex.to]; if (!to) return;
  const p = world.player;
  R.trans = { stage: 'out', t: 0, side: ex.side, from: R.cur, to, jobs: [], total: 0, w0: performance.now(), bakeMs: 0, frames: 0 };
  R.push = 0;
  world.bullets.length = 0; world.flashes.length = 0; world.sniper = null; world.strike = null; world.hitstop = 0; world.doubleT = 0;
  world.shake = { amp: 0, t: 0, dur: 0 };
  p.push = null; p.strikeT = 9; p.hurtT = 9; p.invuln = 0; p.bulletImm = 0;
  play('sala_cruza', { from: R.cur.id, to: to.id, side: ex.side, ink: world.ink });
  play('sala_pagina', { stage: 'out', side: ex.side });
}
const dur = s => (view.reduced ? CFG.fade : CFG[s]);
// Final de «tapar»: la sala vieja se queda atrás y la nueva pasa a ser la activa (sin hornear todavía).
function swap(T) {
  const old = R.cur;
  R.kills[old.id] = (R.kills[old.id] || 0) + roomKills();
  G.clearAll();
  if (combat.loot) callM(combat.loot, 'clear'); // el botín del suelo se queda atrás con los restos
  Object.assign(world, { ents: [], bullets: [], flashes: [], vehicles: [], tape: false, tank: false, sniper: null, strike: null, hitstop: 0, doubleT: 0 });
  unload();
  R.visits++; R.trail.push(T.to.id);
  enterState(T.to);
  T.floorKey = [null, null];
  const mark = (pal, H, s) => { T.floorKey[pal] = H + '|' + s; };
  T.jobs = [...floorJobs(T.to, mark), ...figJobs(), ...partJobs(T.to)]; T.total = T.jobs.length; T.nFloor = 2;
  Pz.followInto(CFG.follow);
  E.director.next = world.t + 0.8;
  callM(music, 'roomCard', true, T.to.id);
}
function arrive(T) {
  populate(T.to);
  callM(music, 'roomCard', false, T.to.id);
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
  const ex = (room.exits || []).find(x => x.side === side) || { side }, g = gatePos(ex), f = view.field, pl = view.play, k = CFG.walkIn;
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
  txt(c, (cd.kicker || 'SALA').toUpperCase(), W / 2, cy - 52, 'bold 10px ' + SANS, p.dark, 'center', 2.2);
  txt(c, room.name, W / 2, cy, fitFont('italic', 36, room.name, 330 - view.L - view.R), p.dark);
  c.fillStyle = p.ink; c.fillRect(W / 2 - 30, cy + 16, 60, 0.8);
  if (cd.line) txt(c, cd.line, W / 2, cy + 48, fitFont('italic', 19, cd.line, 320), p.dark);
  // cruz de registro
  const rx = W / 2, ry = cy + 84;
  c.strokeStyle = p.ink; c.lineWidth = 0.7; c.beginPath(); c.arc(rx, ry, 5, 0, 2 * PI); c.moveTo(rx - 9, ry); c.lineTo(rx + 9, ry); c.moveTo(rx, ry - 9); c.lineTo(rx, ry + 9); c.stroke();
  // horneado largo (teléfono lento): «IMPRIMIENDO» y la barra, como la carga
  if (full && T.stage === 'hold' && T.t > dur('hold') && T.total) {
    const w = 120, x = W / 2 - w / 2, y = H * 0.66, u = 1 - T.jobs.length / T.total;
    txt(c, 'IMPRIMIENDO', W / 2, y - 8, 'bold 9px ' + SANS, p.dark, 'center', 1.6);
    c.fillStyle = p.ink; c.fillRect(x, y, w, 5); c.fillStyle = p.paper; c.fillRect(x + 1, y + 1, w - 2, 3); c.fillStyle = p.ink; c.fillRect(x, y, w * u, 5);
  }
  c.restore();
}

// Flechas de salida (render.js drawWorld, sobre los vivos): tinta de botín con reserva de papel, nombre del
// destino hacia dentro y filete discontinuo en el umbral. Laten 1,4 Hz salvo con movimiento reducido.
let ARROW = null;
const DASH = [5, 4], NO_DASH = [];
export function drawExits(c, pal, t) {
  if (!R.open || !R.cur || (R.trans && R.trans.stage !== 'out')) return;
  const ph = world.phase; if (ph !== 'red' && ph !== 'flight' && ph !== 'snap' && ph !== 'lucid') return;
  if (!ARROW) ARROW = new Path2D('M0 0L-15 -12L-15 -4.6L-30 -4.6L-30 4.6L-15 4.6L-15 12Z');
  const p = PALS[pal], wob = view.reduced ? 0 : 2.5 * Math.sin(t * 2 * PI * 1.4), born = clamp01(R.openT / 0.3);
  for (const ex of R.cur.exits) {
    const g = gatePos(ex), [dx, dy] = DIRS[ex.side], tx = g.x - dx * 3 + dx * wob, ty = g.y - dy * 3 + dy * wob;
    const s = view.reduced ? 1 : 1 + 0.6 * (1 - born) ** 2;
    const passes = born < 1 && !view.reduced ? [[2, -1, 0.35], [0, 0, 1]] : [[0, 0, 1]];
    for (const [ox, oy, a] of passes) {
      c.save(); c.globalAlpha = a * (0.25 + 0.75 * born); c.translate(tx + ox, ty + oy); c.rotate(Math.atan2(dy, dx)); c.scale(s, s);
      c.lineJoin = 'round';
      c.strokeStyle = p.paper; c.lineWidth = 4; c.stroke(ARROW);
      c.fillStyle = CFG.ink; c.fill(ARROW);
      c.strokeStyle = CFG.inkDark; c.lineWidth = 1.2; c.stroke(ARROW);
      c.restore();
    }
    // umbral
    c.save(); c.globalAlpha = 0.9 * born; c.setLineDash(DASH); c.strokeStyle = CFG.ink; c.lineWidth = 2; c.beginPath();
    const m = CFG.gate, e = 1.5;
    if (dx) { const x = g.x - dx * e; c.moveTo(x, g.y - m); c.lineTo(x, g.y + m); } else { const y = g.y - dy * e; c.moveTo(g.x - m, y); c.lineTo(g.x + m, y); }
    c.stroke(); c.setLineDash(NO_DASH); c.restore();
    // rótulo del destino
    const to = REG[ex.to], name = to ? to.short : ex.to, font = 'bold 9px ' + SANS;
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
    txt(c, name, lx, ly, font, CFG.inkDark, al, 1.4);
    c.restore();
  }
}

// Aviso del HUD (hud.js runHUD), centrado sobre la regla de fase: «SALA · bajas / cuota» y, abiertas,
// «SALIDAS ABIERTAS» en tinta de botín con un triángulo por puerta, estampado con doble registro 300 ms.
export function drawHUD(c, p, alpha, t) {
  if (!R.cur || !R.cur.exits || !R.cur.exits.length || R.trans) return;
  const y = view.T + 61, a0 = c.globalAlpha, font = 'bold 8px ' + SANS;
  if (!R.open) { txt(c, `${R.cur.short} · ${Math.min(roomKills(), quota())} / ${quota()}`, W / 2, y, font, p.dark, 'center', 0.8); return; }
  const stamp = R.openT < 0.3 && !view.reduced, label = 'SALIDAS ABIERTAS';
  for (let pass = stamp ? 0 : 1; pass < 2; pass++) {
    const o = pass ? 0 : 2;
    c.globalAlpha = alpha * (pass ? 1 : 0.5);
    txt(c, label, W / 2 + o, y + o, font, CFG.inkDark, 'center', 1);
    if (!meter) meter = document.createElement('canvas').getContext('2d');
    meter.font = font; const hw = (meter.measureText(label).width + label.length) / 2 + 8;
    let i = 0;
    for (const ex of R.cur.exits) {
      const [dx, dy] = DIRS[ex.side], cx = W / 2 + o + hw + 9 * i++, cy = y - 3 + o;
      c.save(); c.translate(cx, cy); c.rotate(Math.atan2(dy, dx)); c.beginPath(); c.moveTo(4, 0); c.lineTo(-3, -3.6); c.lineTo(-3, 3.6); c.closePath();
      c.fillStyle = CFG.ink; c.fill(); c.strokeStyle = CFG.inkDark; c.lineWidth = 0.8; c.stroke(); c.restore();
    }
  }
  c.globalAlpha = a0;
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

// Resultado: salas en orden de primera visita con sus bajas.
export function summary() {
  const k = { ...R.kills }; if (R.cur) k[R.cur.id] = (k[R.cur.id] || 0) + roomKills();
  const ids = [...new Set(R.trail)];
  return { visits: R.visits, rooms: ids.map(id => ({ id, short: REG[id] ? REG[id].short : id, kills: k[id] || 0 })) };
}

// ════════════════════════════ Depuración (?debug) ════════════════════════════
// Revisión de una definición: lista de problemas (vacía si está bien). insanity.rooms.check('congreso').
export function check(room) {
  const out = [], need = ['id', 'name', 'short', 'floor'];
  for (const k of need) if (!room[k]) out.push('falta ' + k);
  if (room.floor && typeof room.floor !== 'function') out.push('floor no es función');
  const figs = (room.civilians || []).filter(c => c.k == null && !c.like);
  if (figs.length > CFG.figures) out.push(`${figs.length} figuras propias: el tope es ${CFG.figures}`);
  for (const c of room.civilians || []) {
    if (!c.id) out.push('civil sin id');
    if (c.k == null && !c.like && (typeof c.human !== 'function' || typeof c.delirium !== 'function')) out.push(c.id + ': faltan human/delirium');
    if (c.ai && !'ABCD'.includes(c.ai)) out.push(c.id + ': ai debe ser A, B, C o D');
    const own = room.parts || {};
    for (const v of ['frontal', 'lateral', 'desgarro', 'torso']) for (const n of (c.gore && c.gore[v]) || []) if (!partNames.includes(n) && !own[n]) out.push(`${c.id}: pieza desconocida «${n}»`);
  }
  for (const [n, d] of Object.entries(room.parts || {})) if (!d || typeof d.draw !== 'function') out.push(`pieza «${n}»: falta draw`);
  for (const [s, w] of room.mix || []) for (const id of Object.keys(w)) if (!(room.civilians || []).some(c => c.id === id)) out.push(`mix ${s}: tipo desconocido «${id}»`);
  for (const pt of (room.population && room.population.at) || []) if (pt[2] && !(room.civilians || []).some(c => c.id === pt[2])) out.push(`population: tipo desconocido «${pt[2]}»`);
  if (room.edges && [...room.edges].some(e => !'NSWE'.includes(e))) out.push('edges contiene borde desconocido: ' + room.edges);
  for (const [s, w] of room.forms || []) for (const f of Object.keys(w)) if (!['marcha', 'estampida', 'corro'].includes(f)) out.push(`forms ${s}: forma desconocida «${f}»`);
  if (room.id && !LOOT.themes[room.id]) out.push('falta tema de botín para ' + room.id);
  for (const ex of room.exits || []) { if (!DIRS[ex.side]) out.push('salida con lado ' + ex.side); if (!REG[ex.to]) out.push('salida a sala desconocida ' + ex.to); }
  if (room.police) for (const m of ['N', 'S', 'W', 'E']) if (!room.police.mouths || !room.police.mouths[m]) out.push('policía: falta la boca ' + m);
  return out;
}
export const debug = {
  list: () => Object.keys(REG),
  state: () => ({ room: R.cur && R.cur.id, kills: roomKills(), quota: quota(), open: R.open, visits: R.visits, stage: R.trans && R.trans.stage, trail: [...R.trail], last: R.last, figures: R.figs.map(f => f.k), ready: R.figs.every(f => figureReady(f.k)), roomCels: roomStats.cels, roomMiB: +(roomStats.bytes / 1048576).toFixed(2), linked: { horde: !!combat.horde, loot: !!combat.loot } }),
  open() { if (R.cur && !R.open && !R.trans) openExits(); },
  quota(n = null) { R.quotaSet = n; },
  // Cruce inmediato a la sala id (en rojo o en la huida), por la puerta que lleva a ella o por el lado dado.
  go(id, side) {
    if (R.trans || !REG[id] || (world.phase !== 'red' && world.phase !== 'flight')) return false;
    const ex = (R.cur.exits || []).find(x => x.to === id) || { side: side || (REG[HOME].exits.find(x => x.to === id) || { side: 'E' }).side, to: id };
    start(ex); return true;
  },
  start(id) { if (REG[id]) R.start = id; },
  check: id => check(REG[id] || {}),
  // Vista de figuras y atrezo de una sala, horneándola al momento (main.js ?debug&room=id&lineup).
  lineup(id) { const room = REG[id]; if (!room) return 0; unload(); R.trans = null; enterState(room); return bakeAll(room); },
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
