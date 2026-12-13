import { ECSTASY } from './config.js';
import { world } from './world.js';
import { music } from './audio/music.js';
import { clamp } from './util.js';

// Subfase del rojo. El HUD y el dibujo comparten este estado.
export const S = { active: false, t: 0, charge: 0, kills: 0, avalanche: false };
let redKills = 0;

function audio(on) {
  if (typeof music.ecstasy === 'function') music.ecstasy?.(on);
  else music.extasis?.(on);
}

function syncAvalanche() {
  S.avalanche = world.phase === 'red' && ((!S.active && S.charge >= ECSTASY.warnAt) || (S.active && S.t < ECSTASY.time - 0.75));
}

export function charge(n) {
  redKills = clamp(Math.floor(n), 0, ECSTASY.kills);
  S.charge = redKills / ECSTASY.kills;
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
  charge(0);
  audio(true);
  syncAvalanche();
  return true;
}

export function stop() {
  if (S.active) {
    S.active = false;
    audio(false);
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
  charge(0);
  S.t = S.kills = 0;
  S.avalanche = false;
}
