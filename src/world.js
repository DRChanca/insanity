// Estado de la partida compartido por simulación, dibujo, HUD y sonido.
import { PLAYER } from './config.js';

export const world = {
  ink: 0,             // 0 azul, 1 rojo: interruptor de tinta en tiempo de ejecución
  phase: 'loading',   // loading title walk snap red lucid flight fall reveal victory result
  t: 0,               // reloj de partida desde la primera ruptura (corre también en la huida)
  phaseT: 0,          // tiempo dentro de la fase de simulación actual
  player: null,
  ents: [],           // civiles, caminantes y policía
  bullets: [], flashes: [], vehicles: [], tape: false, tank: false,
  heatPts: 0, level: 0, levelStamp: 0,
  score: 0, chain: 0, chainT: 0, frenzy: false,
  kills: 0, agents: 0,
  madness: 1, madT: 0, madHold: 0, bonus: 0, bonusT: 0,
  hitstop: 0, shake: { amp: 0, t: 0, dur: 0 }, doubleT: 0,
  nextId: 1, order: 0,
  stress: 0, walkT: 0, flightT: 0,
  sniper: null,
  strike: null,       // {dir, t, sector, range, side, …}
  heatAny: false,
  peakHeat: 0,
  victory: false,
  circlesCleared: 0,
  victoryBonus: 0,
};

export function newPlayer(x, y) {
  return {
    id: 0, kind: 'player', k: 0, r: PLAYER.r, x, y, hx: 0, hy: -1, view: 1, flip: false, viewHold: 1,
    gait: 0, speed: 0, life: PLAYER.life, cd: 0, invuln: 0, bulletImm: 0, push: null, combo: 0, lastHit: -9,
    strikeT: 9, hurtT: 9, charges: 0, soleAcc: 0, soleSide: 0, stepAcc: 0, lowLife: false, vx: 0, vy: 0, armSide: 1,
  };
}

export function resetRun() {
  Object.assign(world, {
    t: 0, phaseT: 0, ents: [], bullets: [], flashes: [], vehicles: [], tape: false, tank: false,
    heatPts: 0, level: 0, levelStamp: 0, score: 0, chain: 0, chainT: 0, frenzy: false, kills: 0, agents: 0,
    madness: 1, madT: 0, madHold: 0, bonus: 0, bonusT: 0, hitstop: 0, doubleT: 0, nextId: 1, order: 0, flightT: 0,
    sniper: null, strike: null, heatAny: false, peakHeat: 0, victory: false, circlesCleared: 0, victoryBonus: 0,
  });
  world.shake = { amp: 0, t: 0, dur: 0 };
}
