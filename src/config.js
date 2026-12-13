// Todos los números ajustables del juego. Reflejan docs/DESIGN.md (mecánica) y docs/ART.md (aspecto).
// Unidades: px lógicos (lienzo de 390 de ancho), segundos salvo que el nombre diga ms.

export const W = 390;               // ancho lógico
export const REF_H = 844;           // alto de referencia (la calle se compone en 390 × 844)
export const STEP = 1 / 60;         // paso fijo de simulación
export const MAX_STEPS = 4;         // pasos máximos por cuadro; el retraso sobrante se descarta
export const DPR_MAX = 2;           // pantalla
export const BLOOD_DPR = 1;         // sangre seca y fresca
export const REST_DPR = 2;          // restos

export const KEYS = { best: 'insanity.best.v1', intro: 'insanity.intro.v1', audio: 'insanity.audio.v1' };

// Campo jugable: x entre L+8 y 382−R, y entre T+76 y H−B−12; centros a 24/27 de sus bordes.
export const FIELD = { left: 8, right: 382, top: 76, bottom: 12, padX: 24, padY: 27 };

export const UI = {
  band: 68, bandAlpha: 0.96, rule: 63,
  primary: { w: 266, h: 54, dy: 104 }, secondary: { w: 220, h: 44, dy: 46 },
  corner: { x: 339, y: 32 }, skip: { w: 88, h: 44 }, pause: { w: 68, h: 48 },
  joy: { ring: 42, knob: 14, alpha: 0.45, dead: 6, span: 36 },
};

export const PLAYER = { r: 11, life: 100, speed: 164, walkSpeed: 104, healCivil: 2, healAgent: 5 };

export const FACING = { hysteresis: 1.2, minHold: 0.12 };
export const GAIT = { cycle: 0.52, maxCps: 3, lift: 1.5, breath: 1, breathPeriod: 2 };

export const ATTACK = {
  range: 55, sector: 132 * Math.PI / 180, dmg: 34, dmgThird: 46, comboGap: 0.65,
  cooldown: 0.32, cooldownFrenzy: 0.23, strike1: 0.09, strike2: 0.14, reach1: 0.25, reach2: 0.12,
  arcFade: 0.09,
};
export const KNOCK = { dist: 15, heavy: 5, time: 0.10 };
export const CONTACT = { invuln: 0.72, push: 18, pushTime: 0.12, blinkHz: 6 };

// Civiles. k = figura (ART), r radio, v px/s, hp vida, dmg daño, pts puntos, from segundo de aparición.
export const CIVIL = {
  A: { k: 1, r: 12, v: 64, hp: 34, dmg: 12, pts: 100, from: 0 },
  B: { k: 2, r: 10, v: 102, hp: 26, dmg: 9, pts: 140, from: 15 },
  C: { k: 3, r: 18, v: 46, hp: 102, dmg: 24, pts: 300, from: 35 },
  D: { k: 4, r: 14, v: 73, hp: 60, dmg: 16, pts: 220, from: 55 },
};
export const PARCA = { trigger: 135, crouch: 0.36, line: 150, dash: 0.50, dashV: 300, rest: 0.45 };
export const SERAPH = { angle: 52 * Math.PI / 180, straightAt: 86, edgeStraight: 1 };

export const SPAWN = {
  first: 0.8, base: 1.10, slope: 0.009, min: 0.22,
  brackets: [[0, [100, 0, 0, 0]], [15, [70, 30, 0, 0]], [35, [55, 25, 20, 0]], [55, [40, 25, 20, 15]]],
  speedMax: 0.65, speedDiv: 200, double3: 120, double2: 180,
  minDist: 170, tries: 8, entry: 0.35, maxCivil: 20, civilPerLevel: 2,
};

export const CHAIN = { time: 1.8, per: 4, maxMult: 5, frenzyFrom: 16 };

// Ciclo de locura (DESIGN «Ciclo de locura»). Desde la busca 1 la locura baja a drain × (1 + f/accel) por segundo.
export const MADNESS = { drain: 1 / 12, accel: 20, civil: 0.05, agent: 0.10 };
export const FLIGHT = { time: 10, cut: 9.6, lucid: 0.6, fleeMul: 1.3, scare: 90, bonus: 500 };

// Busca y captura.
export const HEAT = { civil: 1, agent: 2, levels: [10, 35, 75, 130, 200] };
export const POLICE = {
  1: { k: 5, r: 11, v: 118, hp: 50, dmg: 14, pts: 250, stop: 26, warn: 0.30, arc: Math.PI / 2, reach: 30, every: 0.9, flank: 45 * Math.PI / 180 },
  2: { k: 6, r: 11, v: 84, hp: 40, dmg: 14, pts: 400, band: [150, 210], retreat: 60, aim: 0.70, lock: 0.20, reload: 1.4, speed: 480, err: 3 * Math.PI / 180, burst: 1, lead: 0.75 },
  3: { k: 7, r: 14, v: 70, hp: 120, dmg: 20, pts: 700, charge: 190, warn: 0.45, run: 0.50, open: 0.60, from: 120, every: 2.4, spacing: 30, turn: 110 * Math.PI / 180, shield: 120 * Math.PI / 180 },
  4: { k: 8, r: 12, v: 110, hp: 70, dmg: 12, pts: 1000, band: [180, 260], aim: 0.55, lock: 0.18, reload: 1.6, speed: 620, burst: 3, gap: 0.09, err: 3 * Math.PI / 180, lead: 0.8, clear: 0.8 },
  5: { k: 9, r: 12, v: 110, hp: 90, dmg: 14, pts: 1500, band: [180, 260], aim: 0.55, lock: 0.18, reload: 1.6, speed: 620, burst: 4, gap: 0.09, err: 3 * Math.PI / 180, lead: 1, clear: 1.2 },
};
// Colocación: split = separación mínima entre parejas, want = la que buscan, spread = separación que buscan los
// tiradores de distinto grupo, pairGap = px entre los dos de una pareja, replan = s entre replanteos.
export const SQUAD = { split: 70 * Math.PI / 180, want: 110 * Math.PI / 180, spread: 60 * Math.PI / 180, pairGap: 18, replan: 1.2, burstGap: 0.35, closeIn: 60, retreat: 80 };
export const SNIPER = { track: 1.30, lock: 0.35, every: 5, dmg: 40, ring: 34, lead: 1 };
export const WAVES = {
  1: { every: 14, cycle: [[1, 1]], max: 2 },
  2: { every: 11, cycle: [[1, 1], [2, 2]], max: 4 },
  3: { every: 9, cycle: [[2, 2], [1, 1], [3, 3, 3]], max: 6 },
  4: { every: 7, cycle: [[4, 4, 4, 4], [3, 3, 3], [2, 2]], max: 9 },
  5: { every: 6, cycle: [[5, 5, 5, 5], [4, 4, 4, 4], [3, 3, 3]], max: 12 },
};
export const ARRIVAL = { carDelay: 0.9, disembark: 0.3, maxCars: 3 };
export const BULLET = { r: 2, push: 6, immunity: 0.15, whiz: 28 };
export const LIMITS = { civil: 20, police: 12, bullets: 24, warnings: 12, flashes: 8, flashTime: 0.09, vehicles: 3 };

// Primer uniforme del paseo: en rojo, Custodio que se comporta como tipo A con vida 50.
export const FIRST_CUSTODIO = { k: 5, r: 11, v: 64, hp: 50, dmg: 12, pts: 100, at: [36, 330] };

// Paseo (12 s): [segundo, estrés] y vibración de imagen [segundo, px].
export const WALK = {
  time: 12, speed: 54, hint: 3, hintY: 0.69, cut: 11.6, minSep: 68, angleStep: 15 * Math.PI / 180, skipPair: 100,
  stress: [[0, 0], [2, 0.10], [4, 0.25], [6, 0.44], [8, 0.65], [10, 0.84], [11.6, 0.98], [12, 1]],
  shake: [[0, 0], [5.999, 0], [6, 0.4], [8, 0.8], [10, 1.4], [11.6, 2], [12, 2]],
  shakeHz: [19, 23],
  // Altas: [segundo, borde]
  entries: [[2, 'N'], [4, 'W'], [6, 'E'], [8, 'S'], [8, 'N'], [10, 'W'], [10, 'E']],
  copAt: 6,
};

export const TIMES = { snap: 0.48, snapOverA: 0.18, snapOverB: 0.27, fall: 0.8, fallStill: 0.12, reveal: 4.8, revealBands: 0.6, revealLook: 2.4 };

// Gore (DESIGN «La calle como registro»).
export const GORE = {
  ripExcess: 10, frontalDot: -0.5,
  seal: 6, sealDrops: 5, slide: 18, slideTime: 0.24, furrow: 14, halves: 12,
  flight1: 0.32, flight1Frac: 0.8, hop1: 18, flight2: 0.16, hop2: 5, hopScale: 80,
  piecesBase: 32, piecesStep: 7, sideBase: 15, sideStep: 4, rotBase: 150, rotStep: 35,
  bounceDrop: 5, gutsTime: 0.28,
  fragments: 6, fragMin: 14, fragMax: 64,
  jetDrops: 12, jetEmit: 0.30, jetSpread: 13 * Math.PI / 180, jetV: 360, jetFlight: 0.22, jetExtra: 35 * Math.PI / 180,
  pool: { r0: 8, r1: 32, rC: 44, remate: 1.25, time: 1.2, seals: [0, 0.25, 0.60, 1.2], alpha: 0.48, halo: 0.18 },
  dryEvery: 8, grid: 5, soakCover: 0.45, charges: 6, soleStep: 14, soleSide: 4, soleAlpha: 0.12, soleBase: 0.1, slipWidth: 8,
  soakAt: [0, 4, 12, 24, 40],
  hitstop: [0.035, 0.065, 0.095, 0.110],
  shake: [[1, 0.09], [3, 0.14], [5, 0.18], [6, 0.21]], hurtShake: [4, 0.15],
  doubleTime: 0.09, double: 2,
  lens: { n: 5, rMin: 4, rMax: 16, band: 42, alpha: 0.55, hold: 0.25, fade: 0.55 },
  caps: { big: 24, frag: 24, drops: 96, lens: 10, pools: 16 },
};

export const LEVEL_UP_STAMP = 0.3; // parche nuevo con doble registro de 2 px durante 300 ms

// Figuras y celdas (ART). GS = paso de trama en píxeles de pantalla.
export const ART = { GS: 2.2, halo: 1.5, haloPlayer: 3, outline: 1.1, shadowAlpha: 0.22, shadowSkew: -0.74, shadowSquash: 0.35, partSide: 66, part: 0.29 };
