// Busca y captura (DESIGN): niveles, llegadas, oleadas, cinco escalones, balas y francotirador.
import { HEAT, POLICE, WAVES, ARRIVAL, SQUAD, SNIPER, BULLET, LIMITS, LEVEL_UP_STAMP, W } from './config.js';
import { world } from './world.js';
import { view, confine } from './view.js';
import { make, move, face, gait, mapStreet, random } from './entities.js';
import { snd } from './sfxgate.js';
import { angDiff, clamp, PI, TAU } from './util.js';

// Bocas de calle en coordenadas de la calle 390 × 844 (posición, giro del coche).
const STREET_MOUTHS = { N: [150, 118, 2.2], S: [262, 806, -0.5], W: [36, 430, PI / 2 + 0.12], E: [354, 430, -PI / 2 + 0.1] };
let MOUTHS = STREET_MOUTHS;
export const TAPE = { x: 64, y0: 366, y1: 494 };
const STREET_TAPE = { ...TAPE };
// Salas (rooms.js): cada sala trae sus bocas N/S/W/E (W lleva la cinta, E la tanqueta) en su espacio de
// 390 × 844; null vuelve a las de la calle.
let disabled = false;
export function setRoomPolice(def) { MOUTHS = (def && def.mouths) || STREET_MOUTHS; Object.assign(TAPE, (def && def.tape) || STREET_TAPE); if (def && def.disabled) setDisabled(true); }
export function setDisabled(on) {
  disabled = !!on;
  if (disabled) { resetPolice(); world.sniper = null; }
}
export const isDisabled = () => disabled;

const police = { pending: [], waveDue: Infinity, cycle: 0, waiting: false, lastBurst: -9, groupId: 1, arrivals: [], squads: {}, rows: {} };
export function resetPolice() { Object.assign(police, { pending: [], waveDue: Infinity, cycle: 0, waiting: false, lastBurst: -9, groupId: 1, arrivals: [], squads: {}, rows: {} }); }
// Salas: al cruzar, la policía presente se queda atrás; con busca, la del nivel actual llega a la sala nueva
// `delay` s de partida después (coche o tanqueta en su boca, primera oleada del nivel; cinta desde el nivel 3).
export function followInto(delay) {
  resetPolice();
  if (disabled) return;
  if (world.level >= 1) police.arrivals.push({ t: world.t + delay, level: world.level, follow: true });
}
export const followDue = () => { const a = police.arrivals.find(x => x.follow); return a ? a.t : null; };

export const isCop = e => e.kind === 'cop';
export const aliveCops = () => { let n = 0; for (const e of world.ents) if (e.alive && e.kind === 'cop') n++; return n; };

export function levelFor(pts) { let l = 0; HEAT.levels.forEach((t, i) => { if (pts >= t) l = i + 1; }); return l; }
export function heatProgress() {
  const L = world.level; if (L >= 5) return 0;
  const a = L ? HEAT.levels[L - 1] : 0, b = HEAT.levels[L];
  return clamp((world.heatPts - a) / (b - a), 0, 1);
}

export function addHeat(n) {
  world.heatPts += n;
  const l = levelFor(world.heatPts);
  while (world.level < l) levelUp(world.level + 1);
}
export function bribe() {
  if (!world.level) return;
  const level = --world.level;
  world.heatPts = level ? HEAT.levels[level - 1] : 0;
  world.levelStamp = LEVEL_UP_STAMP;
  police.pending = police.pending.filter(q => q.tier <= level);
  police.arrivals = police.arrivals.flatMap(a => a.level <= level ? [a] : a.follow && level ? [{ ...a, level }] : []);
  police.cycle = 0;
  if (!level) police.waveDue = Infinity;
  else if (!police.arrivals.length) police.waveDue = Math.min(police.waveDue, world.t + WAVES[level].every);
}
export function levelUp(L) {
  world.level = L; world.levelStamp = LEVEL_UP_STAMP; world.heatAny = true;
  world.peakHeat = Math.max(world.peakHeat || 0, L);
  if (disabled) return;
  snd('busca_sube', { level: L });
  if (L === 3 && !world.tape) { world.tape = true; snd('cinta', {}); }
  // 0,9 s después llega el coche (en el nivel 5, la tanqueta) con la primera oleada del nivel.
  police.arrivals.push({ t: world.t + ARRIVAL.carDelay, level: L });
  police.cycle = 0; police.waveDue = Infinity;
}

function mouthPos(m) { const [x, y, a] = MOUTHS[m]; const p = mapStreet(x, y); return { x: p.x, y: p.y, a }; }
function freeMouth() {
  const p = world.player, opts = ['N', 'S', 'W', 'E'].filter(m => !(m === 'W' && world.tape) && !(m === 'E' && world.tank));
  const scored = opts.map(m => { const q = mouthPos(m); return { m, d: Math.hypot(q.x - p.x, q.y - p.y), busy: world.vehicles.some(v => v.mouth === m) }; })
    .sort((a, b) => b.d - a.d);
  return (scored.find(s => !s.busy) || scored[0]).m;
}
function addVehicle(kind, mouth) {
  const old = world.vehicles.findIndex(v => v.mouth === mouth); if (old >= 0) world.vehicles.splice(old, 1);
  const cars = world.vehicles.filter(v => v.kind === 'car');
  if (kind === 'car' && cars.length >= ARRIVAL.maxCars) world.vehicles.splice(world.vehicles.indexOf(cars[0]), 1);
  const q = mouthPos(mouth), v = { kind, mouth, x: q.x, y: q.y, a: kind === 'tank' ? PI / 2 : q.a, t: 0, s: kind === 'tank' ? 1.25 : 1 };
  world.vehicles.push(v);
  snd(kind === 'tank' ? 'tanqueta_llega' : 'coche_llega', { x: v.x });
  return v;
}
function exitPoint(v) {
  const dx = view.C.x - v.x, dy = view.C.y - v.y, l = Math.hypot(dx, dy) || 1;
  return { x: v.x + dx / l * 44, y: v.y + dy / l * 44, nx: -dy / l, ny: dx / l };
}
// Las bocas están en coordenadas de calle: al cambiar el tamaño se recalculan.
export function placeVehicles() { for (const v of world.vehicles) { const q = mouthPos(v.mouth); v.x = q.x; v.y = q.y; } }

// Oleadas: cada una toma el siguiente grupo del ciclo; si no cabe entera, espera.
function dispatch(group, vehicle) {
  const id = police.groupId++;
  group.forEach((tier, i) => police.pending.push({ t: world.t + i * ARRIVAL.disembark, tier, group: id, slot: i, size: group.length, v: vehicle, first: i === 0 }));
}
function waveFits(group) {
  const max = Math.min(WAVES[world.level].max, LIMITS.police);
  return aliveCops() + police.pending.length + group.length <= max;
}
export function policeStep(dt) {
  if (disabled) { if (world.levelStamp > 0) world.levelStamp -= dt; return; }
  placeVehicles();
  // llegadas por subida de nivel (si se suben dos de golpe, la composición es la del nivel actual)
  for (let i = 0; i < police.arrivals.length; i++) {
    const a = police.arrivals[i]; if (world.t < a.t) continue;
    police.arrivals.splice(i--, 1);
    if (!world.level) continue;
    let v;
    if (a.follow && world.level >= 3 && !world.tape) { world.tape = true; snd('cinta', {}); } // sala nueva: se vuelve a tender
    if (a.level === 5 && !world.tank) { world.tank = true; v = addVehicle('tank', 'E'); }
    else v = addVehicle('car', freeMouth());
    const cyc = WAVES[world.level].cycle, g = cyc[police.cycle % cyc.length];
    if (waveFits(g)) { dispatch(g, v); police.cycle++; }
    police.waveDue = world.t + WAVES[world.level].every;
  }
  // oleadas periódicas desde un vehículo existente (los soldados, de la tanqueta)
  if (world.level && world.t >= police.waveDue) {
    const cyc = WAVES[world.level].cycle, g = cyc[police.cycle % cyc.length];
    if (waveFits(g)) {
      let v = g[0] === 5 ? world.vehicles.find(x => x.kind === 'tank') : null;
      if (!v) { const p = world.player; v = world.vehicles.filter(x => !(x.out > 0)).sort((a, b) => Math.hypot(b.x - p.x, b.y - p.y) - Math.hypot(a.x - p.x, a.y - p.y))[0]; }
      if (!v) v = addVehicle('car', freeMouth());
      if (!(v.out > 0)) { dispatch(g, v); police.cycle++; police.waveDue = world.t + WAVES[world.level].every; }
    }
  }
  // bajada de agentes de uno en uno
  for (let i = 0; i < police.pending.length; i++) {
    const q = police.pending[i]; if (world.t < q.t) continue;
    if (q.v.out > 0) continue;
    police.pending.splice(i--, 1);
    // junto al coche, repartidos a lo ancho de la boca para que no salgan apilados
    const ex = exitPoint(q.v), off = (q.slot - (q.size - 1) / 2) * 22;
    const d = POLICE[q.tier], e = make('cop', { ...d, tier: q.tier, type: 'cop' }, ex.x + ex.nx * off, ex.y + ex.ny * off);
    confine(e);
    Object.assign(e, { group: q.group, slot: q.slot, gsize: q.size, cd: 0.6 + q.slot * 0.2, aimT: 0, st: 'move', side: q.slot % 2 ? 1 : -1, reT: 0 });
    face(e, world.player.x - e.x, world.player.y - e.y, 0, true);
    snd('puerta', { x: e.x }); if (q.first) snd('radio', { x: e.x });
    snd('policia_alta', { x: e.x, y: e.y });
  }
  for (const v of world.vehicles) v.t += dt;
  if (world.levelStamp > 0) world.levelStamp -= dt;
}

// ── Comportamiento por escalón ──
function startAim(e) { e.st = 'aim'; e.aimT = 0; e.locked = false; e.holdT = 0; }
// Lucidez: se borran las líneas de aviso; tiradores y porras reinician su ciclo.
export function resetAims() {
  for (const e of world.ents) {
    if (!e.alive || e.kind !== 'cop') continue;
    if (e.st === 'aim' || e.st === 'burst') { e.st = 'move'; e.cd = POLICE[e.tier].reload * 0.5; }
    else if (e.st === 'warn') { e.st = 'move'; e.squash = 1; e.cd = POLICE[e.tier].every * 0.5; }
  }
  if (world.sniper) { world.sniper.phase = 'idle'; world.sniper.t = 0; }
}

// ── Colocación: los agentes no van en piña ──
// Ángulos (vistos desde el jugador) de los demás tiradores, para repartirse alrededor.
const ranged = e => e.kind === 'cop' && (e.tier === 2 || e.tier >= 4);
function otherAngles(skipGroup, skip) {
  const p = world.player, out = [];
  for (const o of world.ents) if (o.alive && o !== skip && ranged(o) && o.group !== skipGroup) out.push(o.spotA ?? Math.atan2(o.y - p.y, o.x - p.x));
  return out;
}
const insideField = (x, y, m) => x >= view.field.x0 + m && x <= view.field.x1 - m && y >= view.field.y0 + m && y <= view.field.y1 - m;
// Mejor punto de la banda: dentro del campo, lejos de los ángulos a evitar (hasta «want»), cerca del actual.
function pickSpot(cur, band, avoid, want, minGap = 0) {
  const p = world.player, mid = (band[0] + band[1]) / 2, radii = [mid, band[0] + 10, band[1] - 10];
  let best = null, bs = -Infinity;
  for (let k = -12; k <= 12; k++) {
    const a = cur + k * PI / 12;
    let gap = PI; for (const b of avoid) gap = Math.min(gap, Math.abs(angDiff(a, b)));
    if (gap < minGap) continue;
    for (let i = 0; i < radii.length; i++) {
      const R = radii[i];
      if (!insideField(p.x + Math.cos(a) * R, p.y + Math.sin(a) * R, 8)) continue;
      const sc = Math.min(gap, want) * 2 - Math.abs(k) * 0.06 - i * 0.15;
      if (sc > bs) { bs = sc; best = { a, R }; }
      break;
    }
  }
  return best;
}
// Ir a un punto alrededor del jugador rodeándolo por fuera, no atravesándolo.
function goAround(e, a, R, v, dt) {
  const p = world.player, rx = e.x - p.x, ry = e.y - p.y, r = Math.hypot(rx, ry) || 1, cur = Math.atan2(ry, rx);
  const da = angDiff(a, cur);
  let mx = p.x + Math.cos(a) * R - e.x, my = p.y + Math.sin(a) * R - e.y;
  if (Math.abs(da) > 0.5) { const s = da > 0 ? 1 : -1, k = clamp((R - r) / 60, -1, 1); mx = -ry / r * s + rx / r * k; my = rx / r * s + ry / r * k; }
  const far = Math.hypot(p.x + Math.cos(a) * R - e.x, p.y + Math.sin(a) * R - e.y);
  if (far < 6) return true;
  move(e, mx, my, Math.min(v, far / dt), dt);
  return false;
}
// Escuadra: dos parejas en ángulos separados al menos SQUAD.split vistos desde el jugador (fuego cruzado).
function squadPlan(e, D) {
  let sq = police.squads[e.group];
  if (!sq) sq = police.squads[e.group] = { reT: -1, a: [0, 0], R: [0, 0] };
  if (world.t < sq.reT) return sq;
  sq.reT = world.t + SQUAD.replan;
  const p = world.player, mates = world.ents.filter(o => o.alive && o.group === e.group && o.kind === 'cop');
  const angOf = pair => { const m = mates.filter(o => (o.slot < 2 ? 0 : 1) === pair); if (!m.length) return null; let x = 0, y = 0; for (const o of m) { x += o.x - p.x; y += o.y - p.y; } return Math.atan2(y, x); };
  const c0 = angOf(0) ?? angOf(1) ?? 0, c1 = angOf(1) ?? c0 + SQUAD.want;
  const others = otherAngles(e.group);
  const s0 = pickSpot(c0, D.band, others, SQUAD.spread) || { a: c0, R: (D.band[0] + D.band[1]) / 2 };
  const s1 = pickSpot(c1, D.band, [...others, s0.a], SQUAD.want, SQUAD.split) || pickSpot(c1, D.band, [s0.a], SQUAD.want) || { a: s0.a + SQUAD.want, R: s0.R };
  sq.a = [s0.a, s1.a]; sq.R = [s0.R, s1.R];
  return sq;
}

export function copStep(e, dt) {
  const D = POLICE[e.tier], p = world.player, dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
  e.cd -= dt; e.stT += dt;
  if (e.tier === 1) {
    if (e.st === 'warn') {
      gait(e, 0, e.v, dt);
      if (e.stT >= D.warn) {
        e.st = 'move';
        const a = Math.atan2(e.wy, e.wx), b = Math.atan2(dy, dx);
        if (d <= D.reach + p.r && Math.abs(angDiff(b, a)) <= D.arc / 2) e.strike = true; else snd('porra_fallo', { x: e.x });
      }
      return;
    }
    // pinza: cada agente entra abierto por un lado y cierra recto al final
    if (d > D.stop) { const th = e.side * D.flank * clamp((d - 50) / 120, 0, 1), c = Math.cos(th), s = Math.sin(th); move(e, dx * c - dy * s, dx * s + dy * c, D.v, dt); }
    else { gait(e, 0, e.v, dt); face(e, dx, dy, dt); if (e.cd <= 0) { e.st = 'warn'; e.stT = 0; e.cd = D.every; e.wx = d ? dx / d : e.hx; e.wy = d ? dy / d : e.hy; face(e, dx, dy, dt, true); snd('porra_aviso', { x: e.x }); } }
    return;
  }
  if (e.tier === 2) return shooter(e, dt, d, dx, dy, D, () => {
    if ((e.reT -= dt) <= 0 || e.spotA == null) {
      const s = pickSpot(Math.atan2(-dy, -dx), D.band, otherAngles(-1, e), SQUAD.spread);
      e.spotA = s ? s.a : null; e.spotR = s ? s.R : null; e.reT = SQUAD.replan;
    }
    if (d < D.band[0]) { move(e, -dx, -dy, D.retreat, dt); face(e, dx, dy, dt); return false; }
    if (e.spotA != null) { if (goAround(e, e.spotA, e.spotR, D.v, dt)) { gait(e, 0, e.v, dt); face(e, dx, dy, dt); } }
    else if (d > D.band[1]) move(e, dx, dy, D.v, dt);
    else { gait(e, 0, e.v, dt); face(e, dx, dy, dt); }
    return d >= D.band[0] && d <= D.band[1] + 10;
  });
  if (e.tier === 3) return riot(e, dt, d, dx, dy, D);
  // 4 y 5: escuadra partida en dos parejas separadas ≥70° vistas desde el jugador
  return shooter(e, dt, d, dx, dy, D, () => {
    if (d < SQUAD.closeIn) { move(e, -dx, -dy, SQUAD.retreat, dt); face(e, dx, dy, dt); return false; }
    const sq = squadPlan(e, D), pair = e.slot < 2 ? 0 : 1, R = sq.R[pair];
    const a = sq.a[pair] + (e.slot % 2 ? 1 : -1) * SQUAD.pairGap / R;
    e.spotA = sq.a[pair];
    if (goAround(e, a, R, D.v, dt)) { gait(e, 0, e.v, dt); face(e, dx, dy, dt); }
    return d >= D.band[0] - 30 && d <= D.band[1] + 30;
  });
}

// Al fijar, los profesionales apuntan adonde estará el jugador (k = fracción del adelanto, T = s hasta el impacto).
// La línea fijada muestra esa trayectoria: seguir igual lleva a la bala; frenar o cambiar de rumbo la esquiva.
function leadPoint(ox, oy, k, T) {
  const p = world.player, f = view.field;
  return { x: clamp(p.x + (p.vx || 0) * T * k, f.x0, f.x1), y: clamp(p.y + (p.vy || 0) * T * k, f.y0, f.y1), ox, oy };
}
function lead(e, k, T) {
  if (!k) return;
  const q = leadPoint(e.x, e.y, k, T), dx = q.x - e.x, dy = q.y - e.y, l = Math.hypot(dx, dy);
  if (l > 1) { e.ax = dx / l; e.ay = dy / l; }
}

// ¿Hay un cuerpo vivo entre el tirador y el punto?
function blocked(e, tx, ty) {
  const dx = tx - e.x, dy = ty - e.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  for (const o of world.ents) {
    if (o === e || !o.alive || o.entering > 0 || o.kind === 'walker') continue;
    const t = (o.x - e.x) * ux + (o.y - e.y) * uy; if (t <= 0 || t >= L) continue;
    if (Math.abs((o.x - e.x) * uy - (o.y - e.y) * ux) <= o.r + 2) return true;
  }
  return false;
}

// Tiradores: siguiendo (la línea gira), fijado (ya no gira), disparo con ±3°, recarga.
function shooter(e, dt, d, dx, dy, D, moveFn) {
  const p = world.player;
  if (e.st === 'aim') {
    gait(e, 0, e.v, dt); e.aimT += dt;
    if (!e.locked) { e.ax = d ? dx / d : e.hx; e.ay = d ? dy / d : e.hy; face(e, dx, dy, dt, true); }
    if (!e.locked && e.aimT >= D.aim - D.lock) {
      // asalto y soldados esperan hasta D.clear s a que ningún cuerpo vivo tape la línea; luego tiran igual
      const q = D.lead ? leadPoint(e.x, e.y, D.lead, D.lock + d / D.speed) : p;
      if (D.clear && (e.holdT = (e.holdT || 0) + dt) < D.clear && blocked(e, q.x, q.y)) e.aimT = D.aim - D.lock;
      else { e.locked = true; e.holdT = 0; lead(e, D.lead, D.lock + d / D.speed); snd('tiro_fijado', { x: e.x }); }
    }
    if (e.tier >= 4 && d < SQUAD.closeIn) { e.st = 'move'; return; } // se retira y su pareja le cubre
    if (e.aimT >= D.aim) {
      if (D.burst > 1 && world.t - police.lastBurst < SQUAD.burstGap) return; // nunca dos ráfagas a menos de 0,35 s
      if (D.burst > 1) police.lastBurst = world.t;
      e.st = 'burst'; e.shots = 0; e.shotT = 0;
    }
    return;
  }
  if (e.st === 'burst') {
    gait(e, 0, e.v, dt); e.shotT -= dt;
    if (e.shotT <= 0) {
      fire(e, D); e.shots++; e.shotT = D.gap || 0;
      if (e.shots >= D.burst) { e.st = 'move'; e.cd = D.reload; if (D.burst > 1) snd(e.tier === 5 ? 'soldado_cola' : 'fusil_cola', { x: e.x }); }
    }
    return;
  }
  const ready = moveFn();
  if (ready && e.cd <= 0) startAim(e);
}
export function cancelShot(e) { if (ranged(e) && (e.st === 'aim' || e.st === 'burst')) { e.st = 'move'; e.cd = POLICE[e.tier].reload; } }

function fire(e, D) {
  const a = Math.atan2(e.ay, e.ax) + (random() * 2 - 1) * D.err;
  const ox = e.x + Math.cos(a) * 16, oy = e.y + Math.sin(a) * 16;
  if (world.bullets.length >= LIMITS.bullets) world.bullets.shift();
  world.bullets.push({ x: ox, y: oy, vx: Math.cos(a) * D.speed, vy: Math.sin(a) * D.speed, a, dmg: D.dmg, owner: e, whiz: false, age: 0 });
  if (world.flashes.length >= LIMITS.flashes) world.flashes.shift();
  world.flashes.push({ x: ox, y: oy, a, t: LIMITS.flashTime });
  snd(e.tier === 2 ? 'pistola' : e.tier === 4 ? 'fusil' : 'soldado', { x: e.x, n: e.shots });
}

// Antidisturbios: fila hombro con hombro a 30 px, giro máximo 110°/s, embestida desde ≤120 px.
function riot(e, dt, d, dx, dy, D) {
  const p = world.player;
  if (e.st === 'warn') {
    gait(e, 0, e.v, dt); e.squash = 0.75;
    if (e.stT >= D.warn) { e.st = 'charge'; e.stT = 0; snd('embestida', { x: e.x }); }
    return;
  }
  if (e.st === 'charge') {
    e.squash = 1.15; move(e, e.cx, e.cy, D.charge, dt, D.v); confine(e);
    if (e.hitPlayer) { e.hitPlayer = false; e.st = 'move'; e.stT = 0; e.squash = 1; e.cd = D.every; return; }
    if (e.stT >= D.run) { e.st = 'open'; e.stT = 0; e.squash = 1; snd('embestida_fallo', { x: e.x }); }
    return;
  }
  if (e.st === 'open') { gait(e, 0, e.v, dt); if (e.stT >= D.open) { e.st = 'move'; e.cd = D.every; } return; }
  // formación
  const mates = world.ents.filter(o => o.alive && o.group === e.group && o.tier === 3 && o.st === 'move');
  let cx = 0, cy = 0; for (const o of mates) { cx += o.x; cy += o.y; } cx /= mates.length; cy /= mates.length;
  // el rumbo de la fila es de la formación, no de un agente: sobrevive a las bajas y gira una vez por paso
  const want = Math.atan2(p.y - cy, p.x - cx);
  let row = police.rows[e.group];
  if (!row) row = police.rows[e.group] = { a: want, t: world.t };
  if (row.t !== world.t) { row.a += clamp(angDiff(want, row.a), -D.turn * dt, D.turn * dt); row.t = world.t; }
  const ra = row.a, nx = -Math.sin(ra), ny = Math.cos(ra), idx = mates.indexOf(e) - (mates.length - 1) / 2;
  const tx = cx + Math.cos(ra) * D.v * 0.25 + nx * idx * D.spacing, ty = cy + Math.sin(ra) * D.v * 0.25 + ny * idx * D.spacing;
  move(e, tx - e.x, ty - e.y, D.v, dt);
  face(e, Math.cos(ra), Math.sin(ra), dt); e.facing = ra;
  if (d <= D.from && e.cd <= 0) { e.st = 'warn'; e.stT = 0; e.cx = d ? dx / d : e.hx; e.cy = d ? dy / d : e.hy; e.facing = Math.atan2(e.cy, e.cx); face(e, dx, dy, dt, true); snd('escudo_tambor', { x: e.x }); }
}
// El escudo anula el golpe o la bala cuyo origen esté en los 120° frontales.
export function shielded(e, fromX, fromY) {
  if (e.tier !== 3 || e.st === 'open') return false;
  const f = e.st === 'charge' || e.st === 'warn' ? Math.atan2(e.cy, e.cx) : (e.facing ?? Math.atan2(e.hy, e.hx));
  return Math.abs(angDiff(Math.atan2(fromY - e.y, fromX - e.x), f)) <= POLICE[3].shield / 2;
}

// ── Francotirador (nivel 5): sigue 1,30 s, fija 0,35 s, dispara; cada 5 s ──
export function sniperStep(dt) {
  if (disabled || world.level < 5) { world.sniper = null; return null; }
  let s = world.sniper;
  if (!s) s = world.sniper = { t: 2, phase: 'idle' };
  s.t += dt;
  const p = world.player;
  if (s.phase === 'idle' && s.t >= SNIPER.every) {
    s.t = 0; s.phase = 'track';
    const a = random() * TAU; s.ox = p.x + Math.cos(a) * 900; s.oy = p.y + Math.sin(a) * 900; // origen fuera de pantalla
    snd('ojo_sigue', {});
  }
  if (s.phase === 'track') { s.ax = p.x - s.ox; s.ay = p.y - s.oy; if (s.t >= SNIPER.track) { s.phase = 'lock'; if (SNIPER.lead) { const q = leadPoint(0, 0, SNIPER.lead, SNIPER.lock); s.ax = q.x - s.ox; s.ay = q.y - s.oy; } snd('ojo_fija', {}); } }
  if (s.phase === 'lock' && s.t >= SNIPER.track + SNIPER.lock) { s.phase = 'idle'; s.t = SNIPER.track + SNIPER.lock; snd('ojo_disparo', {}); return { ox: s.ox, oy: s.oy, ax: s.ax, ay: s.ay }; }
  return null;
}
export { W };
