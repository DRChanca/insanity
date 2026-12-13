// Bucle y máquina de estados: portada → paseo → ruptura → rojo ⇄ (lucidez → huida → ruptura) → caída
// → revelación → resultado. Pasos fijos de 1/60 s, máximo 4 por cuadro.
import { STEP, MAX_STEPS, PLAYER, ATTACK, CONTACT, CHAIN, MADNESS, FLIGHT, HEAT, GORE, WALK, TIMES, BULLET, SNIPER, CIVIL, FIRST_CUSTODIO, POLICE, W } from './config.js';
import { world, newPlayer, resetRun } from './world.js';
import { view, scaleCtx, confine, inField } from './view.js';
import { joy, takeFired, setEnabled, clearPointers, release } from './input.js';
import * as E from './entities.js';
import * as Pz from './police.js';
import * as G from './gore.js';
import { drawWorld, freeze, drawSnap, drawConverge, fallen, doublePrint } from './render.js';
import * as HUD from './hud.js';
import { setSoak, stageFor, PALS } from './art/cels.js';
import { loadBest, saveBest, introSeen, markIntro, loadAudioPref, saveAudioPref } from './storage.js';
import { snd, killStack, audio } from './audio/sfx.js';
import { music } from './audio/music.js';
import { angDiff, clamp, interp, PI } from './util.js';

export const app = { paused: false, soundOn: loadAudioPref(), best: loadBest(), seqT: 0, acc: 0, t: 0, result: null, deathInk: 1, skipped: false, debug: false, frameMs: [] };
let walkEvents = 0, cutDone = false, flightCut = false;

// ── Transiciones ──
export function toTitle() {
  world.phase = 'title'; world.ink = 0; app.paused = false; clearPointers(); setEnabled(false);
  world.player = newPlayer(view.C.x, view.C.y);
  music.title();
}
export function startWalk() {
  resetRun(); G.clearAll(); E.resetDirector(); Pz.resetPolice(); setSoak(0);
  world.player = newPlayer(view.C.x, view.C.y);
  world.phase = 'walk'; world.ink = 0; world.walkT = 0; world.stress = 0; walkEvents = 0; cutDone = false; app.skipped = false;
  fallen.on = false; clearPointers(); setEnabled(true);
  music.walk();
}
function startSnap(fromFlight) {
  world.phase = 'snap'; app.seqT = 0; app.fromFlight = fromFlight;
  if (world.walkT < WALK.time && !fromFlight && world.player) markIntro();
  freeze(0, 1, app.t);
  music.snap(world.level);
}
function endSnap() {
  markIntro();
  const f = view.field;
  if (!app.fromFlight && world.t === 0) {
    // retirar caminantes fuera de campo; los demás, acechantes de su identidad
    for (const e of world.ents) {
      if (!inField(e.x, e.y)) { e.alive = false; continue; }
      if (e.cop) { Object.assign(e, { kind: 'civil', type: 'custodio', uniform: true, st: 'chase' }); snd('policia_alta', { x: e.x, y: e.y }); }
      else { e.kind = 'civil'; e.st = 'chase'; e.v = CIVIL.A.v; }
    }
    world.ents = world.ents.filter(e => e.alive);
    if (!world.ents.length) for (const s of [-1, 1]) { const e = E.make('civil', E.civilDef('A'), view.C.x + s * WALK.skipPair, view.C.y); e.entering = 0; }
  } else {
    for (const e of world.ents) if (e.kind === 'civil') {
      if (!inField(e.x, e.y)) { e.alive = false; continue; }
      e.st = 'chase'; e.stT = 0; e.squash = 1;
    }
    world.ents = world.ents.filter(e => e.alive);
    if (app.fromFlight) { world.bonus = FLIGHT.bonus * world.level; world.score += world.bonus; world.bonusT = 1; }
  }
  for (const e of world.ents) E.clearAround(e, WALK.minSep);
  world.phase = 'red'; world.ink = 1; world.madness = 1; world.madT = 0; world.phaseT = 0; app.acc = 0;
}
function startLucid() {
  world.phase = 'lucid'; app.seqT = 0;
  world.chain = 0; world.chainT = 0; world.frenzy = false;
  world.bullets.length = 0; world.flashes.length = 0; Pz.resetAims();
  freeze(1, 0, app.t);
  music.lucid();
}
function startFlight() {
  world.phase = 'flight'; world.ink = 0; world.flightT = 0; world.phaseT = 0; flightCut = false; app.acc = 0;
  for (const e of world.ents) if (e.kind === 'civil') { e.st = 'flee-start'; e.squash = 1; }
  music.flight(0);
}
function die() {
  app.deathInk = world.ink;
  world.phase = 'fall'; app.seqT = 0; setEnabled(false); release();
  app.best = saveBest(world.score);
  world.bullets.length = 0; world.flashes.length = 0; if (world.sniper) world.sniper.phase = 'idle';
  const pl = world.player; fallen.view = pl.view; fallen.flip = pl.flip; fallen.rot = 0; fallen.sy = 1; fallen.on = false;
  music.fall(world.ink === 0);
}
function startReveal() {
  G.finishAll(); G.clearLens();
  world.phase = 'reveal'; app.seqT = 0; fallen.on = true; fallen.rot = 70 * PI / 180; fallen.sy = 0.8;
  if (app.deathInk === 1) freeze(1, 0, app.t);
  world.ink = 0; world.sniper = null;
  music.reveal();
}
function startResult() {
  world.phase = 'result'; clearPointers();
  app.result = { score: world.score, best: app.best, kills: world.kills, agents: world.agents, time: world.t };
  music.result();
}
function retry() {
  resetRun(); G.clearAll(); E.resetDirector(); Pz.resetPolice(); setSoak(0); fallen.on = false;
  world.player = newPlayer(view.C.x, view.C.y);
  for (const s of [-1, 1]) { const e = E.make('civil', E.civilDef('A'), view.C.x + s * WALK.skipPair, view.C.y); e.entering = 0; e.st = 'walk'; }
  world.walkT = WALK.time; clearPointers(); setEnabled(true);
  music.retry();
  startSnap(false);
}

// ── Daño al jugador ──
function shake(amp, dur) { if (view.reduced) return; if (amp >= world.shake.amp * (1 - world.shake.t / (world.shake.dur || 1))) world.shake = { amp, t: 0, dur }; }
function hurt(dmg, fx, fy, kind, hx = 0, hy = 1, src = kind) {
  const p = world.player;
  app.src = src; // última fuente de daño (causa de la caída)
  if (app.god) dmg = 0;
  p.life -= dmg; p.hurtT = 0;
  shake(...GORE.hurtShake);
  if (kind === 'contact') {
    let dx = p.x - fx, dy = p.y - fy, l = Math.hypot(dx, dy);
    if (l < 1e-6) { dx = hx; dy = hy; l = Math.hypot(dx, dy) || 1; }
    p.push = { dx: dx / l, dy: dy / l, t: 0 }; p.invuln = CONTACT.invuln;
  }
  music.hurt(kind);
  if (p.life <= 0) { p.life = 0; die(); return true; }
  if (p.life <= 30 && !p.lowLife) { p.lowLife = true; snd('vida_baja'); music.lowLife(p.life); }
  else if (p.life > 35 && p.lowLife) { p.lowLife = false; music.lowLife(p.life); }
  else if (p.lowLife) music.lowLife(p.life);
  return false;
}

// ── Ataque automático ──
function attack() {
  const p = world.player;
  let best = null, bd = Infinity;
  for (const e of world.ents) {
    if (!e.alive || e.entering > 0 || e.kind === 'walker') continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d <= ATTACK.range && (d < bd || (d === bd && e.order < best.order))) { best = e; bd = d; }
  }
  if (!best) return;
  const dir = Math.atan2(best.y - p.y, best.x - p.x);
  E.face(p, Math.cos(dir), Math.sin(dir), 0, true); p.strikeT = 0; world.strike = { dir, t: 0 };
  p.combo = world.t - p.lastHit < ATTACK.comboGap ? p.combo + 1 : 1; p.lastHit = world.t;
  const dmg = p.combo % 3 === 0 ? ATTACK.dmgThird : ATTACK.dmg;
  const killed = []; let shieldOnly = true, cat = 0;
  for (const e of world.ents) {
    if (!e.alive || e.entering > 0 || e.kind === 'walker') continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d > ATTACK.range || Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), dir)) > ATTACK.sector / 2 + 1e-9) continue;
    if (Pz.shielded(e, p.x, p.y)) { E.knock(e, e.x - p.x, e.y - p.y, 5); snd('golpe_escudo', { x: e.x }); continue; }
    shieldOnly = false;
    const prev = e.hp; e.hp -= dmg; e.hurtT = 0;
    if (e.hp <= 0) { killed.push({ e, prev, d }); continue; }
    E.knock(e, e.x - p.x, e.y - p.y, e.type === 'C' || e.tier === 3 ? 5 : 15);
    E.hitCancel(e); Pz.cancelShot(e);
    G.impact(e.x, e.y, Math.atan2(e.y - p.y, e.x - p.x), world.t * 1000 + e.id | 0);
  }
  if (!shieldOnly) snd(p.combo % 3 === 0 ? 'golpe_fuerte' : 'golpe', { kills: killed.length });
  killed.sort((a, b) => a.d - b.d || a.e.id - b.e.id);
  const stack = [];
  killed.forEach((k, i) => {
    const e = k.e; e.alive = false;
    world.chain++; world.chainT = CHAIN.time;
    const m = Math.min(CHAIN.maxMult, 1 + Math.floor(world.chain / CHAIN.per));
    const prevM = Math.min(CHAIN.maxMult, 1 + Math.floor((world.chain - 1) / CHAIN.per));
    if (m > prevM) snd('cadena_sube', { m });
    world.score += e.pts * m;
    const agent = e.kind === 'cop' || e.uniform;
    p.life = Math.min(PLAYER.life, p.life + (agent ? PLAYER.healAgent : PLAYER.healCivil));
    world.kills++; if (agent) world.agents++;
    world.madness = Math.min(1, world.madness + (agent ? MADNESS.agent : MADNESS.civil));
    if (!world.frenzy && world.chain >= CHAIN.frenzyFrom) { world.frenzy = true; snd('frenesi_entra'); music.frenzy(true); }
    const v = variantOf(e, dmg, k.prev, p);
    G.kill({ x: e.x, y: e.y, dir: Math.atan2(e.y - p.y, e.x - p.x), type: gType(e), variant: v.variant, seed: world.kills * 7919 + e.id, side: v.side, frenzy: world.frenzy, remate: world.frenzy, over: dmg - k.prev });
    stack.push({ e, variant: v.variant, rank: i });
    cat = Math.max(cat, world.frenzy ? 3 : v.variant === 'desgarro' ? 2 : 1);
    Pz.addHeat(agent ? HEAT.agent : HEAT.civil);
    if (v.variant === 'desgarro' || world.frenzy) { world.doubleT = view.reduced ? 0 : GORE.doubleTime; G.lensBurst(world.kills * 31); }
  });
  if (stack.length) killStack(stack, world.frenzy);
  const st = stageFor(world.kills); setSoak(st);
  world.hitstop = Math.max(world.hitstop, GORE.hitstop[cat]);
  const [amp, dur] = GORE.shake[cat]; shake(amp, dur);
  if (cat) music.duck(cat >= 2 || world.frenzy ? 'rip' : 'kill', stack.length);
  p.cd = world.frenzy ? ATTACK.cooldownFrenzy : ATTACK.cooldown; // recarga tras resolver el sector
}
const gType = e => (e.kind === 'cop' ? 4 + e.tier : e.uniform ? 5 : e.k);
function variantOf(e, dmg, prev, p) {
  let dx = e.x - p.x, dy = e.y - p.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  const dot = dx * e.hx + dy * e.hy, n = -dy * e.hx + dx * e.hy;
  let variant = dot <= GORE.frontalDot ? 'frontal' : 'lateral';
  if (dmg - prev >= GORE.ripExcess || world.frenzy) variant = 'desgarro';
  return { variant, side: n < 0 ? -1 : 1 };
}
// Baja por bala policial: queda en la calle, sin puntos, busca ni cadena.
function bulletKill(e, a) {
  e.alive = false;
  G.kill({ x: e.x, y: e.y, dir: a, type: gType(e), variant: 'lateral', seed: 50000 + e.id, side: 1, bullet: true });
  snd('baja_bala', { x: e.x, cop: e.kind === 'cop' });
}

// ── Balas ──
let whizT = 0, whizN = 0;
function bodiesHit(x, y, owner) {
  const p = world.player;
  if (Math.hypot(p.x - x, p.y - y) <= p.r + BULLET.r) return p;
  for (const e of world.ents) if (e.alive && e !== owner && !(e.entering > 0) && e.kind !== 'walker' && Math.hypot(e.x - x, e.y - y) <= e.r + BULLET.r) return e;
  return null;
}
function bulletsStep(dt) {
  const p = world.player;
  whizT -= dt; if (whizT <= 0) { whizT = 0.1; whizN = 0; }
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i], n = 2;
    let gone = false;
    for (let s = 0; s < n && !gone; s++) {
      b.x += b.vx * dt / n; b.y += b.vy * dt / n;
      const h = bodiesHit(b.x, b.y, b.owner);
      if (h === p) {
        if (p.invuln > 0 || p.bulletImm > 0) continue;
        p.x += Math.cos(b.a) * BULLET.push; p.y += Math.sin(b.a) * BULLET.push; confine(p);
        p.bulletImm = BULLET.immunity; snd('bala_jugador'); gone = true;
        if (hurt(b.dmg, b.x, b.y, 'bullet', 0, 1, 'cop' + (b.owner ? b.owner.tier : 0))) return;
      } else if (h) {
        gone = true;
        if (Pz.shielded(h, b.x - b.vx, b.y - b.vy)) { snd('bala_escudo', { x: h.x }); continue; }
        h.hp -= b.dmg; h.hurtT = 0; snd('bala_cuerpo', { x: h.x });
        if (h.hp <= 0) bulletKill(h, b.a); else G.impact(h.x, h.y, b.a, h.id * 13 + i);
      }
    }
    if (!gone && !b.whiz && Math.hypot(b.x - p.x, b.y - p.y) < BULLET.whiz) { b.whiz = true; if (whizN < 2) { whizN++; snd('silbido', { x: b.x }); } }
    if (gone || b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > view.H + 40) world.bullets.splice(i, 1);
  }
  for (let i = world.flashes.length - 1; i >= 0; i--) if ((world.flashes[i].t -= dt) <= 0) world.flashes.splice(i, 1);
}
function sniperShot(s) {
  const p = world.player, l = Math.hypot(s.ax, s.ay), ux = s.ax / l, uy = s.ay / l;
  let best = null, bt = Infinity;
  const test = e => { const t = (e.x - s.ox) * ux + (e.y - s.oy) * uy; if (t <= 0) return; const d = Math.abs((e.x - s.ox) * uy - (e.y - s.oy) * ux); if (d <= e.r + BULLET.r && t < bt) { bt = t; best = e; } };
  test(p); for (const e of world.ents) if (e.alive && !(e.entering > 0) && e.kind !== 'walker') test(e);
  if (best === p) { if (p.invuln <= 0 && p.bulletImm <= 0) { p.bulletImm = BULLET.immunity; snd('bala_jugador', { sniper: true }); hurt(SNIPER.dmg, s.ox, s.oy, 'sniper', 0, 1, 'sniper'); } }
  else if (best) { best.hp -= SNIPER.dmg; if (best.hp <= 0) bulletKill(best, Math.atan2(uy, ux)); else G.impact(best.x, best.y, Math.atan2(uy, ux), best.id); }
}

// ── Paso de simulación ──
function movePlayer(dt, speed, red) {
  const p = world.player;
  if (p.push) {
    const t0 = p.push.t; p.push.t = Math.min(CONTACT.pushTime, t0 + dt);
    const f = t => 1 - (1 - t / CONTACT.pushTime) ** 2, d = CONTACT.push * (f(p.push.t) - f(t0));
    p.x += p.push.dx * d; p.y += p.push.dy * d; confine(p);
    if (p.push.t >= CONTACT.pushTime) p.push = null;
    E.gait(p, 0, speed, dt); return;
  }
  const v = joy.active ? joy.mag * speed : 0;
  if (v > 0) {
    const ox = p.x, oy = p.y;
    p.x += joy.dx * v * dt; p.y += joy.dy * v * dt; confine(p);
    const moved = Math.hypot(p.x - ox, p.y - oy);
    if (p.strikeT > 0.23) E.face(p, joy.dx, joy.dy, dt); else p.viewHold += dt;
    E.gait(p, moved / dt, speed, dt);
    G.tread(p, moved);
    p.stepAcc += moved;
    const every = red ? 43 : 27;
    if (p.stepAcc >= every) { p.stepAcc -= every; snd(red && (p.charges > 0 || G.coverage(p.x, p.y) >= GORE.soakCover) ? 'paso_sangre' : red ? 'paso_rojo' : 'paso_azul', { charges: p.charges, pool: G.coverage(p.x, p.y) >= GORE.soakCover, walkT: world.walkT, flight: world.phase === 'flight' }); }
  } else { E.gait(p, 0, speed, dt); p.viewHold += dt; }
}

function runStep(dt, red) {
  const p = world.player;
  world.t += dt; world.phaseT += dt;
  p.cd -= dt; p.invuln -= dt; p.bulletImm -= dt; p.strikeT += dt; p.hurtT += dt;
  if (world.strike) world.strike.t += dt;
  if (world.bonusT > 0) world.bonusT -= dt;
  if (red && world.chain > 0) {
    world.chainT -= dt;
    if (world.chainT <= 0) {
      const m = Math.min(CHAIN.maxMult, 1 + Math.floor(world.chain / CHAIN.per));
      if (world.frenzy) { world.frenzy = false; snd('frenesi_sale'); music.frenzy(false); } else if (m >= 2) snd('cadena_pierde');
      world.chain = 0; world.chainT = 0;
    }
  }
  if (red && world.level >= 1) { world.madT += dt; world.madness -= MADNESS.drain * (1 + world.madT / MADNESS.accel) * dt; }
  E.directorStep(dt, !red);
  Pz.policeStep(dt);
  const shot = Pz.sniperStep(dt);
  const ox = p.x, oy = p.y;
  movePlayer(dt, PLAYER.speed, red);
  p.vx += ((p.x - ox) / dt - p.vx) * 0.3; p.vy += ((p.y - oy) / dt - p.vy) * 0.3; // velocidad suavizada (puntería con adelanto)
  for (const e of world.ents) {
    if (!e.alive) continue;
    e.hurtT += dt;
    if (e.entering > 0) { e.entering -= dt; if (e.entering <= 0) e.entering = 0; continue; }
    if (e.kb) continue;
    if (e.kind === 'cop') Pz.copStep(e, dt);
    else if (red) E.civilRed(e, dt);
    else E.civilFlight(e, dt);
    if (e.kind === 'cop' || red) confine(e);
  }
  E.separate();
  E.stepKnockAll(dt);
  if (red && p.cd <= 0) attack();
  world.ents = world.ents.filter(e => e.alive);
  // contacto: sólo el más cercano daña
  if (p.invuln <= 0) {
    let best = null, bd = Infinity;
    for (const e of world.ents) {
      if (e.entering > 0) continue;
      const civ = e.kind === 'civil' && red, charge = e.kind === 'cop' && e.tier === 3 && e.st === 'charge';
      if (!civ && !charge) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= e.r + p.r && d < bd) { bd = d; best = e; }
    }
    if (best) {
      const dmg = best.kind === 'cop' ? POLICE[3].dmg : best.dmg;
      if (best.kind === 'cop') { best.hitPlayer = true; snd('embestida_golpe'); } else E.contactReset(best);
      snd('dano_jugador');
      if (hurt(dmg, best.x, best.y, 'contact', best.hx, best.hy, best.kind === 'cop' ? 'cop3' : 'civ' + best.type)) return;
    }
  }
  for (const e of world.ents) if (e.strike) {
    e.strike = false;
    if (p.invuln <= 0) { snd('porra_golpe', { x: e.x }); snd('dano_jugador'); if (hurt(POLICE[1].dmg, e.x, e.y, 'contact', e.hx, e.hy, 'cop1')) return; }
  }
  bulletsStep(dt); if (world.phase === 'fall') return;
  if (shot) { sniperShot(shot); if (world.phase === 'fall') return; }
  G.update(dt);
  if (red && world.madness <= 0 && world.phase === 'red') { world.madness = 0; startLucid(); }
}

function walkStep(dt) {
  const p = world.player;
  world.walkT += dt;
  const t = world.walkT;
  world.stress = interp(WALK.stress, t);
  movePlayer(dt, PLAYER.walkSpeed, false);
  for (const [sec, edge] of WALK.entries.slice(walkEvents)) {
    if (t < sec) break;
    E.addWalker(edge); walkEvents++;
    if (sec === WALK.copAt && edge === 'E') E.addCop();
  }
  for (const e of world.ents) if (e.alive) E.walker(e, dt);
  world.ents = world.ents.filter(e => e.alive);
  music.walkUpdate(t, world.stress);
  if (t >= WALK.cut && !cutDone) { cutDone = true; music.walkCut(); }
  if (t >= WALK.time) startSnap(false);
}

// ── Botones ──
function buttons() {
  let id;
  while ((id = takeFired())) {
    if (world.phase === 'loading') continue;
    if (app.paused) {
      if (id === 'resume') { app.paused = false; snd('ui_toque'); } // el contexto se reanuda dentro del gesto
      if (id === 'quit') { app.paused = false; music.quit(); snd('ui_toque'); toTitle(); }
      continue;
    }
    if (id === 'start' && world.phase === 'title') { snd('ui_empezar'); startWalk(); }
    else if (id === 'skip' && world.phase === 'walk') { snd('ui_toque'); world.stress = 1; app.skipped = true; music.skip(); startSnap(false); }
    else if (id === 'pause' && (world.phase === 'red' || world.phase === 'flight')) pauseGame(true);
    else if (id === 'retry' && world.phase === 'result') { snd('ui_toque'); retry(); }
    else if (id === 'home' && world.phase === 'result') { snd('ui_toque'); toTitle(); }
  }
}
export function pauseGame(manual) {
  if (app.paused || !['walk', 'snap', 'red', 'lucid', 'flight', 'fall', 'reveal'].includes(world.phase)) return;
  if (manual) snd('ui_pausa');
  app.paused = true; release(); music.pause();
}

// ── Cambio de tamaño ──
// main.js remapea jugador, figuras, balas y vehículos por fracciones del rectángulo anterior. Aquí se remapea lo
// que sólo conoce la simulación: destinos de caminantes y civiles en huida, fogonazos y origen del francotirador.
// Los vehículos se recolocan además desde su boca de calle (idempotente).
let lastPlay = null;
function followResize() {
  const to = view.play;
  if (!lastPlay) { lastPlay = { ...to }; return; }
  const from = lastPlay;
  if (from.x0 === to.x0 && from.x1 === to.x1 && from.y0 === to.y0 && from.y1 === to.y1) return;
  const sx = (to.x1 - to.x0) / (from.x1 - from.x0), sy = (to.y1 - to.y0) / (from.y1 - from.y0);
  const pt = (o, kx, ky) => { if (o && o[kx] != null) { o[kx] = to.x0 + (o[kx] - from.x0) * sx; o[ky] = to.y0 + (o[ky] - from.y0) * sy; } };
  for (const e of world.ents) { pt(e, 'tx', 'ty'); pt(e, 'sx', 'sy'); }
  for (const f of world.flashes) pt(f, 'x', 'y');
  pt(world.sniper, 'ox', 'oy');
  Pz.placeVehicles();
  lastPlay = { ...to };
}

// ── Cuadro ──
export function tick(dt) {
  buttons();
  followResize();
  if (app.paused || view.landscape || app.freeze) return;
  app.t += dt;
  const ph = world.phase;
  if (world.shake.dur) { world.shake.t += dt; if (world.shake.t >= world.shake.dur) world.shake = { amp: 0, t: 0, dur: 0 }; }
  if (world.doubleT > 0) world.doubleT -= dt;
  G.updateLens(dt);
  if (ph === 'walk' || ph === 'red' || ph === 'flight') {
    setEnabled(true);
    app.acc += dt; let n = 0;
    while (app.acc >= STEP && n < MAX_STEPS) {
      app.acc -= STEP; n++;
      if (world.hitstop > 0) { world.hitstop -= STEP; continue; } // congelación: nada se mueve
      if (world.phase === 'walk') walkStep(STEP);
      else if (world.phase === 'red') runStep(STEP, true);
      else if (world.phase === 'flight') {
        runStep(STEP, false);
        if (world.phase !== 'flight') break;
        world.flightT += STEP;
        music.flight(world.flightT);
        if (world.flightT >= FLIGHT.cut && !flightCut) { flightCut = true; music.flightCut(); }
        if (world.flightT >= FLIGHT.time) { startSnap(true); break; }
      }
      if (world.phase !== ph) break;
    }
    if (n >= MAX_STEPS) app.acc = 0; // descartar retraso sobrante
  } else if (ph === 'snap') {
    app.seqT += dt;
    if (app.seqT >= TIMES.snap) endSnap();
  } else if (ph === 'lucid') {
    app.seqT += dt;
    if (app.seqT >= FLIGHT.lucid) startFlight();
  } else if (ph === 'fall') {
    app.seqT += dt;
    G.update(dt);
    const u = clamp((app.seqT - TIMES.fallStill) / 0.28, 0, 1);
    if (app.seqT >= TIMES.fallStill) { fallen.on = true; fallen.rot = u * 70 * PI / 180; fallen.sy = 1 - 0.2 * u; if (!app.bled) { app.bled = true; G.bleed(world.player.x + 6, world.player.y + 4); } }
    if (app.seqT >= TIMES.fall) { app.bled = false; startReveal(); }
  } else if (ph === 'reveal') {
    const before = app.seqT; app.seqT += dt;
    if (before < 0.6 && app.seqT >= 0.6) {
      const p = world.player;
      for (const e of world.ents) { e.speed = 0; e.gait = 0; e.squash = 1; E.face(e, p.x - e.x, p.y - e.y, 0, true); }
    }
    if (before < 2.4 && app.seqT >= 2.4) music.revealText();
    if (app.seqT >= TIMES.reveal) startResult();
  }
  music.update(dt);
}

// ── Dibujo ──
export function draw() {
  const c = view.ctx; scaleCtx(c);
  const ph = world.phase;
  if (view.landscape) { HUD.beginButtons(); HUD.rotate(c); HUD.endButtons(); return; }
  HUD.beginButtons();
  if (ph === 'title') HUD.title(c, app.best, app.soundOn, app.t);
  else if (ph === 'snap') drawSnap(c, app.seqT * 1000);
  else if (ph === 'lucid') { drawConverge(c, app.seqT / FLIGHT.lucid, world.player.x); HUD.runHUD(c, app.seqT < 0.3 ? 1 : 0, app.t); }
  else if (ph === 'reveal' && app.deathInk === 1 && app.seqT < 0.6) drawConverge(c, app.seqT / 0.6, world.player.x);
  else {
    // vibración: paseo y huida con la tabla del paseo; sacudida por golpe con atenuación lineal
    let sx = 0, sy = 0;
    if (!view.reduced) {
      let amp = 0;
      if (ph === 'walk') amp = interp(WALK.shake, world.walkT);
      if (ph === 'flight') amp = shakeForStress(world.flightT / FLIGHT.time);
      if (world.shake.dur) amp += world.shake.amp * (1 - world.shake.t / world.shake.dur);
      sx = amp * Math.sin(2 * PI * WALK.shakeHz[0] * app.t); sy = amp * Math.sin(2 * PI * WALK.shakeHz[1] * app.t);
    }
    c.save(); c.translate(sx, sy);
    drawWorld(c, world.ink, app.t, { static: ph === 'reveal' || ph === 'result' });
    if (world.doubleT > 0) doublePrint(c); // una copia del lienzo, no un segundo dibujo del mundo (render.js)
    c.restore();
    if (ph === 'walk') { HUD.walkHUD(c, world.stress, introSeen()); HUD.hint(c, world.walkT < WALK.hint ? 1 : 0); }
    if (ph === 'red' || ph === 'flight') HUD.runHUD(c, world.ink, app.t);
    if (ph === 'fall') HUD.runHUD(c, world.ink, app.t, clamp(1 - (app.seqT - 0.12) / 0.6, 0, 1));
    if (ph === 'reveal' && app.seqT >= 2.4) HUD.revealBand(c, clamp((app.seqT - 2.4) / 0.3, 0, 1));
    if (ph === 'result') { HUD.revealBand(c, 1); HUD.result(c, app.result); }
  }
  if (ph === 'walk' || ph === 'red' || ph === 'flight' || ph === 'snap' || ph === 'lucid') HUD.drawJoy(c, world.ink);
  if (app.paused) HUD.pause(c, world.ink);
  HUD.endButtons();
}
// Vibración de la huida: tabla del paseo usando la tensión como estrés.
function shakeForStress(s) {
  for (let i = 1; i < WALK.stress.length; i++) if (s <= WALK.stress[i][1]) {
    const [t0, s0] = WALK.stress[i - 1], [t1, s1] = WALK.stress[i];
    return interp(WALK.shake, t0 + (t1 - t0) * ((s - s0) / (s1 - s0 || 1)));
  }
  return interp(WALK.shake, 12);
}

// ── Depuración (sólo con ?debug) ──
export const debug = {
  heat(level) { const pts = level ? HEAT.levels[level - 1] : 0; if (world.heatPts < pts) Pz.addHeat(pts - world.heatPts); },
  time(t) { world.t = t; E.director.next = t; },
  madness(v = 0) { world.madness = v; },
  life(v) { world.player.life = v; },
  kills(n) { world.kills = n; setSoak(stageFor(n)); },
  god(on = true) { app.god = on; },
  freeze(on = true) { app.freeze = on; },
  die() { if (['red', 'flight'].includes(world.phase)) { world.player.life = 0; die(); } },
};
