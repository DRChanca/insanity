// Figuras vivas: rumbo y vista con histéresis, paso, retroceso, civiles (rojo y huida), caminantes
// del paseo, director de altas y separación.
import { CIVIL, PARCA, SERAPH, SPAWN, FLIGHT, KNOCK, FACING, GAIT, WALK, FIRST_CUSTODIO, POLICE, ECSTASY } from './config.js';
import { world } from './world.js';
import { view, confine, inField } from './view.js';
import { S as ecstasy } from './ecstasy.js';
import { clamp, rng, TAU, PI } from './util.js';
import { tread, slip } from './gore.js';
import { snd } from './sfxgate.js';

const rand = rng(1234567);
export const random = () => rand();

// Vistas: 0 perfil, 1 frente, 2 espalda; flip = perfil reflejado.
export function face(e, dx, dy, dt, force = false) {
  e.viewHold += dt;
  if (!dx && !dy) return;
  e.hx = dx; e.hy = dy; const l = Math.hypot(dx, dy); e.hx /= l; e.hy /= l;
  const ax = Math.abs(dx), ay = Math.abs(dy);
  let want, flip = e.flip;
  if (force) { want = ax >= ay ? 0 : dy > 0 ? 1 : 2; flip = want === 0 ? dx < 0 : false; }
  else if (e.view === 0) { want = ay > ax * FACING.hysteresis ? (dy > 0 ? 1 : 2) : 0; if (want === 0 && (dx < 0) !== e.flip) flip = dx < 0; }
  else { want = ax > ay * FACING.hysteresis ? 0 : (dy > 0 ? 1 : 2); if (want === 0) flip = dx < 0; }
  if (want === e.view && flip === e.flip) return;
  if (!force && e.viewHold < FACING.minHold) return;
  e.view = want; e.flip = want === 0 ? flip : false; e.viewHold = 0;
}

// Paso: 0·1·2·1, ciclo de 0,52 s a velocidad nominal, hasta 3 ciclos/s.
export function gait(e, speed, nominal, dt) {
  e.speed = speed;
  if (speed < 1) { e.gait = 0; return; }
  e.gait += dt * Math.min(GAIT.maxCps, speed / nominal / GAIT.cycle);
}
export const poseOf = e => (e.speed < 1 ? 1 : [0, 1, 2, 1][Math.floor(e.gait * 4) % 4]);

export function make(kind, def, x, y) {
  const e = {
    id: world.nextId++, order: world.order++, kind, k: def.k, r: def.r, v: def.v, hp: def.hp, maxHp: def.hp, dmg: def.dmg, pts: def.pts,
    x, y, hx: 0, hy: 1, view: 1, flip: false, viewHold: 1, gait: 0, speed: 0, entering: SPAWN.entry, alive: true,
    kb: null, st: 'chase', stT: 0, charges: 0, soleAcc: 0, soleSide: 0, hurtT: 9, squash: 1, tx: 0, ty: 0,
    straightT: 0, type: def.type, tier: def.tier || 0, stepAcc: 0, gore: def.gore, rush: false,
  };
  world.ents.push(e);
  return e;
}
export function civilDef(type) { return { ...CIVIL[type], type }; }

// Retroceso 15 px en 0,10 s con frenado cuadrático.
export function knock(e, dx, dy, dist) {
  const l = Math.hypot(dx, dy) || 1;
  e.kb = { dx: dx / l, dy: dy / l, dist, t: 0, slipped: false };
}
function stepKnock(e, dt) {
  const k = e.kb, t0 = k.t; k.t = Math.min(KNOCK.time, k.t + dt);
  const f = t => 1 - (1 - t / KNOCK.time) ** 2, d = k.dist * (f(k.t) - f(t0));
  e.x += k.dx * d; e.y += k.dy * d;
  if (!k.slipped && slip(e.x, e.y, Math.atan2(k.dy, k.dx))) { k.slipped = true; snd('resbalon', { x: e.x }); }
  confine(e);
  if (k.t >= KNOCK.time) e.kb = null;
}

export function move(e, dx, dy, speed, dt, nominal = e.v) {
  const l = Math.hypot(dx, dy);
  if (l < 1e-6 || speed <= 0) { gait(e, 0, nominal, dt); face(e, 0, 0, dt); return 0; }
  const s = speed * dt;
  e.x += dx / l * s; e.y += dy / l * s;
  face(e, dx, dy, dt); gait(e, speed, nominal, dt);
  tread(e, s);
  return s;
}

export const speedMul = () => 1 + Math.min(SPAWN.speedMax, world.t / SPAWN.speedDiv);
const atEdge = e => e.x <= view.field.x0 + 0.5 || e.x >= view.field.x1 - 0.5 || e.y <= view.field.y0 + 0.5 || e.y >= view.field.y1 - 0.5;

// ── Civiles en rojo ──
export function civilRed(e, dt) {
  const rushing = ecstasy.active || ecstasy.avalanche;
  if (e.rush && !rushing) e.rush = false;
  const rush = e.rush && rushing ? ECSTASY.rushMul : 1;
  const p = world.player, dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy), v = e.v * speedMul() * rush;
  e.stT += dt;
  if (e.type === 'B') {
    if (e.st === 'chase') {
      if (d <= PARCA.trigger) { e.st = 'crouch'; e.stT = 0; e.lx = d ? dx / d : e.hx; e.ly = d ? dy / d : e.hy; face(e, dx, dy, dt, true); snd('b_aviso', { x: e.x, y: e.y }); gait(e, 0, e.v, dt); return; }
      move(e, dx, dy, v, dt);
    } else if (e.st === 'crouch') {
      gait(e, 0, e.v, dt); e.squash = 0.75;
      if (e.stT >= PARCA.crouch) { e.st = 'dash'; e.stT = 0; snd('b_carrera', { x: e.x, y: e.y }); }
    } else if (e.st === 'dash') {
      e.squash = 1.15; move(e, e.lx, e.ly, PARCA.dashV, dt, e.v); e.gait = 0; confine(e);
      if (e.stT >= PARCA.dash) { e.st = 'rest'; e.stT = 0; snd('b_descanso', { x: e.x, y: e.y }); }
    } else if (e.st === 'rest') {
      e.squash = 1; gait(e, 0, e.v, dt);
      if (e.stT >= PARCA.rest) { e.st = 'chase'; e.stT = 0; }
    }
    if (e.st !== 'crouch' && e.st !== 'dash') e.squash = 1;
    return;
  }
  if (e.type === 'D') {
    if (e.st === 'chase' || e.st === 'swerve') {
      if (e.straightT > 0) { e.straightT -= dt; move(e, dx, dy, v, dt); }
      else if (d > SERAPH.straightAt && e.st !== 'straight') {
        e.st = 'swerve';
        const a = (e.id % 2 ? 1 : -1) * SERAPH.angle, c = Math.cos(a), s = Math.sin(a);
        move(e, dx * c - dy * s, dx * s + dy * c, v, dt);
        if (atEdge(e)) e.straightT = SERAPH.edgeStraight;
        e.flapT = (e.flapT || 0) + dt; if (e.flapT > 0.9) { e.flapT = 0; snd('d_aleteo', { x: e.x, y: e.y }); }
      } else { e.st = 'straight'; snd('d_chillido', { x: e.x, y: e.y }); move(e, dx, dy, v, dt); }
    } else move(e, dx, dy, v, dt);
    return;
  }
  move(e, dx, dy, v, dt); // A y C (y el primer Custodio)
  if (e.type === 'C') { e.wheelT = (e.wheelT || 0) + dt; if (e.wheelT > 0.52) { e.wheelT = 0; snd('c_paso', { x: e.x, y: e.y }); } }
}
export function contactReset(e) { if (e.type === 'D') { e.st = 'chase'; e.straightT = 0; } }
export function hitCancel(e) { if (e.type === 'B' && (e.st === 'dash' || e.st === 'crouch')) { e.st = 'rest'; e.stT = 0; e.squash = 1; } }

// ── Civiles en la huida: gente asustada ──
export function civilFlight(e, dt) {
  const p = world.player, dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
  if (e.st === 'cross') {
    if (d < FLIGHT.scare) e.st = 'flee-start';
    else { move(e, e.tx - e.x, e.ty - e.y, WALK.speed, dt, e.v); if (Math.hypot(e.tx - e.x, e.ty - e.y) < 2) { e.tx += e.tx - e.sx; e.ty += e.ty - e.sy; } }
  }
  if (e.st !== 'cross') {
    if (e.st !== 'flee') { e.st = 'flee'; e.fx = dx / (d || 1); e.fy = dy / (d || 1); if (!d) e.fx = 1; }
    move(e, e.fx, e.fy, e.v * FLIGHT.fleeMul, dt);
  }
  // Se retiran al salir por el borde.
  if (e.x < view.play.x0 - 30 || e.x > view.play.x1 + 30 || e.y < view.play.y0 - 30 || e.y > view.play.y1 + 30) e.alive = false, e.gone = true;
}

// ── Caminantes del paseo: hacia la posición del jugador en ese instante, luego recto hasta salir ──
export function addWalker(edge, kind = 'walker') {
  const p = world.player, f = view.play;
  const x = edge === 'W' ? f.x0 - 30 : edge === 'E' ? f.x1 + 30 : p.x;
  const y = edge === 'N' ? f.y0 - 30 : edge === 'S' ? f.y1 + 30 : p.y;
  const e = make(kind, civilDef('A'), x, y);
  e.entering = 0; e.st = 'walk'; e.tx = p.x; e.ty = p.y; e.v = CIVIL.A.v;
  const dx = p.x - x, dy = p.y - y, l = Math.hypot(dx, dy) || 1; e.wx = dx / l; e.wy = dy / l;
  face(e, dx, dy, 0, true);
  return e;
}
export function addCop() {
  const f = view.play, at = mapStreet(...FIRST_CUSTODIO.at);
  const e = make('walker', { ...FIRST_CUSTODIO, type: 'custodio' }, f.x0 - 30, at.y);
  e.entering = 0; e.st = 'post'; e.tx = clamp(at.x, view.field.x0, view.field.x1); e.ty = at.y; e.cop = true;
  return e;
}
export function walker(e, dt) {
  const p = world.player;
  if (e.st === 'post') {
    const dx = e.tx - e.x, dy = e.ty - e.y;
    if (Math.hypot(dx, dy) > 1.5) move(e, dx, dy, WALK.speed, dt, e.v);
    else { gait(e, 0, e.v, dt); face(e, p.x - e.x, p.y - e.y, dt); }
    return;
  }
  if (e.st === 'walk') {
    const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy);
    if (d < 2) e.st = 'leave';
    else { e.wx = dx / d; e.wy = dy / d; }
  }
  move(e, e.wx, e.wy, WALK.speed, dt, e.v);
  if (e.x < view.play.x0 - 50 || e.x > view.play.x1 + 50 || e.y < view.play.y0 - 50 || e.y > view.play.y1 + 50) e.alive = false, e.gone = true;
}

// ── Director de altas de civiles ──
export const director = { next: SPAWN.first, attempts: 0 };
export function resetDirector() { director.next = SPAWN.first; director.attempts = 0; }

// Salas (rooms.js, docs/ROOMS.md): la sala activa decide qué tipo entra (pick), con qué ficha (def) y por
// dónde (point). Un gancho ausente, o point que devuelve null, deja lo de la calle: tramos de SPAWN y
// perímetro del campo. pick consume random() igual que pickType, así la calle no cambia.
const roomHooks = { pick: null, def: null, point: null };
export function setSpawnHooks(h = {}) { roomHooks.pick = h.pick || null; roomHooks.def = h.def || null; roomHooks.point = h.point || null; }

function weightsAt(t) { let w = SPAWN.brackets[0][1]; for (const [from, ws] of SPAWN.brackets) if (t >= from) w = ws; return w; }
function pickType(t) {
  if (roomHooks.pick) return roomHooks.pick(t, random);
  const w = weightsAt(t), sum = w.reduce((a, b) => a + b, 0); let r = random() * sum;
  for (let i = 0; i < 4; i++) { r -= w[i]; if (r < 0) return 'ABCD'[i]; }
  return 'A';
}
export function spawnPoint() {
  if (roomHooks.point) { const q = roomHooks.point(random, SPAWN.minDist); if (q) return q; }
  const f = view.field, p = world.player, w = f.x1 - f.x0, h = f.y1 - f.y0, per = 2 * (w + h);
  for (let i = 0; i < SPAWN.tries; i++) {
    let u = random() * per, x, y;
    if (u < w) { x = f.x0 + u; y = f.y0; } else if ((u -= w) < h) { x = f.x1; y = f.y0 + u; }
    else if ((u -= h) < w) { x = f.x1 - u; y = f.y1; } else { u -= w; x = f.x0; y = f.y1 - u; }
    if (Math.hypot(x - p.x, y - p.y) >= SPAWN.minDist) return { x, y };
  }
  let best = null, bd = -1;
  for (const [x, y] of [[f.x0, f.y0], [f.x1, f.y0], [f.x0, f.y1], [f.x1, f.y1]]) { const d = Math.hypot(x - p.x, y - p.y); if (d > bd) { bd = d; best = { x, y }; } }
  return best;
}
const civilCount = () => { let n = 0; for (const e of world.ents) if (e.alive && e.kind === 'civil') n++; return n; };

function spawnCivil(flight) {
  if (civilCount() >= SPAWN.maxCivil - SPAWN.civilPerLevel * world.level) return; // descartar exceso sin deuda; la calle se vacía con la busca
  const id = pickType(world.t), def = roomHooks.def ? roomHooks.def(id) : civilDef(id), type = def.type, pt = spawnPoint(), e = make('civil', def, pt.x, pt.y);
  e.rk = def.rk || type; // tipo de la sala (en la calle, la letra); def.type es la conducta A–D
  face(e, world.player.x - e.x, world.player.y - e.y, 0, true);
  if (flight) { e.st = 'cross'; e.sx = e.x; e.sy = e.y; e.tx = 2 * view.C.x - e.x; e.ty = 2 * view.C.y - e.y; }
  else snd('alta_' + type, { x: e.x, y: e.y, type, who: e.rk });
}
export function directorStep(dt, flight) {
  if (world.t < director.next) return;
  const t = world.t;
  director.attempts++;
  spawnCivil(flight);
  if ((t >= SPAWN.double2 && director.attempts % 2 === 0) || (t >= SPAWN.double3 && t < SPAWN.double2 && director.attempts % 3 === 0)) spawnCivil(flight);
  director.next = t + Math.max(SPAWN.min, SPAWN.base - SPAWN.slope * t);
}

// Separación entre enemigos: una vez por paso, mitad del solapamiento cada uno, orden de alta.
export function separate() {
  const a = world.ents;
  for (let i = 0; i < a.length; i++) {
    const e = a[i]; if (!e.alive || e.entering > 0 || e.kind === 'walker') continue;
    for (let j = i + 1; j < a.length; j++) {
      const o = a[j]; if (!o.alive || o.entering > 0 || o.kind === 'walker') continue;
      let dx = o.x - e.x, dy = o.y - e.y; const d = Math.hypot(dx, dy), m = e.r + o.r;
      if (d >= m) continue;
      if (d < 1e-6) { dx = 1; dy = 0; } else { dx /= d; dy /= d; }
      const h = (m - d) / 2;
      e.x -= dx * h; e.y -= dy * h; o.x += dx * h; o.y += dy * h;
      confine(e); confine(o);
    }
  }
}

// Ruptura: separar a ≥68 del jugador desplazando radialmente y buscando ángulos libres cada 15°.
export function clearAround(e, minD) {
  const p = world.player;
  let dx = e.x - p.x, dy = e.y - p.y; const d = Math.hypot(dx, dy);
  if (d >= minD && inField(e.x, e.y)) return;
  let a0 = d > 1e-6 ? Math.atan2(dy, dx) : 0;
  for (let i = 0; i < 24; i++) {
    const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * WALK.angleStep;
    const x = p.x + Math.cos(a) * minD, y = p.y + Math.sin(a) * minD;
    if (inField(x, y) && !world.ents.some(o => o !== e && o.alive && Math.hypot(o.x - x, o.y - y) < o.r + e.r)) { e.x = x; e.y = y; return; }
  }
  e.x = p.x + Math.cos(a0) * minD; e.y = p.y + Math.sin(a0) * minD; confine(e);
}

// Calle (390 × 844) → coordenadas lógicas según el encuadre «cubrir».
let fit = { s: 1, ox: 0, oy: 0 };
export function setFit(f) { fit = f; }
export const mapStreet = (x, y) => ({ x: fit.ox + fit.s * x, y: fit.oy + fit.s * y });

export function stepKnockAll(dt) { for (const e of world.ents) if (e.alive && e.kb) stepKnock(e, dt); }
export { POLICE, TAU, PI };
