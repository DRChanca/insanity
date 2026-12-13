// Combate (DESIGN «Combate» y «Ampliación 2»): golpe automático con poderes, contabilidad común de bajas y
// fachada de la ampliación para game.js. Toda baja que hace el jugador (golpe, lanza, trueno, aura, espejo,
// ataques bestiales) pasa por kills(): cadena, multiplicador, puntos, curación, locura, frenesí, gore, busca,
// ira y botín se resuelven igual venga de donde venga.
//
// Ganchos que llama game.js (cada uno es una línea comentada allí):
//   reset()                 partida nueva          strike()          golpe automático (antes attack())
//   moveOverride(dt)        embestida en curso      step(dt, red)     poderes, botín y vehículos por paso
//   timeScale(dt)           tiempo de los bestiales (0 parado … 1)  camera(c)  cámara de los bestiales
//   overWorld(c, pal, t)    negativo y efectos sobre el mundo       hud(c, pal, t)  ira, sello, poderes, botín
//   button(id)              sello pulsado           reflect(b)        espejo        playerBullet(b, h)
//   onBulletKill(e)         botín de un civil muerto por bala       busy()    secuencia bestial en curso
import { PLAYER, ATTACK, CHAIN, MADNESS, HEAT, GORE, ECSTASY } from './config.js';
import { world } from './world.js';
import { view } from './view.js';
import * as E from './entities.js';
import * as Pz from './police.js';
import * as G from './gore.js';
import * as H from './horde.js';
import * as Pw from './powers.js';
import * as L from './loot.js';
import * as B from './bestial.js';
import * as X from './ecstasy.js';
import * as FX from './art/fx.js';
import { setSoak, stageFor } from './art/cels.js';
import { sfx, killStack } from './sfxgate.js';
import { music } from './audio/music.js';
import { angDiff, TAU } from './util.js';
import { A } from './audio/engine.js';

export function reset() { X.reset(); H.reset(); Pw.reset(); L.reset(); B.reset(); }

// Sacudida con la misma regla que game.js: sólo si supera a la que queda.
export function shake(amp, dur) {
  if (view.reduced) return;
  const s = world.shake;
  if (amp >= s.amp * (1 - s.t / (s.dur || 1))) world.shake = { amp, t: 0, dur };
}
export const mult = chain => Math.min(CHAIN.maxMult, 1 + Math.floor(chain / CHAIN.per));
// Fila de despiece (gorelib.butchery): civiles por figura, agentes por escalón; las salas pueden fijar e.gore.
export const gType = e => (e.gore != null ? e.gore : e.kind === 'cop' ? 4 + e.tier : e.uniform ? 5 : e.k);
export function variantOf(e, dmg, prev, from) {
  let dx = e.x - from.x, dy = e.y - from.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
  const dot = dx * e.hx + dy * e.hy, n = -dy * e.hx + dx * e.hy;
  let variant = dot <= GORE.frontalDot ? 'frontal' : 'lateral';
  if (dmg - prev >= GORE.ripExcess || world.frenzy) variant = 'desgarro';
  return { variant, side: n < 0 ? -1 : 1 };
}

// Daño del jugador a un enemigo. Devuelve {e, prev, dmg} si lo mata (la baja la contabiliza kills()), null si
// sobrevive, false si un escudo lo para. o: {shield: respetar escudos, knock: px de retroceso, impact: sello}.
export function hurtEnemy(e, dmg, fx, fy, o = {}) {
  if (!e.alive || e.entering > 0 || e.kind === 'walker') return null;
  if (o.shield && Pz.shielded(e, fx, fy)) { E.knock(e, e.x - fx, e.y - fy, 5); sfx('golpe_escudo', { x: e.x }); return false; }
  const prev = e.hp; e.hp -= dmg; e.hurtT = 0;
  if (e.hp <= 0) return { e, prev, dmg };
  if (o.knock) E.knock(e, e.x - fx, e.y - fy, o.knock);
  E.hitCancel(e); Pz.cancelShot(e);
  if (o.impact !== false) G.impact(e.x, e.y, Math.atan2(e.y - fy, e.x - fx), (world.t * 1000 + e.id) | 0);
  return null;
}

// ── Golpe automático (DESIGN «Combate»), con SIEGA (arco), LANZA (línea), CUATRO BRAZOS y FURIA (cadencia) ──
const near = [];
let strikeId = 1;
export function strike() {
  const p = world.player, instant = X.S.active;
  const P = instant ? { range: ECSTASY.range, sector: TAU } : Pw.strikeParams();
  const cand = H.gather(p.x, p.y, P.range, near);
  let best = null, bd = Infinity;
  for (const e of cand) {
    if (e.entering > 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d <= P.range && (d < bd || (d === bd && e.order < best.order))) { best = e; bd = d; }
  }
  if (!best) return false;
  const dir = Math.atan2(best.y - p.y, best.x - p.x), id = ++strikeId;
  E.face(p, Math.cos(dir), Math.sin(dir), 0, true); p.strikeT = 0;
  p.armSide = -(p.armSide || 1);
  world.strike = instant
    ? { dir, t: 0, sector: TAU, range: ECSTASY.range, side: 0, demon: true }
    : { dir, t: 0, sector: P.sector, range: P.range, side: Pw.has('brazos') ? p.armSide : 0 };
  p.combo = world.t - p.lastHit < ATTACK.comboGap ? p.combo + 1 : 1; p.lastHit = world.t;
  const dmg = p.combo % 3 === 0 ? ATTACK.dmgThird : ATTACK.dmg;
  const killed = []; let landed = false;
  for (const e of cand) {
    if (!e.alive || e.entering > 0) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d > P.range || Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), dir)) > P.sector / 2 + 1e-9) continue;
    e._hit = id;
    const r = instant
      ? hurtEnemy(e, e.hp + GORE.ripExcess, p.x, p.y)
      : hurtEnemy(e, dmg, p.x, p.y, { shield: true, knock: e.type === 'C' || e.tier === 3 ? 5 : 15 });
    if (r === false) continue;
    landed = true;
    if (r) killed.push({ ...r, d });
  }
  if (!instant && Pw.has('lanza') && Pw.pierce(dir, dmg, P.range, killed, id)) landed = true;
  if (landed && !instant) sfx(p.combo % 3 === 0 ? 'golpe_fuerte' : 'golpe', { kills: killed.length, power: Pw.tier() });
  killed.sort((a, b) => a.d - b.d || a.e.id - b.e.id);
  if (instant) kills(killed);
  else {
    kills(killed, { feel: true });
    p.cd = (world.frenzy ? ATTACK.cooldownFrenzy : ATTACK.cooldown) * P.cdMul;
  }
  return true;
}

// ── Contabilidad de bajas ──
// list: [{e, prev, dmg, d?, dir?, variant?, side?}] en el orden de la tanda.
// o: {from: origen del golpe (por defecto el jugador), feel: congelación y sacudida por categoría, bestial: sin ira
//     y sin lente por baja, lod(i): nivel de gore 0–1 de la i-ésima, fling/air: distancia y vuelo de las piezas,
//     audio: false para agrupar la pila de sonido fuera}
export function kills(list, o = {}) {
  const p = world.player, from = o.from || p, stack = [];
  const instant = X.S.active;
  let cat = 0;
  for (let i = 0; i < list.length; i++) {
    const k = list[i], e = k.e;
    if (e._dead) continue;
    e.alive = false; e._dead = true;
    world.chain++; world.chainT = CHAIN.time;
    const m = mult(world.chain);
    if (m > mult(world.chain - 1)) sfx('cadena_sube', { m });
    world.score += e.pts * m * L.scoreMul() * (instant ? ECSTASY.scoreMul : 1);
    const agent = e.kind === 'cop' || e.uniform;
    p.life = Math.min(PLAYER.life, p.life + (agent ? PLAYER.healAgent : PLAYER.healCivil));
    if (p.lowLife && p.life > 35) { p.lowLife = false; music.lowLife?.(p.life); }
    world.kills++; if (agent) world.agents++;
    X.onKill();
    if (world.phase === 'red') {
      world.madness = instant ? 1 : Math.min(1, world.madness + (agent ? MADNESS.agent : MADNESS.civil));
      world.madT = 0;
      world.madHold = MADNESS.hold;
    }
    if (!world.frenzy && world.chain >= CHAIN.frenzyFrom) { world.frenzy = true; sfx('frenesi_entra'); music.frenzy?.(true); Pw.onFrenzy(); }
    const dir = k.dir ?? Math.atan2(e.y - from.y, e.x - from.x);
    const v = k.variant ? { variant: k.variant, side: k.side || 1 } : variantOf(e, k.dmg ?? 0, k.prev ?? 0, from);
    G.kill({ x: e.x, y: e.y, dir, type: gType(e), variant: v.variant, seed: world.kills * 7919 + e.id, side: v.side,
      frenzy: world.frenzy || !!o.frenzy, remate: world.frenzy || !!o.remate, over: (k.dmg ?? 0) - (k.prev ?? 0),
      lod: instant ? G.massLOD(X.S.kills - 1, ECSTASY.lod) : (o.lod ? o.lod(i) : 1), fling: o.fling, air: o.air });
    stack.push({ e, variant: v.variant, rank: i });
    cat = Math.max(cat, world.frenzy ? 3 : v.variant === 'desgarro' ? 2 : 1);
    Pz.addHeat(agent ? HEAT.agent : HEAT.civil);
    if (!o.bestial && !instant && world.phase === 'red') B.gain(agent);
    L.onDeath(e, true);
    if (!o.bestial && !instant && (v.variant === 'desgarro' || world.frenzy)) { world.doubleT = view.reduced ? 0 : GORE.doubleTime; G.lensBurst(world.kills * 31); }
  }
  if (stack.length) {
    if (o.audio !== false && !(instant && A.hooks.extKill?.(stack.length, stack[0].e.x))) killStack(stack, world.frenzy);
    setSoak(stageFor(world.kills)); Pw.check();
  }
  if (o.feel && !instant) {
    world.hitstop = Math.max(world.hitstop, GORE.hitstop[cat]);
    const [amp, dur] = GORE.shake[cat]; shake(amp, dur);
    if (cat) music.duck?.(cat >= 2 || world.frenzy ? 'rip' : 'kill', stack.length);
  }
  return { cat, stack };
}

// ── Balas del jugador (ESPEJO) ──
// h: cuerpo alcanzado por una bala devuelta. La baja es del jugador (puntos, busca, cadena).
export function playerBullet(b, h) {
  const r = hurtEnemy(h, b.dmg, b.x - b.vx * 0.02, b.y - b.vy * 0.02, { knock: 8 });
  sfx('bala_cuerpo', { x: h.x });
  if (r) kills([{ ...r, dir: b.a }], { feel: true });
}
// Civil muerto por bala policial: su botín cae igual (también en la huida).
export function onBulletKill(e) { L.onDeath(e, false); }

// ── Ganchos por paso y por cuadro ──
export const moveOverride = dt => Pw.lungeStep(dt);
export function step(dt, red) {
  L.step(dt);
  if (red && !X.S.active && !B.active()) Pw.step(dt);
  B.step(dt);
}
export const timeScale = dt => B.frame(dt);
export const busy = () => B.active();
export const reflect = b => Pw.reflect(b);
export const reflectSniper = () => Pw.reflectSniper();
export function button(id) { if (id === 'bestial') return B.fire(); }
export const camera = c => B.camera(c);
export function overWorld(c, pal, t) { B.drawOver(c, pal, t); }
export function hud(c, pal, t) { FX.combatHUD(c, pal, t); }
