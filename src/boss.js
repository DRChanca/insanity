// Jefe Final: LUCIFER — Emperador del Reino Doloroso (Círculo IX · Cocito).
// Tres fases escalonadas (3 600 HP), ataques siempre telegrafiados (>= 0,7 s), invocación de súbditos
// para alimentar curas/Modo Demonio/botín y secuencia de muerte de 3,2 s con 5 explosiones.
import { W, LIMITS, CONTACT } from './config.js';
import { world } from './world.js';
import { view, confine } from './view.js';
import * as E from './entities.js';
import * as H from './horde.js';
import * as L from './loot.js';
import * as J from './juice.js';
import { S as ecstasy } from './ecstasy.js';
import { sfx } from './sfxgate.js';
import { music } from './audio/music.js';
import { clamp, PI, TAU } from './util.js';

const MAX_HP = 3600;
const DEATH_DUR = 3.2;
const BLAST_SCHEDULE = [
  { at: 0.0, ox: -22, oy: -18, r: 68, dur: 0.65 },
  { at: 0.58, ox: 26, oy: -8, r: 78, dur: 0.65 },
  { at: 1.18, ox: -16, oy: 20, r: 90, dur: 0.68 },
  { at: 1.82, ox: 14, oy: -24, r: 108, dur: 0.72 },
  { at: 2.48, ox: 0, oy: 0, r: 156, dur: 0.75 },
];

const PHASE_META = {
  1: { title: 'LVCIFER · GRADVS I', sub: 'SOLIVM GLACIEI' },
  2: { title: 'LVCIFER · GRADVS II', sub: 'TRES FACIES PRODITIONIS' },
  3: { title: 'LVCIFER · GRADVS III', sub: 'IMPERATOR ABYSSI' },
};

export const S = {
  active: false,
  alive: false,
  dead: false,
  deathDone: false,
  x: 195,
  y: 260,
  r: 38,
  hp: 0,
  maxHp: MAX_HP,
  phase: 1,
  state: 'idle',
  t: 0,
  stateT: 0,
  hurtT: 9,
  wingPhase: 0,
  telegraphs: [],
  hazards: [],
  deathT: 0,
  deathBlasts: [],
  phaseBanner: null,
};

let hurtPlayerFn = null;
let atkCd = 1.15;
let patternIdx = 0;
let burstLeft = 0;
let burstT = 0;
let chargeDir = { x: 0, y: 1 };
let trailAcc = 0;
let blastsFired = 0;
let auraAcc = 0;
let auraPopT = 0;
let hitSfxT = 0;

export function setHurtPlayer(fn) {
  hurtPlayerFn = typeof fn === 'function' ? fn : null;
}

export const active = () => S.active;

function fieldBox() {
  const f = view.field;
  if (f && f.x1 > f.x0 + 60 && f.y1 > f.y0 + 60) return f;
  return { x0: 32, x1: W - 32, y0: 127, y1: (view.H || 844) - 39 };
}

function clampBossPos() {
  const f = fieldBox();
  S.x = clamp(S.x, f.x0 + S.r + 4, f.x1 - S.r - 4);
  S.y = clamp(S.y, f.y0 + S.r + 4, f.y1 - S.r - 4);
}

export function reset() {
  Object.assign(S, {
    active: false,
    alive: false,
    dead: false,
    deathDone: false,
    x: 195,
    y: 260,
    r: 38,
    hp: 0,
    maxHp: MAX_HP,
    phase: 1,
    state: 'idle',
    t: 0,
    stateT: 0,
    hurtT: 9,
    wingPhase: 0,
    deathT: 0,
    phaseBanner: null,
  });
  S.telegraphs.length = 0;
  S.hazards.length = 0;
  S.deathBlasts.length = 0;
  atkCd = 1.15;
  patternIdx = 0;
  burstLeft = 0;
  burstT = 0;
  trailAcc = 0;
  blastsFired = 0;
  auraAcc = 0;
  auraPopT = 0;
  hitSfxT = 0;
}

export function spawn() {
  reset();
  const f = fieldBox();
  S.active = true;
  S.alive = true;
  S.dead = false;
  S.deathDone = false;
  S.x = clamp(view.C?.x || 195, f.x0 + S.r + 8, f.x1 - S.r - 8);
  S.y = clamp(260, f.y0 + S.r + 16, f.y1 - 150);
  S.hp = MAX_HP;
  S.maxHp = MAX_HP;
  S.phase = 1;
  S.state = 'idle';
  S.t = 0;
  S.stateT = 0;
  S.hurtT = 9;
  S.phaseBanner = { phase: 1, title: PHASE_META[1].title, sub: PHASE_META[1].sub, t: 0, dur: 2.2 };
  J.banner(PHASE_META[1].title, PHASE_META[1].sub, 'bone');
  J.ring(S.x, S.y, 130, { r0: 18, dur: 0.5, color: 'bone' });
  J.punch(8);
  return S;
}

export function resize(pt) {
  if (!S.active) return;
  pt(S, 'x', 'y');
  for (const tg of S.telegraphs) pt(tg, 'x', 'y');
  for (const hz of S.hazards) pt(hz, 'x', 'y');
  for (const bl of S.deathBlasts) pt(bl, 'x', 'y');
}

function canHurtPlayer() {
  const p = world.player;
  if (!p || world.phase !== 'red') return false;
  if (ecstasy.active || p.invuln > 0) return false;
  return true;
}

function hitPlayer(dmg, fx, fy, src) {
  if (!hurtPlayerFn) return false;
  return hurtPlayerFn(dmg, fx, fy, 'contact', 0, 1, src);
}

function pushPlayerSafe() {
  const p = world.player;
  if (!p) return;
  let dx = p.x - S.x, dy = p.y - S.y, d = Math.hypot(dx, dy);
  if (d < 135) {
    if (d < 1e-4) { dx = 0; dy = 1; d = 1; }
    const dist = 135 - d;
    p.x += (dx / d) * dist;
    p.y += (dy / d) * dist;
    confine(p);
    p.invuln = Math.max(p.invuln, CONTACT.invuln * 0.8);
  }
  world.bullets = world.bullets.filter(b => b.player);
}

function dropPhaseLoot(phase) {
  const f = fieldBox();
  const types = phase === 2 ? ['vida', 'iman', 'furia'] : ['vida', 'iman', 'locura', 'nova'];
  for (let i = 0; i < types.length; i++) {
    const a = (i / types.length) * TAU + 0.5;
    const tx = clamp(S.x + Math.cos(a) * 86, f.x0 + 18, f.x1 - 18);
    const ty = clamp(S.y + Math.sin(a) * 86, f.y0 + 18, f.y1 - 18);
    L.drop(types[i], S.x, S.y, tx, ty);
  }
}

function summonMinions(count) {
  const aliveCivs = H.civilCount();
  const room = Math.max(0, 14 - aliveCivs);
  const n = Math.min(count, room);
  if (n <= 0) return;
  const f = fieldBox(), p = world.player;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + E.random() * 0.6;
    const x = clamp(S.x + Math.cos(a) * 120, f.x0 + 16, f.x1 - 16);
    const y = clamp(S.y + Math.sin(a) * 120, f.y0 + 16, f.y1 - 16);
    if (p && Math.hypot(x - p.x, y - p.y) < 75) {
      H.spawnMinion(clamp(f.x0 + 20 + E.random() * (f.x1 - f.x0 - 40), f.x0 + 12, f.x1 - 12), f.y1 - 16);
    } else {
      H.spawnMinion(x, y);
    }
  }
}

function enterPhase(nextPhase) {
  S.phase = nextPhase;
  S.state = 'phase_shift';
  S.stateT = 0;
  S.telegraphs.length = 0;
  S.hazards.length = 0;
  burstLeft = 0;
  atkCd = nextPhase === 3 ? 0.85 : 1.05;
  const meta = PHASE_META[nextPhase];
  S.phaseBanner = { phase: nextPhase, title: meta.title, sub: meta.sub, t: 0, dur: 2.3 };
  music.boss?.(nextPhase);
  sfx('boss_fase', { phase: nextPhase, x: S.x, y: S.y });
  J.banner(meta.title, meta.sub, nextPhase === 3 ? 'gold' : 'red');
  J.ring(S.x, S.y, 165, { r0: 20, dur: 0.48, color: 'gold' });
  J.punch(12);
  pushPlayerSafe();
  dropPhaseLoot(nextPhase);
  summonMinions(nextPhase === 3 ? 5 : 4);
}

function fireDeathBlast(spec) {
  const bx = S.x + spec.ox;
  const by = S.y + spec.oy;
  S.deathBlasts.push({ x: bx, y: by, r: spec.r, t: 0, dur: spec.dur });
  J.ring(bx, by, spec.r * 1.15, { r0: 12, dur: 0.45, color: spec.r > 120 ? 'gold' : 'bone' });
  J.punch(spec.r > 120 ? 16 : 9);
  sfx('boss_golpe', { dmg: 500, death: true, x: bx, y: by });
}

function triggerDeath() {
  S.hp = 0;
  S.alive = false;
  S.dead = true;
  S.deathDone = false;
  S.deathT = 0;
  S.state = 'dying';
  S.stateT = 0;
  S.telegraphs.length = 0;
  S.hazards.length = 0;
  S.deathBlasts.length = 0;
  blastsFired = 0;
  burstLeft = 0;
  world.bullets = world.bullets.filter(b => b.player);
  music.boss?.('death');
  sfx('boss_muerte', { x: S.x, y: S.y });
  J.banner('LVCIFER CECIDIT!', 'IMPERATOR ABYSSI VICTVS EST', 'gold');
  J.punch(16);
  // Primera explosión inmediata (0 s); las 4 siguientes escalonadas hasta 3,2 s
  fireDeathBlast(BLAST_SCHEDULE[0]);
  blastsFired = 1;
}

// Etiquetas latinas de los golpes fuertes (las claves internas no cambian).
const HIT_TAG = {
  espejo: 'SPECVLVM', bomba: 'FVLMEN', hostia: 'IVDICIVM', matanza: 'STRAGES', trueno: 'TONITRVS',
  lanza: 'HASTA', acometida: 'IMPETVS', nova: 'NOVA', aura: 'AVRA', demon: 'DAEMON', strike: 'ICTVS', debug: 'PROBATIO',
};
const hitTag = tag => HIT_TAG[tag] || 'ICTVS';
export function hurt(dmg, fx = S.x, fy = S.y, tag = 'strike') {
  if (!S.active || !S.alive || !dmg || dmg <= 0) return false;
  S.hp = Math.max(0, S.hp - dmg);
  S.hurtT = 0;

  const heavy = dmg >= 90 || tag === 'hostia' || tag === 'bomba' || tag === 'matanza' || tag === 'nova' || tag === 'trueno' || tag === 'combo3' || tag === 'espejo';
  if (tag === 'aura') {
    auraAcc += dmg;
    if (auraPopT <= 0 && auraAcc >= 14) {
      J.popup(S.x + (E.random() - 0.5) * 34, S.y - S.r - 4, String(Math.round(auraAcc)), {
        color: 'ink', scale: 0.9, dur: 0.55,
      });
      auraAcc = 0;
      auraPopT = 0.16;
    }
  } else {
    const ox = (E.random() - 0.5) * 36;
    const oy = -S.r - 6 + (E.random() - 0.5) * 14;
    J.popup(S.x + ox, S.y + oy, Math.round(dmg) + (heavy ? '!' : ''), {
      sub: heavy && tag !== 'combo3' ? hitTag(tag) : '',
      color: heavy ? 'gold' : tag === 'demon' ? 'bone' : 'ink',
      scale: heavy ? 1.32 : 1.0,
      dur: heavy ? 0.85 : 0.62,
    });
  }

  if (heavy) {
    J.ring(S.x, S.y, 72, { r0: 14, dur: 0.28, color: 'gold' });
    J.punch(tag === 'hostia' || tag === 'bomba' ? 11 : 6);
  }
  if (hitSfxT <= 0 || heavy) {
    hitSfxT = 0.08;
    sfx('boss_golpe', { dmg, tag, phase: S.phase, hp: S.hp, x: S.x, y: S.y });
  }

  if (S.hp <= 0) {
    triggerDeath();
    return true;
  }

  const ratio = S.hp / S.maxHp;
  if (S.phase === 1 && ratio <= 2 / 3) {
    enterPhase(ratio <= 1 / 3 ? 3 : 2);
  } else if (S.phase === 2 && ratio <= 1 / 3) {
    enterPhase(3);
  }
  return true;
}

// ── Patrones de ataque por fase ──
function aimAngle() {
  const p = world.player;
  return p ? Math.atan2(p.y - S.y, p.x - S.x) : PI / 2;
}

function addTelegraph(tg) {
  if (S.telegraphs.length >= 8) S.telegraphs.shift();
  S.telegraphs.push(tg);
}

function addHazard(hz) {
  if (S.hazards.length >= 20) S.hazards.shift();
  S.hazards.push(hz);
}

function spawnIceFan(count, spread, speed) {
  const base = aimAngle();
  for (let i = 0; i < count; i++) {
    const u = count > 1 ? i / (count - 1) - 0.5 : 0;
    const a = base + u * spread;
    if (world.bullets.length >= LIMITS.bullets) world.bullets.shift();
    world.bullets.push({
      x: S.x + Math.cos(a) * (S.r + 4),
      y: S.y + Math.sin(a) * (S.r + 4),
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      a,
      dmg: 14,
      owner: null,
      boss: true,
      ice: true,
      whiz: false,
      age: 0,
    });
  }
  sfx('boss_rafaga', { x: S.x, y: S.y, phase: S.phase });
}

function startAttack() {
  const p = world.player;
  const px = p ? p.x : 195, py = p ? p.y : 520;
  const calm = view.reduced ? 1.18 : 1;

  if (S.phase === 1) {
    const pick = patternIdx++ % 3;
    if (pick === 0) {
      // Barrido helado (rayo telegrafiado >= 0.8s)
      S.state = 'cast'; S.stateT = 0;
      const a = aimAngle();
      addTelegraph({ kind: 'ray', x: S.x, y: S.y, angle: a, len: 430, r: 22, t: 0, dur: 0.85 * calm });
      atkCd = 1.9 * calm;
    } else if (pick === 1) {
      // Anillo de escarcha alrededor de Lucifer o del jugador
      S.state = 'cast'; S.stateT = 0;
      addTelegraph({ kind: 'ring', x: px, y: py, angle: 0, len: 0, r: 84, t: 0, dur: 0.85 * calm });
      addTelegraph({ kind: 'ring', x: S.x, y: S.y, angle: 0, len: 0, r: 105, t: 0, dur: 0.9 * calm });
      atkCd = 1.95 * calm;
    } else {
      // Invocar súbditos si faltan + rayo doble abierto
      S.state = 'summon'; S.stateT = 0;
      if (H.civilCount() < 8) summonMinions(4);
      const a = aimAngle();
      addTelegraph({ kind: 'ray', x: S.x, y: S.y, angle: a - 0.32, len: 420, r: 20, t: 0, dur: 0.85 * calm });
      addTelegraph({ kind: 'ray', x: S.x, y: S.y, angle: a + 0.32, len: 420, r: 20, t: 0, dur: 0.85 * calm });
      atkCd = 2.0 * calm;
    }
    return;
  }

  if (S.phase === 2) {
    const pick = patternIdx++ % 3;
    if (pick === 0) {
      // Ráfaga de proyectiles helados (3 andanadas)
      S.state = 'barrage'; S.stateT = 0;
      burstLeft = 3;
      burstT = 0.05;
      atkCd = 2.05 * calm;
    } else if (pick === 1) {
      // Fisuras cruzadas sobre la posición del jugador (alineadas 0..len con art/bossfx.js)
      S.state = 'cast'; S.stateT = 0;
      const base = (patternIdx % 2) ? PI / 4 : 0;
      const len = 260;
      for (const ang of [base, base + PI / 2]) {
        addTelegraph({
          kind: 'fissure',
          x: px - Math.cos(ang) * (len * 0.5),
          y: py - Math.sin(ang) * (len * 0.5),
          angle: ang,
          len,
          r: 22,
          t: 0,
          dur: 0.85 * calm,
        });
      }
      atkCd = 1.85 * calm;
    } else {
      // Anillo + súbditos
      S.state = 'summon'; S.stateT = 0;
      if (H.civilCount() < 9) summonMinions(5);
      addTelegraph({ kind: 'ring', x: px, y: py, angle: 0, len: 0, r: 92, t: 0, dur: 0.8 * calm });
      addTelegraph({ kind: 'ray', x: S.x, y: S.y, angle: aimAngle(), len: 440, r: 22, t: 0, dur: 0.82 * calm });
      atkCd = 1.85 * calm;
    }
    return;
  }

  // Fase 3: EMPERADOR DEL ABISMO
  const pick = patternIdx++ % 3;
  if (pick === 0) {
    // Doble rayo + anillo
    S.state = 'cast'; S.stateT = 0;
    const a = aimAngle();
    addTelegraph({ kind: 'ray', x: S.x, y: S.y, angle: a - 0.28, len: 450, r: 22, t: 0, dur: 0.78 * calm });
    addTelegraph({ kind: 'ray', x: S.x, y: S.y, angle: a + 0.28, len: 450, r: 22, t: 0, dur: 0.78 * calm });
    addTelegraph({ kind: 'ring', x: px, y: py, angle: 0, len: 0, r: 88, t: 0, dur: 0.82 * calm });
    atkCd = 1.65 * calm;
  } else if (pick === 1) {
    // Embestida helada telegrafiada que deja estela de hielo
    S.state = 'charge_warn'; S.stateT = 0;
    const a = aimAngle();
    chargeDir = { x: Math.cos(a), y: Math.sin(a) };
    addTelegraph({ kind: 'ray', x: S.x, y: S.y, angle: a, len: 300, r: 30, t: 0, dur: 0.78 * calm });
    atkCd = 2.1 * calm;
  } else {
    // Ráfaga radial + lluvia de súbditos y orbes
    S.state = 'barrage'; S.stateT = 0;
    burstLeft = 2;
    burstT = 0.05;
    if (H.civilCount() < 10) summonMinions(5);
    if (L.S.items.length < 4) {
      const f = fieldBox();
      const type = E.random() < 0.45 ? 'vida' : E.random() < 0.7 ? 'iman' : 'furia';
      L.drop(type, S.x, S.y, clamp(px + (E.random() - 0.5) * 140, f.x0 + 18, f.x1 - 18), clamp(py + (E.random() - 0.5) * 140, f.y0 + 18, f.y1 - 18));
    }
    atkCd = 1.75 * calm;
  }
}

function triggerTelegraph(tg) {
  if (tg.kind === 'ring') {
    addHazard({ kind: 'shock', x: tg.x, y: tg.y, r: tg.r, t: 0, dur: 0.42 });
    J.ring(tg.x, tg.y, tg.r * 1.1, { r0: 12, dur: 0.34, color: 'bone' });
    J.punch(5.5);
    sfx('boss_golpe', { kind: 'ring', x: tg.x, y: tg.y });
    return;
  }
  if (tg.kind === 'ray') {
    const ux = Math.cos(tg.angle), uy = Math.sin(tg.angle);
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const d = (tg.len * i) / steps;
      addHazard({ kind: 'ice_burst', x: tg.x + ux * d, y: tg.y + uy * d, r: tg.r + 4, t: 0, dur: 0.38 });
    }
    J.punch(6);
    sfx('boss_rayo', { x: tg.x, y: tg.y });
    return;
  }
  if (tg.kind === 'fissure') {
    const ux = Math.cos(tg.angle), uy = Math.sin(tg.angle);
    const steps = 6;
    for (let k = 0; k <= steps; k++) {
      const d = (tg.len * k) / steps;
      addHazard({ kind: 'ice_burst', x: tg.x + ux * d, y: tg.y + uy * d, r: tg.r + 3, t: 0, dur: 0.44 });
    }
    J.ring(tg.x + ux * tg.len * 0.5, tg.y + uy * tg.len * 0.5, 76, { r0: 8, dur: 0.34, color: 'bone' });
    J.punch(6.5);
    sfx('boss_fisura', { x: tg.x, y: tg.y });
  }
}

function stepMovement(dt) {
  const f = fieldBox(), p = world.player;
  if (S.state === 'charge_warn') {
    if (S.stateT >= (view.reduced ? 0.92 : 0.78)) {
      S.state = 'charge';
      S.stateT = 0;
      trailAcc = 0;
      sfx('boss_embestida', { x: S.x, y: S.y });
    }
    return;
  }
  if (S.state === 'charge') {
    const spd = view.reduced ? 260 : 340;
    S.x += chargeDir.x * spd * dt;
    S.y += chargeDir.y * spd * dt;
    clampBossPos();
    trailAcc += dt;
    if (trailAcc >= 0.09) {
      trailAcc = 0;
      addHazard({ kind: 'trail', x: S.x, y: S.y, r: 22, t: 0, dur: 1.55 });
    }
    if (S.stateT >= 0.62) {
      S.state = 'recover';
      S.stateT = 0;
    }
    return;
  }
  if (S.state === 'recover' || S.state === 'phase_shift') {
    if (S.stateT >= 0.55) { S.state = 'idle'; S.stateT = 0; }
    return;
  }

  // Movimiento majestuoso: orbita y acecha manteniendo distancia de combate legible
  const cx = (f.x0 + f.x1) / 2;
  const anchorY = clamp(f.y0 + (f.y1 - f.y0) * 0.32, f.y0 + S.r + 14, f.y1 - S.r - 120);
  const orbitAmp = (f.x1 - f.x0) * 0.25;
  const tx = clamp(
    (p ? cx * 0.55 + p.x * 0.45 : cx) + Math.sin(S.t * (0.7 + S.phase * 0.22)) * orbitAmp,
    f.x0 + S.r + 12,
    f.x1 - S.r - 12,
  );
  const ty = clamp(
    anchorY + Math.cos(S.t * (0.55 + S.phase * 0.16)) * 56,
    f.y0 + S.r + 14,
    f.y1 - S.r - 90,
  );
  const dx = tx - S.x, dy = ty - S.y, d = Math.hypot(dx, dy);
  const spd = (44 + S.phase * 16) * (view.reduced ? 0.75 : 1);
  if (d > 2) {
    const stepD = Math.min(d, spd * dt);
    S.x += (dx / d) * stepD;
    S.y += (dy / d) * stepD;
    clampBossPos();
  }
}

export function step(dt) {
  if (!S.active || !dt || dt <= 0) return;

  S.t += dt;
  S.stateT += dt;
  S.hurtT += dt;
  if (auraPopT > 0) auraPopT -= dt;
  if (hitSfxT > 0) hitSfxT -= dt;

  if (S.phaseBanner) {
    S.phaseBanner.t += dt;
    if (S.phaseBanner.t >= S.phaseBanner.dur) S.phaseBanner = null;
  }

  // Secuencia de muerte: 3,2 s con 5 explosiones escalonadas
  if (S.dead) {
    if (S.deathDone) return;
    S.deathT += dt;
    while (blastsFired < BLAST_SCHEDULE.length && S.deathT >= BLAST_SCHEDULE[blastsFired].at) {
      fireDeathBlast(BLAST_SCHEDULE[blastsFired++]);
    }
    for (let i = S.deathBlasts.length - 1; i >= 0; i--) {
      const b = S.deathBlasts[i];
      b.t += dt;
      if (b.t >= b.dur) S.deathBlasts.splice(i, 1);
    }
    if (S.deathT >= DEATH_DUR) {
      S.deathDone = true;
    }
    return;
  }

  if (!S.alive) return;

  const red = world.phase === 'red';
  S.wingPhase += dt * (S.phase === 3 ? 5.2 : S.phase === 2 ? 3.8 : 2.6) * (view.reduced ? 0.5 : 1);

  // Actualizar telegraphs
  for (let i = S.telegraphs.length - 1; i >= 0; i--) {
    const tg = S.telegraphs[i];
    tg.t += dt;
    if (tg.t >= tg.dur) {
      S.telegraphs.splice(i, 1);
      if (red) triggerTelegraph(tg);
    }
  }

  // Actualizar hazards activos y colisión justa con jugador
  const p = world.player;
  for (let i = S.hazards.length - 1; i >= 0; i--) {
    const hz = S.hazards[i];
    hz.t += dt;
    if (red && hz.t <= hz.dur - 0.06 && canHurtPlayer()) {
      const d = Math.hypot(p.x - hz.x, p.y - hz.y);
      if (d <= hz.r + p.r - 5) {
        const dmg = hz.kind === 'shock' ? 16 : hz.kind === 'trail' ? 12 : 15;
        if (hitPlayer(dmg, hz.x, hz.y, 'boss_' + hz.kind)) return;
      }
    }
    if (hz.t >= hz.dur) S.hazards.splice(i, 1);
  }

  // En fase azul (huida), Lucifer descansa sin hacer daño injusto
  if (!red) return;

  stepMovement(dt);

  // Ráfagas escalonadas de proyectiles helados
  if (burstLeft > 0) {
    burstT -= dt;
    if (burstT <= 0) {
      burstLeft--;
      burstT = 0.34;
      const count = S.phase === 3 ? 7 : 5;
      const spread = S.phase === 3 ? 1.55 : 1.05;
      const speed = S.phase === 3 ? 255 : 230;
      spawnIceFan(count, spread, speed);
    }
  }

  // Reloj de ataques
  if (S.state !== 'charge_warn' && S.state !== 'charge' && S.state !== 'phase_shift') {
    atkCd -= dt;
    if (atkCd <= 0) startAttack();
  }

  // Contacto corporal con el núcleo de Lucifer (deja franja cuerpo a cuerpo cómoda de 50..100 px)
  if (canHurtPlayer() && p) {
    const d = Math.hypot(p.x - S.x, p.y - S.y);
    if (d < p.r + S.r - 4) {
      hitPlayer(18, S.x, S.y, 'boss_body');
    }
  }
}
