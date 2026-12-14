// Bucle y máquina de estados: portada → paseo → ruptura → rojo ⇄ (lucidez → huida → ruptura) → caída
// → revelación → resultado. Pasos fijos de 1/60 s, máximo 4 por cuadro.
import { STEP, MAX_STEPS, PLAYER, CONTACT, CHAIN, MADNESS, FLIGHT, HEAT, GORE, WALK, TIMES, BULLET, SNIPER, CIVIL, POLICE, W, ECSTASY, ROOMS } from './config.js';
import { world, newPlayer, resetRun } from './world.js';
import { view, scaleCtx, confine, inField } from './view.js';
import { joy, takeFired, setEnabled, clearPointers, release } from './input.js';
import * as E from './entities.js';
import * as Pz from './police.js';
import * as G from './gore.js';
import * as C from './combat.js';
import * as H from './horde.js';
import * as L from './loot.js';
import * as Pw from './powers.js';
import * as B from './bestial.js';
import * as X from './ecstasy.js';
import * as Boss from './boss.js';
import * as Inferno from './inferno.js';
import * as J from './juice.js';
import { drawWorld, freeze, drawSnap, drawConverge, fallen, doublePrint } from './render.js';
import * as HUD from './hud.js';
import * as Rooms from './rooms.js'; // salas (docs/ROOMS.md): cuota, salidas, barrido de página, sala activa
import { setSoak, stageFor } from './art/cels.js';
import { loadBest, saveBest, introSeen, markIntro, loadAudioPref, saveAudioPref } from './storage.js';
import { snd } from './sfxgate.js';
import { music } from './audio/music.js';
import { clamp, interp, PI } from './util.js';

export const app = { paused: false, soundOn: loadAudioPref(), best: loadBest(), newBest: false, seqT: 0, acc: 0, t: 0, result: null, deathInk: 1, skipped: false, debug: false, frameMs: [] };
let walkTicks = 0, walkEvents = 0, cutDone = false, flightCut = false;
let roomsLinked = false, pendingBossMusic = false;
const CIRCLE_INDEX = { calle: 0, limbo: 1, lujuria: 2, gula: 3, avaricia: 4, ira: 5, herejia: 6, violencia: 7, fraude: 8, cocito: 9 };
function handleRoomEnter(room) {
  Pw.clearScene();
  Inferno.setCircle(room);
  const idx = room && typeof room.circle === 'number' ? room.circle : (CIRCLE_INDEX[room?.id] ?? 0);
  H.setCircle(idx);
  const isBoss = !!(room && (room.bossRoom || room.id === 'cocito'));
  Pz.setDisabled(isBoss);
  if (isBoss) {
    Boss.spawn();
    pendingBossMusic = true;
  } else {
    Boss.reset();
    pendingBossMusic = false;
  }
}
function ensureRooms() {
  if (roomsLinked) return;
  roomsLinked = true;
  Boss.setHurtPlayer(hurt);
  Inferno.setHurtPlayer(hurt);
  Rooms.linkCombat({ horde: H, loot: L });
  Rooms.onEnter(handleRoomEnter);
}
if (typeof queueMicrotask === 'function') queueMicrotask(ensureRooms);

// ── Transiciones ──
export function toTitle() {
  ensureRooms();
  B.abort(); C.reset(); Boss.reset(); Inferno.reset(); Pz.setDisabled(false); pendingBossMusic = false;
  world.phase = 'title'; world.ink = 0; app.paused = false; clearPointers(); setEnabled(false);
  Rooms.reset(); // salas: la portada se imprime sobre la calle
  Boss.reset(); pendingBossMusic = false;
  world.player = newPlayer(view.C.x, view.C.y);
  music.title();
}
export function startWalk() {
  ensureRooms();
  resetRun(); G.clearAll(); C.reset(); Pz.resetPolice(); Pz.setDisabled(false); Boss.reset(); Inferno.reset(); setSoak(0); pendingBossMusic = false;
  Rooms.reset(); // salas: partida nueva en la calle (después de cualquier otro reinicio)
  world.player = newPlayer(view.C.x, view.C.y);
  world.phase = 'walk'; world.ink = 0; world.walkT = 0; world.stress = 0; walkTicks = walkEvents = 0; cutDone = false; app.skipped = false;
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
  H.clearGroups();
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
  H.rebuild();
  world.phase = 'red'; world.ink = 1; world.madness = 1; world.madT = 0; world.madHold = 0; world.phaseT = 0; app.acc = 0;
  X.stop();
  if (pendingBossMusic && Boss.active()) { pendingBossMusic = false; music.boss?.(1); }
}
function startLucid() {
  Pw.clearScene();
  world.phase = 'lucid'; app.seqT = 0;
  X.stop();
  world.chain = 0; world.chainT = 0; world.frenzy = false;
  world.bullets.length = 0; world.flashes.length = 0; Pz.resetAims();
  freeze(1, 0, app.t);
  music.lucid();
}
function startFlight() {
  H.clearGroups(); L.startFlight();
  world.phase = 'flight'; world.ink = 0; world.flightT = 0; world.phaseT = 0; flightCut = false; app.acc = 0;
  for (const e of world.ents) if (e.kind === 'civil') { e.st = 'flee-start'; e.squash = 1; }
  music.flight(0);
}
function die() {
  B.abort();
  app.deathInk = world.ink;
  world.phase = 'fall'; app.seqT = 0; setEnabled(false); release();
  X.stop();
  const prevBest = app.best;
  app.best = saveBest(world.score);
  app.newBest = Math.floor(world.score) > prevBest && world.score > 0;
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
function startVictory() {
  B.abort(); X.stop();
  world.phase = 'victory'; world.ink = 0; app.seqT = 0; setEnabled(false); release();
  world.bullets.length = 0; world.flashes.length = 0; world.sniper = null;
  world.victory = true; world.circlesCleared = 9;
  // Lucifer cuenta como baja suprema (+1 baja/+1 agente) y suma +15 000 acotado al límite de ranking-rules.js
  world.kills += 1; world.agents += 1;
  const peakHeat = Math.max(world.peakHeat || 0, world.level || 0);
  const flights = Math.floor(world.t / 15);
  const maxScore = ((world.kills - world.agents) * 600 + world.agents * 1500) * 10 + flights * 500 * peakHeat;
  const bonus = Math.min(15000, Math.max(0, Math.floor(maxScore - world.score)));
  world.score += bonus;
  world.victoryBonus = bonus;
  const prevBest = app.best;
  app.best = saveBest(world.score);
  app.newBest = Math.floor(world.score) > prevBest && world.score > 0;
  music.boss?.('victory');
  snd('victoria');
  J.banner('VICTORIA', 'EXIVIMVS AD STELLAS', 'gold');
}
function startResult() {
  world.phase = 'result'; clearPointers();
  const sum = Rooms.summary();
  const curCircle = Rooms.current()?.circle ?? CIRCLE_INDEX[Rooms.current()?.id] ?? Math.min(8, sum.visits);
  app.result = {
    score: world.score, best: app.best, newBest: !!app.newBest,
    kills: world.kills, agents: world.agents, time: world.t, rooms: sum,
    victory: !!world.victory, circlesCleared: world.victory ? 9 : curCircle,
    bestStreak: J.S.bestStreak, victoryBonus: world.victoryBonus || 0,
  };
  music.result();
}
function retry() {
  ensureRooms();
  resetRun(); G.clearAll(); C.reset(); Pz.resetPolice(); Pz.setDisabled(false); Boss.reset(); Inferno.reset(); setSoak(0); fallen.on = false; pendingBossMusic = false;
  Rooms.reset(); // salas: el reintento vuelve a la calle (después de cualquier otro reinicio)
  world.player = newPlayer(view.C.x, view.C.y);
  for (const s of [-1, 1]) { const e = E.make('civil', E.civilDef('A'), view.C.x + s * WALK.skipPair, view.C.y); e.entering = 0; e.st = 'walk'; }
  world.walkT = WALK.time; clearPointers(); setEnabled(true);
  music.retry();
  startSnap(false);
}

// ── Daño al jugador ──
const protectedMode = () => X.S.active || C.busy();
function hurt(dmg, fx, fy, kind, hx = 0, hy = 1, src = kind) {
  if (protectedMode()) return false;
  const p = world.player;
  app.src = src; // última fuente de daño (causa de la caída)
  if (app.god) dmg = 0;
  p.life -= dmg; p.hurtT = 0;
  C.shake(...GORE.hurtShake);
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

// Baja por bala policial: queda en la calle, sin puntos, busca ni cadena.
function bulletKill(e, a) {
  e.alive = false;
  G.kill({ x: e.x, y: e.y, dir: a, type: C.gType(e), variant: 'lateral', seed: 50000 + e.id, side: 1, bullet: true });
  C.onBulletKill(e);
  snd('baja_bala', { x: e.x, cop: e.kind === 'cop' });
}

// ── Balas ──
let whizT = 0, whizN = 0;
function bulletsStep(dt) {
  const p = world.player;
  const protectedNow = protectedMode();
  whizT -= dt; if (whizT <= 0) { whizT = 0.1; whizN = 0; }
  for (let i = world.bullets.length - 1; i >= 0; i--) {
    const b = world.bullets[i], n = 2;
    let gone = false;
    for (let s = 0; s < n && !gone; s++) {
      b.x += b.vx * dt / n; b.y += b.vy * dt / n;
      if (!b.player && X.S.active && Math.hypot(p.x - b.x, p.y - b.y) <= p.r + BULLET.r + 6) {
        gone = true;
        break;
      }
      if (!b.player && !protectedNow && Math.hypot(p.x - b.x, p.y - b.y) <= p.r + BULLET.r) {
        if (C.reflect(b)) break;
        if (p.invuln > 0 || p.bulletImm > 0) continue;
        p.x += Math.cos(b.a) * BULLET.push; p.y += Math.sin(b.a) * BULLET.push; confine(p);
        p.bulletImm = BULLET.immunity; snd('bala_jugador'); gone = true;
        if (hurt(b.dmg, b.x, b.y, 'bullet', 0, 1, b.boss ? 'boss_ice' : 'cop' + (b.owner ? b.owner.tier : 0))) return;
      } else {
        if (b.player && Boss.active() && Boss.S.alive && Math.hypot(b.x - Boss.S.x, b.y - Boss.S.y) <= Boss.S.r + BULLET.r) {
          gone = true;
          Boss.hurt(b.dmg * 2.5, b.x, b.y, 'espejo');
          break;
        }
        if (b.boss && !b.player) continue;
        const h = H.hitAt(b.x, b.y, BULLET.r, b.owner);
        if (!h) continue;
        gone = true;
        if (b.player) { C.playerBullet(b, h); continue; }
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
  if (!l) return;
  let best = null, bt = Infinity;
  const test = e => { const t = (e.x - s.ox) * ux + (e.y - s.oy) * uy; if (t <= 0) return; const d = Math.abs((e.x - s.ox) * uy - (e.y - s.oy) * ux); if (d <= e.r + BULLET.r && t < bt) { bt = t; best = e; } };
  if (!protectedMode()) test(p);
  for (const e of world.ents) if (e.alive && !(e.entering > 0) && e.kind !== 'walker') test(e);
  if (best === p) { if (!C.reflectSniper() && p.invuln <= 0 && p.bulletImm <= 0) { p.bulletImm = BULLET.immunity; snd('bala_jugador', { sniper: true }); hurt(SNIPER.dmg, s.ox, s.oy, 'sniper', 0, 1, 'sniper'); } }
  else if (best) { best.hp -= SNIPER.dmg; if (best.hp <= 0) bulletKill(best, Math.atan2(uy, ux)); else G.impact(best.x, best.y, Math.atan2(uy, ux), best.id); }
}

// ── Paso de simulación ──
function beginEcstasy() {
  if (app.paused || C.busy() || Rooms.transitioning() || !X.start()) return false;
  const p = world.player;
  p.push = null; p.cd = 0;
  world.hitstop = world.doubleT = 0;
  world.shake = { amp: 0, t: 0, dur: 0 };
  G.clearLens(); Pw.clearScene();
  B.S.stamp = null; B.S.flash = 0;
  app.acc = 0;
  return true;
}

function exitEcstasyGrace() {
  const p = world.player;
  if (!p) return;
  p.invuln = Math.max(p.invuln, ECSTASY.exitGrace);
  const clear2 = ECSTASY.exitClear * ECSTASY.exitClear;
  world.bullets = world.bullets.filter(b => b.player || (b.x - p.x) ** 2 + (b.y - p.y) ** 2 >= clear2);
  for (const e of world.ents) {
    if (!e.alive || e.kind === 'walker') continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
    if (d < ECSTASY.exitPush) {
      const push = Math.max(14, ECSTASY.exitPush - d + 8);
      E.knock(e, d > 1e-6 ? dx : (e.id % 2 ? 1 : -1), d > 1e-6 ? dy : 0, push);
    }
  }
  Pz.resetAims();
}

function fireBestial() {
  if (app.paused || Rooms.transitioning() || !C.button('bestial')) return false;
  Pw.clearScene(); app.acc = 0;
  return true;
}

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
  const p = world.player, black = X.S.active, bestial = C.busy();
  // El atrezo confina los centros al campo. En interiores, la gente que huye sale al alcanzarlo.
  const indoorFlight = !red && Rooms.current()?.props?.some(prop => prop.solid !== false);
  world.t += dt; world.phaseT += dt;
  world.peakHeat = Math.max(world.peakHeat || 0, world.level || 0);
  if (red && pendingBossMusic && Boss.active() && !Rooms.transitioning()) { pendingBossMusic = false; music.boss?.(1); }
  p.cd -= dt; p.invuln -= dt; p.bulletImm -= dt; p.strikeT += dt; p.hurtT += dt;
  if (world.strike) world.strike.t += dt;
  if (world.bonusT > 0) world.bonusT -= dt;
  if (red && world.chain > 0) {
    world.chainT -= dt;
    if (world.chainT <= 0) {
      const m = C.mult(world.chain);
      if (world.frenzy) { world.frenzy = false; snd('frenesi_sale'); music.frenzy(false); } else if (m >= 2) snd('cadena_pierde');
      world.chain = 0; world.chainT = 0;
    }
  }
  if (red && !black && !bestial && world.level >= 1) {
    if (world.madHold > 0) world.madHold = Math.max(0, world.madHold - dt);
    else {
      world.madT += dt;
      world.madness -= MADNESS.drain * dt;
    }
  }
  H.directorStep(dt, !red);
  Pz.policeStep(dt);
  const shot = Pz.sniperStep(dt);
  const ox = p.x, oy = p.y;
  if (!bestial) {
    // tras el frente de la marea azul, en rojo, el paso pesa (ROOMS.blueSlow)
    const tide = red && !black && !app.god && Rooms.blueWave().inBlue ? ROOMS.blueSlow : 1;
    const speed = PLAYER.speed * L.speedMul() * (black ? ECSTASY.speed : 1) * tide;
    if (!red || black || !C.moveOverride(dt)) movePlayer(dt, speed, red);
  }
  p.vx += ((p.x - ox) / dt - p.vx) * 0.3; p.vy += ((p.y - oy) / dt - p.vy) * 0.3; // velocidad suavizada (puntería con adelanto)
  for (const e of world.ents) {
    if (!e.alive) continue;
    e.hurtT += dt;
    if (e.entering > 0) { e.entering -= dt; if (e.entering <= 0) e.entering = 0; continue; }
    if (e.kb) continue;
    if (e.kind === 'cop') Pz.copStep(e, dt);
    else if (!H.groupStep(e, dt, !red)) {
      if (red) E.civilRed(e, dt);
      else E.civilFlight(e, dt);
    }
    if (e.kind === 'cop' || red) confine(e);
    else if (indoorFlight && !inField(e.x, e.y)) { e.alive = false; e.gone = true; }
  }
  H.separate(!red);
  E.stepKnockAll(dt);
  Rooms.collide(); // salas: atrezo sólido
  H.rebuild(); // consultas con las posiciones finales, tras separación, retrocesos y atrezo
  C.step(dt, red);
  if (red && !bestial && (black || p.cd <= 0)) C.strike();
  // contacto: sólo el más cercano daña
  if (!protectedMode() && p.invuln <= 0) {
    let best = null, bd = Infinity;
    for (const e of H.gather(p.x, p.y, p.r + 24)) {
      if (e.entering > 0) continue;
      const civ = e.kind === 'civil' && red, charge = e.kind === 'cop' && e.tier === 3 && e.st === 'charge';
      if (!civ && !charge) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= e.r + p.r && (d < bd || (d === bd && e.order < best.order))) { bd = d; best = e; }
    }
    if (best) {
      const dmg = best.kind === 'cop' ? POLICE[3].dmg : best.dmg;
      if (best.kind === 'cop') { best.hitPlayer = true; snd('embestida_golpe'); } else E.contactReset(best);
      snd('dano_jugador');
      if (hurt(dmg, best.x, best.y, 'contact', best.hx, best.hy, best.kind === 'cop' ? 'cop3' : 'civ' + best.type)) return;
    }
  }
  for (const e of world.ents) if (e.alive && e.strike) {
    e.strike = false;
    if (!protectedMode() && p.invuln <= 0) { snd('porra_golpe', { x: e.x }); snd('dano_jugador'); if (hurt(POLICE[1].dmg, e.x, e.y, 'contact', e.hx, e.hy, 'cop1')) return; }
  }
  bulletsStep(dt); if (world.phase === 'fall') return;
  if (shot) { sniperShot(shot); if (world.phase === 'fall') return; }
  Inferno.step(dt, red); if (world.phase === 'fall') return;
  Boss.step(dt); if (world.phase === 'fall') return;
  J.step(dt);
  if (Boss.S.active && Boss.S.deathDone) { startVictory(); return; }
  world.ents = world.ents.filter(e => e.alive);
  G.update(dt);
  if (black || bestial) return;
  if (red && beginEcstasy()) return;
  if (red && world.madness <= 0) { world.madness = 0; startLucid(); return; }
  Rooms.step(dt);
  blueTide(dt, red);
}

// Marea azul (rooms.blueWave): obliga a moverse en cuanto se abre un camino. Tras el frente, en rojo, la locura
// se escapa (ROOMS.blueDrain por s); si la marea cubre la pantalla antes de cruzar, la Insanity se apaga y se
// pierde al instante: caída azul → revelación → resultado. app.god la vuelve inofensiva (pruebas).
function blueTide(dt, red) {
  const bw = Rooms.blueWave();
  if (!bw.active || app.god || Rooms.transitioning()) return;
  if (red && bw.inBlue) world.madness = Math.max(0, world.madness - ROOMS.blueDrain * dt);
  if (bw.u >= 1) {
    world.madness = 0; world.ink = 0; app.src = 'lucidity_timeout';
    die();
  }
}

function walkStep(dt) {
  // El paso fijo evita acumular redondeo en las entradas de la partitura.
  world.walkT = Math.min(WALK.time, ++walkTicks * STEP);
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
      if (id === 'resume') { app.paused = false; setEnabled(['walk', 'snap', 'red', 'lucid', 'flight'].includes(world.phase)); snd('ui_toque'); } // el contexto se reanuda dentro del gesto
      if (id === 'quit') { app.paused = false; music.quit(); snd('ui_toque'); toTitle(); }
      continue;
    }
    if (id === 'start' && world.phase === 'title') { snd('ui_empezar'); startWalk(); }
    else if (id === 'skip' && world.phase === 'walk') { snd('ui_toque'); world.stress = 1; app.skipped = true; music.skip(); startSnap(false); }
    else if (id === 'pause' && ['red', 'lucid', 'flight'].includes(world.phase)) pauseGame(true);
    else if (id === 'bestial') fireBestial();
    else if (id === 'retry' && world.phase === 'result') { snd('ui_toque'); retry(); }
    else if (id === 'home' && world.phase === 'result') { snd('ui_toque'); toTitle(); }
  }
}
export function pauseGame(manual) {
  if (app.paused || !['walk', 'snap', 'red', 'lucid', 'flight', 'fall', 'reveal'].includes(world.phase)) return;
  if (manual) snd('ui_pausa');
  app.paused = true; clearPointers(); setEnabled(false); music.pause();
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
  H.resize(pt); L.resize(pt); Boss.resize(pt); Inferno.resize(pt); J.resize(pt); H.rebuild();
  Pz.placeVehicles();
  lastPlay = { ...to };
}

// ── Cuadro ──
export function tick(dt) {
  ensureRooms();
  buttons();
  followResize();
  if (app.paused || view.landscape || app.freeze) return;
  app.t += dt;
  const ph = world.phase;
  if (world.shake.dur) { world.shake.t += dt; if (world.shake.t >= world.shake.dur) world.shake = { amp: 0, t: 0, dur: 0 }; }
  if (world.doubleT > 0) world.doubleT -= dt;
  G.updateLens(dt);
  if (Rooms.transitioning()) {
    X.stop(); B.abort();
    Rooms.transStep(dt); app.acc = 0;
    if (!Rooms.transitioning() && pendingBossMusic && Boss.active()) { pendingBossMusic = false; music.boss?.(1); }
    music.update(dt); return;
  }
  if (ph === 'walk' || ph === 'red' || ph === 'flight') {
    setEnabled(true);
    if (ph === 'red' && beginEcstasy()) { music.update(dt); return; }
    const black = X.S.active;
    const visible = black ? Math.min(dt, ECSTASY.time - X.S.t) : dt;
    const wasBestial = C.busy();
    const scale = black ? 1 : C.timeScale(dt);
    if (!wasBestial && C.busy()) { Pw.clearScene(); app.acc = 0; }
    if (wasBestial && !C.busy() && ph === 'red' && beginEcstasy()) { music.update(dt); return; }
    app.acc += visible * scale; let n = 0;
    while (app.acc >= STEP && n < MAX_STEPS) {
      app.acc -= STEP; n++;
      if (!black && world.hitstop > 0) { world.hitstop -= STEP; continue; } // congelación: nada se mueve
      if (world.phase === 'walk') walkStep(STEP);
      else if (world.phase === 'red') runStep(STEP, true);
      else if (world.phase === 'flight') {
        runStep(STEP, false);
        if (world.phase !== 'flight' || Rooms.transitioning()) break;
        world.flightT += STEP;
        music.flight(world.flightT);
        if (world.flightT >= FLIGHT.cut && !flightCut) { flightCut = true; music.flightCut(); }
        if (world.flightT >= FLIGHT.time) { startSnap(true); break; }
      }
      if (world.phase !== ph || Rooms.transitioning() || X.S.active !== black) break;
    }
    if (n >= MAX_STEPS) app.acc = 0; // descartar retraso sobrante
    if (black && X.S.active) {
      X.advance(visible);
      if (!X.S.active) {
        exitEcstasyGrace();
        app.acc = 0;
      }
    }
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
  } else if (ph === 'victory') {
    app.seqT += dt;
    G.update(dt);
    J.step(dt);
    if (app.seqT >= 3.4) startResult();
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
    if (!view.reduced && !X.S.active && !Rooms.transitioning()) {
      let amp = 0;
      if (ph === 'walk') amp = interp(WALK.shake, world.walkT);
      if (ph === 'flight') amp = shakeForStress(world.flightT / FLIGHT.time);
      if (world.shake.dur) amp += world.shake.amp * (1 - world.shake.t / world.shake.dur);
      if (J.S.camPunch > 0) amp += J.S.camPunch * 0.65;
      sx = amp * Math.sin(2 * PI * WALK.shakeHz[0] * app.t); sy = amp * Math.sin(2 * PI * WALK.shakeHz[1] * app.t);
    }
    c.save(); c.translate(sx, sy);
    if (Rooms.transitioning()) Rooms.drawTransition(c, world.ink, app.t); // salas: barrido de página
    else drawWorld(c, world.ink, app.t, { static: ph === 'reveal' || ph === 'result' || ph === 'victory' });
    if (world.doubleT > 0) doublePrint(c); // una copia del lienzo, no un segundo dibujo del mundo (render.js)
    c.restore();
    if (ph === 'victory' || (ph === 'result' && app.result?.victory)) {
      HUD.victoryBand?.(c, ph === 'victory' ? clamp(app.seqT / 0.8, 0, 1) : 1, app.t);
    } else if (ph === 'reveal' || ph === 'result') {
      Rooms.drawReveal(c, ph === 'result' ? 99 : app.seqT); // salas: chiste de la revelación
    }
    if (ph === 'walk') { HUD.walkHUD(c, world.stress, introSeen()); HUD.hint(c, world.walkT < WALK.hint ? 1 : 0); }
    if (ph === 'red' || ph === 'flight') HUD.runHUD(c, world.ink, app.t);
    if (ph === 'fall') HUD.runHUD(c, world.ink, app.t, clamp(1 - (app.seqT - 0.12) / 0.6, 0, 1));
    if (ph === 'reveal' && app.seqT >= 2.4) HUD.revealBand(c, clamp((app.seqT - 2.4) / 0.3, 0, 1));
    if (ph === 'result') {
      if (!app.result?.victory) HUD.revealBand(c, 1);
      HUD.result(c, app.result);
    }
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
  return interp(WALK.shake, WALK.time);
}

// ── Depuración (sólo con ?debug) ──
export const debug = {
  boss: Boss,
  inferno: Inferno,
  juice: J,
  spawnBoss() { Pz.setDisabled(true); Inferno.setCircle('cocito'); H.setCircle(9); const s = Boss.spawn(); music.boss?.(1); return s; },
  hurtBoss(dmg = 500, tag = 'debug') { return Boss.hurt(dmg, Boss.S.x, Boss.S.y, tag); },
  killBoss() { return Boss.hurt(Boss.S.hp + 100, Boss.S.x, Boss.S.y, 'debug'); },
  circle(id) { Inferno.setCircle(id); H.setCircle(Inferno.S.circle); return { ...Inferno.S }; },
  victory() { startVictory(); return world.phase; },
  heat(level) { const pts = level ? HEAT.levels[level - 1] : 0; if (world.heatPts < pts) Pz.addHeat(pts - world.heatPts); },
  time(t) { world.t = t; H.syncTime(); },
  madness(v = 0) { world.madness = v; },
  life(v) { world.player.life = v; },
  kills(n) { world.kills = n; setSoak(stageFor(n)); Pw.check(); },
  ecstasy(on = true) {
    if (!on) return X.stop();
    if (X.S.active) return false;
    X.charge(999);
    return beginEcstasy();
  },
  ecstasyCharge(n = 999) { if (!X.S.active) X.charge(n); return X.S.charge; },
  ecstasyState() { return { ...X.S }; },
  horde(n) { H.force(n); H.rebuild(); },
  group(form) { return H.spawnGroup(form); },
  power(n) { Pw.grant(n); },
  loot(type, dx, dy) { return L.TYPES.includes(type) ? L.spawn(type, dx, dy) : null; },
  rage() { B.fill(); },
  bestial() { if (Rooms.transitioning()) return false; B.fill(); return fireBestial(); },
  god(on = true) { app.god = on; },
  freeze(on = true) { app.freeze = on; },
  die() { if (['red', 'flight'].includes(world.phase)) { world.player.life = 0; die(); } },
  // Salas (docs/ROOMS.md «Depuración»): de la portada o el paseo directo a la ruptura; cruce inmediato; salidas.
  play() { if (world.phase === 'title') startWalk(); if (world.phase === 'walk') { world.stress = 1; app.skipped = true; music.skip(); startSnap(false); } },
  room(id, side) { return !protectedMode() && Rooms.debug.go(id, side); },
  exits() { Rooms.debug.open(); },
  // Marea azul al instante en u (0…1); en el siguiente paso aplica sus consecuencias (u = 1: derrota sin god).
  blueWave(u = 0.5) { return Rooms.debug.blueWave(u); },
};
