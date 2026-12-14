import { ECSTASY } from './config.js';
import { world } from './world.js';
import * as J from './juice.js';
import { music } from './audio/music.js';
import { clamp } from './util.js';

// Subfase del rojo. El HUD y el dibujo comparten este estado.
// El umbral es oculto y aleatorio: `target` bajas propias entre ECSTASY.minKills y ECSTASY.maxKills, sorteado
// en cada reset() y en cada entrada/salida de Demonio; `avalancheAt` (fracción de carga) también varía.
// Ningún medidor lo muestra: el Demonio llega por sorpresa. charge(999) sigue llenándolo de golpe (pruebas).
export const S = { active: false, t: 0, charge: 0, kills: 0, avalanche: false, target: ECSTASY.minKills, avalancheAt: ECSTASY.avalancheAt[0] };
let redKills = 0;

function roll() {
  const lo = ECSTASY.minKills, hi = Math.max(lo, ECSTASY.maxKills);
  S.target = lo + Math.floor(Math.random() * (hi - lo + 1));
  const [a0, a1] = ECSTASY.avalancheAt;
  S.avalancheAt = a0 + Math.random() * (a1 - a0);
}
roll();

function audio(on) {
  if (typeof music.ecstasy === 'function') music.ecstasy?.(on);
  else music.extasis?.(on);
}

function syncAvalanche() {
  S.avalanche = world.phase === 'red' && ((!S.active && S.charge >= S.avalancheAt) || (S.active && S.t < ECSTASY.time - 0.75));
}

export function charge(n) {
  redKills = clamp(Math.floor(n), 0, S.target);
  S.charge = redKills / S.target;
  syncAvalanche();
}

export function onKill() {
  if (S.active) S.kills++;
  else if (world.phase === 'red') charge(redKills + 1);
  syncAvalanche();
}

export function start() {
  if (S.active || S.charge < 1 || world.phase !== 'red' || world.player.life <= 0) {
    syncAvalanche();
    return false;
  }
  S.active = true;
  S.t = 0;
  S.kills = 0;
  roll();
  charge(0);
  audio(true);
  J.banner('DAEMONIVM', 'CAEDES TOTALIS', 'bone');
  J.punch(12);
  if (world.player) J.ring(world.player.x, world.player.y, 145, { r0: 16, dur: 0.42, color: 'bone' });
  syncAvalanche();
  return true;
}

export function stop() {
  if (S.active) {
    S.active = false;
    audio(false);
    roll();
    charge(redKills);
  }
  syncAvalanche();
}

export function advance(dt) {
  S.t = Math.min(ECSTASY.time, S.t + dt);
  if (S.t < ECSTASY.time - 1e-9) {
    syncAvalanche();
    return;
  }
  S.t = ECSTASY.time;
  stop();
}

export function reset() {
  stop();
  roll();
  charge(0);
  S.t = S.kills = 0;
  S.avalanche = false;
}
