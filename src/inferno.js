// Fenómenos vivos por Círculo del Infierno (0 Vestíbulo .. IX Cocito).
// Ambiente con partículas acotadas (<= 48) y peligros justos, siempre telegrafiados y nunca letales
// en fase azul ni en el cuadro 0 de entrada a una sala.
import { W } from './config.js';
import { world } from './world.js';
import { view, confine } from './view.js';
import * as E from './entities.js';
import * as H from './horde.js';
import * as C from './combat.js';
import * as J from './juice.js';
import { S as ecstasy } from './ecstasy.js';
import { sfx } from './sfxgate.js';
import { clamp, PI, TAU } from './util.js';

const MAX_PARTICLES = 48;

const CIRCLES = {
  calle: { kind: 'vestibulo', circle: 0, part: 'ash' },
  vestibulo: { kind: 'vestibulo', circle: 0, part: 'ash' },
  limbo: { kind: 'limbo', circle: 1, part: 'mist' },
  lujuria: { kind: 'lujuria', circle: 2, part: 'wind' },
  gula: { kind: 'gula', circle: 3, part: 'hail' },
  avaricia: { kind: 'avaricia', circle: 4, part: 'gold' },
  ira: { kind: 'ira', circle: 5, part: 'bubble' },
  herejia: { kind: 'herejia', circle: 6, part: 'ember' },
  violencia: { kind: 'violencia', circle: 7, part: 'blood_spark' },
  fraude: { kind: 'fraude', circle: 8, part: 'spark' },
  cocito: { kind: 'cocito', circle: 9, part: 'snow' },
  // compatibilidad con salas antiguas
  oficinas: { kind: 'vestibulo', circle: 0, part: 'ash' },
  congreso: { kind: 'vestibulo', circle: 0, part: 'ash' },
  banco: { kind: 'avaricia', circle: 4, part: 'gold' },
  plato: { kind: 'vestibulo', circle: 0, part: 'ash' },
};

const BY_NUM = [
  'calle', 'limbo', 'lujuria', 'gula', 'avaricia',
  'ira', 'herejia', 'violencia', 'fraude', 'cocito',
];

export const S = {
  kind: 'vestibulo',
  circle: 0,
  t: 0,
  particles: [],
  vortices: [],
  strikes: [],
  boulders: [],
  pillars: [],
  geysers: [],
};

let hurtPlayerFn = null;
let eventCd = 1.6;
let partAcc = 0;

export function setHurtPlayer(fn) {
  hurtPlayerFn = typeof fn === 'function' ? fn : null;
}

function fieldBox() {
  const f = view.field;
  if (f && f.x1 > f.x0 + 40 && f.y1 > f.y0 + 40) return f;
  return { x0: 32, x1: W - 32, y0: 127, y1: (view.H || 844) - 39 };
}

function rnd() {
  return E.random();
}

function span(a, b) {
  return a + (b - a) * rnd();
}

function clearHazards() {
  S.particles.length = 0;
  S.vortices.length = 0;
  S.strikes.length = 0;
  S.boulders.length = 0;
  S.pillars.length = 0;
  S.geysers.length = 0;
}

function resolveCircle(room) {
  if (typeof room === 'number') {
    const id = BY_NUM[clamp(room | 0, 0, 9)] || 'calle';
    return CIRCLES[id];
  }
  if (typeof room === 'string') {
    return CIRCLES[room] || CIRCLES.calle;
  }
  if (room && typeof room === 'object') {
    if (room.id && CIRCLES[room.id]) {
      const base = CIRCLES[room.id];
      return { kind: base.kind, circle: room.circle ?? base.circle, part: base.part };
    }
    if (typeof room.circle === 'number') {
      const id = BY_NUM[clamp(room.circle | 0, 0, 9)] || 'calle';
      return CIRCLES[id];
    }
  }
  return CIRCLES.calle;
}

function seedVortices() {
  const f = fieldBox();
  const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2;
  const dx = (f.x1 - f.x0) * 0.24, dy = (f.y1 - f.y0) * 0.22;
  S.vortices.push(
    { x: cx - dx, y: cy - dy, r: 58, phase: 0, dir: 1 },
    { x: cx + dx, y: cy + dy, r: 58, phase: PI, dir: -1 },
  );
}

function spawnParticle(initial = false) {
  if (S.particles.length >= MAX_PARTICLES) return;
  const f = fieldBox();
  const w = f.x1 - f.x0, h = f.y1 - f.y0;
  const def = CIRCLES[S.kind] || CIRCLES.calle;
  const kind = def.part;
  const slow = view.reduced ? 0.45 : 1;
  let x = f.x0 + rnd() * w;
  let y = initial ? f.y0 + rnd() * h : f.y0 + rnd() * h;
  let vx = span(-14, 14) * slow;
  let vy = span(-16, 16) * slow;
  let sz = span(2, 4.5);
  let maxLife = span(1.8, 3.6);

  if (kind === 'hail') {
    if (!initial) { x = f.x0 + rnd() * (w + 60); y = f.y0 - 8; }
    vx = -48 * slow; vy = span(145, 210) * slow; sz = span(2.4, 4.2); maxLife = span(1.1, 2.0);
  } else if (kind === 'snow') {
    if (!initial) { x = f.x0 + rnd() * w; y = f.y0 - 6; }
    vx = span(-34, -10) * slow; vy = span(36, 72) * slow; sz = span(2, 4); maxLife = span(2.4, 4.4);
  } else if (kind === 'wind') {
    if (!initial) { x = f.x0 - 8; y = f.y0 + rnd() * h; }
    vx = span(95, 165) * slow; vy = span(-24, 24) * slow; sz = span(4, 9); maxLife = span(1.2, 2.2);
  } else if (kind === 'ember' || kind === 'blood_spark') {
    if (!initial) { x = f.x0 + rnd() * w; y = f.y1 + 4; }
    vx = span(-20, 20) * slow; vy = span(-78, -36) * slow; sz = span(2, 4.2); maxLife = span(1.4, 2.8);
  } else if (kind === 'bubble') {
    vx = span(-8, 8) * slow; vy = span(-22, -10) * slow; sz = span(2.5, 5.5); maxLife = span(1.2, 2.4);
  } else if (kind === 'gold' || kind === 'spark') {
    vx = span(-26, 26) * slow; vy = span(-34, 18) * slow; sz = span(2, 3.8); maxLife = span(0.9, 1.9);
  } else if (kind === 'mist') {
    vx = span(8, 22) * slow; vy = span(-6, 6) * slow; sz = span(6, 12); maxLife = span(2.6, 4.6);
  }

  S.particles.push({
    x, y, vx, vy, sz,
    rot: rnd() * TAU,
    kind,
    life: initial ? rnd() * maxLife * 0.7 : 0,
    maxLife,
  });
}

export function setCircle(room) {
  const cfg = resolveCircle(room);
  clearHazards();
  S.kind = cfg.kind;
  S.circle = cfg.circle;
  S.t = 0;
  eventCd = 1.5;
  partAcc = 0;
  if (S.kind === 'lujuria') seedVortices();
  const initialCount = view.reduced ? 8 : 14;
  for (let i = 0; i < initialCount; i++) spawnParticle(true);
}

export function reset() {
  clearHazards();
  S.kind = 'vestibulo';
  S.circle = 0;
  S.t = 0;
  eventCd = 1.5;
  partAcc = 0;
}

export function resize(pt) {
  for (const p of S.particles) pt(p, 'x', 'y');
  for (const v of S.vortices) pt(v, 'x', 'y');
  for (const s of S.strikes) pt(s, 'x', 'y');
  for (const b of S.boulders) pt(b, 'x', 'y');
  for (const pl of S.pillars) pt(pl, 'x', 'y');
  for (const g of S.geysers) pt(g, 'x', 'y');
}

function canHurtPlayer(red) {
  const p = world.player;
  if (!red || !p || world.phase !== 'red') return false;
  if (ecstasy.active || C.busy() || p.invuln > 0) return false;
  return true;
}

function damagePlayer(dmg, fx, fy, src) {
  if (!hurtPlayerFn) return false;
  return hurtPlayerFn(dmg, fx, fy, 'contact', 0, 1, src);
}

function damageEnemiesInCircle(x, y, r, dmg, knock, red) {
  const dead = [];
  for (const e of H.gather(x, y, r + 24)) {
    if (!e.alive || e.entering > 0 || e.kind === 'walker') continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d > r + e.r) continue;
    const res = C.hurtEnemy(e, dmg, x, y, { knock });
    if (res) dead.push({ ...res, d, variant: 'desgarro', side: e.id % 2 ? 1 : -1 });
  }
  if (dead.length && red && world.player) {
    C.kills(dead, { from: { x, y }, fling: 1.25, lod: i => (i < 4 ? 1 : 0.6) });
  }
}

function pickNearPlayer(minD, maxD) {
  const f = fieldBox(), p = world.player;
  const cx = p ? p.x : (f.x0 + f.x1) / 2;
  const cy = p ? p.y : (f.y0 + f.y1) / 2;
  const a = rnd() * TAU, d = span(minD, maxD);
  return {
    x: clamp(cx + Math.cos(a) * d, f.x0 + 26, f.x1 - 26),
    y: clamp(cy + Math.sin(a) * d, f.y0 + 26, f.y1 - 26),
  };
}

function spawnStrike(kind) {
  if (S.strikes.length >= 4) return;
  const pt = pickNearPlayer(32, 118);
  S.strikes.push({
    x: pt.x,
    y: pt.y,
    r: kind === 'hail' ? 38 : 34,
    t: 0,
    dur: kind === 'hail' ? 1.25 : 1.15,
    hit: false,
    kind,
  });
}

function spawnBoulder() {
  if (S.boulders.length >= 2) return;
  const f = fieldBox(), p = world.player;
  const fromLeft = rnd() < 0.5;
  const y = clamp((p ? p.y : (f.y0 + f.y1) / 2) + span(-110, 110), f.y0 + 44, f.y1 - 44);
  const speed = (view.reduced ? 145 : 195);
  S.boulders.push({
    x: fromLeft ? f.x0 + 6 : f.x1 - 6,
    y,
    vx: fromLeft ? speed : -speed,
    vy: span(-18, 18),
    r: 24,
    rot: 0,
    warnT: 0.9,
    active: false,
  });
}

function spawnPillar() {
  if (S.pillars.length >= 3) return;
  const pt = pickNearPlayer(36, 128);
  S.pillars.push({
    x: pt.x,
    y: pt.y,
    r: 34,
    t: 0,
    warn: 0.95,
    dur: 1.65,
    kind: 'fire',
  });
}

function spawnGeyser(kind) {
  if (S.geysers.length >= 3) return;
  const pt = pickNearPlayer(34, 124);
  S.geysers.push({
    x: pt.x,
    y: pt.y,
    r: 36,
    t: 0,
    warn: 0.9,
    dur: 1.55,
    kind,
  });
}

function stepParticles(dt) {
  const f = fieldBox();
  const rate = view.reduced ? 7 : (S.circle >= 8 ? 16 : 12);
  partAcc += dt * rate;
  while (partAcc >= 1) {
    partAcc -= 1;
    spawnParticle(false);
  }
  for (let i = S.particles.length - 1; i >= 0; i--) {
    const pt = S.particles[i];
    pt.life += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += dt * (pt.kind === 'wind' ? 3 : 1.4);
    if (
      pt.life >= pt.maxLife ||
      pt.x < f.x0 - 40 || pt.x > f.x1 + 40 ||
      pt.y < f.y0 - 40 || pt.y > f.y1 + 40
    ) {
      S.particles.splice(i, 1);
    }
  }
  if (S.particles.length > MAX_PARTICLES) S.particles.length = MAX_PARTICLES;
}

function stepVortices(dt, red) {
  const f = fieldBox(), p = world.player;
  const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2;
  const rx = (f.x1 - f.x0) * 0.28, ry = (f.y1 - f.y0) * 0.24;
  const spd = view.reduced ? 0.35 : 0.65;
  for (let i = 0; i < S.vortices.length; i++) {
    const v = S.vortices[i];
    v.phase += dt * spd * v.dir;
    v.x = clamp(cx + Math.cos(v.phase) * rx, f.x0 + 36, f.x1 - 36);
    v.y = clamp(cy + Math.sin(v.phase * 1.15) * ry, f.y0 + 36, f.y1 - 36);
    if (!red) continue;
    // Desvío suave al jugador (no daña) y empuje tangencial a enemigos
    const force = view.reduced ? 22 : 42;
    if (p && !ecstasy.active && !C.busy()) {
      const dx = v.x - p.x, dy = v.y - p.y, d = Math.hypot(dx, dy);
      if (d > 4 && d < v.r + p.r) {
        const k = (1 - d / (v.r + p.r)) * force * dt;
        const tx = -dy / d * v.dir, ty = dx / d * v.dir;
        p.x += (tx * 0.8 + dx / d * 0.2) * k;
        p.y += (ty * 0.8 + dy / d * 0.2) * k;
        confine(p);
      }
    }
    for (const e of H.gather(v.x, v.y, v.r + 20)) {
      if (!e.alive || e.entering > 0 || e.kind === 'walker') continue;
      const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy);
      if (d > 4 && d < v.r + e.r) {
        const k = (1 - d / (v.r + e.r)) * force * 1.6 * dt;
        e.x += (-dy / d * v.dir) * k;
        e.y += (dx / d * v.dir) * k;
        confine(e);
      }
    }
  }
}

function stepStrikes(dt, red) {
  const p = world.player;
  for (let i = S.strikes.length - 1; i >= 0; i--) {
    const s = S.strikes[i];
    s.t += dt;
    const hitAt = s.dur * 0.7;
    if (!s.hit && s.t >= hitAt) {
      s.hit = true;
      if (red) {
        J.ring(s.x, s.y, s.r * 1.15, { r0: 6, dur: 0.28, color: s.kind === 'whip' ? 'gold' : 'bone' });
        J.punch(3.5);
        sfx(s.kind === 'whip' ? 'inferno_latigo' : 'inferno_granizo', { x: s.x, y: s.y });
        damageEnemiesInCircle(s.x, s.y, s.r, 85, 22, true);
        if (canHurtPlayer(true) && Math.hypot(p.x - s.x, p.y - s.y) <= s.r + p.r - 4) {
          if (damagePlayer(12, s.x, s.y, 'inferno_' + s.kind)) return;
        }
      }
    }
    if (s.t >= s.dur) S.strikes.splice(i, 1);
  }
}

function stepBoulders(dt, red) {
  const f = fieldBox(), p = world.player;
  for (let i = S.boulders.length - 1; i >= 0; i--) {
    const b = S.boulders[i];
    if (b.warnT > 0) {
      b.warnT -= dt;
      if (b.warnT <= 0) {
        b.warnT = 0;
        b.active = true;
        if (red) sfx('inferno_canto', { x: b.x, y: b.y });
      }
      continue;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rot += dt * (b.vx >= 0 ? 5.5 : -5.5);
    if (red) {
      // Aplasta enemigos y suelta chispas doradas
      const dead = [];
      for (const e of H.gather(b.x, b.y, b.r + 22)) {
        if (!e.alive || e.entering > 0 || e.kind === 'walker') continue;
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d > b.r + e.r) continue;
        const res = C.hurtEnemy(e, 95, b.x, b.y, { knock: 28 });
        if (res) dead.push({ ...res, d, variant: 'desgarro', side: e.id % 2 ? 1 : -1 });
      }
      if (dead.length && world.player) {
        C.kills(dead, { from: { x: b.x, y: b.y }, fling: 1.4, lod: idx => (idx < 4 ? 1 : 0.6) });
        J.ring(b.x, b.y, b.r * 1.9, { r0: 10, dur: 0.28, color: 'gold' });
        J.punch(4);
      }
      if (canHurtPlayer(true) && Math.hypot(p.x - b.x, p.y - b.y) <= b.r + p.r - 5) {
        if (damagePlayer(14, b.x, b.y, 'inferno_boulder')) return;
      }
    }
    if (b.x < f.x0 - 44 || b.x > f.x1 + 44 || b.y < f.y0 - 44 || b.y > f.y1 + 44) {
      S.boulders.splice(i, 1);
    }
  }
}

function stepEruptions(list, dt, red, dmgPlayer, srcPrefix) {
  const p = world.player;
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i];
    const prevT = h.t;
    h.t += dt;
    if (prevT < h.warn && h.t >= h.warn && red) {
      J.ring(h.x, h.y, h.r * 1.2, { r0: 6, dur: 0.3, color: h.kind === 'fire' ? 'gold' : 'ink' });
      J.punch(3.5);
      sfx('inferno_' + h.kind, { x: h.x, y: h.y });
      damageEnemiesInCircle(h.x, h.y, h.r, 90, 26, true);
    }
    if (red && h.t >= h.warn && h.t <= h.dur - 0.12) {
      if (canHurtPlayer(true) && Math.hypot(p.x - h.x, p.y - h.y) <= h.r + p.r - 5) {
        if (damagePlayer(dmgPlayer, h.x, h.y, srcPrefix + h.kind)) return;
      }
    }
    if (h.t >= h.dur) list.splice(i, 1);
  }
}

export function step(dt, red = world.phase === 'red') {
  if (!dt || dt <= 0) return;
  S.t += dt;
  stepParticles(dt);
  stepVortices(dt, red);
  stepStrikes(dt, red);
  if (world.phase === 'fall') return;
  stepBoulders(dt, red);
  if (world.phase === 'fall') return;
  stepEruptions(S.pillars, dt, red, 13, 'inferno_pillar_');
  if (world.phase === 'fall') return;
  stepEruptions(S.geysers, dt, red, 13, 'inferno_geyser_');
  if (world.phase === 'fall') return;

  // Fenómenos activos sólo en fase roja y nunca en el cuadro 0 de la sala
  if (!red || S.t < 1.2) return;

  eventCd -= dt;
  if (eventCd > 0) return;

  const calm = view.reduced ? 1.3 : 1;
  if (S.kind === 'gula') {
    spawnStrike('hail');
    eventCd = span(1.7, 2.5) * calm;
  } else if (S.kind === 'avaricia') {
    spawnBoulder();
    eventCd = span(3.0, 4.2) * calm;
  } else if (S.kind === 'ira') {
    spawnGeyser('styx');
    eventCd = span(2.0, 2.9) * calm;
  } else if (S.kind === 'herejia') {
    spawnPillar();
    eventCd = span(2.0, 2.8) * calm;
  } else if (S.kind === 'violencia') {
    spawnGeyser('phlegethon');
    eventCd = span(1.75, 2.55) * calm;
  } else if (S.kind === 'fraude') {
    spawnStrike('whip');
    eventCd = span(1.5, 2.2) * calm;
  } else {
    eventCd = 2.0;
  }
}
