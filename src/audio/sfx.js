// Recetas de efectos (AUDIO §4). Todo sintetizado; nada en archivos.
// snd(nombre, opciones) es la única entrada desde el juego. Con el sonido apagado no hace nada.
import { A, voice, fade, pan, dist, now, unlock, setOn, gain, filter, irBuffer } from './engine.js';
import { walkBeat } from '../config.js';
import { world } from '../world.js';
import { events as goreEvents } from '../gore.js';

const r = n => 1 + (Math.random() * 2 - 1) * n;           // ±n
const rr = (a, b) => a + Math.random() * (b - a);
const S = (src, f, p, a, d, more = {}) => ({ src, f, p, a, d, ...more });
const N = (src, filt, p, a, d, more = {}) => ({ src, filt, p, a, d, ...more });
const hot = () => world.ink === 1;
const pts = (P, lin = false) => ({ pts: P, lin });

// Posición: panorama y atenuación por distancia al jugador.
function place(o) {
  if (!o || o.x == null) return {};
  const pl = world.player, out = { pan: pan(o.x) };
  if (pl && o.y != null) out.gain = dist(Math.hypot(o.x - pl.x, o.y - pl.y));
  return out;
}

// Chasquido de hueso (K2): B → PA 2400 → PBn f Q 8, más un triángulo g → 0,6 g en 12 ms.
const click = (at, f = rr(1800, 4200), p = 0.45) => { const g = rr(900, 1500); return [
  N('B', [['hp', 2400], ['bp', f, 8]], p, 0.3, rr(18, 42), { at }),
  S('triangle', [g, 0.6 * g, 12], 0.2 * p / 0.45, 0, 14, { at }),
]; };
const paso_rojo_layers = (k = 1, at = 0) => [N('M', [['lp', 160, 1]], 0.2 * k * r(0.15), 2, 80, { at }), S('sine', [70, 45, 50], 0.15 * k, 1, 60, { at })];

let golpeVar = 0, kShift = 0, lastK1 = -1, kTimes = [], lastLock = -1, lastPresence = {}, burstV = null, fijaV = null, charcoV = null;
const shifts = [0, -3, 2, -5].map(s => 2 ** (s / 12));

const R = {
  // 4.1 Jugador
  paso_azul: o => {
    const L = [N('M', [['lp', 220, 1]], 0.22 * r(0.15), 2, 70), N('B', [['bp', 1800, 2]], 0.05, 1, 18)];
    // Duplicar pasos: paseo desde el pulso 10 (7 s); en la huida, desde la misma tensión (s' ≥ 0,84 → h ≥ 7,4 s).
    if ((!o.flight && walkBeat(o.walkT) >= 10) || (o.flight && world.flightT >= 7.4)) L.push(N('M', [['lp', 176, 1]], 0.13, 2, 70, { at: 90 }), N('B', [['bp', 1440, 2]], 0.03, 1, 18, { at: 90 }));
    return { cat: 'pasos', prio: 12, bus: 'cuerpo', layers: L, fmul: r(0.08) }; },
  paso_rojo: () => ({ cat: 'pasos', prio: 12, bus: 'cuerpo', layers: paso_rojo_layers() }),
  paso_sangre: o => { const k = 0.4 + 0.1 * (o.pool ? 6 : o.charges || 0);
    const L = [N('B', [['bp', [500, 1400, 90], 5]], 0.22 * k, 8, 90), N('R', [['lp', 300]], 0.18 * k, 2, 60), S('sine', [420, 980, 14], 0.06 * k, 1, 14, { at: 60 }), S('sine', [420, 980, 14], 0.06 * k, 1, 14, { at: 85 })];
    if (o.pool) L.push(N('B', [['hp', 3000]], 0.08 * k, 1, 45));
    return { cat: 'gore', prio: 12, bus: 'gore', layers: L, fmul: r(0.2) }; },
  resbalon: () => ({ cat: 'gore', prio: 12, bus: 'gore', layers: [N('R', [['bp', [700, 300, 100], 3]], 0.12, 5, 100)] }),
  golpe: o => { const v = golpeVar++ % 3, killing = o.kills > 0, strong = !!o.strong && !killing, pw = o.power || 0;
    const L = [N('B', [['bp', [900, 2600, 45], 1.2]], 0.12 + Math.min(0.06, pw * 0.01), 5, 40), N('B', [['hp', 2200]], 0.3, 0.5, 22)];
    if (v === 2) L.push(S('sine', 3100, 0.1, 0, 6));
    if (pw >= 1) L.push(N('B', [['bp', [2600, 1200, 55], 2.2]], 0.08 + Math.min(0.06, pw * 0.01), 1, 50));
    if (!killing) {
      L.push(S('sine', [[150, 42], [120, 36], [175, 50]][v].concat([90]), [0.75, 0.75, 0.7][v] * (strong ? 1.2 : 1), 1, [110, 120, 100][v], { shape: 'suave' }));
      const bf = [650, 520, 800][v]; [0, 26, 52].forEach((at, i) => L.push(N('R', [['bp', bf, 0.9]], [0.3, 0.2, 0.12][i], 1, 29, { at, bus: 'gore' })));
      if (strong) L.push(S('sine', [62, 30, 180], 0.7, 1, 200), ...click(0, undefined, 0.35));
    }
    return { cat: 'golpe', prio: 9, bus: 'cuerpo', layers: L, fmul: r(0.06) }; },
  golpe_fuerte: o => R.golpe({ ...o, strong: true }),
  golpe_escudo: () => ({ cat: 'armas', prio: 6, bus: 'armas', layers: [S('sine', 240, 0.4, 1, 90), S('sine', 362, 0.4, 1, 90), N('B', [['bp', 1100, 5]], 0.25, 0.5, 40)] }),

  // 4.3 Civiles en rojo
  alta_A: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [{ src: 'sawtooth', srcs: [62, 93.4], filt: [['lp', 500, 3]], am: ['sine', 28, 0.6], p: 0.16, a: 60, s: 200, d: 90 }] }),
  a_presencia: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [N('B', [['bp', 1600, 5]], 0.12, 0, 12), N('B', [['bp', 1600, 5]], 0.12, 0, 12, { at: 90 }), N('R', [['bp', 500, 1]], 0.06, 80, 220)] }),
  alta_B: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [N('B', [['bp', 5200, 4]], 0.08, 250, 100), S('sine', 2637, 0.025, 1, 400), S('sine', 3951, 0.025, 1, 400)] }),
  b_aviso: () => ({ cat: 'presencia', prio: 6, bus: 'ambiente', layers: [S('sawtooth', [400, 1600, 360], 0, 0, 5, { lin: [0.08, 0.22], s: 360, filt: [['bp', [400, 1600, 360], 8]] })] }),
  b_carrera: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [N('B', [['bp', pts([[0, 700], [250, 2400], [500, 700]]), 1.5]], 0.2, 30, 70, { s: 400 }),
    ...[0, 110, 220, 330].flatMap(at => paso_rojo_layers(0.5, at))] }),
  b_descanso: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [N('R', [['bp', 900, 1.5]], 0.07, 40, 120), N('R', [['bp', 900, 1.5]], 0.07, 40, 120, { at: 220 })] }),
  alta_C: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [...bell(0.12), S('sawtooth', 49, 0.14, 100, 500, { filt: [['lp', 200]] })] }),
  c_paso: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [N('M', [['lp', 120]], 0.2, 2, 110), S('sawtooth', [140, 180, 60], 0.04, 10, 60, { filt: [['bp', 900, 8]] })] }),
  c_tanido: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: bell(0.12) }),
  alta_D: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [N('B', [['hp', 3000]], 0.1, 20, 330, { am: ['square', 18, 1] }), ...[880, 1108.7, 1318.5].map(f => S('sine', f, 0.02, 150, 600, { vib: [5, 6], rev: 0.5 }))] }),
  d_aleteo: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [N('B', [['lp', 900]], 0.08, 15, 65), N('B', [['lp', 900]], 0.08, 15, 65, { at: 140 })] }),
  d_chillido: () => ({ cat: 'presencia', prio: 6, bus: 'ambiente', layers: [S('sine', [1760, 2637, 180], 0.12, 10, 180, { fm: ['sine', 70, 200], rev: 0.3 })] }),

  // 4.4 Policía: busca y llegada
  busca_sube: o => {
    const L = [N('M', [['lp', 200]], 0.5, 1, 60), N('B', [['hp', 3500]], 0.15, 0, 8), N('M', [['lp', 200]], 0.5, 1, 60, { at: 40 }), N('B', [['hp', 3500]], 0.15, 0, 8, { at: 40 })];
    // Sirena del nivel (lo que hay de verdad): 2,5 s a su pico y fundido de 400 ms.
    const sq = (f, lp, p, more = {}) => ({ src: 'square', f, filt: [['lp', lp, 1]], p, a: 5, s: 2500, d: 400, ...more });
    const steps = (a, b, per = 310) => Array.from({ length: 10 }, (_, i) => [i * per, i % 2 ? b : a]);
    const lv = o.level, pk = lv >= 3 ? 0.10 : 0.09;
    if (lv === 1) L.push(sq(pts([[0, 600], [1250, 1200], [2500, 600]], true), 1800, 0.09));
    if (lv === 2 || lv === 4) L.push(sq(975, 1800, pk, { fm: ['triangle', 3, 325] }), sq(975 * 1.06, 1800, pk, { fm: ['triangle', 3, 325 * 1.06], at: 120 }));
    if (lv === 3) L.push(sq(steps(660, 880), 1200, 0.1), sq(steps(660 * 1.005, 880 * 1.005), 1200, 0.1));
    if (lv === 4) L.push(sq(steps(180, 230), 500, 0.08));
    if (lv === 5) L.push({ src: 'sawtooth', srcs: [[220, 620, 2200, 'lin'], [277.2, 781.2, 2200, 'lin']], filt: [['lp', 1400, 1]], p: 0.11, a: 5, s: 2500, d: 400 });
    return { cat: 'presencia', prio: 4, bus: 'ambiente', layers: L, after: trumpet(lv) };
  },
  coche_llega: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [S('sawtooth', pts([[0, 70], [300, 110], [600, 60]]), 0.15, 80, 100, { s: 420, filt: [['lp', 400]] }),
    S('sawtooth', [1900, 1500, 380], 0.12, 20, 80, { s: 280, at: 350 }), N('B', [['bp', [1900, 1500, 380], 12]], 0.12, 20, 80, { s: 280, at: 350 }), N('M', [['lp', 150]], 0.2, 2, 90, { at: 750 })] }),
  puerta: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [N('M', [['lp', 300]], 0.2, 1, 50), N('B', [['hp', 3000]], 0.08, 0, 5)] }),
  radio: o => { const k = o.k || 1; return { cat: 'presencia', prio: 11, bus: 'ambiente', layers: [N('B', [['bp', 1800, 3]], 0.06 * k, 1, 59), N('B', [['bp', 1800, 3]], 0.06 * k, 1, 39, { at: 90 }), N('B', [['bp', 1800, 3]], 0.06 * k, 1, 89, { at: 160 }), S('sine', 1200, 0.05 * k, 0, 40, { at: 280 })] }; },
  policia_alta: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: hot() ? [N('B', [['hp', 3000]], 0.06, 20, 300, { am: ['square', 14, 1] }), S('sawtooth', 233.1, 0.05, 30, 250, { filt: [['lp', 1200]] })] : [N('B', [['hp', 3000]], 0.06, 20, 300)] }),
  cinta: () => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [N('B', [['bp', 3000, 2]], 0.06, 20, 60, { s: 220, am: ['square', 45, 1] })] }),
  tanqueta_llega: () => { if (A.hooks.tank) A.hooks.tank(); return { cat: 'presencia', prio: 11, bus: 'ambiente', layers: [
    ...Array.from({ length: 8 }, (_, i) => S('sine', 0, 0.08, 0, 30, { srcs: [310, 742], at: i * 140 })),
    N('B', [['hp', 4000]], 0.12, 5, 500, { at: 1200 })] }; },

  // 4.5 Armas
  porra_aviso: () => ({ cat: 'armas', prio: 6, bus: 'armas', layers: [N('R', [['bp', [600, 1800, 300], 2]], 0, 0, 5, { lin: [0.15, 0.6], s: 300 }), ...(hot() ? Array.from({ length: 6 }, () => N('B', [['hp', 5000]], 0.12, 0, 4, { at: rr(0, 290) })) : [])] }),
  porra_golpe: () => ({ cat: 'armas', prio: 3, bus: 'armas', layers: [S('sine', [210, 90, 60], 0.5, 0.5, 70), N('B', [['hp', 1800]], 0.3, 0, 20), S('triangle', 880, 0.15, 0, 25)] }),
  porra_fallo: () => ({ cat: 'armas', prio: 9, bus: 'armas', layers: [N('B', [['bp', [1200, 500, 90], 1.5]], 0.1, 10, 80)] }),
  tiro_fijado: () => { const t = now(); if (t - lastLock < 0.12) return null; lastLock = t; return { cat: 'armas', prio: 6, bus: 'armas', layers: [S('sine', 1500, 0.12, 0, 12)] }; },
  pistola: () => ({ cat: 'armas', prio: 7, bus: 'armas', fmul: r(0.04), layers: [N('B', [['hp', 1800]], 0.55, 0.2, 30), S('sine', [180, 60, 70], 0.45, 0.5, 75), N('B', [['bp', 900, 0.7]], 0.12, 2, 220, { rev: 0.3 }),
    ...(hot() ? [S('sawtooth', 466.2, 0.15, 2, 90, { filt: [['lp', 2500]] })] : [])] }),
  fusil: o => ({ cat: 'armas', prio: 7, bus: 'armas', fmul: r(0.03), gainMul: o.n ? 0.9 : 1, burst: true, layers: [N('B', [['hp', 2200]], 0.42, 0.2, 22), S('sine', [200, 70, 55], 0.35, 0.5, 60), N('B', [['bp', 3000, 6]], 0.1, 0, 8),
    ...(hot() ? [N('B', [['bp', [4000, 1500, 60], 2]], 0.1, 2, 60)] : [])] }),
  soldado: o => ({ cat: 'armas', prio: 7, bus: 'armas', fmul: r(0.03), gainMul: o.n ? 0.9 : 1, burst: true, layers: [N('B', [['hp', 2000]], 0.45, 0.2, 26), S('sine', [170, 55, 60], 0.4, 0.5, 60), S('sine', [80, 40, 40], 0.25, 0.5, 45), N('B', [['bp', 3000, 6]], 0.1, 0, 8),
    ...(hot() ? [N('B', [['bp', [4000, 1500, 60], 2]], 0.1, 2, 60)] : [])] }),
  fusil_cola: () => ({ cat: 'armas', prio: 7, bus: 'armas', burst: true, tail: true, layers: [N('B', [['bp', 700, 0.7]], 0.12, 2, 260, { rev: 0.3 })] }),
  soldado_cola: () => ({ cat: 'armas', prio: 7, bus: 'armas', burst: true, tail: true, layers: [N('B', [['bp', 700, 0.7]], 0.12, 2, 320, { rev: 0.3 })] }),
  escudo_tambor: () => ({ cat: 'armas', prio: 6, bus: 'armas', layers: [0, 180, 320].flatMap((at, i) => [S('sine', [140, 80, 60], 0.42 * [0.7, 0.85, 1][i], 0.5, 70, { at }), N('B', [['bp', 1100, 4]], 0.28 * [0.7, 0.85, 1][i], 0, 25, { at })]) }),
  embestida: () => ({ cat: 'armas', prio: 7, bus: 'armas', layers: [...[0, 100, 200, 300, 400].map(at => N('M', [['lp', 180]], 0.3, 1, 60, { at })), N('B', [['bp', [500, 1500, 500], 1]], 0.24, 100, 50, { s: 350 })] }),
  embestida_golpe: () => ({ cat: 'armas', prio: 3, bus: 'armas', layers: [S('sine', [90, 35, 150], 0.8, 1, 170), N('B', [['bp', 1100, 4]], 0.4, 0, 40)] }),
  embestida_fallo: () => ({ cat: 'armas', prio: 9, bus: 'armas', layers: [N('B', [['bp', [2500, 900, 200], 3]], 0.1, 10, 200)] }),

  // 4.6 Balas
  silbido: () => ({ cat: 'armas', prio: 9, bus: 'armas', layers: [S('sine', [2600, 1400, 70], 0.12, 2, 70), N('B', [['bp', [4000, 2000, 60], 6]], 0.1, 2, 60)] }),
  bala_jugador: o => ({ cat: 'gore', prio: 3, bus: 'gore', gainMul: o.sniper ? 1.3 : 1, layers: [S('sine', [160, 60, 50], 0.6, 0.5, 60), N('R', [['bp', [900, 400, 60], 3]], 0.35, 1, 70), ...(A.lowQ ? [] : drops6(0.08)),
    ...(o.sniper ? [S('sine', 3200, 0.04 / 1.3, 5, 1500)] : [])] }),
  bala_cuerpo: () => ({ cat: 'gore', prio: 8, bus: 'gore', gainMul: 0.7, layers: [S('sine', [160, 60, 50], 0.6, 0.5, 60), N('R', [['bp', [900, 400, 60], 3]], 0.35, 1, 70), ...(A.lowQ ? [] : drops6(0.08))] }),
  bala_escudo: () => ({ cat: 'armas', prio: 9, bus: 'armas', layers: [S('sine', 240, 0.3, 0.5, 40), S('sine', [3200, 1800, 80], 0.1, 0, 80)] }),
  baja_bala: () => ({ cat: 'gore', prio: 5, bus: 'gore', layers: [...K1(0.7), ...K4(0, 1, false)] }),

  // 4.7 Francotirador
  ojo_sigue: () => ({ cat: 'armas', prio: 2, bus: 'armas', layers: [S('sine', [880, 1760, 1300], 0, 0, 5, { lin: [0.03, 0.08], s: 1300, am: ['sine', [6, 18, 1300], 0.5] })] }),
  ojo_fija: () => ({ cat: 'armas', prio: 2, bus: 'armas', fija: true, layers: [S('sine', 2400, 0.2, 0, 20), S('sine', 0, 0.09, 1, 5, { srcs: [1760, 1766], s: 349, at: 20 })] }),
  ojo_disparo: () => ({ cat: 'armas', prio: 2, bus: 'armas', disparo: true, layers: [N('B', [], 0.9, 0.1, 12), N('B', [['hp', 5000]], 0.5, 0, 4), S('sine', [110, 32, 260], 0.9, 0.5, 280),
    N('B', [['bp', 500, 0.6]], 0.25, 2, 400, { rev: 0.5 }), N('B', [['bp', 500, 0.6]], 0.25 * 0.35, 2, 400, { at: 180 }), N('B', [['bp', 500, 0.6]], 0.25 * 0.18, 2, 400, { at: 410 })] }),

  // 4.8 Daño
  dano_jugador: () => ({ cat: 'golpe', prio: 3, bus: 'cuerpo', layers: [S('sine', [120, 45, 130], 0.7, 1, 140), S('sawtooth', [140, 95, 90], 0.2, 5, 90, { filt: [['bp', 700, 3]] }), ...click(15, undefined, 0.25)] }),

  // 4.11 Estados e interfaz
  cadena_sube: o => ({ cat: 'ui', prio: 1, bus: 'ui', layers: [S('sine', [0, 587, 698, 880, 1047][o.m - 1] || 587, 0.1, 1, 40)] }),
  cadena_pierde: () => ({ cat: 'ui', prio: 1, bus: 'ui', layers: [S('sine', [330, 220, 60], 0.06, 2, 60)] }),
  frenesi_entra: () => ({ cat: 'golpe', prio: 4, bus: 'cuerpo', bed: true, layers: [{ src: 'sawtooth', srcs: [400, 412, 424, 436, 448, 460], glide: [500, 300], shape: 'rota', filt: [], par: [['lp', 4000, 0.7]], p: 0.12, a: 40, s: 200, d: 60 },
    N('B', [['hp', 3000]], 0.25, 250, 10), S('sine', [55, 28, 400], 0.8, 1, 420, { at: 260 })] }),
  frenesi_sale: () => ({ cat: 'golpe', prio: 4, bus: 'cuerpo', bed: true, layers: [N('R', [['lp', [2500, 200, 600]]], 0.2, 30, 600), S('sine', [80, 30, 500], 0.3, 5, 500)] }),
  vida_baja: () => ({ cat: 'golpe', prio: 4, bus: 'cuerpo', bed: true, layers: [S('sine', [196, 185, 400], 0.2, 20, 400), S('sine', [392, 370, 400], 0.06, 20, 300)] }),
  caida_cuerpo: () => ({ cat: 'golpe', prio: 3, bus: 'cuerpo', bed: true, layers: [S('sine', [85, 30, 200], 0.8, 1, 220), N('M', [['lp', 200]], 0.4, 2, 120), N('B', [['bp', 1500, 1]], 0.12, 2, 60)] }),
  desangrado: () => ({ cat: 'gore', prio: 3, bus: 'gore', bed: true, layers: [N('M', [['lp', 300]], 0.14, 150, 160, { s: 350 }), ...[200, 330, 480, 600].map(at => S('sine', [200, 340, 40], 0.07, 2, 40, { at }))] }),
  ui_toque: () => ({ cat: 'ui', prio: 1, bus: 'ui', layers: [S('triangle', 660, 0.2, 1, 28), N('B', [['hp', 4000]], 0.1, 0, 4)] }),
  ui_empezar: () => ({ cat: 'ui', prio: 1, bus: 'ui', layers: [S('triangle', [330, 220, 90], 0.22, 1, 90), N('B', [['hp', 4000]], 0.1, 0, 4)] }),
  ui_si: () => ({ cat: 'ui', prio: 1, bus: 'ui', layers: [S('triangle', 660, 0.18, 1, 30), S('triangle', 880, 0.18, 1, 30, { at: 45 })] }),
  ui_no: () => ({ cat: 'ui', prio: 1, bus: 'ui', layers: [S('triangle', 880, 0.18, 1, 30), S('triangle', 440, 0.18, 1, 30, { at: 45 })] }),
  ui_pausa: () => { A.pausaAt = now(); return { cat: 'ui', prio: 1, bus: 'ui', layers: [S('triangle', 440, 0.18, 1, 20)] }; },
  ui_pliego: () => ({ cat: 'ui', prio: 1, bus: 'ui', layers: [N('M', [['lp', 250]], 0.25, 2, 90), N('B', [['bp', 2500, 1]], 0.06, 10, 120)] }),
  // K5 piezas que caen (nombres de pieza de gorelib; en rojo el casco de C es el badajo y su mochila la campana).
  pieza: o => {
    const n = o.part, L = [], red = hot();
    const bellC = red && (n === 'casco' || n === 'mochila');
    if (!bellC && (n === 'cartera' || n === 'mochila')) L.push(N('M', [['lp', 300]], 0.35, 1, 60));
    else L.push(S('sine', [95, 50, 70], 0.45, 1, 80), N('R', [['bp', 400, 1.5]], 0.35, 2, 80), N('B', [['hp', 2500]], 0.1, 0, 10));
    if (['cabeza', 'visera', 'moño', 'gorra'].includes(n)) L.push(S('sine', [330, 210, 40], 0.25, 0.5, 45));
    if (['izquierda', 'derecha', 'costillar'].includes(n)) L.push(S('sine', [60, 32, 120], 0.4, 1, 140));
    if (n === 'escudo' || (n === 'casco' && !red)) L.push(S('sine', 0, 0.03, 0.5, 180, { srcs: [523, 1187, 1873, 2960] }));
    if (bellC) L.push(S('sine', 0, 0.0375, 0.5, 900, { srcs: [1, 2.76, 5.4, 8.9].map(k => 587 * k), rev: 0.4 }));
    if (n === 'paraguas' || n === 'moño') L.push(N('B', [['bp', 2600, 6]], 0.12, 0.5, 60));
    return { cat: 'gore', prio: 10, bus: 'gore', layers: L, gainMul: o.k };
  },
  burbuja: () => ({ cat: 'gore', prio: 10, bus: 'gore', layers: [S('sine', [180, 320, 40], 0.07, 2, 40)] }),

  // 4.13 Poderes (I SIEGA .. VII AURA)
  poder_sello: o => {
    const k = 2 ** (((o.tier || 1) - 1) * 2 / 12), f0 = 164.81 * k;
    return { cat: 'ui', prio: 1, bus: 'ui', layers: [
      N('M', [['lp', 220]], 0.55, 1, 90, { bus: 'cuerpo' }),
      S('sine', [110, 42, 180], 0.65, 1, 200, { shape: 'suave', bus: 'cuerpo' }),
      N('B', [['hp', 3200]], 0.2, 0, 12),
      { src: 'sawtooth', srcs: [f0, f0 * 1.5, f0 * 2], filt: [['lp', [500, 3400, 120], 1.2]], shape: 'suave', p: 0.11, a: 8, s: 180, d: 340, at: 20, rev: 0.4, bus: 'cuerpo' },
      S('triangle', f0 * 3, 0.12, 2, 260, { at: 55, rev: 0.35 }),
    ] };
  },
  poder_acometida: () => ({ cat: 'poder', prio: 6, bus: 'cuerpo', fmul: r(0.06), layers: [
    N('B', [['bp', [650, 2900, 95], 1.8]], 0.32, 4, 95),
    S('sine', [145, 52, 75], 0.48, 1, 85, { shape: 'suave' }),
    N('R', [['lp', 500]], 0.2, 2, 70),
  ] }),
  poder_lanza: () => ({ cat: 'poder', prio: 6, bus: 'armas', fmul: r(0.05), layers: [
    N('B', [['bp', [3900, 1100, 110], 3]], 0.34, 0.5, 110),
    S('sawtooth', [920, 260, 95], 0.16, 1, 95, { filt: [['hp', 750]], shape: 'sucia' }),
    N('R', [['bp', [1300, 420, 65], 2]], 0.24, 1, 70, { bus: 'gore' }),
  ] }),
  poder_trueno: () => ({ cat: 'poder', prio: 3, bus: 'cuerpo', bed: true, layers: [
    N('B', [], 0.85, 0, 10),
    S('sine', [115, 26, 420], 0.9, 1, 460, { shape: 'suave' }),
    N('M', [['lp', [360, 95, 520]]], 0.6, 2, 540),
    N('R', [['bp', [1700, 260, 380], 1.2]], 0.38, 2, 400, { rev: 0.45 }),
  ] }),
  poder_espejo: o => ({ cat: 'poder', prio: 4, bus: 'armas', fmul: r(0.04), layers: [
    S('sine', [2500, 1550, 110], o.sniper ? 0.34 : 0.24, 0.3, 130, { rev: 0.35 }),
    S('sine', [4150, 2850, 95], o.sniper ? 0.22 : 0.15, 0.3, 110, { rev: 0.35 }),
    S('triangle', 3320, o.sniper ? 0.18 : 0.11, 0, 160, { rev: 0.35 }),
    ...(o.sniper ? [S('sine', [160, 60, 110], 0.55, 0.5, 120, { bus: 'cuerpo' }), N('B', [['hp', 3800]], 0.25, 0, 16)] : []),
  ] }),
  poder_aura: o => {
    const k = Math.min(1.4, 0.85 + 0.12 * (o.n || 1));
    return { cat: 'poder', prio: 8, bus: 'gore', fmul: r(0.1), layers: [
      N('R', [['bp', [900, 1950, 90], 2.4]], 0.22 * k, 4, 95, { am: ['sawtooth', 38, 0.85] }),
      N('B', [['hp', 3200]], 0.12 * k, 2, 65),
    ] };
  },

  // 4.14 Botín (tinta verde: marca, suelta, aviso, caducidad y recogida por tipo)
  botin_marca: () => ({ cat: 'botin', prio: 10, bus: 'ambiente', fmul: r(0.04), layers: [
    S('sine', 1760, 0.055, 2, 85), S('sine', 2637, 0.04, 2, 95, { at: 28 }),
  ] }),
  botin_suelta: o => ({ cat: 'botin', prio: 8, bus: 'ui', fmul: r(0.05), layers: [
    S('triangle', o.flight ? [1100, 1660, 60] : [940, 1420, 55], 0.15, 1, 65),
    S('sine', o.flight ? 2637 : 2217, 0.09, 0.5, 55, { at: 48 }),
  ] }),
  botin_aviso: () => ({ cat: 'botin', prio: 10, bus: 'ui', layers: [
    S('sine', 1318.5, 0.075, 1, 35), S('sine', 1318.5, 0.06, 1, 35, { at: 90 }),
  ] }),
  botin_caduca: () => ({ cat: 'botin', prio: 11, bus: 'ui', layers: [
    N('B', [['bp', [2200, 700, 80], 2]], 0.06, 2, 80),
    S('sine', [520, 270, 75], 0.055, 1, 80),
  ] }),
  botin_vida: () => ({ cat: 'botin', prio: 4, bus: 'ui', layers: [
    S('triangle', 523.25, 0.2, 2, 80), S('triangle', 783.99, 0.2, 2, 110, { at: 60 }),
    S('sine', 1046.5, 0.12, 2, 180, { at: 115, rev: 0.3 }),
    S('sine', [95, 55, 80], 0.26, 2, 90, { bus: 'cuerpo' }),
  ] }),
  botin_locura: o => ({ cat: 'botin', prio: 4, bus: 'cuerpo', layers: [
    { src: 'sawtooth', srcs: [[164.8, 233.1, 220], [246.9, 349.2, 220]], filt: [['lp', [500, 2800, 220], 1.4]], shape: 'sucia', p: 0.12, a: 8, s: 120, d: 180 },
    S('sine', o.flight ? [75, 160, 260] : [62, 115, 190], 0.45, 2, 220, { shape: 'suave' }),
    ...(o.flight ? [N('B', [['bp', [800, 4800, 280], 2]], 0.22, 10, 280)] : []),
  ] }),
  botin_ira: () => ({ cat: 'botin', prio: 4, bus: 'cuerpo', layers: [
    S('sine', [92, 42, 160], 0.6, 1, 180, { shape: 'suave' }),
    { src: 'sawtooth', srcs: [110, 164.8], shape: 'sucia', filt: [['lp', [600, 2200, 140], 1.2]], p: 0.15, a: 4, s: 120, d: 180 },
    S('triangle', 880, 0.14, 1, 120, { at: 40, rev: 0.3 }),
  ] }),
  botin_x2: () => ({ cat: 'botin', prio: 4, bus: 'ui', layers: [
    S('triangle', 880, 0.18, 1, 65), S('triangle', 1318.5, 0.18, 1, 75, { at: 55 }),
    S('triangle', 1760, 0.16, 1, 140, { at: 110, rev: 0.3 }),
  ] }),
  botin_furia: () => ({ cat: 'botin', prio: 4, bus: 'cuerpo', layers: [
    N('B', [['bp', [700, 3800, 180], 2]], 0.24, 6, 190),
    S('sawtooth', [220, 440, 180], 0.15, 4, 200, { filt: [['lp', 2400]], shape: 'suave' }),
    S('sine', [120, 60, 100], 0.4, 1, 110),
  ] }),
  botin_soborno: () => ({ cat: 'botin', prio: 4, bus: 'ui', layers: [
    N('B', [['bp', 2500, 1.5]], 0.16, 2, 55),
    N('M', [['lp', 240]], 0.32, 1, 70, { at: 35 }),
    S('triangle', 659.25, 0.16, 1, 80, { at: 55 }), S('triangle', 493.88, 0.16, 1, 150, { at: 125 }),
  ] }),
  botin_fin_x2: () => ({ cat: 'botin', prio: 9, bus: 'ui', layers: [
    S('triangle', 880, 0.11, 1, 50), S('triangle', 659.25, 0.09, 1, 90, { at: 55 }),
  ] }),
  botin_fin_furia: () => ({ cat: 'botin', prio: 9, bus: 'ui', layers: [
    N('R', [['lp', [1800, 400, 160]]], 0.12, 5, 160), S('sine', [220, 130, 140], 0.1, 2, 140),
  ] }),

  // 4.15 Salas: salidas, paso de hoja, persecución y sucesos propios de cada sala (azul / rojo)
  sala_abre: () => ({ cat: 'ui', prio: 3, bus: 'ui', layers: [
    N('M', [['lp', 240]], 0.35, 1, 85, { bus: 'cuerpo' }),
    N('B', [['bp', 2800, 3]], 0.18, 0.5, 35),
    S('sine', 587.33, 0.17, 1, 220, { at: 45, rev: 0.35 }),
    S('sine', 880, 0.17, 1, 320, { at: 110, rev: 0.35 }),
  ] }),
  sala_sigue: o => {
    const hi = (o.level || 1) >= 4;
    const steps = Array.from({ length: 4 }, (_, i) => [i * 220, i % 2 ? (hi ? 988 : 880) : (hi ? 740 : 660)]);
    return { cat: 'presencia', prio: 4, bus: 'ambiente', layers: [
      { src: 'square', f: steps, filt: [['lp', 1100, 1]], p: 0, lin: [0.02, 0.09], s: 860, cut: 80, rev: 0.45 },
    ] };
  },
  sala_cruza: () => ({ cat: 'ui', prio: 3, bus: 'cuerpo', layers: [
    N('M', [['lp', 190]], 0.38, 1, 95),
    N('B', [['bp', [1400, 500, 130], 1.4]], 0.18, 4, 130),
  ] }),
  sala_pagina: o => {
    const out = o.stage === 'out', dir = o.side === 'E' ? 1 : o.side === 'W' ? -1 : 0;
    const panRamp = dir ? (out ? [0.5 * dir, -0.5 * dir, 260] : [-0.5 * dir, 0.5 * dir, 240]) : null;
    const L = out
      ? [N('R', [['bp', [700, 2600, 260], 1.1]], 0.24, 15, 250), N('B', [['hp', 3200]], 0.09, 20, 210)]
      : [N('R', [['bp', [2400, 650, 240], 1.1]], 0.22, 10, 230), N('M', [['lp', 220]], 0.2, 2, 80, { at: 170 })];
    return { cat: 'ui', prio: 3, bus: 'ui', layers: L, pan: panRamp ? panRamp[0] : undefined, panRamp };
  },
  sala_entra: () => ({ cat: 'ui', prio: 4, bus: 'cuerpo', layers: [
    S('sine', [92, 46, 95], 0.38, 1, 110),
    N('B', [['bp', 1800, 1.2]], 0.09, 5, 130, { rev: 0.3 }),
  ] }),
  sala_telefono: o => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: o.red
    ? [{ src: 'sawtooth', srcs: [311, 330], filt: [['bp', 1500, 3]], am: ['sine', 26, 0.9], p: 0.075, a: 5, s: 240, d: 60, glide: [-180, 300] }]
    : [{ src: 'sine', srcs: [440, 480], am: ['sine', 20, 0.85], p: 0.055, a: 4, s: 140, d: 25 },
       { src: 'sine', srcs: [440, 480], am: ['sine', 20, 0.85], p: 0.055, a: 4, s: 140, d: 25, at: 220 }] }),
  sala_teclado: o => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: Array.from({ length: 6 }, (_, i) =>
    N('B', [['bp', o.red ? rr(1800, 2600) : rr(2800, 3800), o.red ? 6 : 4]], o.red ? 0.06 : 0.045, 0, 5, { at: i * rr(42, 72) })) }),
  sala_fotocopia: o => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: o.red
    ? [S('sawtooth', [78, 54, 580], 0.07, 40, 160, { s: 400, shape: 'sucia', filt: [['lp', 680]] })]
    : [S('sawtooth', pts([[0, 110], [280, 145], [560, 110]]), 0.045, 40, 100, { s: 440, filt: [['lp', 850]] }), N('R', [['bp', 1500, 2]], 0.04, 40, 120, { s: 400 })] }),
  sala_campana: o => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: o.red
    ? [1, 2, 2.76].map((k, i) => S('sine', 220 * k, 0.07 * [1, 0.5, 0.3][i], 1, 750, { glide: [-120, 450], rev: 0.45 }))
    : [1, 2.76, 5.4].map((k, i) => S('sine', 880 * k, 0.055 * [1, 0.45, 0.25][i], 0.5, 360, { rev: 0.35 })) }),
  sala_rumor: o => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: o.red
    ? [{ src: 'sawtooth', srcs: [110, 116.5], filt: [['bp', 520, 4]], p: 0.065, a: 140, s: 260, d: 220, rev: 0.4 }]
    : [N('R', [['bp', 460, 2]], 0.06, 120, 220, { s: 200 }), N('R', [['bp', 960, 2]], 0.045, 140, 200, { s: 180 })] }),
  sala_turno: o => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: o.red
    ? [S('sine', 880, 0.065, 2, 200, { rev: 0.4 }), S('sine', 622.25, 0.065, 2, 320, { at: 190, rev: 0.4 })]
    : [S('sine', 1046.5, 0.06, 2, 180, { rev: 0.3 }), S('sine', 880, 0.06, 2, 260, { at: 170, rev: 0.3 })] }),
  sala_monedas: o => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: o.red
    ? [S('sine', 0, 0.045, 0.5, 150, { srcs: [1420, 2110, 3180] }), N('B', [['bp', 2800, 5]], 0.055, 0, 35, { at: 55 })]
    : Array.from({ length: 4 }, (_, i) => S('sine', rr(3800, 6200), 0.045, 0.3, 45, { at: i * rr(35, 65) })) }),
  sala_aplausos: o => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: o.red
    ? [N('B', [['bp', [1800, 900, 420], 2]], 0.08, 20, 140, { s: 280, am: ['square', 16, 0.9] }), S('sawtooth', [260, 185, 380], 0.04, 20, 160, { s: 200, filt: [['bp', 800, 3]] })]
    : Array.from({ length: 9 }, (_, i) => N('B', [['bp', rr(1200, 2200), 1.8]], 0.048, 1, 24, { at: i * 48 + rr(0, 20), rev: 0.3 })) }),
  sala_cartel: o => ({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: o.red
    ? [N('B', [['hp', 4200]], 0.075, 0, 35), S('sawtooth', 60, 0.06, 5, 220, { shape: 'rota', filt: [['lp', 1100]] })]
    : [N('B', [['hp', 3500]], 0.05, 0, 8), S('sine', 120, 0.04, 5, 240)] }),

  // 4.16 Ataques bestiales (por bus `bestia` para atravesar el filtro de tiempo parado) y tanqueta
  ira_llena: () => ({ cat: 'poder', prio: 2, bus: 'bestia', bed: true, layers: [
    S('sine', [92, 42, 220], 0.75, 1, 240, { shape: 'suave' }),
    { src: 'sawtooth', srcs: [146.83, 220, 293.66], filt: [['lp', [450, 3200, 240], 1.3]], shape: 'suave', p: 0.14, a: 10, s: 240, d: 340, rev: 0.35 },
    N('B', [['hp', 3400]], 0.22, 0, 14),
  ] }),
  ira_aviso: o => {
    const f = o.left <= 1 ? 1174.7 : o.left === 2 ? 880 : 659.25;
    return { cat: 'ui', prio: 2, bus: 'ui', layers: [
      S('triangle', f, 0.18, 1, 55),
      ...(o.left <= 1 ? [S('triangle', f * 1.25, 0.15, 1, 55, { at: 75 })] : []),
    ] };
  },
  bestial_pulsa: () => ({ cat: 'poder', prio: 2, bus: 'bestia', bed: true, layers: [
    N('B', [['hp', 2600]], 0.3, 0, 14),
    S('sine', [165, 55, 90], 0.65, 1, 100, { shape: 'suave' }),
    S('triangle', [520, 880, 70], 0.18, 1, 80),
  ] }),
  bestial_hostia_carga: () => ({ cat: 'poder', prio: 2, bus: 'bestia', bed: true, layers: [
    N('B', [['bp', [2200, 280, 560], 2]], 0, 0, 5, { lin: [0.05, 0.38, 'exp'], s: 560, cut: 6 }),
    S('sine', [55, 98, 560], 0, 0, 5, { lin: [0.12, 0.65, 'exp'], s: 560, cut: 6, shape: 'suave' }),
    { src: 'sawtooth', srcs: [164.8, 174.6], filt: [['lp', [350, 2200, 560], 1.5]], shape: 'sucia', p: 0, lin: [0.03, 0.16, 'exp'], s: 560, cut: 6 },
  ] }),
  bestial_hostia: () => {
    if (A.hooks.bestial) A.hooks.bestial('hostia', 'hit');
    return { cat: 'poder', prio: 1, bus: 'bestia', bed: true, layers: [
      N('B', [], 0.9, 0, 12),
      S('sine', [115, 24, 650], 0.95, 1, 700, { shape: 'suave' }),
      N('R', [['bp', [2400, 260, 440], 1.1]], 0.55, 1, 480, { rev: 0.4 }),
      S('sine', 0, 0.18, 0.5, 420, { srcs: [220, 510, 940], rev: 0.45 }),
    ] };
  },
  bestial_hostia_fin: () => ({ cat: 'poder', prio: 5, bus: 'cuerpo', layers: [
    N('R', [['lp', [1200, 240, 220]]], 0.14, 5, 220),
  ] }),
  bestial_bomba_carga: () => ({ cat: 'poder', prio: 2, bus: 'bestia', bed: true, layers: [
    N('R', [['bp', [240, 3400, 480], 2.4]], 0, 0, 5, { lin: [0.05, 0.42, 'exp'], s: 480, cut: 6 }),
    S('sine', [145, 36, 480], 0, 0, 5, { lin: [0.15, 0.72, 'exp'], s: 480, cut: 6, shape: 'suave' }),
    N('B', [['hp', 3800]], 0, 0, 5, { lin: [0.02, 0.18, 'exp'], s: 480, cut: 6, am: ['square', 24, 0.85] }),
  ] }),
  bestial_bomba: () => {
    if (A.hooks.bestial) A.hooks.bestial('bomba', 'blast');
    return { cat: 'poder', prio: 1, bus: 'bestia', bed: true, layers: [
      N('B', [], 0.92, 0, 15),
      S('sine', [98, 22, 780], 0.98, 1, 820, { shape: 'suave' }),
      N('M', [['lp', [480, 90, 740]]], 0.65, 2, 760),
      N('R', [['bp', [1800, 200, 580], 1]], 0.48, 2, 620, { rev: 0.5 }),
    ] };
  },
  bestial_lluvia: o => {
    const k = Math.min(1, 0.45 + 0.05 * (o.n || 6));
    return { cat: 'gore', prio: 6, bus: 'gore', layers: Array.from({ length: 10 }, (_, i) => {
      const at = i * 85 + rr(0, 35);
      return [N('R', [['bp', rr(380, 950), 1.6]], 0.24 * k, 1, 65, { at }), N('B', [['hp', 3400]], 0.09 * k, 0, 12, { at: at + 8 })];
    }).flat() };
  },
  bestial_bomba_fin: () => ({ cat: 'poder', prio: 5, bus: 'cuerpo', layers: [
    N('M', [['lp', [260, 90, 250]]], 0.14, 5, 260),
  ] }),
  bestial_matanza_carga: o => {
    const cnt = Math.max(3, Math.min(8, o.n || 5));
    return { cat: 'poder', prio: 2, bus: 'bestia', bed: true, layers: [
      S('sine', [68, 46, 340], 0.48, 8, 340, { shape: 'suave' }),
      ...Array.from({ length: cnt }, (_, i) => S('triangle', 1200 + i * 260, 0.14, 0.3, 22, { at: i * (280 / cnt) })),
    ] };
  },
  bestial_matanza_salto: o => {
    const u = (o.i || 0) / Math.max(1, (o.n || 1) - 1);
    return { cat: 'poder', prio: 5, bus: 'bestia', fmul: 1 + 0.45 * u, layers: [
      N('B', [['bp', [900, 3600, 55], 2.4]], 0.24, 1, 58),
      S('sine', [320, 780, 50], 0.14, 1, 55),
    ] };
  },
  bestial_matanza_golpe: o => {
    const u = (o.i || 0) / Math.max(1, (o.n || 1) - 1);
    return { cat: 'poder', prio: 4, bus: 'bestia', fmul: 1 + 0.32 * u, layers: [
      N('B', [['bp', [2600, 700, 75], 2]], o.cop ? 0.45 : 0.34, 0.5, 80),
      S('sine', [155, 44, 90], o.cop ? 0.72 : 0.55, 0.5, 95, { shape: 'suave' }),
      ...click(4, undefined, o.cop ? 0.42 : 0.3),
    ] };
  },
  bestial_matanza_fin: o => {
    if (o.x == null) return null; // bestial.js dispara el remate con {n,x,y} al caer y luego end() sin x
    if (A.hooks.bestial) A.hooks.bestial('matanza', 'land');
    return { cat: 'poder', prio: 2, bus: 'bestia', bed: true, layers: [
      S('sine', [95, 28, 380], 0.85, 1, 420, { shape: 'suave' }),
      N('B', [['hp', 3200]], 0.32, 0, 18),
      S('sine', 0, 0.16, 0.5, 360, { srcs: [1318.5, 2637, 3951], rev: 0.4 }),
    ] };
  },
  tanqueta_fuera: () => ({ cat: 'armas', prio: 3, bus: 'armas', layers: [
    S('sawtooth', [76, 22, 540], 0.34, 5, 560, { filt: [['lp', 360]], shape: 'sucia' }),
    S('sine', 0, 0.2, 0.5, 280, { srcs: [310, 695, 1420], rev: 0.3 }),
    N('B', [['hp', 3000]], 0.22, 10, 440, { at: 80 }),
  ] }),
  tanqueta_vuelve: () => ({ cat: 'presencia', prio: 5, bus: 'ambiente', layers: [
    S('sawtooth', pts([[0, 24], [320, 68], [560, 38]]), 0.26, 20, 200, { s: 360, filt: [['lp', 420]], shape: 'suave' }),
    N('B', [['hp', 3800]], 0.14, 5, 240, { at: 320 }),
  ] }),

  // 4.17 Horda y éxtasis (modo negro)
  horda_marcha: () => ({ cat: 'presencia', prio: 9, bus: 'ambiente', layers: [
    ...[0, 130, 260, 390].map(at => N('M', [['lp', 165]], 0.24, 2, 70, { at })),
    N('R', [['bp', 480, 1.2]], 0.11, 60, 340, { s: 180 }),
  ] }),
  horda_estampida: () => ({ cat: 'presencia', prio: 7, bus: 'ambiente', layers: [
    N('R', [['bp', [420, 1650, 380], 1.4]], 0.22, 30, 200, { s: 240 }),
    ...[0, 65, 130, 195, 260, 325].map(at => N('M', [['lp', 200]], 0.2, 1, 50, { at })),
  ] }),
  horda_corro: () => ({ cat: 'presencia', prio: 7, bus: 'ambiente', layers: [
    N('B', [['bp', [900, 2100, 440], 2.4]], 0.14, 40, 260, { s: 180 }),
    S('sine', 233.08, 0.08, 60, 440, { rev: 0.45 }),
    S('sine', 329.63, 0.07, 60, 440, { rev: 0.45 }),
  ] }),
  extasis_golpe: o => ({ cat: 'gore', prio: 5, bus: 'gore', fmul: r(0.08), layers: [
    S('sine', [108, 30, 88], Math.min(0.9, 0.65 + 0.06 * (o.n || 1)), 0.5, 95, { shape: 'suave' }),
    ...click(2, rr(1900, 3400), 0.38),
  ] }),

  // 4.18 Dopamina ×500 y botín expandido
  multikill: o => {
    const cnt = Math.max(2, Math.min(20, (o && o.count) || 2));
    const k = 2 ** (Math.min(12, (cnt - 2) * 1.15) / 12);
    const bright = Math.min(1, (cnt - 2) / 10);
    const L = [
      S('sine', [135, 48, 95], 0.42 + 0.1 * bright, 0.5, 105, { shape: 'suave', bus: 'cuerpo' }),
      S('triangle', 440 * k, 0.16, 1, 95, { rev: 0.25 }),
      S('triangle', 659.25 * k, 0.16 + 0.04 * bright, 1, 130, { at: 38, rev: 0.3 }),
      N('B', [['bp', [1600 * k, Math.min(8200, 4200 * k), 75], 2.4]], 0.11 + 0.05 * bright, 0.5, 78),
    ];
    if (cnt >= 4) L.push(S('sine', Math.min(3520, 880 * k), 0.12 + 0.04 * bright, 1, 175, { at: 74, rev: 0.35 }));
    return { cat: 'ui', prio: 2, bus: 'ui', layers: L };
  },
  racha_hito: o => {
    const streakStep = o && o.streak ? Math.floor(Math.log2(Math.max(10, o.streak) / 10)) : 0;
    const step = Math.max(0, Math.min(6, (o && (o.tier ?? o.step)) ?? streakStep));
    const k = 2 ** (step / 12);
    return { cat: 'ui', prio: 1, bus: 'cuerpo', layers: [
      S('sine', [115, 36, 190], 0.55, 1, 210, { shape: 'suave', bus: 'cuerpo' }),
      { src: 'sawtooth', srcs: [82.41 * k, 123.47 * k, 164.81 * k], filt: [['lp', [520, 2900, 105], 1.4]], shape: 'sucia', p: 0.095, a: 4, s: 85, d: 110, bus: 'cuerpo' },
      { src: 'sawtooth', srcs: [123.47 * k, 164.81 * k, 246.94 * k, 329.63 * k], filt: [['lp', [680, 3800, 160], 1.5]], shape: 'sucia', p: 0.08, a: 6, s: 170, d: 280, at: 115, rev: 0.4, bus: 'cuerpo' },
      N('B', [['hp', 3800]], 0.2, 0.5, 290, { at: 115, bus: 'armas' }),
      S('triangle', 1318.5 * k, 0.11, 1, 290, { at: 125, rev: 0.35, bus: 'ui' }),
    ] };
  },
  botin_iman: () => ({ cat: 'botin', prio: 6, bus: 'ui', fmul: r(0.05), layers: [
    S('sine', [520, 1560, 165], 0.14, 8, 170, { am: ['sine', 24, 0.35], rev: 0.3 }),
    S('triangle', [780, 2340, 165], 0.085, 10, 175, { rev: 0.3 }),
    N('B', [['bp', [950, 4600, 175], 4.5]], 0.12, 12, 170),
  ] }),
  botin_fin_iman: () => ({ cat: 'botin', prio: 9, bus: 'ui', layers: [
    S('sine', [1180, 440, 150], 0.09, 4, 155),
    N('B', [['bp', [2600, 700, 140], 3.2]], 0.07, 4, 145),
  ] }),
  botin_nova: () => ({ cat: 'botin', prio: 3, bus: 'cuerpo', layers: [
    N('B', [['hp', 2800]], 0.34, 0.3, 18, { bus: 'ui' }),
    S('sine', [185, 38, 240], 0.64, 1, 260, { shape: 'suave', bus: 'cuerpo' }),
    N('R', [['bp', [2800, 320, 320], 1.6]], 0.28, 2, 340, { rev: 0.35, bus: 'cuerpo' }),
    S('sine', [659.25, 1318.5, 150], 0.11, 3, 250, { rev: 0.35, bus: 'ui' }),
    S('triangle', 987.77, 0.09, 4, 260, { at: 22, rev: 0.35, bus: 'ui' }),
  ] }),

  // 4.19 Fenómenos de los 9 Círculos del Infierno
  infierno_viento: () => ({ cat: 'presencia', prio: 5, bus: 'ambiente', fmul: r(0.08), layers: [
    N('R', [['bp', pts([[0, 340], [190, 1480], [440, 460]]), 4.2]], 0.3, 55, 240, { s: 170, rev: 0.35 }),
    N('B', [['bp', pts([[0, 920], [210, 3100], [440, 1100]]), 3.0]], 0.14, 65, 210, { s: 140 }),
    S('sine', pts([[0, 420], [190, 790], [440, 360]]), 0.055, 70, 330, { rev: 0.3 }),
  ] }),
  infierno_granizo: () => ({ cat: 'presencia', prio: 6, bus: 'ambiente', fmul: r(0.12), layers: [
    N('B', [['hp', 3400]], 0.32, 0.2, 18),
    S('triangle', [1900, 680, 32], 0.2, 0.3, 36),
    S('sine', [165, 58, 65], 0.36, 0.5, 75, { bus: 'cuerpo' }),
    S('sine', rr(2600, 4400), 0.1, 0.3, 28, { at: 22 }),
    S('sine', rr(3000, 5200), 0.075, 0.3, 24, { at: 48 }),
  ] }),
  infierno_roca: () => ({ cat: 'presencia', prio: 5, bus: 'cuerpo', fmul: r(0.07), layers: [
    N('M', [['lp', [260, 140, 340]]], 0.46, 25, 220, { s: 140, am: ['sine', 9.5, 0.45] }),
    S('sine', [92, 34, 220], 0.5, 4, 240, { shape: 'suave' }),
    S('sine', 0, 0.07, 2, 240, { srcs: [740, 1185, 2040], rev: 0.35, bus: 'ambiente' }),
    N('B', [['bp', [1600, 900, 180], 3.5]], 0.14, 5, 180, { bus: 'ambiente' }),
  ] }),
  infierno_fuego: () => ({ cat: 'presencia', prio: 5, bus: 'ambiente', fmul: r(0.08), layers: [
    N('R', [['bp', [320, 1650, 120], 1.4]], 0.34, 8, 250, { s: 100, rev: 0.3 }),
    N('M', [['lp', [480, 180, 320]]], 0.36, 10, 260, { s: 90, bus: 'cuerpo' }),
    N('B', [['bp', [1100, 2900, 250], 1.8]], 0.2, 15, 230, { s: 80, am: ['sawtooth', 18, 0.5] }),
    S('sine', [110, 42, 130], 0.4, 2, 150, { bus: 'cuerpo' }),
    ...[40, 95, 160, 230].map(at => N('B', [['hp', 4200]], 0.11, 0, 8, { at })),
  ] }),
  infierno_geiser: () => ({ cat: 'presencia', prio: 5, bus: 'ambiente', fmul: r(0.08), layers: [
    N('R', [['bp', [360, 1900, 220], 2.2]], 0.34, 12, 240, { s: 120, ffm: ['sine', 16, 220] }),
    S('sine', [88, 36, 180], 0.48, 2, 200, { shape: 'suave', bus: 'cuerpo' }),
    ...[25, 70, 120, 175, 235].map(at => S('sine', [rr(240, 480), rr(640, 1180), 26], 0.1, 1, 28, { at })),
    N('B', [['hp', 3200]], 0.13, 15, 220, { rev: 0.3 }),
  ] }),
  infierno_hielo: () => ({ cat: 'presencia', prio: 5, bus: 'ambiente', fmul: r(0.08), layers: [
    N('B', [['bp', 4200, 5]], 0.26, 0.2, 22),
    N('B', [['bp', 5400, 6]], 0.2, 0.2, 26, { at: 32 }),
    N('B', [['bp', 3100, 4]], 0.17, 0.3, 35, { at: 68 }),
    S('sine', 0, 0.06, 0.5, 260, { srcs: [2217, 3322, 4698], rev: 0.4 }),
    S('sawtooth', [130, 74, 240], 0.17, 4, 260, { filt: [['bp', [680, 280, 240], 4]], bus: 'cuerpo' }),
  ] }),

  // 4.20 Jefe Final Lucifer y Victoria celestial
  boss_entra: () => ({ cat: 'poder', prio: 1, bus: 'cuerpo', bed: true, layers: [
    S('sine', [82.41, 26, 760], 0.72, 4, 900, { shape: 'suave', bus: 'bestia' }),
    { src: 'sawtooth', srcs: [82.41, 116.54, 123.47, 164.81], filt: [['lp', [240, 2200, 320], 1.5]], shape: 'sucia', p: 0.11, a: 55, s: 520, d: 640, rev: 0.5, bus: 'cuerpo' },
    N('R', [['bp', [1800, 340, 700], 1.8]], 0.26, 40, 550, { s: 240, rev: 0.45, bus: 'ambiente' }),
    S('sine', 0, 0.07, 2, 1200, { srcs: [164.81, 329.63, 454.9], at: 30, rev: 0.5, bus: 'ambiente' }),
  ] }),
  boss_aviso: () => ({ cat: 'armas', prio: 2, bus: 'armas', layers: [
    S('sawtooth', [587.33, 1318.5, 210], 0.2, 4, 130, { s: 85, filt: [['bp', [900, 2600, 210], 4]] }),
    S('triangle', 1174.66, 0.22, 1, 65, { bus: 'ui' }),
    S('triangle', 1661.22, 0.24, 1, 95, { at: 75, rev: 0.25, bus: 'ui' }),
    N('B', [['bp', [1400, 3800, 180], 2.5]], 0.17, 8, 180),
  ] }),
  boss_ataque: () => ({ cat: 'armas', prio: 2, bus: 'armas', fmul: r(0.04), layers: [
    N('B', [['hp', 1600]], 0.48, 0.2, 28),
    S('sine', [195, 38, 180], 0.66, 0.5, 210, { shape: 'suave', bus: 'cuerpo' }),
    S('sawtooth', [440, 110, 210], 0.17, 1, 220, { filt: [['lp', [3200, 420, 210], 1.6]], shape: 'sucia' }),
    N('R', [['bp', [2200, 380, 240], 1.4]], 0.24, 2, 260, { rev: 0.35 }),
  ] }),
  boss_golpe: () => ({ cat: 'golpe', prio: 3, bus: 'cuerpo', fmul: r(0.07), layers: [
    S('sine', [135, 42, 115], 0.6, 0.5, 125, { shape: 'suave' }),
    N('B', [['bp', 2600, 3]], 0.3, 0.2, 28, { bus: 'armas' }),
    S('triangle', [1480, 620, 45], 0.16, 0.3, 50, { bus: 'armas' }),
    N('R', [['bp', [900, 360, 75], 1.6]], 0.26, 1, 85, { bus: 'gore' }),
  ] }),
  boss_fase: () => ({ cat: 'poder', prio: 1, bus: 'cuerpo', bed: true, layers: [
    N('B', [['hp', 1400]], 0.54, 0.2, 35, { bus: 'bestia' }),
    S('sine', [115, 24, 580], 0.74, 1, 640, { shape: 'suave', bus: 'bestia' }),
    { src: 'sawtooth', srcs: [[110, 164.81, 280], [155.56, 233.08, 280], [220, 329.63, 280]], filt: [['lp', [420, 3400, 280], 1.6]], shape: 'sucia', p: 0.12, a: 15, s: 310, d: 520, rev: 0.45, bus: 'cuerpo' },
    N('R', [['bp', [2600, 420, 460], 1.3]], 0.3, 2, 480, { rev: 0.4, bus: 'cuerpo' }),
    S('sine', 0, 0.075, 2, 560, { srcs: [880, 1244.5, 1760], at: 90, rev: 0.45, bus: 'ambiente' }),
  ] }),
  boss_muerte: () => ({ cat: 'poder', prio: 1, bus: 'cuerpo', bed: true, layers: [
    // 4 estallidos crecientes de colapso
    ...[
      [0, 125, 36, 0.42, 2400, 0.28, 2800],
      [240, 115, 34, 0.46, 2100, 0.31, 2500],
      [520, 105, 30, 0.50, 1800, 0.35, 2200],
      [860, 96, 28, 0.56, 1500, 0.38, 1950],
    ].flatMap(([at, f0, f1, ps, bp, pn, ice]) => [
      S('sine', [f0, f1, 180], ps, 1, 210, { shape: 'suave', at, bus: 'cuerpo' }),
      N('B', [['bp', bp, 1.5]], pn, 0.5, 90, { at, rev: 0.3, bus: 'armas' }),
      S('sine', ice, 0.065, 0.5, 180, { at: at + 10, rev: 0.35, bus: 'ambiente' }),
    ]),
    // 5.º estallido colosal y eco infernal descendente
    N('B', [['hp', 1800]], 0.48, 0.2, 45, { at: 1240, bus: 'bestia' }),
    S('sine', [105, 22, 920], 0.74, 1, 980, { shape: 'suave', at: 1240, bus: 'bestia' }),
    N('R', [['bp', [1900, 240, 740], 1.1]], 0.38, 2, 760, { at: 1240, rev: 0.55, bus: 'cuerpo' }),
    { src: 'sawtooth', srcs: [82.41, 116.54, 164.81], glide: [-700, 1200], filt: [['lp', [1600, 240, 1200], 1.5]], shape: 'sucia', p: 0.1, a: 30, s: 280, d: 1100, at: 1300, rev: 0.55, bus: 'ambiente' },
  ] }),
  victoria: () => ({ cat: 'ui', prio: 1, bus: 'ui', bed: true, layers: [
    S('sine', 0, 0.065, 2, 2200, { srcs: [329.63, 659.25, 987.77, 1318.5, 1975.5], rev: 0.55 }),
    S('sine', 164.81, 0.16, 60, 1700, { s: 600, rev: 0.4, bus: 'cuerpo' }),
    S('triangle', 329.63, 0.13, 30, 1600, { s: 500, rev: 0.5 }),
    S('triangle', 415.30, 0.12, 35, 1600, { s: 480, at: 90, rev: 0.5 }),
    S('triangle', 493.88, 0.12, 35, 1650, { s: 480, at: 180, rev: 0.5 }),
    S('sine', 659.25, 0.13, 45, 1800, { s: 550, at: 290, vib: [4.8, 8], rev: 0.55 }),
    S('sine', 830.61, 0.085, 60, 1900, { s: 500, at: 420, vib: [5.1, 10], rev: 0.55 }),
    S('sine', 2637.02, 0.032, 40, 1200, { at: 350, rev: 0.55 }),
    S('sine', 3322.44, 0.024, 40, 1100, { at: 540, rev: 0.55 }),
  ] }),
  // Alias de compatibilidad con nombres de fenómenos/ataques emitidos por inferno.js y boss.js
  inferno_granizo: o => R.infierno_granizo(o),
  inferno_canto: o => R.infierno_roca(o),
  inferno_fire: o => R.infierno_fuego(o),
  inferno_styx: o => R.infierno_geiser(o),
  inferno_phlegethon: o => R.infierno_geiser(o),
  inferno_latigo: o => R.infierno_viento(o),
  boss_rafaga: o => R.boss_ataque(o),
  boss_rayo: o => R.boss_ataque(o),
  boss_embestida: o => R.boss_ataque(o),
  boss_fisura: o => R.infierno_hielo(o),
};
function bell(total) { return [1, 2, 2.76, 5.4].map((k, i) => S('sine', 196 * k, total * [1, 0.6, 0.4, 0.25][i] / 2.25, 1, 1400, { rev: 0.5 })); }
function drops6(p, at0 = 0) { return Array.from({ length: 6 }, () => N('B', [['hp', 4000]], p, 0, 6, { at: at0 + rr(0, 120) })); }
// Trompeta del juicio (lo que él oye, sólo en rojo). Voz aparte para poder retirarla en la lucidez.
function trumpet(lv) {
  if (!hot()) return null;
  const notes = [[116.5], [116.5, 174.6], [116.5, 174.6, 233.1], [116.5, 174.6, 233.1, 277.2], [116.5, 174.6, 233.1, 277.2, 349.2, 58.3]][lv - 1] || [];
  return { cat: 'presencia', prio: 4, bus: 'ambiente', bed: true, tag: 'delirio', layers: notes.map(f => S('sawtooth', f, 0.09, 8, 250, { s: 350, filt: [['lp', [400, 3000, 80], 1]], rev: 0.4 })) };
}

// ── Pila de una baja (K1–K9) ──
function K1(g = 1) { return [S('sine', [135, 38, 105], 0.8 * g, 1, 115), N('R', [['bp', [1800, 350, 70], 3]], 0.5 * g, 1, 90), ...[15, 40, 70].map(at => S('sine', rr(300, 900), 0.12 * g, 1, 12, { at }))]; }
// K2 con `extra` chasquidos añadidos (tope 9 en total) o `only` chasquidos en total (aclarado n ≥ 6).
function K2(variant, at, extra = 0, g = 1, only = 0) {
  const L = [], p = 0.45 * g;
  if (variant === 'frontal') {
    L.push(S('sine', [520, 300, 35], 0.3 * g, 0.5, 40, { at }));
    const n = only || Math.min(9, 2 + extra); let t = at + 10;
    for (let i = 0; i < n; i++) { L.push(...click(t, undefined, p)); t += i < 1 ? rr(25, 45) : 18; }
  } else if (variant === 'lateral') {
    L.push(S('sawtooth', [180, 90, 60], 0.15 * g, 10, 50, { at, filt: [['bp', 1200, 6]] }));
    const n = only || Math.min(9, 3 + extra); let t = at + 60;
    for (let i = 0; i < n; i++) { L.push(...click(t, undefined, p)); t += i < 2 ? rr(20, 45) : 18; }
  } else {
    const n = only || Math.min(9, 5 + extra); let t = at;
    for (let i = 0; i < n; i++) { const f = i < 5 ? [4200, 3500, 2900, 2400, 1900][i] * r(0.1) : undefined; L.push(...click(t, f, p)); t += i < 4 ? rr(10, 25) : 18; }
  }
  return L;
}
function K3(dur, at) {
  const am = ['sawtooth', [35, 90, dur], 1];
  return [N('B', [['bp', [1400, 600, dur], 1.2]], 0.5, 5, 60, { s: dur - 65, at, am }), N('M', [['lp', 400]], 0.4, 5, 60, { s: dur - 65, at, am }),
    ...[0, 1, 2].map(() => S('triangle', [700, 200, 25], 0.2, 0, 25, { at: at + rr(0, dur - 25) }))];
}
// K4: tres pulsos arteriales sobre un único barrido 3100→700 Hz en 320 ms (cada pulso arranca donde va el barrido).
function K4(at, g = 1, siseo = true, short = false) {
  const sweep = t => 3100 * (700 / 3100) ** (t / 320);
  const L = [0, 110, 220].slice(0, short ? 2 : 3).map((t, i) => N('B', [['hp', 1800], ['bp', [sweep(t), 700, 320 - t], 2]], [0.28, 0.2, 0.12][i] * g, 8, 95, { at: at + t }));
  if (siseo) L.push(N('B', [['hp', 6000]], 0.06 * g, 20, short ? 170 : 280, { at }));
  return L;
}
const K5b = () => [N('R', [['bp', 600, 4]], 0.25, 20, 80, { s: 180, ffm: ['sine', 14, 300] }), ...Array.from({ length: 6 }, () => S('sine', rr(250, 700), 0.08, 1, 15, { at: rr(0, 265) }))];
function K8(e, at) {
  if (e.kind === 'cop' || e.uniform) return [S('sawtooth', 233, 0.22, 3, 180, { glide: [-700, 180], filt: [['lp', 1500]], at }), N('B', [['bp', 2000, 4]], 0.14, 1, 40, { at: at + 60 }), S('sine', 1200, 0.06, 0, 40, { at: at + 60 })];
  switch (e.type) {
    case 'A': return [{ src: 'sawtooth', srcs: [[110, 55, 220], [165, 82.5, 220]], shape: 'rota', par: [['bp', 700, 2], ['bp', 1100, 2]], am: ['sine', 30, 0.8, 145], p: 0.3, a: 5, s: 140, d: 80, at }];
    case 'B': { const L = []; let t = at, gap = 26; for (let i = 0; i < 8; i++) { L.push(N('B', [['bp', 2500, 3]], 0.22, 0, 4, { at: t })); t += gap; gap += 44 / 6; } L.push(S('sine', 2637, 0.05, 1, 300, { at })); return L; }
    case 'C': return [...[1, 2, 2.76, 5.4].map(k => S('sine', 196 * k, 0.0625, 1, 700, { glide: [-300, 500], rev: 0.4, at })), N('B', [['bp', 3200, 10]], 0.12, 10, 120, { at })];
    default: return [...[880, 1108.7, 1318.5].map(f => S('sine', f, 0.06, 5, 400, { glide: [-1200, 350], vib: [[5, 14, 400], 20], rev: 0.4, at })), N('B', [['hp', 6000]], 0.08, 5, 250, { at, am: ['square', 18, 1] })];
  }
}
const K9 = () => [S('sine', [50, 25, 300], 0.9, 1, 320), N('B', [['bp', [3000, 300, 120], 1]], 0.2, 1, 120)];
const K6 = at => (A.lowQ ? [] : drops6(0.08, at));

// stack: [{e, variant, rank}] ordenado por distancia. Reglas de aclarado de AUDIO 4.2.
// Cada componente es una voz propia con su prioridad (K1/K2/K9 5, K3/K4/K8 8, K5b/K6/K7 10).
export function killStack(stack, frenzy) {
  if (!A.ctx || !A.on || !stack || !stack.length) return;
  const t = now();
  kTimes = kTimes.filter(x => t - x < 1); kTimes.push(...stack.map(() => t));
  if (A.hooks.extKill && A.hooks.extKill(stack.length, stack[0].e.x)) return; // modo negro: alimenta el rugido y da golpe seco
  const n = kTimes.length, fmul = shifts[kShift++ % 4];
  let delay = 0;
  if (lastK1 >= 0 && t - lastK1 < 0.045) delay = 0.045 - (t - lastK1);
  const onlyK2 = delay > 0.09;
  if (!onlyK2) lastK1 = t + delay;
  const first = stack[0], extra = Math.max(0, stack.length - 2), rip = first.variant === 'desgarro';
  const T0 = t + delay, P = { fmul, pan: pan(first.e.x), at: T0 };
  const comp = (layers, prio, o = {}) => voice({ cat: 'gore', prio, bus: 'gore', layers }, { ...P, ...o });
  if (onlyK2) { comp(K2(first.variant, 8, 0), 5); return; }
  comp(K1((rip ? 1.15 : 1) * 10 ** (Math.min(6, 2 * extra) / 20)), 5);
  if (n >= 6) { comp(K2(first.variant, 8, 0, 1, 2), 5); comp(K3(100, 20), 8); return; }
  comp(K2(first.variant, 8, 2 * extra), 5);
  if (first.variant !== 'frontal') comp(K3(rip ? 260 : 140, 20), 8);
  const short = n >= 3;
  for (let j = 0, jets = frenzy ? 4 : 2; j < jets; j++) { comp(K4(35 + 40 * j, j ? 0.7 : 1, true, short), 8); if (!A.lowQ) comp(K6(255 + 40 * j), 10); }
  if (rip) comp(K5b(), 10);
  if (n < 3 || n % 2) comp(K8(first.e, 50), 8);
  if (frenzy) comp(K9(), 5);
  if (stack[1]) {
    const o = { fmul: fmul * 1.06, pan: pan(stack[1].e.x), at: T0 + 0.045 };
    comp([...K1(0.7)], 5, o); comp(K2(stack[1].variant, 8, 0, 0.7), 5, o); comp(K4(35, 0.7), 8, o);
  }
  // K7 charco: uno a la vez (uno nuevo reinicia el anterior); con 3–5 bajas no se dispara si ya suena.
  if (!A.lowQ && !(short && charcoV && !charcoV.done && charcoV.end > t)) {
    if (charcoV) fade(charcoV, 30);
    charcoV = voice({ cat: 'gore', prio: 10, bus: 'gore', layers: [N('M', [['lp', 250]], 0.1, 200, 1000)] }, { at: T0 });
  }
}

// Gancho de los vuelos de piezas y sellos de charco (disparados por la simulación).
goreEvents.onBounce = f => { const n = recentKills(); if (n >= 6 || (n >= 3 && f.sound > 0)) return; snd('pieza', { part: f.part, k: 1, x: f.x1 }); };
goreEvents.onLand = f => { const n = recentKills(); if (n >= 6 || (n >= 3 && f.sound > 0)) return; snd('pieza', { part: f.part, k: 0.6, x: f.x1 }); };
goreEvents.onSeal = i => { if ((i === 1 || i === 2) && !A.lowQ) snd('burbuja', {}); };

export function snd(name, o = {}) {
  if (!A.ctx || !A.on) return null;
  const f = R[name]; if (!f) return null;
  const spec = f(o); if (!spec) return null;
  if (A.hush && spec.cat !== 'ui') return null;             // silencio antes de la ruptura (paseo o huida)
  const pl = place(o);
  const opt = { pan: spec.pan != null ? spec.pan : pl.pan, panRamp: spec.panRamp, gain: (pl.gain ?? 1) * (spec.gainMul || 1) * (o.gain || 1), fmul: spec.fmul || 1 };
  if (spec.burst && (o.n > 0 || spec.tail)) opt.join = burstV;   // una ráfaga entera cuenta como una voz
  if (spec.disparo && fijaV) { fade(fijaV, 2); fijaV = null; }  // corte del tono en 2 ms
  const v = voice(spec, opt);
  if (spec.burst && !spec.tail && !opt.join) burstV = v;
  if (spec.fija) { fijaV = v; if (A.hooks.sniperLock) A.hooks.sniperLock(); }
  if (spec.disparo && A.hooks.sniperShot) A.hooks.sniperShot();
  if (spec.after) { const w = voice(spec.after, {}); if (w) w.tag = spec.after.tag; }
  return v;
}

// Presencias periódicas de civiles rojos: sólo la del vivo más cercano de cada tipo.
export function presences(dt) {
  if (!A.ctx || !A.on || world.phase !== 'red') return;
  const pl = world.player; if (!pl) return;
  for (const [type, name, a, b] of [['A', 'a_presencia', 2.5, 4.5], ['C', 'c_tanido', 3.5, 5]]) {
    lastPresence[type] = (lastPresence[type] ?? rr(a, b)) - dt;
    if (lastPresence[type] > 0) continue;
    lastPresence[type] = rr(a, b);
    let best = null, bd = Infinity;
    for (const e of world.ents) if (e.alive && e.type === type && e.kind === 'civil') { const d = Math.hypot(e.x - pl.x, e.y - pl.y); if (d < bd) { bd = d; best = e; } }
    if (best) snd(name, { x: best.x, y: best.y });
  }
}
export const recentKills = () => { const t = now(); kTimes = kTimes.filter(x => t - x < 1); return kTimes.length; };
export const resetKills = () => { kTimes = []; lastK1 = -1; charcoV = null; burstV = null; fijaV = null; lastPresence = {}; golpeVar = 0; kShift = 0; lastLock = -1; };

// ════════════════════════════════════════════════════════════════════════════════════════
// Portada: el logotipo cae bajo una prensa hidráulica y un coro canta «insanity» (AUDIO 4.12).
// `when` es el instante del impacto en el reloj de audio (por defecto, ahora). La bajada de la prensa
// ocupa los 200 ms anteriores: para oírla entera, llamar con when = audioNow() + SLAM_LEAD.
// No hace nada (sin error) con el sonido apagado o el contexto sin desbloquear.
// ════════════════════════════════════════════════════════════════════════════════════════
export const SLAM_LEAD = 0.2;
export const audioNow = () => now();
export const VOICE_LEN = 4.4;      // de impacto a fin del fundido del coro (sin la cola de reverberación)

export function titleSlam(when) {
  const c = A.ctx;
  if (!c || !A.on || A.going) return false;
  const pending = c.state === 'suspended' && A.unlockedAt != null && performance.now() - A.unlockedAt < 1500;
  if (c.state !== 'running' && !pending) return false;
  const T = Math.max(c.currentTime + 0.005, when ?? c.currentTime + 0.005);
  if (A.hooks.slam) A.hooks.slam(T, VOICE_LEN);
  if (!A.noPress) pressSound(T);   // A.noPress / A.dryChoir: sólo para medir el coro en el laboratorio
  choir(T + 0.06);
  return true;
}

function pressSound(T) {
  const t0 = Math.max(now(), T - SLAM_LEAD), lead = (T - t0) * 1000;
  const L = [];
  if (lead > 30) {
    // Bajada: siseo presurizado que crece, servo que sube de tono, aire empujado. Todo corta en el impacto.
    L.push(N('B', [['hp', 2500], ['bp', 6000, 0.8]], 0, 0, 2, { lin: [0.02, 0.12, 'exp'], s: lead, cut: 2 }));
    L.push({ src: 'sawtooth', srcs: [[180, 520, lead], [361, 1040, lead]], filt: [['bp', [400, 1100, lead], 4]], p: 0, lin: [0.03, 0.09], s: lead, cut: 3 });
    L.push(N('M', [['lp', [120, 300, lead]]], 0, 0, 2, { lin: [0.02, 0.25], s: lead, cut: 4 }));
  }
  const at = lead;
  // Impacto: chasquido, caída de subgrave, golpe de tablero/papel, sonido de platina con parciales inarmónicos.
  L.push(N('B', [], 0.9, 0, 8, { at }));
  L.push(S('sine', [95, 26, 650], 1.0, 1, 760, { at, shape: 'suave' }));
  L.push(S('sine', [52, 30, 400], 0.6, 1, 520, { at }));
  L.push(N('M', [['lp', 320]], 0.7, 1, 160, { at }));
  L.push(N('R', [['bp', 900, 0.8]], 0.3, 1, 90, { at }));
  const modes = [1, 2.32, 4.25, 6.63, 9.38, 12.1], w = [1, 0.7, 0.5, 0.35, 0.25, 0.15], tot = w.reduce((a, b) => a + b);
  modes.forEach((k, i) => {
    L.push(S('sine', 0, 0.42 * w[i] / tot, 0.5, 1900 / Math.sqrt(k), { srcs: [147 * k, 147 * k + 2.7], at, rev: 0.35 }));
  });
  L.push(N('B', [['bp', 3200, 2]], 0.25, 0, 60, { at }));       // roce metálico del golpe
  // Después: clonc mecánico y el escape neumático que se relaja.
  L.push(S('sine', [70, 48, 90], 0.3, 1, 120, { at: at + 170 }), N('B', [['hp', 1500]], 0.1, 0, 15, { at: at + 170 }));
  L.push(N('B', [['bp', [3800, 1500, 1100], 1.2]], 0.11, 40, 900, { s: 250, at: at + 260 }));
  // Recorte suave propio (WaveShaper `suave`) delante de busCuerpo: el golpe más pesado del juego sin rebasar 0 dBFS
  // aunque el limitador (ataque 3 ms) llegue tarde al primer ciclo.
  const pre = gain(PRESS_IN), sh = A.ctx.createWaveShaper(); sh.curve = A.curves.suave; pre.connect(sh); sh.connect(A.nodes.cuerpo);
  const v = voice({ cat: 'golpe', prio: 1, bus: 'cuerpo', bed: true, layers: L }, { at: t0, dest: pre });
  if (v) v.extra.push(pre, sh);
}
const PRESS_IN = 0.75, CHOIR_SUM = 0.5;

// Coro de formantes. Tabla de fonemas y formantes en AUDIO 4.12.
const VOW = {       // F1, F2, F3 (Hz) y ganancias relativas de F1, F2, F3
  ih: [430, 2350, 3000, 1, 0.5, 0.35],
  ae: [860, 2050, 2850, 1, 0.45, 0.3],
  iy: [310, 2790, 3310, 1, 0.55, 0.45],
  n: [250, 1700, 2600, 1, 0.12, 0.08],
};
// Línea de fonemas (ms desde el inicio de la voz): [inicio, fonema, amplitud sonora, rampa ms]
const LINE = [[0, 'ih', 0.7, 40], [160, 'n', 0.35, 20], [250, 's', 0, 15], [390, 'ae', 1, 12], [620, 'n', 0.4, 15], [700, 'ih', 0.8, 15], [820, 't', 0, 8], [905, 'iy', 0.9, 15]];
// Voces del coro (Hz por sílaba: in, sa, ni, ty, ty resuelto) y peso. Cadencia plagal La♭ → Mi♭ en «ty».
const PARTS = [
  { w: 1.0, n: [466.16, 622.25, 587.33, 622.25, 622.25] },        // soprano
  { w: 0.32, n: [0, 0, 0, 830.61, 783.99], from: 905 },            // descant: 4–3 al resolver
  { w: 0.5, n: [392.0, 523.25, 466.16, 523.25, 466.16] },          // contralto
  { w: 0.55, n: [311.13, 415.3, 349.23, 415.3, 392.0] },           // tenor
  { w: 0.3, n: [155.56, 207.65, 233.08, 207.65, 155.56] },         // bajo (calor, no protagonista)
];
const SYL = [0, 250, 620, 820], RESOLVE = 2100, FADE = 2500, END = 4400;

function choir(T) {
  const c = A.ctx, ms = x => T + x / 1000;
  const N_ = A.nodes;
  if (!A.cathedral) A.cathedral = irBuffer(5.5, 0.8, 0.22, 4321);   // normalmente ya está hecha (unlock)
  const conv = c.createConvolver(); conv.normalize = false; conv.buffer = A.cathedral;
  const out = gain(0.9), wet = gain(A.dryChoir ? 0 : 0.55), dry = gain(0.75);
  out.connect(dry); dry.connect(N_.sfx); out.connect(wet); wet.connect(conv); conv.connect(N_.sfx);
  // Fuente glótica: por voz tres sierras desafinadas ±7 cents, vibrato que crece en la nota larga y temblor lento.
  const src = gain(1), tilt = filter('lp', 3600, 0.7, T), voiced = gain(0);
  src.connect(tilt); tilt.connect(voiced);
  const all = [];
  const stopAt = ms(END + 100);
  for (const P of PARTS) {
    const pg = gain(0); pg.connect(src);
    pg.gain.setValueAtTime(0, T); pg.gain.linearRampToValueAtTime(P.w, ms((P.from || 0) + 60));
    if (P.from) pg.gain.setValueAtTime(0, ms(P.from));
    const vib = c.createOscillator(), vg = gain(0), jit = c.createOscillator(), jg = gain(5 + Math.random() * 3);
    vib.frequency.value = 5.2 + Math.random() * 0.5; jit.frequency.value = 1.6 + Math.random() * 1.6;
    vib.connect(vg); jit.connect(jg);
    vg.gain.setValueAtTime(6, T); vg.gain.setValueAtTime(6, ms(905)); vg.gain.linearRampToValueAtTime(24, ms(1900));
    for (const det of [-7, 0, 7]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = det + (Math.random() - 0.5) * 4;
      const f = o.frequency;
      f.setValueAtTime(P.n[0] || P.n[3], T);
      SYL.forEach((s, i) => { if (i && P.n[i]) f.setTargetAtTime(P.n[i], ms(s - 25), 0.022); });
      f.setTargetAtTime(P.n[4], ms(RESOLVE), 0.06);
      vg.connect(o.detune); jg.connect(o.detune);
      o.connect(pg); o.start(T); o.stop(stopAt); all.push(o);
    }
    vib.start(T); jit.start(T); vib.stop(stopAt); jit.stop(stopAt); all.push(vib, jit);
  }
  // Aliento: un poco de ruido rosa en la fuente llena los formantes aunque los armónicos caigan lejos.
  const br = c.createBufferSource(); br.buffer = A.noise.R; br.loop = true; const bg = gain(0.045);
  br.connect(bg); bg.connect(src); br.start(T, Math.random()); br.stop(stopAt); all.push(br);
  // Banco de formantes en paralelo y antirresonancia nasal.
  const bank = [0, 1, 2].map(i => { const b = filter('bp', VOW.ih[i], [5, 14, 16][i], T), g = gain(VOW.ih[3 + i]); voiced.connect(b); b.connect(g); return { b, g }; });
  const f4 = filter('bp', 3900, 8, T), f4g = gain(0.12); voiced.connect(f4); f4.connect(f4g);
  const sum = gain(CHOIR_SUM), notch = filter('notch', 16000, 3, T);
  for (const { g } of bank) g.connect(sum); f4g.connect(sum); sum.connect(notch); notch.connect(out);
  const V = voiced.gain; V.setValueAtTime(0, T);
  let prev = 0;
  for (const [t0, ph, amp, rmp] of LINE) {
    const at = ms(t0), tc = 0.02;
    V.setValueAtTime(prev, at); V.linearRampToValueAtTime(amp, at + rmp / 1000); prev = amp;
    const F = VOW[ph === 's' ? 'ae' : ph === 't' ? 'iy' : ph];
    const lead = ph === 's' || ph === 't' ? 0.06 : 0;          // durante /s/ y /t/ los formantes van ya a la vocal siguiente
    bank.forEach(({ b, g }, i) => { b.frequency.setTargetAtTime(F[i], at + lead, tc); g.gain.setTargetAtTime(F[3 + i], at + lead, tc); });
    notch.frequency.setTargetAtTime(ph === 'n' ? 1600 : 16000, at, ph === 'n' ? 0.006 : 0.01);
  }
  // Mantener la /i/ creciendo un poco hasta la resolución y fundir despacio.
  V.setValueAtTime(0.9, ms(920)); V.linearRampToValueAtTime(1.0, ms(RESOLVE)); V.setValueAtTime(1.0, ms(FADE)); V.setTargetAtTime(0, ms(FADE), 0.55);
  // Consonantes sordas, fuera del banco de formantes.
  voice({ cat: 'ui', prio: 1, bus: 'ui', layers: [
    N('B', [['hp', 4500], ['bp', 6800, 1.2]], 0.22, 25, 30, { s: 85, at: 250 }),                 // /s/: ruido 5–9 kHz, fuente muda
    N('B', [['hp', 2500], ['bp', 4500, 1]], 0.3, 1, 25, { at: 880 }),                              // /t/: explosión tras 60 ms de silencio
    N('B', [['bp', 2800, 2]], 0.07, 2, 40, { at: 890 }),                                           // aspiración
  ] }, { at: T, dest: out });
  // Registrado como lecho-voz: killAll (caída, salir, sonido apagado) lo funde como a cualquier otra voz.
  const rec = { cat: 'golpe', prio: 1, start: T, end: ms(END) + 5.5, outs: { coro: out }, sends: [], extra: [], live: 1, bus: 'sfx', bed: true };
  A.beds.add(rec);
  // Limpieza: al acabar las fuentes y la cola, desconectar todo.
  all[0].onended = () => { setTimeout(() => { rec.done = true; A.beds.delete(rec); for (const n of [out, wet, dry, conv]) { try { n.disconnect(); } catch (e) { /* */ } } }, 6000); };
}

export const audio = { setOn, unlock, get on() { return A.on; } };
export const sfx = { titleSlam, audioNow, SLAM_LEAD, snd };
export { R as recipes };
