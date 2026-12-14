// Todos los números ajustables del juego. Reflejan docs/DESIGN.md (mecánica) y docs/ART.md (aspecto).
// Unidades: px lógicos (lienzo de 390 de ancho), segundos salvo que el nombre diga ms.

export const W = 390;               // ancho lógico
export const REF_H = 844;           // alto de referencia (la calle se compone en 390 × 844)
export const STEP = 1 / 60;         // paso fijo de simulación
export const MAX_STEPS = 4;         // pasos máximos por cuadro; el retraso sobrante se descarta
export const DPR_MAX = 2;           // pantalla
export const BLOOD_DPR = 1;         // sangre seca y fresca
export const REST_DPR = 2;          // restos

export const KEYS = { best: 'insanity.best.v1', name: 'insanity.name.v1', intro: 'insanity.intro.v1', audio: 'insanity.audio.v1' };

// Campo jugable: x entre L+8 y 382−R, y entre T+80 y H−B−12; centros a 24/27 de sus bordes.
// Sin medidor de Demonio bajo la banda, el campo arranca justo bajo la banda del HUD (T+68) y su regla.
export const FIELD = { left: 8, right: 382, top: 80, bottom: 12, padX: 24, padY: 27 };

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

export const CHAIN = { time: 2.3, per: 4, maxMult: 5, frenzyFrom: 12 };

// minKills/maxKills: umbral oculto sorteado en cada reinicio y cada entrada/salida de Demonio (sin medidor visible).
// avalancheAt: fracción del umbral desde la que llega la avalancha previa, sorteada en [avalancheAt[0], avalancheAt[1]].
export const ECSTASY = { time: 4.5, minKills: 18, maxKills: 36, avalancheAt: [0.80, 0.92], speed: 1.92, range: 88, scoreMul: 2, capBonus: 42, preRate: 0.14, activeRate: 0.08, rushMul: 1.4, exitGrace: 0.9, exitClear: 130, exitPush: 62, lod: [10, 26] };

// Ciclo de locura (DESIGN «Ciclo de locura»). Desde la busca 1 la locura baja tras una pausa por baja.
export const MADNESS = { drain: 1 / 12, hold: 1.1, civil: 0.35, agent: 0.55 };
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

// Paseo (8,4 s): [segundo, estrés] y vibración de imagen [segundo, px].
export const WALK = {
  time: 8.4, speed: 54, hint: 2.1, hintY: 0.69, cut: 8.12, minSep: 68, angleStep: 15 * Math.PI / 180, skipPair: 100,
  stress: [[0, 0], [1.4, 0.10], [2.8, 0.25], [4.2, 0.44], [5.6, 0.65], [7.0, 0.84], [8.12, 0.98], [8.4, 1]],
  shake: [[0, 0], [4.199, 0], [4.2, 0.4], [5.6, 0.8], [7.0, 1.4], [8.12, 2], [8.4, 2]],
  shakeHz: [19, 23],
  // Altas: [segundo, borde]
  entries: [[1.4, 'N'], [2.8, 'W'], [4.2, 'E'], [5.6, 'S'], [5.6, 'N'], [7.0, 'W'], [7.0, 'E']],
  copAt: 4.2,
};

// Las entradas de audio siguen la partitura de 12 pulsos. El búfer se reproduce en segundos reales.
export const walkBeat = t => t * (12 / WALK.time);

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

// ── Salas (DESIGN «Ampliación 2 · Salas»; motor en rooms.js, autoría en docs/ROOMS.md) ──
// quota/quotaStep: bajas propias en la sala para abrir salidas (30 la primera vez, +15 por sala cruzada).
// follow: s de partida hasta que la policía llega a la sala nueva; siren: la sirena suena esto antes.
// push: s empujando el mando contra un borde abierto para cruzar; gate: media anchura de la puerta.
// Todas las salidas del descenso son 'N' (arriba, at 195) o 'E' (derecha, at 420), alternas.
// blueWarn/blueTimeout: marea azul tras abrirse un camino (aviso inicial y segundos hasta cubrir la pantalla);
// blueDrain: locura por segundo perdida tras el frente azul en rojo; blueSlow: velocidad tras el frente.
// out/hold/in: barrido de página en tiempo visible (tapar, ficha mínima mientras se hornea, destapar).
// bake: ms de horneado por cuadro durante la ficha. ink: tinta de botín, reservada (flechas y aviso).
export const ROOMS = {
  quota: 24, quotaStep: 4, follow: 4, siren: 0.9, push: 0.08, gate: 58, walkIn: 30,
  blueWarn: 0.6, blueTimeout: 13.0, blueDrain: 0.36, blueSlow: 0.88, blueUrgent: 0.72,
  out: 0.34, hold: 0.3, in: 0.34, fade: 0.15, bake: 24, figures: 5,
  ink: '#19E68C', inkDark: '#0B9E5C',
};

// ════════════════════════════════════════════════════════════════════════════════════════════════
// Combate · Ampliación 2 (DESIGN «Ampliación 2»: horda, poderes, botín, ataques bestiales).
// Lógica en horde.js, combat.js, powers.js, loot.js y bestial.js; dibujo en art/fx.js.
// ════════════════════════════════════════════════════════════════════════════════════════════════
// Tinta de botín: tercera tinta, reservada (botín, enemigos que lo llevan, flechas de salida, ira y bestiales).
export const LOOT_INK = { ink: '#19E68C', shade: '#0B9E5C' };

// Horda. cap: civiles vivos máximos por nivel de busca 0–5 (la calle se vacía al subir la busca para que la
// policía conserve su letalidad: los cuerpos vivos paran balas). ramp: el tope crece desde `from` a `per`
// civiles por segundo de reloj rojo. trickle: goteo, una alta cada max(min, base − slope·t) s. group: un grupo
// con forma cada max(min, base − slope·t) s desde `first`. size: miembros min(max, base + per·t), y lo que quepa.
// forms: pesos de las formas por tramo del reloj rojo. cell: lado de la celda del índice espacial (≥ 2 radios).
export const HORDE = {
  cell: 40,
  cap: [64, 60, 54, 48, 40, 32],
  ramp: { from: 28, per: 1.45 },
  trickle: { base: 0.46, slope: 0.003, min: 0.18 },
  group: { first: 3.0, base: 6.5, slope: 0.025, min: 3.4 },
  size: { base: 7, per: 0.055, max: 16 },
  forms: [[0, { marcha: 1 }], [14, { marcha: 2, estampida: 1 }], [32, { marcha: 2, estampida: 2, corro: 1.5 }]],
  // Manifestación: filas de `lanes` a `lane` px, filas a `gap` px; avanza a speed × el más lento, gira como
  // mucho `turn` rad/s hacia el jugador y se disuelve a `breakAt` px de él o a los `maxT` s.
  marcha: { lanes: 3, lane: 24, gap: 26, speed: 0.95, turn: 40 * Math.PI / 180, breakAt: 120, maxT: 7.5 },
  // Estampida: entra por un costado a speed × su velocidad (tope vMax), recta hacia donde estaba el jugador;
  // se dispersa `past` px después de cruzarle o a los `maxT` s. bias: peso extra de las corredoras.
  estampida: { speed: 1.75, vMax: 205, spread: 64, past: 70, maxT: 3.2, bias: { B: 3 } },
  // Corro: aparecen a la vez en un anillo de radio R alrededor del jugador, se cierran a `close` px/s
  // agarrados de la mano y se sueltan a `breakAt` px. minN: menos de estos vivos y el corro se rompe.
  corro: { R: 176, close: 40, breakAt: 66, minN: 4 },
};

// Poderes por matar (sólo en rojo). at: bajas de la partida (agentes incluidos). stamp: s del sello en el HUD.
export const POWERS = {
  stamp: 1,
  tiers: [
    { key: 'siega', at: 10, name: 'FALX', line: 'arcus ducentorum graduum' },
    { key: 'acometida', at: 25, name: 'IMPETVS', line: 'in proximum irruit' },
    { key: 'lanza', at: 45, name: 'HASTA', line: 'omnis ictus transfigit' },
    { key: 'trueno', at: 75, name: 'TONITRVS', line: 'unda furoris initio' },
    { key: 'brazos', at: 110, name: 'QVATTVOR BRACHIA', line: 'duplex celeritas' },
    { key: 'espejo', at: 150, name: 'SPECVLVM', line: 'glandes in furore resiliunt' },
    { key: 'aura', at: 195, name: 'AVRA', line: 'tactu lacerat' },
  ],
  siega: { sector: 200 * Math.PI / 180, range: 62 },
  // Embestida: si nadie está a tiro, recarga lista y el más cercano a ≤ reach px (y el mando quieto o a menos de
  // `aim` de su rumbo), el jugador se lanza a speed px/s y se detiene a `stop` px; recarga propia de `cd` s.
  acometida: { reach: 150, speed: 600, stop: 42, cd: 0.85, aim: 75 * Math.PI / 180 },
  // Lanza: más allá del arco, línea de `len` px y media anchura `width` + radio; mismo daño que el golpe.
  lanza: { len: 160, width: 7, show: 0.12 },
  // Trueno: anillo que crece a `speed` px/s hasta R; `dmg` de daño sin escudo y retroceso de `knock` px.
  trueno: { R: 175, speed: 700, dmg: 70, knock: 38, hitstop: 0.06, shake: [7, 0.24] },
  brazos: { cd: 0.55 },
  // Espejo: en frenesí la bala que toca al jugador vuelve al tirador a speed × su velocidad y daño × dmg.
  espejo: { speed: 1.2, dmg: 2.5, spread: 8 * Math.PI / 180 },
  // Aura: a contacto + `reach` px, `dps` de daño por segundo sin escudo; las bajas usan gore de nivel `lod`.
  aura: { reach: 9, dps: 120, lod: 0.6 },
};

// Botín. mark: probabilidad de que un alta llegue marcada (civil, agente) y tope de marcados vivos. max: objetos en
// el suelo. radius/life/blink: recogida, caducidad y parpadeo final. weights: tipo al marcar (soborno exige busca ≥ 1).
// flight: objetos que aparecen solos en la huida (segundos, distancia al jugador y pesos), el motivo para arriesgarse.
export const LOOT = {
  mark: { civil: 0.09, cop: 0.22, maxMarked: 8 },
  max: 10, radius: 20, life: 10, blink: 2, blinkHz: 8, pop: 0.26,
  weights: { vida: 22, locura: 13, ira: 11, x2: 14, furia: 16, soborno: 6, iman: 10, nova: 8 },
  vida: 25,
  x2: { mul: 2, time: 10 },
  furia: { time: 8, speed: 1.28, cd: 0.6 },
  iman: { time: 7, speed: 340, pullR: 440, passiveR: 54, passiveSpeed: 120 },
  nova: { R: 185, dmg: 120, bossDmg: 220, knock: 42 },
  locuraFlight: 0.5,   // s hasta la ruptura al recoger locura en la huida (la locura vuelve)
  flight: { at: [1.4, 5.2], dist: [130, 215], weights: { vida: 24, locura: 20, ira: 14, soborno: 16, furia: 14, iman: 6, nova: 6 } },
  // Objeto propio de cada sala para el mismo efecto (rooms.js llama a loot.setTheme(id)).
  // Incluye los 10 círculos del Infierno + alias de salas previas por compatibilidad.
  themes: {
    calle: { vida: 'corazon', locura: 'ojo', ira: 'puno', x2: 'dados', furia: 'lata', soborno: 'fajo', iman: 'iman', nova: 'nova' },
    limbo: { vida: 'corazon', locura: 'ojo', ira: 'puno', x2: 'dados', furia: 'lata', soborno: 'sobre', iman: 'iman', nova: 'nova' },
    lujuria: { vida: 'corazon', locura: 'ojo', ira: 'puno', x2: 'dados', furia: 'lata', soborno: 'sobre', iman: 'iman', nova: 'nova' },
    gula: { vida: 'cafe', locura: 'ojo', ira: 'puno', x2: 'dados', furia: 'lata', soborno: 'fajo', iman: 'iman', nova: 'nova' },
    avaricia: { vida: 'corazon', locura: 'ojo', ira: 'puno', x2: 'lingote', furia: 'lata', soborno: 'fajo', iman: 'iman', nova: 'nova' },
    ira: { vida: 'corazon', locura: 'ojo', ira: 'puno', x2: 'dados', furia: 'lata', soborno: 'fajo', iman: 'iman', nova: 'nova' },
    herejia: { vida: 'corazon', locura: 'ojo', ira: 'puno', x2: 'dados', furia: 'lata', soborno: 'sobre', iman: 'iman', nova: 'nova' },
    violencia: { vida: 'corazon', locura: 'ojo', ira: 'puno', x2: 'dados', furia: 'lata', soborno: 'fajo', iman: 'iman', nova: 'nova' },
    fraude: { vida: 'corazon', locura: 'ojo', ira: 'microfono', x2: 'lingote', furia: 'lata', soborno: 'sobre', iman: 'iman', nova: 'nova' },
    cocito: { vida: 'corazon', locura: 'ojo', ira: 'puno', x2: 'lingote', furia: 'lata', soborno: 'sobre', iman: 'iman', nova: 'nova' },
    // alias de compatibilidad
    oficinas: { vida: 'cafe', locura: 'ojo', ira: 'grapadora', x2: 'dados', furia: 'lata', soborno: 'fajo', iman: 'iman', nova: 'nova' },
    congreso: { vida: 'corazon', locura: 'ojo', ira: 'puno', x2: 'dados', furia: 'lata', soborno: 'sobre', iman: 'iman', nova: 'nova' },
    banco: { vida: 'corazon', locura: 'ojo', ira: 'puno', x2: 'lingote', furia: 'lata', soborno: 'fajo', iman: 'iman', nova: 'nova' },
    plato: { vida: 'corazon', locura: 'ojo', ira: 'microfono', x2: 'dados', furia: 'lata', soborno: 'sobre', iman: 'iman', nova: 'nova' },
  },
};

// Ataques bestiales. gain: ira por baja (civil, agente) y factor en frenesí; las bajas bestiales no dan ira.
// auto: s con el sello visible en rojo hasta dispararse solo. grace: inmunidad al terminar. clear: radio de balas
// borradas alrededor del jugador al terminar. tankOut: s de la tanqueta fuera de combate. lod: las primeras
// lod[0] bajas de una tanda con gore completo, hasta lod[1] medio, el resto ligero.
export const BESTIAL = {
  gain: { civil: 1 / 32, agent: 1 / 10, frenzy: 1.35 },
  auto: 0.35, order: ['hostia', 'bomba', 'matanza'], grace: 0.8, clear: 120, tankOut: 10, lod: [8, 22],
  seal: { r: 50, y: 158, appear: 0.14 },
  // Hostia: tiempo parado `stop` s en negativo; cono de medio ángulo `half` y largo `len`; frente a `front` px/s.
  hostia: { stop: 0.6, half: 24 * Math.PI / 180, len: 370, front: 2300, recoil: 9, lunge: 28, zoom: 1.2, fling: 1.7, air: 1.6, end: 1.5 },
  // Bomba: implosión de `implode` s a cámara lenta (`slow`), anillo a `ring` px/s hasta R, lluvia de restos (air).
  bomba: { R: 225, implode: 0.5, slow: 0.12, pull: 30, ring: 1100, zoom: 1.15, fling: 1.45, air: 2.7, end: 1.75 },
  // Matanza: hasta `max` objetivos, marcados cada `mark` s; saltos de hop[0] a hop[1] s, congelación `stop` por golpe.
  matanza: { max: 12, mark: 0.035, lead: 0.36, hop: [0.13, 0.07], stop: 0.035, zoom: 1.1, fling: 1.3, end: 0.8 },
};
