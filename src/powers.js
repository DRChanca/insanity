// Poderes por matar (DESIGN «Ampliación 2 · Poderes»). Sólo en rojo; permanentes hasta morir. Cada escalón
// cambia de verdad cómo pelea el protagonista y se anuncia con un sello con su nombre (1 s) en el HUD:
//   I   SIEGA          el arco pasa de 132° a 200° y de 55 a 62 px.
//   II  ACOMETIDA      si nadie está a tiro, se lanza contra el más cercano (≤ 150 px) y golpea al llegar.
//   III LANZA          cada golpe sigue en línea 160 px más allá del arco y hiere a todo lo que hay en ella.
//   IV  TRUENO         al entrar en frenesí, una onda de choque (175 px) despedaza y empuja.
//   V   CUATRO BRAZOS  un segundo par de brazos: la recarga baja al 55 % y los golpes alternan de lado.
//   VI  ESPEJO         en frenesí, las balas rebotan en él y vuelven al tirador.
//   VII AURA           quien le toca (+9 px) recibe 120 de daño por segundo, sin escudo que valga.
import { POWERS, ATTACK, PLAYER } from './config.js';
import { world } from './world.js';
import { view, confine } from './view.js';
import { joy } from './input.js';
import * as E from './entities.js';
import * as Pz from './police.js';
import * as G from './gore.js';
import * as H from './horde.js';
import * as L from './loot.js';
import * as Boss from './boss.js';
import * as J from './juice.js';
import { S as ecstasy } from './ecstasy.js';
import { kills, hurtEnemy, shake } from './combat.js';
import { sfx } from './sfxgate.js';
import { music } from './audio/music.js';
import { angDiff, PI } from './util.js';

const T = POWERS.tiers, IDX = Object.fromEntries(T.map((t, i) => [t.key, i]));
// Estado visible para el dibujo (art/fx.js lo lee): sello, fantasmas de la embestida, líneas de la lanza,
// ondas del trueno, destellos del espejo.
export const S = { tier: 0, stamp: null, lunge: null, lungeCd: 0, ghosts: [], strokes: [], waves: [], flashes: [], auraT: 0, auraHit: 0, ghostT: 0 };
export function reset() {
  Object.assign(S, { tier: 0, stamp: null, lungeCd: 0, auraT: 0 });
  clearScene();
}
export function clearScene() {
  Object.assign(S, { lunge: null, auraHit: 0, ghostT: 0 });
  S.ghosts.length = S.strokes.length = S.waves.length = S.flashes.length = 0;
}
export const tier = () => S.tier;
export const tiers = T;
export const has = k => S.tier > IDX[k] && world.phase === 'red' && !ecstasy.active;

// Desbloqueo por bajas de la partida.
export function check() {
  while (S.tier < T.length && world.kills >= T[S.tier].at) {
    const i = S.tier++;
    S.stamp = { i, t: 0 };
    sfx('poder_sello', { tier: i + 1, key: T[i].key, name: T[i].name });
    music.power?.(i + 1);
    if (world.player) J.ring(world.player.x, world.player.y, 120, { r0: 12, dur: 0.4, color: 'gold' });
    J.punch(7);
  }
}
// Depuración: escalón directo.
export function grant(n) { S.tier = Math.max(0, Math.min(T.length, n)); S.stamp = S.tier ? { i: S.tier - 1, t: 0 } : null; }

// Parámetros del golpe con los poderes y la furia del botín.
export function strikeParams() {
  let range = ATTACK.range, sector = ATTACK.sector, cdMul = L.cdMul();
  if (has('siega')) { range = POWERS.siega.range; sector = POWERS.siega.sector; }
  if (has('brazos')) cdMul *= POWERS.brazos.cd;
  return { range, sector, cdMul };
}

// ── II · ACOMETIDA: sustituye al movimiento del mando mientras dura ──
export function lungeStep(dt) {
  const p = world.player, K = POWERS.acometida;
  if (S.lungeCd > 0) S.lungeCd -= dt;
  if (S.lunge) return lungeMove(dt);
  if (!has('acometida') || S.lungeCd > 0 || p.cd > 0 || p.push) return false;
  const range = strikeParams().range;
  let best = null, bd = Infinity, isBoss = false;
  for (const e of H.gather(p.x, p.y, K.reach + 20)) {
    if (e.entering > 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d <= range + 2) return false;                  // alguien a tiro: golpea, no embiste
    if (d > K.reach || d >= bd) continue;
    if (e.tier === 3 && Pz.shielded(e, p.x, p.y)) continue; // contra un escudo de frente, no
    best = e; bd = d; isBoss = false;
  }
  if (Boss.active() && Boss.S.alive) {
    const d = Math.hypot(Boss.S.x - p.x, Boss.S.y - p.y);
    if (d <= range + Boss.S.r + 2) return false;
    if (d <= K.reach + Boss.S.r && d - Boss.S.r < bd) { best = Boss.S; bd = d; isBoss = true; }
  }
  if (!best) return false;
  // El mando manda: si el pulgar empuja lejos del objetivo (huir), no hay embestida.
  if (joy.active && joy.mag > 0.2) { const a = Math.atan2(best.y - p.y, best.x - p.x), j = Math.atan2(joy.dy, joy.dx); if (Math.abs(angDiff(a, j)) > K.aim) return false; }
  S.lunge = { e: best, t: 0, x0: p.x, y0: p.y, boss: isBoss };
  S.lungeCd = K.cd;
  sfx('poder_acometida', { x: p.x, y: p.y, d: bd });
  return lungeMove(dt);
}
function lungeMove(dt) {
  const p = world.player, K = POWERS.acometida, l = S.lunge, e = l.e;
  l.t += dt;
  if (!e.alive || l.t > 0.4) { S.lunge = null; return false; }
  const stop = l.boss ? K.stop + Boss.S.r : K.stop;
  const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1, step = K.speed * dt;
  const go = Math.min(step, Math.max(0, d - stop));
  const ox = p.x, oy = p.y;
  p.x += dx / d * go; p.y += dy / d * go; confine(p);
  E.face(p, dx, dy, 0, true); E.gait(p, K.speed, PLAYER.speed, dt);
  G.tread(p, Math.hypot(p.x - ox, p.y - oy));
  if ((S.ghostT -= dt) <= 0) { S.ghostT = 0.028; ghost(p); }
  if (d - go <= stop + 0.5) { S.lunge = null; p.cd = 0; } // llega: el golpe sale en este mismo paso
  return true;
}
function ghost(p) {
  if (S.ghosts.length > 8) S.ghosts.shift();
  S.ghosts.push({ x: p.x, y: p.y, view: p.view, flip: p.flip, gait: p.gait, speed: p.speed, t: 0 });
}

// ── III · LANZA: línea más allá del arco. Devuelve true si alcanzó a alguien ──
const lineTmp = [];
export function pierce(dir, dmg, range, killed, id) {
  const K = POWERS.lanza, p = world.player, ux = Math.cos(dir), uy = Math.sin(dir), len = range + K.len;
  let any = false, far = 0;
  for (const e of H.gather(p.x + ux * len / 2, p.y + uy * len / 2, len / 2 + 24, lineTmp)) {
    if (e.entering > 0 || e._hit === id || !e.alive) continue;
    const t = (e.x - p.x) * ux + (e.y - p.y) * uy; if (t <= 0 || t > len + e.r) continue;
    if (Math.abs((e.x - p.x) * uy - (e.y - p.y) * ux) > K.width + e.r) continue;
    e._hit = id;
    const r = hurtEnemy(e, dmg, p.x, p.y, { shield: true, knock: 12 });
    if (r === false) { far = Math.max(far, t); continue; }
    any = true; far = Math.max(far, t);
    if (r) killed.push({ ...r, d: t });
  }
  if (Boss.active() && Boss.S.alive && Boss.S._hit !== id) {
    const t = (Boss.S.x - p.x) * ux + (Boss.S.y - p.y) * uy;
    if (t > 0 && t <= len + Boss.S.r && Math.abs((Boss.S.x - p.x) * uy - (Boss.S.y - p.y) * ux) <= K.width + Boss.S.r) {
      Boss.S._hit = id;
      Boss.hurt(dmg * 1.15, p.x, p.y, 'lanza');
      any = true; far = Math.max(far, t);
    }
  }
  if (S.strokes.length > 6) S.strokes.shift();
  S.strokes.push({ x: p.x, y: p.y, dir, len: any ? Math.max(far + 22, range + 30) : len, t: 0, hit: any });
  if (any) sfx('poder_lanza', { x: p.x, y: p.y });
  return any;
}

// ── IV · TRUENO: onda al entrar en frenesí ──
export function onFrenzy() {
  if (!has('trueno')) return;
  const p = world.player, K = POWERS.trueno;
  S.waves.push({ x: p.x, y: p.y, r: 0, t: 0, hit: new Set(), done: false });
  world.hitstop = Math.max(world.hitstop, K.hitstop); shake(...K.shake);
  sfx('poder_trueno', { x: p.x, y: p.y });
  music.duck?.('rip', 6);
}

// ── VI · ESPEJO: la bala que toca al jugador en frenesí vuelve al tirador ──
export function reflect(b) {
  if (!has('espejo') || !world.frenzy || b.player) return false;
  const K = POWERS.espejo;
  const o = b.boss && Boss.active() && Boss.S.alive ? Boss.S : (b.owner && b.owner.alive ? b.owner : null);
  let a = o ? Math.atan2(o.y - b.y, o.x - b.x) : b.a + PI;
  a += (E.random() * 2 - 1) * K.spread;
  const sp = Math.hypot(b.vx, b.vy) * K.speed;
  Object.assign(b, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a, player: true, dmg: b.dmg * K.dmg, owner: null, whiz: true });
  flash(b.x, b.y, a);
  sfx('poder_espejo', { x: b.x, y: b.y });
  return true;
}
// El tiro del Ojo no tiene bala: el espejo lo anula (el francotirador no muere).
export function reflectSniper() {
  if (!has('espejo') || !world.frenzy) return false;
  const p = world.player; flash(p.x, p.y - 20, 0); sfx('poder_espejo', { x: p.x, y: p.y, sniper: true });
  return true;
}
function flash(x, y, a) { if (S.flashes.length > 8) S.flashes.shift(); S.flashes.push({ x, y, a, t: 0 }); }

// ── Paso (rojo): ondas, aura y relojes de los efectos ──
const auraTmp = [];
export function step(dt) {
  const p = world.player;
  if (S.stamp && (S.stamp.t += dt) > POWERS.stamp + 0.2) S.stamp = null;
  for (let i = S.ghosts.length - 1; i >= 0; i--) if ((S.ghosts[i].t += dt) > 0.22) S.ghosts.splice(i, 1);
  for (let i = S.strokes.length - 1; i >= 0; i--) if ((S.strokes[i].t += dt) > POWERS.lanza.show) S.strokes.splice(i, 1);
  for (let i = S.flashes.length - 1; i >= 0; i--) if ((S.flashes[i].t += dt) > 0.2) S.flashes.splice(i, 1);
  // ondas del trueno: hieren al pasar el frente
  for (let i = S.waves.length - 1; i >= 0; i--) {
    const w = S.waves[i], K = POWERS.trueno;
    w.t += dt;
    if (!w.done) {
      w.r = Math.min(K.R, w.r + K.speed * dt);
      const dead = [];
      for (const e of H.gather(w.x, w.y, w.r + 20)) {
        if (w.hit.has(e) || e.entering > 0) continue;
        const d = Math.hypot(e.x - w.x, e.y - w.y); if (d > w.r) continue;
        w.hit.add(e);
        const r = hurtEnemy(e, K.dmg, w.x, w.y, { knock: K.knock });
        if (r) dead.push({ ...r, d, variant: 'desgarro', side: e.id % 2 ? 1 : -1 });
      }
      if (!w.hitBoss && Boss.active() && Boss.S.alive && Math.hypot(Boss.S.x - w.x, Boss.S.y - w.y) <= w.r + Boss.S.r) {
        w.hitBoss = true;
        Boss.hurt(K.dmg * 1.8, w.x, w.y, 'trueno');
      }
      if (dead.length) kills(dead, { from: w, fling: 1.25, lod: i => (i < 6 ? 1 : 0.6) });
      if (w.r >= K.R) w.done = true;
    }
    if (w.t > K.R / K.speed + 0.25) S.waves.splice(i, 1);
  }
  // aura: daño continuo a quien la toca
  if (has('aura')) {
    const K = POWERS.aura, dead = [];
    S.auraT += dt;
    let touching = 0;
    for (const e of H.gather(p.x, p.y, p.r + K.reach + 24, auraTmp)) {
      if (e.entering > 0 || !e.alive) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > p.r + e.r + K.reach) continue;
      touching++;
      const imp = (e._auraT = (e._auraT || 0) + dt) > 0.14; if (imp) e._auraT = 0;
      const r = hurtEnemy(e, K.dps * dt, p.x, p.y, { impact: imp });
      if (r) dead.push({ ...r, d, variant: 'desgarro', side: e.id % 2 ? 1 : -1 });
    }
    if (Boss.active() && Boss.S.alive && Math.hypot(Boss.S.x - p.x, Boss.S.y - p.y) <= p.r + Boss.S.r + K.reach) {
      touching++;
      Boss.hurt(K.dps * dt, p.x, p.y, 'aura');
    }
    if (touching) { S.auraHit = 0.12; sfx('poder_aura', { x: p.x, y: p.y, n: touching }); } else if (S.auraHit > 0) S.auraHit -= dt;
    if (dead.length) kills(dead, { lod: () => K.lod, fling: 1.2 });
  }
}
