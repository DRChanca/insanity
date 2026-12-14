// Ataques bestiales (DESIGN «Ampliación 2 · Ataques bestiales»). La ira se llena con bajas (y con botín); llena,
// aparece en la zona del pulgar un sello grande que se pulsa con cualquier dedo (el pulgar del mando sigue
// apoyado: el sello es un botón, y un segundo dedo pulsa botones) y que se dispara solo a los 6 s. Rotan:
//   HOSTIA   el tiempo se para 0,6 s en negativo, el protagonista carga y suelta un puñetazo que pulveriza un
//            cono de 370 px (el frente avanza a 2 300 px/s); después, cámara lenta mientras vuela la carne.
//   BOMBA    implosión de 0,5 s a cámara lenta (la gente es arrastrada hacia él), estallido radial de 225 px
//            que revienta a todos y una lluvia de restos que cae durante un segundo.
//   MATANZA  tiempo parado: marca hasta 12 objetivos y salta de uno a otro rematándolos, cada salto más rápido.
// Dan puntos, busca y cadena como bajas normales (combat.kills), ignoran escudos; el francotirador no muere y la
// tanqueta queda fuera de combate 10 s. Las secuencias usan tiempo visible; devuelven a game.js la escala de
// tiempo de la simulación (0 parado, < 1 cámara lenta).
import { BESTIAL, W } from './config.js';
import { world } from './world.js';
import { view, confine, inField } from './view.js';
import { joy } from './input.js';
import * as E from './entities.js';
import * as Pz from './police.js';
import * as G from './gore.js';
import { S as ecstasy } from './ecstasy.js';
import * as Boss from './boss.js';
import * as J from './juice.js';
import * as FX from './art/fx.js';
import { kills, shake } from './combat.js';
import { sfx, killStack } from './sfxgate.js';
import { music } from './audio/music.js';
import { clamp, angDiff, PI, TAU } from './util.js';

const ease = u => u * u * (3 - 2 * u), out3 = u => 1 - (1 - u) ** 3, in2 = u => u * u;
// Estado visible (art/fx.js lo lee).
export const S = { rage: 0, ready: false, sealT: 0, sealX: 0, sealY: 0, sealIn: 0, next: 0, seq: null, warned: 0,
  cam: { z: 1, x: 195, y: 422, rot: 0 }, flash: 0, neg: 0, stamp: null, lastKind: null };
export function reset() {
  Object.assign(S, { rage: 0, ready: false, sealT: 0, sealIn: 0, next: 0, seq: null, warned: 0, flash: 0, neg: 0, stamp: null, lastKind: null });
  S.cam.z = 1; S.cam.rot = 0;
  G.holdDry?.(false);
}
export const active = () => !!S.seq;
export const nextKind = () => BESTIAL.order[S.next % BESTIAL.order.length];

// ── Ira ──
export function gain(agent) {
  if (S.seq || S.ready) return;
  const K = BESTIAL.gain;
  S.rage = Math.min(1, S.rage + (agent ? K.agent : K.civil) * (world.frenzy ? K.frenzy : 1));
  if (S.rage >= 1) ready();
}
export function fill() { if (S.seq || ecstasy.active) return; S.rage = 1; if (!S.ready) ready(); }
function ready() {
  S.ready = true; S.sealT = 0; S.sealIn = 0; S.warned = 0;
  // en el lado contrario al pulgar del mando, para que otro dedo lo alcance sin soltarlo
  const left = joy.active && joy.ox > W / 2;
  S.sealX = left ? 30 + BESTIAL.seal.r + view.L : W - 30 - BESTIAL.seal.r - view.R;
  S.sealY = view.H - view.B - BESTIAL.seal.y;
  sfx('ira_llena', { kind: nextKind() });
}
export const sealVisible = () => S.ready && !S.seq && world.phase === 'red' && !ecstasy.active;

export function fire() {
  if (!sealVisible() || ecstasy.charge >= 1) return false;
  sfx('bestial_pulsa', { kind: nextKind(), auto: S.sealT >= BESTIAL.auto });
  start(nextKind());
  return true;
}

// ── Secuencias ──
function enemies(fn) { for (const e of world.ents) if (e.alive && e.kind !== 'walker' && e.entering <= 0 && inField(e.x, e.y)) fn(e); }
function start(kind) {
  const p = world.player;
  S.ready = false; S.rage = 0; S.next = (S.next + 1) % BESTIAL.order.length; S.lastKind = kind;
  const q = S.seq = { kind, t: 0, x0: p.x, y0: p.y, kn: 0, audio: [], audioT: 0, fired: false };
  if (world.sniper) { world.sniper.phase = 'idle'; world.sniper.t = 0; } // el Ojo pierde la puntería
  G.holdDry?.(true); // la sangre vieja se hunde ahora, durante la carga: la carnicería se leerá entera encima
  if (kind === 'hostia') hostiaInit(q, p);
  else if (kind === 'bomba') bombaInit(q, p);
  else matanzaInit(q, p);
  sfx('bestial_' + kind + '_carga', { x: p.x, y: p.y, n: q.targets ? q.targets.length : 0 });
  music.bestial?.(kind, 'start');
}
function end() {
  const q = S.seq, p = world.player;
  flushAudio(q, true);
  S.seq = null; S.neg = 0; p.squash = 1; p.lift = 0;
  p.invuln = Math.max(p.invuln, BESTIAL.grace);
  const r2 = BESTIAL.clear ** 2;
  world.bullets = world.bullets.filter(b => (b.x - p.x) ** 2 + (b.y - p.y) ** 2 > r2 || b.player);
  Pz.resetAims();
  G.holdDry?.(false);
  sfx('bestial_' + q.kind + '_fin', { n: q.kn });
  music.bestial?.(q.kind, 'end');
}
// Bajas de la secuencia: gore completo para las primeras, medio y ligero después (DESIGN, «coste»).
function slay(q, list, o) {
  if (!list.length) return;
  const r = kills(list, { bestial: true, from: o.from, fling: o.fling, air: o.air, frenzy: true, remate: true,
    audio: false, lod: i => G.massLOD(q.kn + i, BESTIAL.lod) });
  q.kn += r.stack.length; q.audio.push(...r.stack);
  flushAudio(q, false);
}
// Una pila de sonido cada 70 ms como mucho: 30 bajas en 0,2 s no son 30 pilas.
function flushAudio(q, force) {
  if (!q.audio.length || (!force && q.t - q.audioT < 0.07)) return;
  killStack(q.audio.splice(0, q.audio.length), true); q.audioT = q.t;
  music.duck?.('rip', 6);
}
function tankOut(x, y, R) {
  for (const v of world.vehicles) if (v.kind === 'tank' && Math.hypot(v.x - x, v.y - y) <= R + 40 && !(v.out > 0)) {
    v.out = BESTIAL.tankOut; sfx('tanqueta_fuera', { x: v.x, y: v.y });
  }
}
const kill1 = (e, dir, side = 1) => ({ e, prev: e.hp, dmg: e.hp + 60, dir, variant: 'desgarro', side });

// ─── HOSTIA ───
function hostiaInit(q, p) {
  const K = BESTIAL.hostia;
  // rumbo que más enemigos (los agentes valen doble y Lucifer tiene máxima prioridad) mete en el cono
  let best = Math.atan2(p.hy, p.hx), bs = -1;
  const bossUp = Boss.active() && Boss.S.alive;
  for (let i = 0; i < 72; i++) {
    const a = i * TAU / 72; let s = 0;
    enemies(e => { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < K.len && d > 1 && Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), a)) <= K.half) s += e.kind === 'cop' ? 2 : 1; });
    if (bossUp) {
      const bd = Math.hypot(Boss.S.x - p.x, Boss.S.y - p.y);
      if (bd < K.len + Boss.S.r && bd > 1 && Math.abs(angDiff(Math.atan2(Boss.S.y - p.y, Boss.S.x - p.x), a)) <= K.half + Math.atan2(Boss.S.r, bd)) s += 10;
    }
    if (s > bs) { bs = s; best = a; }
  }
  q.dir = best; q.targets = []; q.hitBoss = false;
  if (bossUp) {
    const bd = Math.hypot(Boss.S.x - p.x, Boss.S.y - p.y);
    if (bd < K.len + Boss.S.r && Math.abs(angDiff(Math.atan2(Boss.S.y - p.y, Boss.S.x - p.x), best)) <= K.half + Math.atan2(Boss.S.r, Math.max(bd, 1))) q.bossDist = Math.max(0, bd - Boss.S.r);
  }
  enemies(e => { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < K.len + e.r && Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), best)) <= K.half + Math.atan2(e.r, Math.max(d, 1))) q.targets.push({ e, d }); });
  q.targets.sort((a, b) => a.d - b.d); q.ti = 0;
  E.face(p, Math.cos(best), Math.sin(best), 0, true);
}
function hostia(q, dt) {
  const K = BESTIAL.hostia, p = world.player, ux = Math.cos(q.dir), uy = Math.sin(q.dir), T = K.stop;
  if (q.t < T) { // carga: tiempo parado, todo en negativo
    const u = ease(q.t / T);
    S.neg = 1; p.squash = 1 - 0.14 * u;
    p.x = q.x0 - ux * K.recoil * u; p.y = q.y0 - uy * K.recoil * u;
    camTo(1 + (K.zoom - 1) * u, p.x + ux * 50 * u, p.y + uy * 50 * u, -0.035 * Math.sign(ux || 1) * u);
    return 0;
  }
  if (!q.fired) { // suelta
    q.fired = true; S.neg = 0; S.flash = 0.07; p.squash = 1.1; shake(16, 0.5);
    p.x = q.x0 + ux * K.lunge; p.y = q.y0 + uy * K.lunge; confine(p);
    p.strikeT = 0; world.strike = { dir: q.dir, t: 0, sector: 2 * K.half, range: 90, side: 0, hostia: true };
    stampName('IVDICIVM!');
    const half = K.half;
    world.bullets = world.bullets.filter(b => { const d = Math.hypot(b.x - p.x, b.y - p.y); return !(d < K.len && Math.abs(angDiff(Math.atan2(b.y - p.y, b.x - p.x), q.dir)) <= half + 0.1); });
    for (const v of world.vehicles) if (v.kind === 'tank') { const d = Math.hypot(v.x - p.x, v.y - p.y); if (d < K.len + 40 && Math.abs(angDiff(Math.atan2(v.y - p.y, v.x - p.x), q.dir)) < half + 0.25) tankOut(v.x, v.y, 0); }
    sfx('bestial_hostia', { x: p.x, y: p.y, n: q.targets.length });
    music.bestial?.(q.kind, 'hit');
  }
  const r = (q.t - T) * K.front, list = [];
  while (q.ti < q.targets.length && q.targets[q.ti].d <= r) { const { e } = q.targets[q.ti++]; if (e.alive) list.push(kill1(e, q.dir + (E.random() - 0.5) * 0.5, e.id % 2 ? 1 : -1)); }
  if (!q.hitBoss && q.bossDist != null && r >= q.bossDist && Boss.active() && Boss.S.alive) {
    q.hitBoss = true;
    Boss.hurt(340, p.x, p.y, 'hostia');
    J.punch(14);
  }
  slay(q, list, { from: p, fling: K.fling, air: K.air });
  const s = q.t - T, u = clamp(s / (K.end - T), 0, 1);
  p.squash = 1 + 0.1 * Math.max(0, 1 - s / 0.12);
  camTo(1 + (K.zoom + 0.06 - 1) * (1 - out3(u)), p.x + ux * 60 * (1 - u), p.y + uy * 60 * (1 - u), 0.02 * Math.sin(s * 40) * (1 - u));
  if (q.t >= K.end) return end(), 1;
  if (s < 0.22) { G.update(dt * 0.9); return 0; }   // el mundo sigue parado; la carne no
  return 0.22 + 0.78 * ease(clamp((s - 0.22) / (K.end - T - 0.22), 0, 1));
}

// ─── BOMBA ───
function bombaInit(q, p) {
  const K = BESTIAL.bomba; q.targets = []; q.hitBoss = false;
  enemies(e => { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d <= K.R + e.r) q.targets.push({ e, d }); });
  q.targets.sort((a, b) => a.d - b.d); q.ti = 0;
  if (Boss.active() && Boss.S.alive) {
    const bd = Math.hypot(Boss.S.x - p.x, Boss.S.y - p.y);
    if (bd <= K.R + Boss.S.r) q.bossDist = Math.max(0, bd - Boss.S.r);
  }
}
function bomba(q, dt) {
  const K = BESTIAL.bomba, p = world.player, T = K.implode;
  if (q.t < T) { // implosión a cámara lenta: todo es arrastrado hacia él
    const u = q.t / T;
    for (const { e } of q.targets) if (e.alive) {
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1, v = K.pull * 2 * u / T * (0.4 + 0.6 * d / K.R);
      const s = Math.min(v * dt, Math.max(0, d - p.r - e.r - 2)); e.x += dx / d * s; e.y += dy / d * s; e.hurtT = u > 0.6 ? 0.05 : e.hurtT;
    }
    p.lift = 10 * ease(u); p.squash = 1 - 0.12 * ease(u);
    camTo(1 + (K.zoom - 1) * ease(u), p.x, p.y - 10, -0.04 * ease(u));
    return K.slow * (1 - u);
  }
  if (!q.fired) {
    q.fired = true; S.flash = 0.06; S.neg = 0.1; shake(20, 0.6);
    p.lift = 0; p.squash = 1.12;
    G.crater?.(p.x, p.y, (q.t * 1000) | 0);
    const r2 = K.R * K.R; world.bullets = world.bullets.filter(b => (b.x - p.x) ** 2 + (b.y - p.y) ** 2 > r2);
    tankOut(p.x, p.y, K.R);
    stampName('FVLMEN!');
    sfx('bestial_bomba', { x: p.x, y: p.y, n: q.targets.length });
    music.bestial?.(q.kind, 'blast');
  }
  if (S.neg > 0) S.neg -= dt;
  const s = q.t - T, r = s * K.ring, list = [];
  while (q.ti < q.targets.length && q.targets[q.ti].d <= r) { const { e } = q.targets[q.ti++]; if (e.alive) list.push(kill1(e, Math.atan2(e.y - p.y, e.x - p.x), e.id % 2 ? 1 : -1)); }
  if (!q.hitBoss && q.bossDist != null && r >= q.bossDist && Boss.active() && Boss.S.alive) {
    q.hitBoss = true;
    Boss.hurt(380, p.x, p.y, 'bomba');
    J.punch(16);
  }
  slay(q, list, { from: p, fling: K.fling, air: K.air });
  if (s > 0.35 && !q.rain) { q.rain = true; sfx('bestial_lluvia', { n: q.kn }); }
  const u = clamp(s / (K.end - T), 0, 1);
  p.squash = 1 + 0.12 * Math.max(0, 1 - s / 0.15);
  const z = 1 + (K.zoom + 0.08 - 1) * Math.exp(-s * 5) * (1 + 0.25 * Math.cos(s * 26));
  camTo(Math.max(1, z), p.x, p.y, 0.03 * Math.exp(-s * 6) * Math.sin(s * 30));
  if (q.t >= K.end) return end(), 1;
  if (s < 0.12) { G.update(dt); return 0; }   // golpe congelado: sólo la carne se mueve
  if (s < 0.65) return 0.3;
  return 0.3 + 0.7 * ease(clamp((s - 0.65) / (K.end - T - 0.65), 0, 1));
}

// ─── MATANZA ───
function matanzaInit(q, p) {
  const K = BESTIAL.matanza, cand = [];
  enemies(e => { cand.push({ e, s: Math.hypot(e.x - p.x, e.y - p.y) - (e.kind === 'cop' ? 260 : 0) - (e.loot ? 60 : 0) }); });
  cand.sort((a, b) => a.s - b.s);
  const pool = cand.slice(0, K.max).map(c => c.e), path = [];
  // recorrido: el vecino más cercano cada vez
  let x = p.x, y = p.y;
  while (pool.length) {
    let bi = 0, bd = Infinity;
    for (let i = 0; i < pool.length; i++) { const d = Math.hypot(pool[i].x - x, pool[i].y - y); if (d < bd) { bd = d; bi = i; } }
    const e = pool.splice(bi, 1)[0]; path.push(e); x = e.x; y = e.y;
  }
  // Lucifer como remate de la Matanza (3 cortes rápidos si hay pocos enemigos, o 1 gran corte final)
  if (Boss.active() && Boss.S.alive) {
    const strikes = path.length <= 3 ? 3 : 1;
    const perDmg = Math.round(360 / strikes);
    for (let k = 0; k < strikes; k++) path.push({ boss: true, dmg: perDmg, x: Boss.S.x, y: Boss.S.y, alive: true });
  }
  q.path = path; q.hop = 0; q.ht = 0; q.pause = 0; q.fx = p.x; q.fy = p.y; q.marks = path.map(e => ({ x: e.x, y: e.y }));
  q.slashes = []; q.ghosts = [];
}
function matanza(q, dt) {
  const K = BESTIAL.matanza, p = world.player, n = q.path.length;
  G.update(dt); // el mundo está parado; la carne vuela
  for (let i = q.slashes.length - 1; i >= 0; i--) if ((q.slashes[i].t += dt) > 0.35) q.slashes.splice(i, 1);
  for (let i = q.ghosts.length - 1; i >= 0; i--) if ((q.ghosts[i].t += dt) > 0.2) q.ghosts.splice(i, 1);
  if (q.t < K.lead) { camTo(1 + (K.zoom - 1) * ease(q.t / K.lead), p.x, p.y, 0); p.squash = 1 - 0.1 * ease(q.t / K.lead); return 0; }
  if (q.hop < n) {
    if (q.pause > 0) { q.pause -= dt; camTo(K.zoom + 0.04, p.x, p.y, 0); return 0; }
    const e = q.path[q.hop], dur = K.hop[0] + (K.hop[1] - K.hop[0]) * (n > 1 ? q.hop / (n - 1) : 0);
    const tx0 = e.boss ? Boss.S.x : e.x, ty0 = e.boss ? Boss.S.y : e.y;
    if (q.ht === 0) sfx('bestial_matanza_salto', { i: q.hop, n, x: tx0, y: ty0 });
    q.ht += dt;
    const dx = tx0 - q.fx, dy = ty0 - q.fy, d = Math.hypot(dx, dy) || 1, stop = e.boss ? Math.min(Boss.S.r + 14, d * 0.6) : Math.min(18, d * 0.5);
    const tx = tx0 - dx / d * stop, ty = ty0 - dy / d * stop, u = clamp(q.ht / dur, 0, 1), k = in2(u) * 0.35 + ease(u) * 0.65;
    p.x = q.fx + (tx - q.fx) * k; p.y = q.fy + (ty - q.fy) * k; p.lift = 14 * Math.sin(PI * u) * Math.min(1, d / 90);
    confine(p);
    p.squash = 1.08; E.face(p, dx, dy, 0, true); p.speed = 300; p.gait += dt * 6;
    if (q.ghosts.length < 10) q.ghosts.push({ x: p.x, y: p.y - p.lift, view: p.view, flip: p.flip, t: 0 });
    camTo(K.zoom, p.x, p.y, 0.012 * Math.sin(q.t * 18));
    if (u >= 1) {
      p.lift = 0; p.strikeT = 0; world.strike = { dir: Math.atan2(dy, dx), t: 0, sector: 1.6, range: 60, side: q.hop % 2 ? 1 : -1, matanza: true };
      if (e.boss) {
        if (Boss.active() && Boss.S.alive) Boss.hurt(e.dmg || 360, q.fx, q.fy, 'matanza');
        shake(10, 0.2); J.punch(9);
      } else if (e.alive) {
        slay(q, [kill1(e, Math.atan2(dy, dx) + (q.hop % 2 ? 0.5 : -0.5), q.hop % 2 ? 1 : -1)], { from: { x: q.fx, y: q.fy }, fling: K.fling, air: 1.3 });
      }
      if (!e.boss) { if (e.kind === 'cop' || q.hop === n - 1) shake(7, 0.14); else shake(5, 0.1); }
      q.slashes.push({ x: tx0, y: ty0, a: Math.atan2(dy, dx) + (q.hop % 2 ? 0.7 : -0.7), t: 0, i: q.hop });
      sfx('bestial_matanza_golpe', { i: q.hop, n, x: tx0, y: ty0, cop: e.kind === 'cop' || !!e.boss });
      q.fx = p.x; q.fy = p.y; q.hop++; q.ht = 0; q.pause = K.stop;
      if (q.hop >= n) { q.landT = q.t; }
    }
    return 0;
  }
  if (q.landT == null) q.landT = q.t;
  const s = q.t - q.landT;
  if (!q.landed) {
    q.landed = true; p.squash = 0.86; shake(11, 0.3); S.flash = 0.04;
    stampName('STRAGES!', n ? '×' + n : '');
    sfx('bestial_matanza_fin', { n, x: p.x, y: p.y });
    tankOut(p.x, p.y, 60);
  }
  p.squash = 1 - 0.14 * Math.max(0, 1 - s / 0.18);
  camTo(1 + (K.zoom - 1) * (1 - ease(clamp(s / K.end, 0, 1))), p.x, p.y, 0);
  if (s >= K.end) return end(), 1;
  if (s < 0.1) return 0;
  return 0.35 + 0.65 * ease(clamp((s - 0.1) / (K.end - 0.1), 0, 1));
}

// ── Cuadro (tiempo visible): sello, disparo automático, secuencia y cámara. Devuelve la escala de tiempo. ──
export function frame(dt) {
  if (ecstasy.active) return 1;
  if (S.flash > 0) S.flash -= dt;
  if (S.stamp && (S.stamp.t += dt) > 1.25) S.stamp = null;
  if (S.sealIn < 1) S.sealIn = Math.min(1, S.sealIn + dt / BESTIAL.seal.appear);
  const ph = world.phase;
  if (ph !== 'red') { if (S.seq) abort(); relax(dt); return 1; }
  if (!S.seq) {
    relax(dt);
    if (S.ready) {
      S.sealT += dt;
      const left = BESTIAL.auto - S.sealT;
      if (BESTIAL.auto > 1 && left <= 3 - S.warned && S.warned < 3) { S.warned++; sfx('ira_aviso', { left: Math.ceil(left) }); }
      if (S.sealT >= BESTIAL.auto && fire()) return 0;
    }
    return 1;
  }
  const q = S.seq;
  q.t += dt;
  const k = q.kind === 'hostia' ? hostia(q, dt) : q.kind === 'bomba' ? bomba(q, dt) : matanza(q, dt);
  if (S.seq) flushAudio(q, false);
  return k;
}
export function abort() {
  const q = S.seq; if (!q) return;
  S.seq = null; S.neg = 0; S.cam.z = 1; S.cam.rot = 0;
  world.player.squash = 1; world.player.lift = 0;
  G.holdDry(false); flushAudio(q, true);
  music.bestial?.(q.kind, 'end');
}
// Sin secuencia, la cámara vuelve a su sitio.
function relax(dt) { const c = S.cam, k = Math.min(1, dt * 10); c.z += (1 - c.z) * k; c.rot += (0 - c.rot) * k; if (Math.abs(c.z - 1) < 1e-3) c.z = 1; if (Math.abs(c.rot) < 1e-4) c.rot = 0; }
function camTo(z, x, y, rot) {
  const c = S.cam;
  if (view.reduced) { c.z = 1; c.rot = 0; return; }
  c.z = Math.max(1, z); c.x = x; c.y = y; c.rot = rot;
}
function stampName(text, sub = '') { S.stamp = { text, sub, t: 0 }; }

// Paso de simulación: tanqueta fuera de combate.
export function step(dt) {
  for (const v of world.vehicles) if (v.out > 0 && (v.out -= dt) <= 0) { v.out = 0; sfx('tanqueta_vuelve', { x: v.x, y: v.y }); }
}

// ── Cámara y dibujo ──
export function camera(c) {
  const k = S.cam; if (k.z === 1 && !k.rot) return;
  c.translate(k.x, k.y); c.rotate(k.rot); c.scale(k.z, k.z); c.translate(-k.x, -k.y);
}
// Sobre el mundo (con la cámara puesta): negativo del tiempo parado, el protagonista en positivo encima,
// efectos de la secuencia en tinta de botín; después, en pantalla, destello y nombre del ataque.
export function drawOver(c, pal, t) {
  const q = S.seq;
  if (q) FX.bestialWorld(c, pal, t, q, S);
  FX.bestialScreen(c, pal, t, S);
}
