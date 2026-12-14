// Música por estado (AUDIO §3) y lechos persistentes (tráfico, latido, sirenas, coro, matanza, pitido, salas).
// Todo lo que tiene que caer a compás se programa en el reloj de audio; setTimeout sólo para trabajo sin sonido.
// Ampliación 2: el rojo es una escalera de cinco escalones (3.4) sobre los dos bucles CC0 (metal_160 y metal_200)
// más capas originales sintetizadas a compás (subgrave, doble bombo, octava fuzz, palm-mute en Mi frigio, plato
// industrial china y realimentación disonante) que suben con bajas, tiempo en rojo, poderes, salas y bestiales.
import { A, now, onContext, gain, filter, setQ, voice, killAll, fade, MASTER, suspendAfter, setPaused, tagPause, resumeAudio } from './engine.js';
import { walkBeat } from '../config.js';
import { world } from '../world.js';
import { snd, presences, recentKills, resetKills, recipes } from './sfx.js';

// ── Pistas CC0 (§1): escalera de cinco bucles CC0 reales + afinación medida para las capas sintetizadas ──
const NOC = 'assets/audio/chopin_nocturno_op9_n2.m4a';
// Escalera del rojo en 5 escalones progresivamente más pesados (160 → 190 → 200 → 206 → 226 BPM).
// root/fifth/b2/tritone/shriek afinan el riff palm-mute y la realimentación a la tonalidad medida de cada bucle.
export const TIERS = [
  { name: 'crudo',    key: 'm160', track: 'm160', file: 'assets/audio/metal_160.m4a', bpm: 160, bars: 64, root: 82.41, fifth: 123.47, b2: 87.31, b5: 116.54, shriek: [329.63, 466.16] }, // «Heavy Dungeon», MintoDog (Mi)
  { name: 'pesado',   key: 'm190', track: 'm190', file: 'assets/audio/metal_190.m4a', bpm: 190, bars: 64, root: 65.41, fifth: 98.00,  b2: 69.30, b5: 92.50,  shriek: [261.63, 369.99] }, // «Heavy Battle 1», MintoDog (Do)
  { name: 'thrash',   key: 'm200', track: 'm200', file: 'assets/audio/metal_200.m4a', bpm: 200, bars: 90, root: 82.41, fifth: 123.47, b2: 87.31, b5: 116.54, shriek: [329.63, 466.16] }, // «Heavy Boss Battle 1», MintoDog (Mi)
  { name: 'brutal',   key: 'm206', track: 'm206', file: 'assets/audio/metal_206.m4a', bpm: 206, bars: 40, root: 82.41, fifth: 123.47, b2: 87.31, b5: 116.54, shriek: [329.63, 466.16] }, // «Boss Battle #7 (Metal)», nene (Mi)
  { name: 'infierno', key: 'm226', track: 'm226', file: 'assets/audio/metal_226.m4a', bpm: 226, bars: 40, root: 82.41, fifth: 123.47, b2: 87.31, b5: 116.54, shriek: [329.63, 466.16] }, // «Boss Battle #9 [Metal]», nene (Mi)
].map((T, i) => ({ ...T, i, beat: 60 / T.bpm, bar: 240 / T.bpm, loop: T.bars * 240 / T.bpm }));
const TIER = Object.fromEntries(TIERS.map(T => [T.key, T]));
const FILES = { noc: NOC, ...Object.fromEntries(TIERS.map(T => [T.key, T.file])) };
const STARTUP = ['noc', 'm160', 'm190'];          // descarga inicial en serie (§2.5); el resto bajo demanda jugando
const tracks = Object.fromEntries(Object.keys(FILES).map(k => [k, {}])); // {bytes, buf, failed, retried, loopStart, decoding, fetching}
const c = x => Math.max(0, Math.min(1, x));
const db = x => 10 ** (x / 20);

// ── Círculos del Infierno (descenso de Dante) y alias legados ──
export const ROOM_ALIAS = { oficinas: 'limbo', plato: 'lujuria', banco: 'avaricia', congreso: 'fraude' };
export const CIRCLES = ['calle', 'limbo', 'lujuria', 'gula', 'avaricia', 'ira', 'herejia', 'violencia', 'fraude', 'cocito'];
export const CIRCLE_INDEX = Object.fromEntries(CIRCLES.map((id, i) => [id, i]));
const resolveRoom = id => (id ? (ROOM_ALIAS[id] || id) : 'calle');

// ── Escalada (3.4): puntos = bajas + segundos en rojo / 3 + poderes + salas + ataques bestiales; busca, círculo y jefe ponen suelo ──
export const ESC = {
  th: [0, 25, 65, 120, 200], top: 290, kill: 1, redSec: 1 / 3, room: 12, revisit: 4, bestial: 15, power: 8,
  heatFloor: [0, 0, 1, 2, 3, 4],
  circleFloor: [0, 0, 1, 1, 2, 2, 3, 3, 4, 4],
  circleUFloor: [0, 0.45, 0, 0.55, 0, 0.55, 0, 0.6, 0.25, 0.8],
};
const E = { pts: 0, redT: 0, bonus: 0, rooms: new Set(), bestial: 0, powers: 0, tier: 0, u: 0, at: [0, 0, 0, 0, 0] };
function escReset() { Object.assign(E, { pts: 0, redT: 0, bonus: 0, bestial: 0, powers: 0, tier: 0, u: 0, at: [0, 0, 0, 0, 0] }); E.rooms = new Set(['calle']); }
escReset();
const bossPhaseNum = () => (M.boss && typeof M.boss.phase === 'number' ? M.boss.phase : 0);
function escUpdate(dt) {
  if (M.mode === 'red' && !M.ext) E.redT += dt;
  E.pts = (world.kills || 0) * ESC.kill + E.redT * ESC.redSec + E.bonus;
  let k = 0; while (k < 4 && E.pts >= ESC.th[k + 1]) k++;
  const ci = Math.max(0, Math.min(9, M.circle | 0));
  const cf = ESC.circleFloor[ci] || 0;
  const bp = bossPhaseNum(), bf = bp >= 2 ? 4 : bp === 1 ? 3 : 0;
  const tier = Math.max(E.tier, k, ESC.heatFloor[Math.max(0, Math.min(5, world.level | 0))], cf, bf);
  if (tier > E.tier) { for (let i = E.tier + 1; i <= tier; i++) E.at[i] = now(); E.tier = tier; policy(); }
  const rawU = c(tier < 4 ? (E.pts - ESC.th[tier]) / (ESC.th[tier + 1] - ESC.th[tier]) : (E.pts - ESC.th[4]) / (ESC.top - ESC.th[4]));
  const cu = tier === cf ? (ESC.circleUFloor[ci] || 0) : 0;
  const bu = bf && tier === bf ? (bp === 3 ? 1 : bp === 2 ? 0.65 : 0.45) : 0;
  E.u = Math.max(rawU, cu, bu);
}
// Avance dentro del escalón que suena: si ya se ganó otro más alto y aún no ha entrado, el que suena va al máximo.
const uPlay = () => (E.tier > M.playTier ? 1 : E.u);

// ── Carga (§2.5): descarga en serie, descodificación de una en una, y sólo de lo que hace falta ──
let fetchChain = Promise.resolve(), decChain = Promise.resolve();
function fetchTrack(k) {
  const T = tracks[k];
  if (!A.on || T.bytes || T.buf || T.fetching || T.failed) return fetchChain;
  T.fetching = true;
  fetchChain = fetchChain.then(async () => {
    try { const r = await fetch(FILES[k]); if (!r.ok) throw new Error(r.status); T.bytes = await r.arrayBuffer(); }
    catch (e) { T.failed = true; }
    T.fetching = false;
    if (A.ctx) policy();
  });
  return fetchChain;
}
export function preload(keys = STARTUP) { if (!A.on) return Promise.resolve(); for (const k of keys) fetchTrack(k); return fetchChain; }
function decode(k) {
  const T = tracks[k];
  if (T.buf || !T.bytes || !A.ctx) return Promise.resolve(T.buf);
  if (T.decoding) return T.decoding;
  T.drop = false;
  T.decoding = new Promise(res => { try { A.ctx.decodeAudioData(T.bytes.slice(0), b => res(b), () => res(null)); } catch (e) { res(null); } }).then(b => {
    T.decoding = null;
    if (!b) { T.failed = true; return null; }
    if (T.drop) { T.drop = false; return null; }      // dejó de hacer falta mientras se descodificaba
    if (k !== 'noc') {
      if (navigator.deviceMemory && navigator.deviceMemory <= 2 && b.numberOfChannels > 1) { // memoria reducida: mono
        const m = A.ctx.createBuffer(1, b.length, b.sampleRate), L = b.getChannelData(0), R = b.getChannelData(1), d = m.getChannelData(0);
        for (let i = 0; i < b.length; i++) d[i] = 0.5 * (L[i] + R[i]);
        b = m;
      }
      // Calibración del bucle (§1): primera muestra con |x| > 0,02 en los primeros 0,5 s.
      const d = b.getChannelData(0), lim = Math.min(d.length, Math.floor(0.5 * b.sampleRate));
      let ls = 0.1; for (let i = 0; i < lim; i++) if (Math.abs(d[i]) > 0.02) { ls = i / b.sampleRate; break; }
      T.loopStart = ls;
    }
    T.buf = b;   // los bytes se conservan (≈ 1 MB por pista) para volver a descodificar si se suelta
    return b;
  });
  return T.decoding;
}
const queueDecode = k => { const T = tracks[k]; if (T.buf || T.decoding || T.queued || !T.bytes) return; T.queued = true; decChain = decChain.then(() => { T.queued = false; return decode(k); }).then(() => policy(true)); };
// Soltar el búfer descodificado (el contexto ya no lo referencia: ninguna fuente lo usa ni lo va a usar).
function free(k) { const T = tracks[k]; if (T.decoding) T.drop = true; if (T.buf) { T.buf = null; M.freed++; } }
// Qué tiene que estar descodificado ahora mismo (§1, «Memoria»).
function policy(fromDecode = false) {
  if (!A.ctx || !A.on) return;
  const keep = new Set(['noc']);
  if (!M.inRun) keep.add('m160');
  else {
    const pt = M.playTier, et = Math.max(E.tier, pt);
    keep.add(TIERS[pt].track); keep.add(TIERS[et].track);
    if (et < 4) keep.add(TIERS[et + 1].track);
    if (M.next) keep.add(M.next.key);
    if (M.oldKeep && now() < M.oldKeep.until) keep.add(M.oldKeep.key);
    if (M.fallbackOn) keep.add('m160');
  }
  for (const k of keep) { fetchTrack(k); if (tracks[k].bytes && !tracks[k].buf) queueDecode(k); }
  for (const k of Object.keys(tracks)) if (!keep.has(k) && (tracks[k].buf || tracks[k].decoding)) free(k);
  if (!fromDecode) return;
}
onContext(() => { policy(); });
// Un fallo se reintenta una sola vez en el siguiente «Empezar» o «Reintentar».
function retryFailed() {
  for (const k of Object.keys(tracks)) { const T = tracks[k]; if (T.failed && !T.retried) { T.failed = false; T.retried = true; } }
  if (A.ctx) policy();
}
export const trackState = () => Object.fromEntries(Object.entries(tracks).map(([k, T]) => [k, { decoded: !!T.buf, fetched: !!T.bytes, failed: !!T.failed, loopStart: T.loopStart, duration: T.buf ? T.buf.duration : 0, channels: T.buf ? T.buf.numberOfChannels : 0 }]));
// Memoria de los búferes descodificados (coma flotante de 32 bit).
export function memory() {
  let total = 0; const by = {};
  for (const [k, T] of Object.entries(tracks)) if (T.buf) { const b = T.buf.length * T.buf.numberOfChannels * 4; by[k] = +(b / 1048576).toFixed(1); total += b; }
  let bytes = 0; for (const T of Object.values(tracks)) if (T.bytes) bytes += T.bytes.byteLength;
  return { decodedMB: +(total / 1048576).toFixed(1), byTrack: by, compressedMB: +(bytes / 1048576).toFixed(2), freed: M.freed };
}

// ── Estado ──
const M = { noc: null, nocPos: 0, nocCut: 0, nocWait: 0, nocT: 0, metal: null, metalKey: null, tM: 0, P: 0.375, mode: 'off', stress: 0, beds: {}, hb: 0,
  fallbackOn: false, fallbackUntil: Infinity, walkEv: {}, steps: new Map(), lpRest: 20000, slamHold: 0,
  playTier: 0, inRun: false, next: null, oldKeep: null, freed: 0, ext: null, frz: null, room: 'calle', circle: 0, roomNext: {}, freeAt: 0,
  boss: null, bossBeatAt: 0 };

// ── Nocturno con su cadena de degradación (3.2) ──
function nocChain() {
  const ctx = A.ctx, s = ctx.createBufferSource(); s.buffer = tracks.noc.buf;
  const t = now(), lp = filter('lp', 16000, 0.7, t), hp = filter('hp', 20, 0.7, t), cuts = gain(1), dry = gain(1), drive = gain(4), sh = ctx.createWaveShaper(), post = gain(0.5), wet = gain(0), level = gain(1), out = gain(0, A.nodes.mus);
  sh.curve = A.curves.sucia;
  s.connect(lp); lp.connect(hp); hp.connect(cuts); cuts.connect(dry); cuts.connect(drive); drive.connect(sh); sh.connect(post); post.connect(wet);
  dry.connect(level); wet.connect(level); level.connect(out);
  const sway = ctx.createOscillator(), swayG = gain(0), flut = ctx.createOscillator(), flutG = gain(0);
  sway.frequency.value = 0.6; flut.frequency.value = 7.3; sway.connect(swayG); flut.connect(flutG); swayG.connect(s.playbackRate); flutG.connect(s.playbackRate);
  sway.start(t); flut.start(t);
  return { s, lp, hp, cuts, dry, wet, level, out, swayG, flutG, sway, flut, rate: 1, nextCut: 0, lastS: -1, lastT: -1 };
}
function startNoc(pos, rampMs = 30, g = 1, crossMs = 5) {
  if (!tracks.noc.buf) return false;
  stopNoc(crossMs);
  const n = nocChain(), t = now();
  n.s.start(t, Math.max(0, Math.min(pos, tracks.noc.buf.duration - 0.05)));
  M.nocPos = pos; M.nocT = t;
  n.out.gain.setValueAtTime(0, t); n.out.gain.linearRampToValueAtTime(g, t + rampMs / 1000);
  M.noc = n; M.nocWait = 0;
  return true;
}
function stopNoc(ms = 5, at = null) {
  const n = M.noc; if (!n) return; M.noc = null;
  const t = at ?? now(), g = n.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + ms / 1000);
  const end = t + ms / 1000 + 0.01;
  try { n.s.stop(end); n.sway.stop(end); n.flut.stop(end); } catch (e) { /* ya parado */ }
  n.s.onended = () => { try { n.out.disconnect(); } catch (e) { /* */ } };
}
const nocPosOk = p => (tracks.noc.buf && p > tracks.noc.buf.duration - 3 ? 0 : p);   // dentro del fundido grabado → 0

// Parámetros de la cadena para un estrés s (fórmulas de 3.2).
function nocParams(s) {
  const x = c((s - 0.1) / 0.88) ** 1.3, wet = 0.6 * c((s - 0.44) / 0.56);
  return { rate: 1 - 0.10 * c((s - 0.25) / 0.75) ** 2, sway: 0.03 * c((s - 0.1) / 0.9) ** 1.5, flut: 0.008 * c((s - 0.44) / 0.56) ** 2,
    lp: 16000 * (300 / 16000) ** x, q: 0.7 + 3.3 * x, hp: 20 * 9 ** c((s - 0.65) / 0.35), wet, level: 1 - 0.45 * c((s - 0.44) / 0.54),
    cutP: 0.5 * c((s - 0.65) / 0.35), ring: 0.035 * c((s - 0.65) / 0.33) ** 2 };
}
// immediate: fijar los valores ya (entrada del nocturno con la degradación que toque, sin pasar por limpio).
function degrade(s, immediate = false) {
  const n = M.noc, t = now(), P = nocParams(s);
  if (n && (immediate || Math.abs(s - n.lastS) > 0.004 || t - n.lastT > 0.25)) {
    n.lastS = s; n.lastT = t;
    const T = (p, v) => (immediate ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, 0.05));
    n.rate = P.rate;
    T(n.s.playbackRate, P.rate); T(n.swayG.gain, P.sway); T(n.flutG.gain, P.flut);
    T(n.lp.frequency, P.lp); setQ(n.lp, P.q, t, immediate ? 0 : 0.05); T(n.hp.frequency, P.hp);
    T(n.wet.gain, P.wet); T(n.dry.gain, 1 - P.wet); T(n.level.gain, P.level);
  }
  // Cortes: cada 100 ms, con probabilidad cutP, Gain de cortes a 0,05 durante 40–140 ms (rampas de 4 ms); ≥120 ms entre cortes.
  if (n && t >= n.nextCut) {
    n.nextCut = t + 0.1;
    if (Math.random() < P.cutP) {
      const d = 0.04 + Math.random() * 0.1, g = n.cuts.gain;
      g.setValueAtTime(1, t); g.linearRampToValueAtTime(0.05, t + 0.004); g.setValueAtTime(0.05, t + d); g.linearRampToValueAtTime(1, t + d + 0.004);
      n.nextCut = t + d + 0.004 + 0.12;
    }
  }
  bed('ring', () => sines([6200, 6253], 'ambiente'), P.ring);
}
function clean() {
  const n = M.noc; if (!n) return; const t = now();
  for (const [p, v] of [[n.s.playbackRate, 1], [n.swayG.gain, 0], [n.flutG.gain, 0], [n.lp.frequency, 16000], [n.hp.frequency, 20], [n.wet.gain, 0], [n.dry.gain, 1], [n.level.gain, 1], [n.cuts.gain, 1]]) { p.cancelScheduledValues(t); p.setValueAtTime(v, t); }
  n.lp.Q.cancelScheduledValues(t); setQ(n.lp, 0.7, t); n.rate = 1; n.lastS = 0;
}

// ── Lechos (persistentes, fuera del reparto) ──
function bedOut(bus) { return gain(0, typeof bus === 'string' ? A.nodes[bus] : bus); }
function stopper(srcs, nodes) { return when => { for (const s of srcs) { try { s.stop(when); } catch (e) { /* */ } } srcs[0].onended = () => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* */ } } }; }; }
function oscs(type, fs, to, t = now()) { return fs.map(f => { const o = A.ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(t); return o; }); }
function sines(fs, bus) { const out = bedOut(bus), os = oscs('sine', fs, out); return { out, stop: stopper(os, [out]) }; }
function noiseSrc(type, t = now()) { const s = A.ctx.createBufferSource(); s.buffer = A.noise[type]; s.loop = true; s.start(t, Math.random() * 1.9); return s; }
function noiseBed(type, filt, bus) {
  const s = noiseSrc(type); let n = s; const fs = filt.map(([ty, f, q]) => { const b = filter(ty, f, q, now()); n.connect(b); n = b; return b; });
  const out = bedOut(bus); n.connect(out);
  return { out, fs, stop: stopper([s], [out]) };
}
function lfoTo(type, hz, depth, param) { const o = A.ctx.createOscillator(); o.type = type; o.frequency.value = hz; const g = gain(depth); o.connect(g); g.connect(param); o.start(); return o; }
// Mantener un lecho en un nivel; sólo se programa cuando el nivel cambia.
function bed(name, make, level, tc = 0.05) {
  let b = M.beds[name];
  if (!b && level <= 0.0005) return null;
  if (!b) { b = M.beds[name] = make(); b.level = 0; }
  if (Math.abs(b.level - level) > 1e-4) { b.out.gain.setTargetAtTime(level, now(), tc); b.level = level; }
  return b;
}
function killBed(name, ms = 30) {
  const b = M.beds[name]; if (!b) return; delete M.beds[name];
  const t = now(), g = b.out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + ms / 1000);
  b.stop(t + ms / 1000 + 0.02);
}
const ALL_BEDS = () => Object.keys(M.beds);
function killBeds(names, ms = 30) { for (const n of names) killBed(n, ms); }

const traffic = () => {
  const a = noiseBed('R', [['lp', 450]], 'ambiente'), o = A.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55;
  const f = filter('lp', 160, 0.7, now()), g = gain(0.25); o.connect(f); f.connect(g); g.connect(a.out); o.start();
  const st = a.stop; return { ...a, stop: w => { st(w); try { o.stop(w); } catch (e) { /* */ } } };
};
// Sirena real de dos tonos 660/880 cada 0,31 s (LFO cuadrado, sin listas de eventos).
const realSiren = lp => {
  const out = bedOut('ambiente'), f = filter('lp', lp, 0.7, now()), o = A.ctx.createOscillator(); o.type = 'square'; o.frequency.value = 770;
  const l = lfoTo('square', 1 / 0.62, 110, o.frequency); o.connect(f); f.connect(out); o.start();
  return { out, stop: stopper([o, l], [out]) };
};
// Lecho de sirena de nivel 4: ladrido 650↔1300 Hz (tri 3 Hz) con su doble × 1,06, y el grave 180↔230 Hz.
const barkBed = () => {
  const out = bedOut('ambiente'), f = filter('lp', 1800, 1, now()), fl = filter('lp', 500, 1, now()), gl = gain(0.8);
  const os = [1, 1.06].map(k => { const o = A.ctx.createOscillator(); o.type = 'square'; o.frequency.value = 975 * k; o.connect(f); o.start(); return o; });
  const l1 = lfoTo('triangle', 3, 325, os[0].frequency), l2 = lfoTo('triangle', 3, 325 * 1.06, os[1].frequency);
  const lo = A.ctx.createOscillator(); lo.type = 'square'; lo.frequency.value = 205; const l3 = lfoTo('square', 1 / 0.62, 25, lo.frequency); lo.connect(fl); fl.connect(gl); lo.start();
  f.connect(out); gl.connect(out);
  return { out, stop: stopper([...os, lo, l1, l2, l3], [out]) };
};
// Nivel 5: alarma aérea, dos sierras (× 1 y × 1,26) 220↔620 Hz con ciclo de 8 s.
const airRaid = () => {
  const out = bedOut('ambiente'), f = filter('lp', 1400, 1, now());
  const os = [1, 1.26].map(k => { const o = A.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 420 * k; o.connect(f); o.start(); return o; });
  const ls = os.map((o, i) => lfoTo('triangle', 1 / 8, 200 * [1, 1.26][i], o.frequency));
  f.connect(out); return { out, stop: stopper([...os, ...ls], [out]) };
};
// Coro de la hueste: sierras 233,1 / 349,2 / 466,2 (±4 cents) → PBn 1200 Q 2 → trémolo 4,5 Hz a 0,3.
const hostChoir = () => {
  const out = bedOut('ambiente'), f = filter('bp', 1200, 2, now()), am = gain(0.85);
  const os = oscs('sawtooth', [233.1, 349.2 * 2 ** (4 / 1200), 466.2 * 2 ** (-4 / 1200)], f);
  const l = lfoTo('sine', 4.5, 0.15, am.gain); f.connect(am); am.connect(out);
  return { out, stop: stopper([...os, l], [out]) };
};
// Lecho de matanza: B → PBn 1600 Q 1,5 (centro ±700 Hz a 0,9 Hz), trémolo de sierra 22 Hz a 0,7; más M → PB 300 a 0,5.
const slaughterBed = () => {
  const out = bedOut('gore'), b = noiseSrc('B'), m = noiseSrc('M'), bp = filter('bp', 1600, 1.5, now()), am = gain(0.65), lp = filter('lp', 300, 0.7, now()), mg = gain(0.5);
  const l1 = lfoTo('sine', 0.9, 700, bp.frequency), l2 = lfoTo('sawtooth', 22, 0.35, am.gain);
  b.connect(bp); bp.connect(am); am.connect(out); m.connect(lp); lp.connect(mg); mg.connect(out);
  return { out, stop: stopper([b, m, l1, l2], [out]) };
};
// Diésel de la tanqueta: sierra 38 + cuadrada 76 → PB 220 → trémolo 19 Hz a 0,5.
const diesel = () => {
  const out = bedOut('ambiente'), f = filter('lp', 220, 0.7, now()), am = gain(0.75);
  const a = oscs('sawtooth', [38], f), b = oscs('square', [76], f);
  const l = lfoTo('sine', 19, 0.25, am.gain); f.connect(am); am.connect(out);
  return { out, stop: stopper([...a, ...b, l], [out]) };
};
// Pulso de respaldo (§2.5): zumbido 55 + 82,4 Hz → rota → PB 900 Q 1 → 0,12, troceado en corcheas.
const fallbackDrone = t0 => {
  const out = bedOut(A.nodes.mus), sh = A.ctx.createWaveShaper(); sh.curve = A.curves.rota; sh.oversample = '2x';
  const f = filter('lp', 900, 1, now()), chop = gain(0.3), os = oscs('sawtooth', [55, 82.4], sh, t0);
  sh.connect(f); f.connect(chop); chop.connect(out);
  return { out, chop, stop: stopper(os, [out]) };
};

// ── Agachados (5.2): vale el más profundo, nunca por debajo de −9 dB ──
const D = { db: 0, until: 0, back: 0.06 };
function duckTo(dbv, down, hold, back) {
  if (!A.ctx) return;
  const g = A.nodes.musDuck.gain, t = now(), active = D.until > t;
  const depth = Math.max(-9, active ? Math.min(D.db, dbv) : dbv), until = active ? Math.max(D.until, t + hold) : t + hold;
  const backTc = !active || t + hold >= D.until ? back : D.back;
  g.cancelScheduledValues(t); g.setTargetAtTime(db(depth), t, down);
  if (Number.isFinite(until)) g.setTargetAtTime(1, until, backTc);
  Object.assign(D, { db: depth, until, back: backTc });
}
function duckRelease(at, back) {
  const g = A.nodes.musDuck.gain; g.cancelScheduledValues(at); g.setTargetAtTime(1, at, back);
  D.until = at; D.back = back;
}
function resetDucks(t = now()) {
  for (const n of [A.nodes.musDuck, A.nodes.pump]) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t); n.gain.linearRampToValueAtTime(1, t + 0.01); }
  D.db = 0; D.until = 0;
}
// Bombeo de frenesí en cada pulso: −3 dB (4 ms) y vuelta (60 ms). Si ya hay un agachado de −3 dB o más, no suma.
function pump(t) {
  const extra = D.until > t ? Math.min(0, -3 - D.db) : -3; if (extra > -0.1) return;
  const g = A.nodes.pump.gain; g.setTargetAtTime(db(extra), t, 0.004); g.setTargetAtTime(1, t + 0.02, 0.06);
}

// ── Latido (4.9) ──
function beat(t, g, fmul = 1, single = false, second = 0.15) {
  const v = voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [
    { src: 'sine', f: [75 * fmul, 42 * fmul, 110], p: g, a: 3, d: 110 }, { src: 'M', filt: [['lp', 90 * fmul]], p: 0.4 * g, a: 3, d: 90 },
    ...(single ? [] : [{ src: 'sine', f: [68 * fmul, 38 * fmul, 90], p: 0.7 * g, a: 3, d: 90, at: second * 1000 }])] }, { at: t });
  if (v) v.beat = true;
  return v;
}
function scheduleBeats() {
  const t = now(), horizon = t + 0.1, pl = world.player, low = pl && pl.lowLife && M.mode === 'red' ? 1.6 : 1;
  const bp = bossPhaseNum();
  if (M.ext) { extBeats(t, horizon); return; }            // éxtasis: rejilla a media velocidad (también durante el jefe)
  if (M.mode === 'walk' || M.mode === 'flight') {
    if (M.mode === 'walk' && walkBeat(world.walkT) < 6) return;
    const s = M.stress, period = 1 - 0.58 * s, g = 0.25 + 0.45 * c((s - 0.44) / 0.54);
    if (M.hb < t) M.hb = t + 0.02;
    while (M.hb < horizon) { beat(M.hb, g); M.hb += period; }
  } else if (M.mode === 'red') {
    if (M.frz) return;                                   // tiempo parado (Hostia): ni latido ni capas
    const segs = [{ t0: M.tM, P: M.P, until: M.next && M.next.chain ? M.next.tC : Infinity, chain: M.metal }];
    if (M.next && M.next.chain) segs.push({ t0: M.next.tC, P: M.next.P, until: Infinity, chain: M.next.chain });
    for (const g of segs) {
      const from = Math.max(t, M.hb + 1e-4);
      for (let k = Math.max(0, Math.ceil((from - g.t0) / g.P - 1e-6)); g.t0 + k * g.P < Math.min(horizon, g.until - 1e-4); k++) {
        const bt = g.t0 + k * g.P; if (bt < t - 0.002 || bt <= M.hb + 1e-4) continue;
        if (world.frenzy) pump(bt);
        if (k % (world.frenzy ? 1 : 2) === 0) beat(bt, (world.frenzy ? 0.45 : 0.3) * low, 1, false, g.P < 0.32 && world.frenzy ? 0.12 : 0.15);
        if (M.fallbackOn && bt < M.fallbackUntil && !bp) fallbackBeat(bt);
        if (g.chain) layerBeat(g.chain, k, bt, g.P);
        if (bp && M.boss) bossBeat(M.boss, k, bt, g.P, !!g.chain);
        M.hb = bt;
      }
    }
  } else if (bp && M.boss && !M.frz) {
    const B = M.boss, from = Math.max(t, M.bossBeatAt + 1e-4);
    for (let k = Math.max(0, Math.ceil((from - B.t0) / B.P - 1e-6)); B.t0 + k * B.P < horizon; k++) {
      const bt = B.t0 + k * B.P; if (bt < t - 0.002 || bt <= M.bossBeatAt + 1e-4) continue;
      bossBeat(B, k, bt, B.P, false);
      M.bossBeatAt = bt;
    }
  }
}
function fallbackBeat(t) {
  voice({ cat: 'golpe', bed: true, layers: [{ src: 'sine', f: [110, 45, 120], p: 0.5, a: 1, d: 120 }] }, { at: t, dest: A.nodes.mus });
  const b = M.beds.fallback; if (!b) return;
  for (const u of [t, t + 0.1875]) { b.chop.gain.setTargetAtTime(1, u, 0.0015); b.chop.gain.setTargetAtTime(0.3, u + 0.006, 0.04); }
}

// ── Pasos de otros: peatones del paseo y los dos agentes más cercanos (4.1, 4.4, 4.10) ──
function otherSteps() {
  const pl = world.player; if (!pl) return;
  const walk = M.mode === 'walk', copMode = M.mode === 'red' || M.mode === 'flight';
  if (!walk && !copMode) { M.steps.clear(); return; }
  const cands = world.ents.filter(e => e.alive && !(e.entering > 0) && (walk ? e.kind === 'walker' : e.kind === 'cop'));
  cands.sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y));
  const seen = new Set();
  for (const [i, e] of cands.entries()) {
    seen.add(e);
    const s = M.steps.get(e) || { x: e.x, y: e.y, acc: 0 }; M.steps.set(e, s);
    s.acc += Math.hypot(e.x - s.x, e.y - s.y); s.x = e.x; s.y = e.y;
    const every = walk ? 27 : 43;
    if (s.acc >= every) { s.acc %= every; if (i < 2) snd(walk ? 'paso_azul' : 'paso_rojo', { x: e.x, y: e.y, walkT: 0, gain: walk ? (walkBeat(world.walkT) >= 10 ? 0.5 : 0.3) : 0.35 }); }
  }
  for (const e of M.steps.keys()) if (!seen.has(e)) M.steps.delete(e);
}

// ── Metal (3.4): bucles CC0 (Mi menor/frigio) + capas originales sintetizadas a compás ──
const SAT_POST = 0.12, SAT_DRY = 0.5;
// Mezcla del escalón (en u = 0): musGanancia, estante bajo dB, estante alto dB, envío de suciedad. u = 1 suma UMIX.
// El escalón 0 en u = 0 es exactamente la entrada del rojo de antes (busca 0).
const MIX = [[1.20, 0, -3, 0], [1.25, 1, -1, 0.08], [1.32, 2, 0.5, 0.16], [1.38, 2.5, 1.5, 0.22], [1.44, 3, 3, 0.30]];
const UMIX = { g: 0.05, lo: 1.8, hi: 1.5, sat: 0.10 };
function mixFor(tier, u, fr) {
  const [g, lo, hi, sat] = MIX[tier];
  const bp = bossPhaseNum();
  const bossHi = bp === 3 ? 1.8 : bp === 2 ? 1.0 : bp === 1 ? 0.4 : 0;
  const bossSat = bp === 3 ? 0.08 : bp === 2 ? 0.05 : 0;
  return { g: g * (1 + UMIX.g * u) * (fr ? 1.12 : 1), lo: lo + UMIX.lo * u, hi: hi + UMIX.hi * u + (fr ? 3 : 0) + bossHi, sat: sat + UMIX.sat * u + (fr ? 0.25 : 0) + bossSat };
}
// Capas sintéticas originales a compás (3.4):
//   sub:    golpes de subgrave (1 = pulso 1, 2 = pulsos 1 y 3).
//   dk:     doble bombo en semicorcheas (1 = pulso 4 cada 2 compases, 2 = pulso 4 cada compás, 3 = pulsos 3 y 4, 4 = continuo).
//   fz:     drone de octava sobre los graves de la propia pista (0–1).
//   chug:   riff palm-mute distorsionado en Mi frigio/menor (1 = pulsos 1 y 3, 2 = galope en corcheas, 3 = corcheas agresivas con acento frigio/tritono).
//   cym:    plato industrial china/trash sintetizado (1 = pulsos 1 y 3, 2 = cada pulso).
//   shriek: realimentación armónica disonante Mi4/Si♭4 en el compás 1 (0–1).
export function layersFor(tier, u) {
  switch (tier) {
    case 0: return { sub: u >= 0.5 ? 1 : 0, dk: u >= 0.75 ? 1 : 0, fz: 0, chug: 0, cym: 0, shriek: 0 };
    case 1: return { sub: 1, dk: u >= 0.7 ? 2 : 1, fz: 0.35 + 0.2 * u, chug: 1, cym: 0, shriek: 0 };
    case 2: return { sub: 2, dk: u >= 0.65 ? 3 : 2, fz: 0.55 + 0.25 * u, chug: 2, cym: 1, shriek: 0 };
    case 3: return { sub: 2, dk: 3, fz: 0.75 + 0.2 * u, chug: u >= 0.5 ? 3 : 2, cym: 2, shriek: 0.35 + 0.25 * u };
    default: return { sub: 2, dk: u >= 0.35 ? 4 : 3, fz: 1, chug: 3, cym: 2, shriek: 0.7 + 0.3 * u };
  }
}
function activeLayers(tier, u) {
  const L = layersFor(tier, u), bp = bossPhaseNum();
  if (!bp) return L;
  if (bp === 1) return { sub: 2, dk: Math.max(L.dk, 2), fz: Math.max(L.fz, 0.8), chug: Math.max(L.chug, 2), cym: Math.max(L.cym, 1), shriek: Math.max(L.shriek, 0.35) };
  if (bp === 2) return { sub: 2, dk: 4, fz: Math.max(L.fz, 0.95), chug: 3, cym: 2, shriek: Math.max(L.shriek, 0.7) };
  return { sub: 2, dk: 4, fz: 1, chug: 3, cym: 2, shriek: 1 };
}
// Picos de las capas originales antes de musGanancia (calibrados para no tapar bajas ni disparar el limitador).
export const LAY = { kick: 0.19, click: 0.055, sub: 0.34, fz: 0.15, chug: 0.14, cym: 0.085, shriek: 0.055 };
function metalChain(key, when, tier, pos = 0) {
  const ctx = A.ctx, T = tracks[key], I = TIER[key], s = ctx.createBufferSource(); s.buffer = T.buf; s.loop = true;
  s.loopStart = T.loopStart; s.loopEnd = T.loopStart + I.loop;
  const t = now(), sum = gain(1), ls = filter('ls', 90, 0.7, t), hs = filter('hs', 5000, 0.7, t), pk = filter('pk', 2400, 0.8, t), lp = filter('lp', M.lpRest, 0.7, t), hp = filter('hp', 20, 0.7, t);
  pk.gain.value = 0;   // «bolsillo»: se abre en cada baja para que K1–K4 no queden enmascarados (5.2)
  // Envío de suciedad compensado: el camino saturado sale a la sonoridad del seco (post 0,12) y el seco cede la mitad
  // del envío, así el escalón sube suciedad sin subir 6–9 dB de sonoridad (medido; ver AUDIO 3.4).
  const dry = gain(1), drive = gain(3), sh = ctx.createWaveShaper(), post = gain(SAT_POST), send = gain(0), out = gain(1, A.nodes.mus);
  sh.curve = A.curves.sucia;
  s.connect(sum); sum.connect(ls); ls.connect(hs); hs.connect(pk); pk.connect(lp); lp.connect(hp); hp.connect(dry); hp.connect(drive); drive.connect(sh); sh.connect(post); post.connect(send);
  dry.connect(out); send.connect(out);
  // 1. Drone de octava: los graves de la propia pista (PB 200 Hz) rectificados en onda completa (octava arriba) y
  // saturados. Sigue al bajo, así que siempre está en el tono y a compás de la pista que suena.
  const fLp = filter('lp', 200, 0.7, t), rect = ctx.createWaveShaper(), fHp = filter('hp', 110, 0.7, t), fDrv = gain(6), fSh = ctx.createWaveShaper(), fLp2 = filter('lp', 2400, 0.7, t), fz = gain(0);
  rect.curve = A.curves.rect; fSh.curve = A.curves.rota;
  s.connect(fLp); fLp.connect(rect); rect.connect(fHp); fHp.connect(fDrv); fDrv.connect(fSh); fSh.connect(fLp2); fLp2.connect(fz); fz.connect(sum);
  // 2. Doble bombo y subgrave: osciladores permanentes con una envolvente por golpe (ningún nodo nuevo por golpe).
  const kO = ctx.createOscillator(), kE = gain(0); kO.frequency.value = 50; kO.connect(kE); kE.connect(sum);
  const kN = ctx.createBufferSource(); kN.buffer = A.noise.B; kN.loop = true; const kF = filter('hp', 2500, 0.7, t), kNE = gain(0); kN.connect(kF); kF.connect(kNE); kNE.connect(sum);
  const sO = ctx.createOscillator(), sE = gain(0), sSh = ctx.createWaveShaper(); sO.frequency.value = 40; sSh.curve = A.curves.suave; sO.connect(sE); sE.connect(sSh); sSh.connect(sum);
  // 3. Riff palm-mute afinado a la tonalidad medida de la pista (Mi o Do frigio/menor): quinta saturada y filtrada.
  const cO1 = ctx.createOscillator(), cO2 = ctx.createOscillator(), cMix = gain(0.6), cSh = ctx.createWaveShaper(), cF = filter('lp', 420, 1.8, t), cE = gain(0);
  cO1.type = 'sawtooth'; cO2.type = 'sawtooth'; cO1.frequency.value = I.root; cO2.frequency.value = I.fifth; cSh.curve = A.curves.rota;
  cO1.connect(cMix); cO2.connect(cMix); cMix.connect(cSh); cSh.connect(cF); cF.connect(cE); cE.connect(sum);
  // 4. Plato china/trash industrial: ruido filtrado en banda + dos cuadradas inarmónicas agudas.
  const cyN = ctx.createBufferSource(); cyN.buffer = A.noise.B; cyN.loop = true;
  const cyO1 = ctx.createOscillator(), cyO2 = ctx.createOscillator(); cyO1.type = 'square'; cyO2.type = 'square'; cyO1.frequency.value = 587; cyO2.frequency.value = 841;
  const cyNF = filter('bp', 5400, 1.6, t), cyOH = filter('hp', 2800, 0.7, t), cyOG = gain(0.28), cyE = gain(0);
  cyN.connect(cyNF); cyNF.connect(cyE); cyO1.connect(cyOH); cyO2.connect(cyOH); cyOH.connect(cyOG); cyOG.connect(cyE); cyE.connect(sum);
  // 5. Realimentación armónica disonante (tónica + tritono de la pista): respira en el inicio de compás en escalones 3–4.
  const shO1 = ctx.createOscillator(), shO2 = ctx.createOscillator(), shMix = gain(0.5), shW = ctx.createWaveShaper(), shF = filter('bp', 1400, 2.2, t), shE = gain(0);
  shO1.type = 'sawtooth'; shO2.type = 'sawtooth'; shO1.frequency.value = I.shriek[0]; shO2.frequency.value = I.shriek[1]; shO2.detune.value = 7; shW.curve = A.curves.sucia;
  shO1.connect(shMix); shO2.connect(shMix); shMix.connect(shW); shW.connect(shF); shF.connect(shE); shE.connect(sum);

  const u = E.tier > tier ? 1 : E.u, P = mixFor(tier, u, world.frenzy), L = activeLayers(tier, u);
  ls.gain.value = P.lo; hs.gain.value = P.hi; send.gain.value = P.sat; dry.gain.value = 1 - SAT_DRY * P.sat; fz.gain.value = LAY.fz * L.fz;
  const srcs = [s, kO, kN, sO, cO1, cO2, cyN, cyO1, cyO2, shO1, shO2];
  s.start(when, T.loopStart + pos);
  for (const x of srcs.slice(1)) { if (x === kN || x === cyN) x.start(when, Math.random() * 1.5); else x.start(when); }
  s.onended = () => { try { out.disconnect(); } catch (e) { /* */ } };
  return { s, srcs, sum, ls, hs, pk, lp, hp, send, dry, out, fz, kO, kE, kNE, sO, sE, cO1, cO2, cF, cE, cyE, shE, key, tier, t0: when, pos0: pos, lv: L, uApplied: u, fillFrom: Infinity };
}
function stopChain(m, at) { for (const x of m.srcs) { try { x.stop(at); } catch (e) { /* */ } } }
// Golpes de las capas: sólo automatizan parámetros (setTargetAtTime parte del valor que haya: sin saltos ni clics).
function kickHit(m, t, p) {
  const f = m.kO.frequency; f.setValueAtTime(160, t); f.setTargetAtTime(46, t, 0.011);
  m.kE.gain.setTargetAtTime(p, t, 0.0006); m.kE.gain.setTargetAtTime(0, t + 0.004, 0.022);
  m.kNE.gain.setTargetAtTime(p * LAY.click / LAY.kick, t, 0.0002); m.kNE.gain.setTargetAtTime(0, t + 0.0015, 0.004);
}
function subHit(m, t, p) {
  const f = m.sO.frequency; f.setValueAtTime(64, t); f.setTargetAtTime(30, t, 0.07);
  m.sE.gain.setTargetAtTime(p, t, 0.002); m.sE.gain.setTargetAtTime(0, t + 0.05, 0.1);
}
function chugHit(m, t, p, f1 = 82.41, f2 = 123.47, dur = 0.055) {
  m.cO1.frequency.setValueAtTime(f1, t); m.cO2.frequency.setValueAtTime(f2, t);
  m.cF.frequency.setValueAtTime(1750, t); m.cF.frequency.setTargetAtTime(380, t + 0.004, 0.028);
  m.cE.gain.setTargetAtTime(p, t, 0.0012); m.cE.gain.setTargetAtTime(0, t + dur, 0.022);
}
function cymHit(m, t, p, dur = 0.04) {
  m.cyE.gain.setTargetAtTime(p, t, 0.0008); m.cyE.gain.setTargetAtTime(0, t + dur, 0.055);
}
function shriekSwell(m, t, p, beat) {
  m.shE.gain.setTargetAtTime(p, t, beat * 0.6); m.shE.gain.setTargetAtTime(0, t + beat * 1.6, beat * 0.8);
}
// Un pulso de la rejilla de la pista: capas originales que tocan en él (el patrón se fija en cada compás).
function layerBeat(m, k, bt, P) {
  const inBar = k % 4, bar = Math.floor(k / 4);
  if (inBar === 0) m.lv = activeLayers(m.tier, m.tier < E.tier ? 1 : E.u);
  if (bt >= m.fillFrom - 1e-4) return;                   // el relleno de la transición sustituye a las capas
  const L = m.lv, u = m.tier < E.tier ? 1 : E.u;
  if ((L.sub >= 1 && inBar === 0) || (L.sub >= 2 && inBar === 2)) subHit(m, bt, LAY.sub * (0.75 + 0.25 * u));
  const roll = L.dk === 4 || (L.dk === 3 && inBar >= 2) || (L.dk === 2 && inBar === 3) || (L.dk === 1 && inBar === 3 && bar % 2 === 1);
  if (roll) for (let j = 0; j < 4; j++) kickHit(m, bt + j * P / 4, LAY.kick * (j === 0 ? 1 : 0.82 + 0.06 * j));
  if (L.chug >= 1) {
    const I = TIER[m.key], g = LAY.chug * (0.8 + 0.2 * u);
    const phryg = inBar === 3 && bar % 2 === 1;
    if (L.chug === 1 && (inBar === 0 || inBar === 2)) chugHit(m, bt, g, I.root, I.fifth, 0.065);
    else if (L.chug === 2) {
      if (inBar === 0 || inBar === 2) { chugHit(m, bt, g, I.root, I.fifth, 0.05); chugHit(m, bt + P / 2, g * 0.82, I.root, I.fifth, 0.045); }
      else if (inBar === 3) chugHit(m, bt + P / 2, g * 0.9, phryg ? I.b2 : I.root, phryg ? I.b2 * 1.5 : I.fifth, 0.05);
    } else if (L.chug >= 3) {
      const f1 = phryg ? I.b2 : I.root, f2 = phryg ? (m.tier >= 4 ? I.b5 : I.b2 * 1.5) : I.fifth;
      chugHit(m, bt, g, f1, f2, 0.042); chugHit(m, bt + P / 2, g * 0.85, f1, f2, 0.038);
    }
  }
  if ((L.cym === 1 && (inBar === 0 || inBar === 2)) || L.cym >= 2) cymHit(m, bt, LAY.cym * (inBar === 0 ? 1 : 0.78), inBar === 0 ? 0.055 : 0.032);
  if (L.shriek > 0 && inBar === 0 && bar % 2 === 0) shriekSwell(m, bt, LAY.shriek * L.shriek, P);
}
function applyMix(ramp = 0.4, at = null) {
  const m = M.metal; if (!m || !A.ctx) return;
  const t = at ?? now(), tc = Math.max(0.005, ramp / 3), u = uPlay(), P = mixFor(m.tier, u, world.frenzy), L = activeLayers(m.tier, u);
  A.nodes.mus.gain.setTargetAtTime(P.g, t, tc);
  m.ls.gain.setTargetAtTime(P.lo, t, tc); m.hs.gain.setTargetAtTime(P.hi, t, tc); m.send.gain.setTargetAtTime(P.sat, t, tc); m.dry.gain.setTargetAtTime(1 - SAT_DRY * P.sat, t, tc);
  m.fz.gain.setTargetAtTime(LAY.fz * L.fz, t, Math.max(tc, 0.25));
  m.uApplied = u;
}
const restLP = () => { const pl = world.player; return pl && pl.life <= 15 ? 3500 : pl && pl.lowLife ? 6000 : 20000; };
// Barrido de `pasoBajoEstado` hasta f en `down` s, mantener `hold`, reabrir exponencial en `back` s hasta el reposo.
function lpSweep(f, down, hold, back) {
  const m = M.metal; if (!m) return;
  const p = m.lp.frequency, t = now(); p.cancelScheduledValues(t); p.setValueAtTime(p.value, t);
  p.exponentialRampToValueAtTime(f, t + down); if (hold) p.setValueAtTime(f, t + down + hold);
  if (back) p.exponentialRampToValueAtTime(M.lpRest, t + down + hold + back);
}
function tapeStop(node, t0, tc, endT, lpFrom) {
  if (!node) return;
  if (node.s && node.s.playbackRate) { const r = node.s.playbackRate; r.cancelScheduledValues(t0); r.setValueAtTime(node.rate || 1, t0); r.setTargetAtTime(0.05, t0, tc); }
  else if (node.s && node.s.frequency) { const r = node.s.frequency; r.cancelScheduledValues(t0); r.setValueAtTime(r.value, t0); r.setTargetAtTime(15, t0, tc); }
  const p = node.lp.frequency; p.cancelScheduledValues(t0); p.setValueAtTime(lpFrom, t0); p.exponentialRampToValueAtTime(200, endT);
  if (node.srcs) stopChain(node, endT + 0.01); else { try { node.s.stop(endT + 0.01); } catch (e) { /* */ } }
}
const tag = v => { if (v) v.fill = true; return v; };
// Relleno de transición (3.4) sobre la pista que sale, terminando en tC: redoble, toms y subida según el escalón de llegada.
function fill(old, target, tC, lead, O) {
  const hp = old.hp.frequency; hp.cancelScheduledValues(tC - lead); hp.setValueAtTime(20, tC - lead); hp.exponentialRampToValueAtTime(target >= 4 ? 2500 : target === 3 ? 1500 : 1200, tC);
  const sn = (at, p) => tag(voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'B', filt: [['bp', 1800, 1]], p, a: 1, d: 29 }, { src: 'sine', f: [330, 180, 30], p: 0.35 * p, a: 0.5, d: 30 }] }, { at }));
  if (target <= 2) for (let i = 0; i < 6; i++) sn(tC - lead + i * lead / 6, 0.15 + 0.06 * i);
  else if (target === 3) {
    for (let i = 0; i < 4; i++) sn(tC - lead + i * O.beat / 4, 0.18 + 0.03 * i);
    for (let i = 0; i < 6; i++) sn(tC - O.beat + i * O.beat / 6, 0.3 + 0.035 * i);
    [[210, 130], [165, 100], [125, 75]].forEach(([a, b], i) => tag(voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'sine', f: [a, b, 80], p: 0.42, a: 0.5, d: 110, shape: 'suave' }, { src: 'B', filt: [['bp', 900, 1.5]], p: 0.12, a: 0.5, d: 25 }] }, { at: tC - O.beat / 2 + i * O.beat / 6 })));
  } else {
    // Escalón más alto: un compás entero de redoble que se acelera (semicorcheas → seisillos), subida de ruido y golpe.
    for (let i = 0; i < 8; i++) sn(tC - lead + i * O.beat / 4, 0.1 + 0.025 * i);
    for (let i = 0; i < 12; i++) sn(tC - lead / 2 + i * O.beat / 6, 0.3 + 0.02 * i);
    tag(voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'B', filt: [['bp', [300, 6000, lead * 1000], 2]], p: 0, lin: [0.02, 0.22, 'exp'], s: lead * 1000, cut: 4 },
      { src: 'sawtooth', srcs: [[55, 110, lead * 1000], [82.4, 164.8, lead * 1000]], shape: 'rota', filt: [['lp', [300, 2500, lead * 1000]]], p: 0, lin: [0.01, 0.09, 'exp'], s: lead * 1000, cut: 4 }] }, { at: tC - lead }));
  }
}
// Entrada de la pista nueva en tC: refuerzo (como en R+480) o, en el escalón más alto, el golpe gordo.
function entryHit(target, tC) {
  if (target >= 4) voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'sine', f: [90, 26, 700], p: 0.9, a: 1, d: 760, shape: 'suave' }, { src: 'B', p: 0.6, a: 0, d: 6 },
    { src: 'B', filt: [['hp', 4500]], p: 0.28, a: 1, d: 1400 }, { src: 'M', filt: [['lp', 220]], p: 0.6, a: 1, d: 260 }] }, { at: tC });
  else voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'sine', f: [70, 35, 500], p: 0.8, a: 1, d: 500 }, { src: 'B', filt: [['hp', 5000]], p: 0.3, a: 1, d: 900 }] }, { at: tC });
}
// Subir de escalón en el siguiente límite de compás con sitio para el relleno (3.4).
// Si el nuevo escalón comparte bucle CC0 (0→1, 1→2, 3→4), mantiene el bucle sin cortes y activa las capas y la
// mezcla nuevas justo en el pulso 1 del compás tras el redoble. Si cambia de bucle (m160 → m200), hace el relevo.
function maybeSwitch(t) {
  if (M.next || !M.metal || M.mode !== 'red' || M.ext || M.frz || M.bestialHold > t || M.fallbackOn) return;
  let target = -1; for (let i = E.tier; i > M.playTier; i--) if (tracks[TIERS[i].track].buf) { target = i; break; }
  if (target < 0) return;
  const old = M.metal, O = TIER[old.key], N = TIERS[target];
  const sameTrack = old.key === N.track;
  const lead = target >= 4 ? O.bar : target === 3 ? 2 * O.beat : O.beat;
  const late = !sameTrack && t - E.at[target] > 1.0;        // llegó tarde la descodificación de m200: a la frase (4 compases)
  let k = Math.ceil((t + lead + 0.1 - M.tM) / O.bar); if (late) k = Math.ceil(k / 4) * 4;
  const tC = M.tM + k * O.bar;
  switchAt(old, target, tC, lead, O);
}
function switchAt(old, target, tC, lead, O) {
  const N = TIERS[target], sameTrack = old.key === N.track;
  if (lead > 0) { old.fillFrom = tC - lead; fill(old, target, tC, lead, O); }
  entryHit(target, tC);
  if (sameTrack) {
    // Mismo bucle CC0: reabrir paso alto en tC y disparar la mezcla/capas del nuevo escalón sin cortar el riff.
    old.hp.frequency.setValueAtTime(20, tC);
    A.nodes.mus.gain.setTargetAtTime(mixFor(target, E.tier > target ? 1 : E.u, world.frenzy).g, tC, 0.02);
    M.next = { tC, P: O.beat, chain: null, key: old.key, tier: target, old, sameTrack: true };
    policy();
    return;
  }
  const chain = metalChain(N.track, tC, target);
  old.out.gain.setValueAtTime(1, tC); old.out.gain.linearRampToValueAtTime(0, tC + 0.01);
  A.nodes.mus.gain.setTargetAtTime(mixFor(target, E.tier > target ? 1 : E.u, world.frenzy).g, tC, 0.02);
  M.next = { tC, P: N.beat, chain, key: N.track, tier: target, old, sameTrack: false };
  policy();
}
function completeSwitch() {
  const n = M.next; M.next = null;
  if (n.sameTrack) {
    const m = M.metal;
    if (m) { m.tier = n.tier; m.fillFrom = Infinity; m.lv = activeLayers(n.tier, E.tier > n.tier ? 1 : E.u); }
    M.playTier = n.tier;
    applyMix(0.08);
    return;
  }
  // Parar la cadena saliente aquí (nunca programar dos stop() sobre el mismo nodo).
  stopChain(n.old, Math.max(now() + 0.015, n.tC + 0.02));
  M.metal = n.chain; M.metalKey = n.key; M.playTier = n.tier; M.tM = n.tC; M.P = n.P;
  M.oldKeep = { key: n.old.key, until: now() + 0.15 };
  setTimeout(() => policy(), 300);
}
// Anular un cambio programado (lucidez, caída, corte): la pista nueva no llega a sonar y la vieja sigue entera.
function cancelSwitch() {
  const n = M.next; if (!n || !A.ctx) return; M.next = null;
  const t = now();
  if (n.chain) { stopChain(n.chain, t); try { n.chain.out.disconnect(); } catch (e) { /* */ } }
  const o = n.old;
  o.out.gain.cancelScheduledValues(t); o.out.gain.setValueAtTime(1, t); o.hp.frequency.cancelScheduledValues(t); o.hp.frequency.setValueAtTime(20, t);
  o.fillFrom = Infinity;
  killAll(10, v => v.fill);
}

// ── Éxtasis, modo negro de 4 s (3.9, music.ecstasy(true/false)) ──
// El metal se desploma a media velocidad (octava abajo, PB 1200 Hz, graves +8 dB), entran coro desafinado de
// tritono y rugido alimentado por bajas, y el ambiente se hunde −8 dB. La cadena roja sigue corriendo muda por
// debajo para no perder la rejilla; al acabar los 4 s (ecstasy(false)) vuelve en seco con golpe de retorno.
const EXT_SEC = 4.0;
function extStart() {
  if (!A.ctx || (M.mode !== 'red' && !bossPhaseNum())) return;
  if (M.ext && !M.ext.tE) return;            // ya en éxtasis
  if (M.ext && M.ext.tE) extKillNow();       // limpiar cola de uno anterior si se reengancha rápido
  cancelSwitch();
  const t = now(), m = M.metal, hasBuf = !!(m && tracks[m.key] && tracks[m.key].buf);
  // Si el jefe está sonando, silenciar su capa debajo del modo negro y recuperarla al salir.
  if (bossPhaseNum() && M.boss && M.boss.mute) {
    const bm = M.boss.mute.gain; bm.cancelScheduledValues(t); bm.setValueAtTime(bm.value, t); bm.setTargetAtTime(0, t, 0.045);
  }
  let s = null, lp = null, out = null;
  const extraSrcs = [];
  if (hasBuf) {
    const T = tracks[m.key], I = TIER[m.key];
    const pos = ((m.pos0 + (t - m.t0)) % I.loop + I.loop) % I.loop;
    // Copia de la pista, desplomándose a velocidad 0,5 (octava abajo, mitad de tempo) con PB 1200 Hz y graves +8 dB.
    s = A.ctx.createBufferSource(); s.buffer = T.buf; s.loop = true; s.loopStart = T.loopStart; s.loopEnd = T.loopStart + I.loop;
    s.playbackRate.setValueAtTime(1, t); s.playbackRate.setTargetAtTime(0.5, t, 0.11);
    const ls = filter('ls', 80, 0.7, t); ls.gain.value = 8;
    lp = filter('lp', [9000, 1200, 300], 1.3, t);
    const drive = gain(2.5), sh = A.ctx.createWaveShaper(); sh.curve = A.curves.sucia;
    out = gain(0, A.nodes.mus);
    s.connect(ls); ls.connect(lp); lp.connect(drive); drive.connect(sh); sh.connect(out);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.24, t + 0.03);
    s.start(t, T.loopStart + pos);
    // La roja se apaga en 120 ms (coincide con la apertura visual 0..120 ms) y sigue corriendo muda.
    m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.setTargetAtTime(0, t, 0.045);
  } else {
    // Respaldo oscuro si aún no había pista descodificada: drone grave E1/A♯1 en tritono.
    const dOut = gain(0, A.nodes.mus), dSh = A.ctx.createWaveShaper(); dSh.curve = A.curves.rota;
    lp = filter('lp', 900, 1.2, t);
    const dos = oscs('sawtooth', [41.2, 58.27, 82.41], dSh, t);
    dSh.connect(lp); lp.connect(dOut); dOut.gain.setValueAtTime(0, t); dOut.gain.linearRampToValueAtTime(0.18, t + 0.06);
    out = dOut; s = dos[0]; extraSrcs.push(...dos.slice(1));
    if (M.beds.fallback) M.beds.fallback.out.gain.setTargetAtTime(0, t, 0.04);
  }
  // Coro oscuro desafinado: segunda menor + tritono (Sol2, Sol♯2, Do♯3) con formante «o», sube en 450 ms.
  const choir = gain(0, A.nodes.ambiente), f1 = filter('bp', 420, 4, t), f2 = filter('bp', 780, 8, t), sum = gain(1), cg = gain(0.6);
  const os = [98, 103.83, 138.59].flatMap(f => [-9, 0, 9].map(d => { const o = A.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = d + (Math.random() - 0.5) * 6; o.connect(sum); o.start(t); return o; }));
  const vib = lfoTo('sine', 4.6, 7, os[0].detune); for (const o of os.slice(1)) { const g2 = gain(7); vib.connect(g2); g2.connect(o.detune); }
  sum.connect(f1); sum.connect(f2); f1.connect(cg); f2.connect(cg); cg.connect(choir);
  choir.gain.setValueAtTime(0, t); choir.gain.linearRampToValueAtTime(0.055, t + 0.45);
  if (!A.lowQ) { const r = gain(0.5); choir.connect(r); r.connect(A.nodes.rev); }
  // Rugido oscuro (las bajas dejan de ser pilas completas: alimentan su envolvente) y fondo subgrave continuo.
  const rb = noiseSrc('B', t), rbp = filter('bp', 480, 0.85, t), ram = gain(0.6), rl = lfoTo('sine', 0.7, 280, rbp.frequency), rs = lfoTo('sawtooth', 26, 0.4, ram.gain);
  const gr = oscs('sawtooth', [55, 58.27], gain(1), t), gsh = A.ctx.createWaveShaper(), glp = filter('lp', 820, 0.7, t), gg = gain(0.26);
  gsh.curve = A.curves.rota; for (const o of gr) o.connect(gsh); gsh.connect(glp); glp.connect(gg);
  const rm = noiseSrc('M', t), rlp = filter('lp', 90, 0.7, t), rmg = gain(0.95);
  const roar = gain(0, A.nodes.gore);
  rb.connect(rbp); rbp.connect(ram); ram.connect(roar); gg.connect(roar); rm.connect(rlp); rlp.connect(rmg); rmg.connect(roar);
  roar.gain.setValueAtTime(0, t); roar.gain.linearRampToValueAtTime(0.05, t + 0.25);
  // El ambiente (sirenas, coro de la hueste, salas) se hunde 8 dB.
  const am = A.nodes.ambiente.gain; am.cancelScheduledValues(t); am.setTargetAtTime(0.7 * db(-8), t, 0.08);
  // Anticipo de retorno al final de los 4 s (3,64 → 3,96 s): respiración inversa que anuncia la vuelta al rojo.
  const rise = voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'B', filt: [['bp', [320, 4800, 320], 2]], p: 0, lin: [0.015, 0.18, 'exp'], s: 320, cut: 4 }] }, { at: t + EXT_SEC - 0.36 });
  if (rise) rise.extRise = true;
  M.ext = { t0: t, s, hasBuf, out, lp, choir, os, vib, roar, rise, srcs: [s, ...extraSrcs, ...os, vib, rb, rl, rs, ...gr, rm], P: M.P * 2, tE: 0, e: 0, lastGrain: 0, nodes: [out, choir, roar] };
  M.hb = Math.max(M.hb, t);
  // Golpe oscuro de entrada (0..120 ms de apertura del negro).
  voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'sine', f: [120, 24, 900], p: 0.85, a: 2, d: 1000, shape: 'suave' }, { src: 'B', filt: [['lp', [5500, 180, 480]]], p: 0.35, a: 5, d: 520 },
    { src: 'sawtooth', srcs: [[220, 55, 550], [233, 58.3, 550]], shape: 'rota', filt: [['lp', [2000, 280, 550]]], p: 0.085, a: 10, d: 600 }] }, { at: t });
}
// Latido y subgrave de la éxtasis: cada pulso de la rejilla a media velocidad.
function extBeats(t, horizon) {
  const X = M.ext, P = X.P;
  for (let k = Math.max(0, Math.ceil((Math.max(t, M.hb + 1e-4) - X.t0) / P - 1e-6)); X.t0 + k * P < horizon; k++) {
    const bt = X.t0 + k * P; if (bt <= M.hb + 1e-4 || (X.tE && bt >= X.tE - 0.01)) continue;
    beat(bt, 0.5, 0.8, false, 0.16);
    voice({ cat: 'golpe', bed: true, layers: [{ src: 'sine', f: [58, 26, 260], p: 0.30, a: 2, d: 340, shape: 'suave' }] }, { at: bt, dest: A.nodes.mus });
    M.hb = bt;
  }
}
// Cada baja en la éxtasis empuja el rugido; un golpe seco como mucho cada 90 ms para que se sigan contando.
function extKill(n, x) {
  const X = M.ext; if (!X || X.tE) return false;
  const t = now(); X.e = Math.min(1, X.e + 0.14 * n);
  X.roar.gain.cancelScheduledValues(t); X.roar.gain.setTargetAtTime(0.05 + 0.18 * X.e, t, 0.02);
  if (t - X.lastGrain >= 0.09) { X.lastGrain = t; snd('extasis_golpe', { x, n }); }
  return true;
}
// Salida del modo negro (music.ecstasy(false)): se ajusta al pulso más cercano dentro de 40–180 ms (en línea con
// el cierre visual de 160 ms de NEGRO.md, sin esperar hasta 1,5 s por un compás entero) y devuelve el rojo de golpe.
function extEnd(immediate = false) {
  const X = M.ext; if (!X || X.tE || !A.ctx) return;
  const t = now(), m = M.metal;
  if (X.rise) { fade(X.rise, 10); X.rise = null; }
  let tE = t + 0.008;
  if (!immediate && m) {
    const k = Math.ceil((t + 0.04 - M.tM) / M.P);
    const nextBeat = M.tM + k * M.P;
    tE = nextBeat - t <= 0.22 ? nextBeat : t + 0.12;
  }
  X.tE = tE;
  const lead = tE - t;
  if (!immediate && lead > 0.08 && t - X.t0 < EXT_SEC - 0.5) {
    voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'B', filt: [['bp', [400, 4800, lead * 1000], 2]], p: 0, lin: [0.02, 0.18, 'exp'], s: lead * 1000, cut: 3 }] }, { at: t });
  }
  // Golpe de vuelta al rojo.
  voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'sine', f: [95, 28, 600], p: 0.92, a: 1, d: 620, shape: 'suave' }, { src: 'B', p: 0.65, a: 0, d: 7 },
    { src: 'B', filt: [['hp', 4200]], p: 0.28, a: 1, d: 1100 }, { src: 'M', filt: [['lp', 260]], p: 0.55, a: 1, d: 200 }] }, { at: tE });
  for (const n of X.nodes) { const g = n.gain; g.cancelScheduledValues(tE); g.setValueAtTime(g.value || 0.0001, Math.max(t, tE - 0.004)); g.linearRampToValueAtTime(0, tE + (n === X.out ? 0.008 : 0.25)); }
  for (const s of X.srcs) { try { s.stop(tE + 0.3); } catch (e) { /* */ } }
  X.srcs[0].onended = () => { for (const n of X.nodes) { try { n.disconnect(); } catch (e) { /* */ } } };
  const am = A.nodes.ambiente.gain; am.cancelScheduledValues(tE); am.setTargetAtTime(0.7, tE, 0.12);
  if (m) {
    const O = TIER[m.key];
    let target = -1; for (let i = E.tier; i > M.playTier; i--) if (tracks[TIERS[i].track].buf) { target = i; break; }
    if (target >= 0) {
      m.fillFrom = tE; switchAt(m, target, tE, 0, O);
      if (M.next.chain) M.next.chain.out.gain.setValueAtTime(1, tE);
      else { m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(0, Math.max(t, tE - 0.003)); m.out.gain.linearRampToValueAtTime(1, tE + 0.004); }
    } else { m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(0, Math.max(t, tE - 0.003)); m.out.gain.linearRampToValueAtTime(1, tE + 0.004); applyMix(0.05, tE); }
  } else if (M.beds.fallback && !bossPhaseNum()) {
    M.beds.fallback.out.gain.setTargetAtTime(0.12, tE, 0.03);
  }
  // Al salir de éxtasis en Cocito (o combate con el jefe), devolver el tema del jefe en fase con el retorno al rojo.
  if (bossPhaseNum() && M.boss && M.boss.mute) {
    const bm = M.boss.mute.gain; bm.cancelScheduledValues(t); bm.setValueAtTime(0, Math.max(t, tE - 0.003)); bm.linearRampToValueAtTime(1, tE + 0.025);
    M.bossBeatAt = Math.max(M.bossBeatAt, tE - 0.002);
  }
  M.extEndAt = tE;
}
function extKillNow() {   // lucidez o caída en mitad de la éxtasis: fuera en 30 ms (la parada de cinta se oye en la copia)
  const X = M.ext; if (!X || !A.ctx) return null; M.ext = null;
  if (X.rise) { fade(X.rise, 5); X.rise = null; }
  const t = now();
  for (const n of [X.choir, X.roar]) { const g = n.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 0.03); }
  for (const s of X.srcs.slice(1)) { try { s.stop(t + 0.05); } catch (e) { /* */ } }
  const am = A.nodes.ambiente.gain; am.cancelScheduledValues(t); am.setTargetAtTime(0.7, t, 0.05);
  return X;
}

// ── Ataques bestiales en la música (4.13) ──
// Hostia: la música se hunde (copia a velocidad que cae 1 → 0,12, PB que se cierra) y la roja sigue muda; en el
// golpe la roja vuelve de golpe, como si nunca hubiera parado. Bomba: lo mismo, más lento (implosión).
function freezeStart(kind) {
  if (!A.ctx || M.frz) return;
  const t = now(), m = M.metal, X = M.ext;
  M.frz = { kind, t0: t, nodes: [] };
  const fr = A.nodes.frz.frequency, pre = A.nodes.pre.gain, slow = kind === 'bomba';
  fr.cancelScheduledValues(t); fr.setValueAtTime(fr.value, t); fr.exponentialRampToValueAtTime(slow ? 600 : 300, t + (slow ? 0.35 : 0.18));
  pre.cancelScheduledValues(t); pre.setValueAtTime(pre.value, t); pre.linearRampToValueAtTime(slow ? 0.45 : 0.22, t + (slow ? 0.35 : 0.2));
  const src = X ? null : m;
  if (src && src.s && tracks[src.key].buf) {
    const T = tracks[src.key], I = TIER[src.key], pos = ((src.pos0 + (t - src.t0)) % I.loop + I.loop) % I.loop;
    const s = A.ctx.createBufferSource(); s.buffer = T.buf; s.loop = true; s.loopStart = T.loopStart; s.loopEnd = T.loopStart + I.loop;
    s.playbackRate.setValueAtTime(1, t); s.playbackRate.setTargetAtTime(slow ? 0.3 : 0.12, t, slow ? 0.2 : 0.08);
    const lp = filter('lp', [12000, slow ? 700 : 350, slow ? 450 : 250], 1, t), out = gain(1, A.nodes.bestia);
    s.connect(lp); lp.connect(out); out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(0.5, t + 0.01); out.gain.setTargetAtTime(0, t + (slow ? 0.25 : 0.12), slow ? 0.12 : 0.07);
    s.start(t, T.loopStart + pos); s.stop(t + 1.2); s.onended = () => { try { out.disconnect(); } catch (e) { /* */ } };
    src.out.gain.cancelScheduledValues(t); src.out.gain.setValueAtTime(src.out.gain.value, t); src.out.gain.linearRampToValueAtTime(0, t + 0.012);
  }
}
function freezeEnd() {
  const F = M.frz; if (!F || !A.ctx) return; M.frz = null;
  const t = now(), fr = A.nodes.frz.frequency, pre = A.nodes.pre.gain;
  fr.cancelScheduledValues(t); fr.setValueAtTime(fr.value, t); fr.exponentialRampToValueAtTime(20000, t + 0.03);
  pre.cancelScheduledValues(t); pre.setValueAtTime(pre.value, t); pre.linearRampToValueAtTime(1, t + 0.02);
  const m = M.metal; if (m && !M.ext) { m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(0, t); m.out.gain.linearRampToValueAtTime(1, t + 0.004); }
  M.hb = Math.max(M.hb, t);
}
function freezeReset() {
  if (!A.ctx) return; M.frz = null;
  const t = now(); A.nodes.frz.frequency.cancelScheduledValues(t); A.nodes.frz.frequency.setValueAtTime(20000, t); A.nodes.pre.gain.cancelScheduledValues(t); A.nodes.pre.gain.setValueAtTime(1, t);
}

// ── Salas y los 9 Círculos del Infierno (4.15): atmósfera diferenciada en azul y en rojo ──
// Cada lecho es un fondo continuo ligero (pocos nodos, sin frecuencias negativas ni NaN) más sucesos puntuales.
function roomBed(id, red) {
  const canon = resolveRoom(id);
  const t = now(), out = bedOut('ambiente'), srcs = [], nodes = [out];
  const noise = (type, filt, g) => {
    const s = noiseSrc(type, t); let n = s; const bfs = [];
    for (const [ty, f, q] of filt) { const b = filter(ty, f, q, t); n.connect(b); n = b; bfs.push(b); }
    const gg = gain(g); n.connect(gg); gg.connect(out); srcs.push(s);
    return { g: gg, fs: bfs };
  };
  const tone = (type, fs, filt, g, shape) => {
    const sum = gain(g); const os = oscs(type, fs, sum, t); srcs.push(...os);
    let n = sum; if (shape) { const w = A.ctx.createWaveShaper(); w.curve = A.curves[shape]; n.connect(w); n = w; }
    const bfs = []; for (const [ty, f, q] of filt || []) { const b = filter(ty, f, q, t); n.connect(b); n = b; bfs.push(b); }
    n.connect(out); return { sum, os, fs: bfs };
  };
  const mod = (type, hz, depth, param) => { const l = lfoTo(type, hz, depth, param); srcs.push(l); return l; };

  if (canon === 'calle') {
    // Vestíbulo / callejón base
    if (!red) { noise('R', [['lp', 420]], 0.42); tone('sine', [65.4], [], 0.09); }
    else { noise('M', [['lp', 240]], 0.52); const d = tone('sawtooth', [55, 82.41], [['lp', 340]], 0.14, 'suave'); mod('sine', 0.25, 0.05, d.sum.gain); }
  } else if (canon === 'limbo') {
    // I · Limbo: susurro / dron espectral hueco
    if (!red) {
      const w = noise('R', [['bp', 620, 4.5]], 0.36); mod('sine', 0.22, 180, w.fs[0].frequency);
      tone('sine', [110, 164.81, 220], [], 0.09);
    } else {
      const d = tone('sawtooth', [55, 82.41, 110.6], [['bp', 380, 3.5], ['lp', 720]], 0.22, 'sucia'); mod('sine', 0.28, 0.08, d.sum.gain);
      const w = noise('R', [['bp', 920, 5]], 0.28); mod('sine', 0.35, 240, w.fs[0].frequency);
    }
  } else if (canon === 'lujuria') {
    // II · Lujuria: viento arremolinado con filtro resonante barrido
    if (!red) {
      const w1 = noise('R', [['bp', 520, 4.2]], 0.38); mod('sine', 0.32, 260, w1.fs[0].frequency);
      const w2 = noise('B', [['bp', 1400, 3]], 0.18); mod('sine', 0.48, 520, w2.fs[0].frequency);
    } else {
      const w1 = noise('R', [['bp', 680, 5.5]], 0.42); mod('sine', 0.55, 400, w1.fs[0].frequency);
      const w2 = noise('B', [['bp', 1850, 4.5]], 0.22); mod('sine', 0.72, 750, w2.fs[0].frequency);
      tone('sawtooth', [65.41, 69.3], [['lp', 260]], 0.13, 'sucia');
    }
  } else if (canon === 'gula') {
    // III · Gula: llovizna / ruido frío denso y grave
    if (!red) {
      noise('B', [['hp', 1400], ['lp', 5200]], 0.24);
      const r = noise('R', [['lp', 380]], 0.45); mod('sine', 0.4, 0.15, r.g.gain);
    } else {
      noise('B', [['bp', 2200, 1.2]], 0.28);
      noise('M', [['lp', 210]], 0.58);
      const b = noise('R', [['bp', 460, 2.4]], 0.34); mod('sine', 3.2, 160, b.fs[0].frequency);
    }
  } else if (canon === 'avaricia') {
    // IV · Avaricia: resonancia metálica / tintineo oscuro
    if (!red) {
      const m = tone('sine', [246.94, 370, 587.33], [], 0.12); mod('sine', 0.35, 0.05, m.sum.gain);
      noise('B', [['bp', 3200, 10]], 0.18);
    } else {
      const d = tone('sawtooth', [92.5, 138.59], [['bp', 480, 5]], 0.14, 'sucia'); mod('sine', 0.45, 160, d.fs[0].frequency);
      const m = tone('sine', [415.3, 622.25, 1147], [], 0.09); mod('sine', 0.6, 0.04, m.sum.gain);
      noise('B', [['bp', 2800, 9]], 0.2);
    }
  } else if (canon === 'ira') {
    // V · Ira: hervor turbio y pulso rítmico contenido
    if (!red) {
      noise('M', [['lp', 260]], 0.48);
      const b = noise('R', [['bp', 420, 3.2]], 0.32); mod('sine', 2.4, 140, b.fs[0].frequency);
    } else {
      noise('M', [['lp', 240]], 0.52);
      const b = noise('R', [['bp', 520, 3.8]], 0.34); mod('sine', 3.6, 220, b.fs[0].frequency);
      const p = tone('sawtooth', [55, 82.41], [['lp', 260]], 0.2, 'sucia'); mod('triangle', 2.6, 0.11, p.sum.gain);
    }
  } else if (canon === 'herejia') {
    // VI · Herejía: crepitar grave y armónicos ardientes
    if (!red) {
      noise('M', [['lp', 220]], 0.46);
      const cr = noise('B', [['bp', 2600, 2.5]], 0.16); mod('sawtooth', 11, 0.11, cr.g.gain);
    } else {
      noise('M', [['lp', 280]], 0.54);
      const cr = noise('B', [['hp', 2400], ['bp', 3800, 2.2]], 0.2); mod('sawtooth', 14, 0.14, cr.g.gain);
      const h = tone('sawtooth', [110, 164.81, 233.08], [['bp', 900, 3]], 0.14, 'sucia'); mod('sine', 0.4, 240, h.fs[0].frequency);
    }
  } else if (canon === 'violencia') {
    // VII · Violencia: latido pesado / subgrave sanguinolento
    if (!red) {
      const p = tone('sine', [48, 96], [['lp', 180]], 0.28); mod('sine', 1.15, 0.18, p.sum.gain);
      noise('M', [['lp', 160]], 0.42);
    } else {
      const p = tone('sine', [41.2, 82.41], [['lp', 170]], 0.32, 'suave'); mod('sine', 1.45, 0.22, p.sum.gain);
      tone('sawtooth', [41.2], [['lp', 150]], 0.16, 'suave');
      const bl = noise('R', [['bp', 340, 2.6]], 0.3); mod('sine', 1.9, 100, bl.fs[0].frequency);
    }
  } else if (canon === 'fraude') {
    // VIII · Fraude: disonancia de tritono y zumbido tenso
    if (!red) {
      const tr = tone('sine', [110, 155.56], [], 0.14); mod('sine', 0.45, 0.05, tr.sum.gain);
      const m = noise('R', [['bp', 680, 3]], 0.18); mod('sine', 2.8, 0.08, m.g.gain);
    } else {
      const tr = tone('sawtooth', [82.41, 116.54, 164.81, 233.08], [['bp', 740, 3.5]], 0.13, 'sucia'); mod('sine', 0.5, 190, tr.fs[0].frequency);
      tone('square', [116.54], [['bp', 1600, 6]], 0.05);
    }
  } else if (canon === 'cocito') {
    // IX · Cocito: viento helado cristalino y subgrave abisal
    if (!red) {
      const ic = noise('B', [['bp', 3600, 7]], 0.2); mod('sine', 0.25, 900, ic.fs[0].frequency);
      const sh = tone('sine', [1318.5, 1975.5], [], 0.08); mod('sine', 0.3, 0.03, sh.sum.gain);
      tone('sine', [36.71], [], 0.16);
    } else {
      const ic = noise('B', [['bp', 4200, 8]], 0.22); mod('sine', 0.35, 1100, ic.fs[0].frequency);
      const hw = noise('R', [['bp', 1100, 5]], 0.22); mod('sine', 0.42, 340, hw.fs[0].frequency);
      tone('sawtooth', [36.71, 41.2], [['lp', 130]], 0.22, 'suave');
      tone('sine', [1318.5, 1864.66], [], 0.055);
    }
  } else return null;
  return { out, stop: stopper(srcs, nodes), id: canon, red };
}
const ROOM_LEVEL = {
  calle: 0.035, limbo: 0.05, lujuria: 0.055, gula: 0.055, avaricia: 0.05,
  ira: 0.055, herejia: 0.055, violencia: 0.055, fraude: 0.052, cocito: 0.058,
};
// Sucesos ambientales sutiles de sala (sin disparar fenómenos jugables infierno_*); callan en jefe o éxtasis.
const ROOM_EVENTS = {
  limbo: [['sala_rumor', 7, 13], ['sala_campana', 12, 20]],
  lujuria: [['sala_rumor', 8, 15]],
  avaricia: [['sala_monedas', 6, 12], ['sala_turno', 10, 16]],
  fraude: [['sala_campana', 9, 17], ['sala_rumor', 6, 11]],
};
function roomUpdate() {
  const id = resolveRoom(M.room), mode = M.mode;
  const bossSilentRoom = M.boss && (M.boss.phase === 'death' || M.boss.phase === 'victory');
  const play = !bossSilentRoom && ['red', 'flight', 'lucid'].includes(mode) && id && ROOM_LEVEL[id];
  const red = mode === 'red';
  const b = M.beds.room;
  if (!play) { if (b) killBed('room', 400); return; }
  if (b && (b.id !== id || b.red !== red)) killBed('room', 400);
  const scale = (M.ext ? 0.4 : 1) * (bossPhaseNum() ? 0.35 : 1);
  bed('room', () => roomBed(id, red), ROOM_LEVEL[id] * scale, 0.2);
  if (M.boss || M.ext) return;
  const t = now(), ev = ROOM_EVENTS[id] || [];
  for (const [name, a, z] of ev) {
    const key = id + name; if (M.roomNext[key] == null) M.roomNext[key] = t + a * (0.3 + 0.7 * Math.random());
    if (t >= M.roomNext[key]) { M.roomNext[key] = t + a + Math.random() * (z - a); snd(name, { red, x: 40 + Math.random() * 310 }); }
  }
}

// ── Tema del Jefe Final Lucifer y Resolución Celestial (music.boss(phase)) ──
const BOSS_CHOIR_VOICES = {
  1: [82.41, 123.47, 164.81, 196.00, 246.94, 329.63],   // Mi menor / frigio grave
  2: [82.41, 116.54, 164.81, 233.08, 261.63, 349.23],   // tensión tritono + segunda menor
  3: [82.41, 116.54, 164.81, 246.94, 329.63, 466.16],   // coro apocalíptico pleno (E + A♯)
};
const BOSS_ORGAN_PROG = [82.41, 82.41, 87.31, 73.42];   // E2, E2, F2 (frigio), D2
const BOSS_BPM = { 1: 196, 2: 212, 3: 226 };

function bossStop(ms = 220) {
  const B = M.boss; if (!B) return; M.boss = null;
  if (!A.ctx) return;
  const t = now(), dur = Math.max(0.005, ms / 1000);
  for (const n of B.nodes || []) {
    if (n && n.gain) { n.gain.cancelScheduledValues(t); n.gain.setValueAtTime(n.gain.value, t); n.gain.linearRampToValueAtTime(0, t + dur); }
  }
  const end = t + dur + 0.03;
  for (const s of B.srcs || []) { try { s.stop(end); } catch (e) { /* ya parado */ } }
  const first = (B.srcs || [])[0];
  if (first) first.onended = () => { for (const n of B.nodes || []) { try { n.disconnect(); } catch (e) { /* */ } } };
  else for (const n of B.nodes || []) { try { n.disconnect(); } catch (e) { /* */ } }
}

function bossBattleCreate(phase) {
  const ctx = A.ctx, t = now(), srcs = [], nodes = [];
  const sum = gain(1), sh = ctx.createWaveShaper(), lp = filter('lp', 14000, 0.7, t);
  sh.curve = A.curves.suave;
  const mute = gain(M.ext && !M.ext.tE ? 0 : 1);
  const out = gain(0, A.nodes.mus);
  sum.connect(sh); sh.connect(lp); lp.connect(mute); mute.connect(out);
  nodes.push(out);

  // 1. Órgano grave infernal en Mi frigio/menor (subpedal + cuerpo + lengüeta aguda)
  const orgSubG = gain(0.24), orgBodyG = gain(0.16), orgReedG = gain(0.06);
  const orgF = filter('lp', 750, 0.9, t), orgPulse = gain(1), orgG = gain(0.42);
  const orgSub = [ctx.createOscillator(), ctx.createOscillator()];
  orgSub[0].type = 'sine'; orgSub[0].frequency.value = 41.2;
  orgSub[1].type = 'triangle'; orgSub[1].frequency.value = 82.41;
  for (const o of orgSub) { o.connect(orgSubG); o.start(t); srcs.push(o); }
  const orgBody = oscs('sawtooth', [82.41, 123.47, 164.81], orgBodyG, t);
  const orgReed = oscs('sawtooth', [246.94, 329.63, 349.23], orgReedG, t);
  orgReed[2].detune.value = -5;
  srcs.push(...orgBody, ...orgReed);
  orgSubG.connect(orgF); orgBodyG.connect(orgF); orgReedG.connect(orgF);
  orgF.connect(orgPulse); orgPulse.connect(orgG); orgG.connect(sum);

  // 2. Coro oscuro / apocalíptico con formantes vocales y envío a reverberación
  const chSum = gain(0.18), chF1 = filter('bp', 430, 3.5, t), chF2 = filter('bp', 920, 5, t), chF3 = filter('bp', 2200, 6, t);
  const chF3G = gain(0.18), chMix = gain(1), chSwell = gain(0.85), chG = gain(0.26);
  const chVib = ctx.createOscillator(), chVibG = gain(10);
  chVib.type = 'sine'; chVib.frequency.value = 4.8; chVib.connect(chVibG); chVib.start(t); srcs.push(chVib);
  const chOscs = BOSS_CHOIR_VOICES[phase].map((f, i) => {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    o.detune.value = (i % 2 ? 1 : -1) * (4 + i);
    chVibG.connect(o.detune); o.connect(chSum); o.start(t); srcs.push(o); return o;
  });
  chSum.connect(chF1); chSum.connect(chF2); chSum.connect(chF3);
  chF1.connect(chMix); chF2.connect(chMix); chF3.connect(chF3G); chF3G.connect(chMix);
  chMix.connect(chSwell); chSwell.connect(chG); chG.connect(sum);
  if (!A.lowQ) { const rev = gain(0.35); chG.connect(rev); rev.connect(A.nodes.rev); nodes.push(rev); }

  // 3. Capas rítmicas y acentos del jefe (nodos permanentes automatizados a compás)
  const kO = ctx.createOscillator(), kE = gain(0); kO.frequency.value = 50; kO.connect(kE); kE.connect(sum); kO.start(t); srcs.push(kO);
  const kN = noiseSrc('B', t), kF = filter('hp', 2600, 0.7, t), kNE = gain(0); kN.connect(kF); kF.connect(kNE); kNE.connect(sum); srcs.push(kN);
  const sO = ctx.createOscillator(), sE = gain(0), sSh = ctx.createWaveShaper(); sO.frequency.value = 40; sSh.curve = A.curves.suave; sO.connect(sE); sE.connect(sSh); sSh.connect(sum); sO.start(t); srcs.push(sO);
  const cO1 = ctx.createOscillator(), cO2 = ctx.createOscillator(), cMix = gain(0.5), cSh = ctx.createWaveShaper(), cF = filter('lp', 420, 1.9, t), cE = gain(0);
  cO1.type = 'sawtooth'; cO2.type = 'sawtooth'; cO1.frequency.value = 82.41; cO2.frequency.value = 123.47; cSh.curve = A.curves.rota;
  cO1.connect(cMix); cO2.connect(cMix); cMix.connect(cSh); cSh.connect(cF); cF.connect(cE); cE.connect(sum); cO1.start(t); cO2.start(t); srcs.push(cO1, cO2);
  const cyN = noiseSrc('B', t), cyO1 = ctx.createOscillator(), cyO2 = ctx.createOscillator();
  cyO1.type = 'square'; cyO2.type = 'square'; cyO1.frequency.value = 587; cyO2.frequency.value = 841;
  const cyNF = filter('bp', 5600, 1.6, t), cyOH = filter('hp', 2900, 0.7, t), cyOG = gain(0.25), cyE = gain(0);
  cyN.connect(cyNF); cyNF.connect(cyE); cyO1.connect(cyOH); cyO2.connect(cyOH); cyOH.connect(cyOG); cyOG.connect(cyE); cyE.connect(sum);
  cyO1.start(t); cyO2.start(t); srcs.push(cyN, cyO1, cyO2);
  const shO1 = ctx.createOscillator(), shO2 = ctx.createOscillator(), shMix = gain(0.45), shW = ctx.createWaveShaper(), shF = filter('bp', 1500, 2.4, t), shE = gain(0);
  shO1.type = 'sawtooth'; shO2.type = 'sawtooth'; shO1.frequency.value = 329.63; shO2.frequency.value = 466.16; shO2.detune.value = 7; shW.curve = A.curves.sucia;
  shO1.connect(shMix); shO2.connect(shMix); shMix.connect(shW); shW.connect(shF); shF.connect(shE); shE.connect(sum); shO1.start(t); shO2.start(t); srcs.push(shO1, shO2);
  // Acento coral/tritono agresivo para fases 2 y 3
  const acO1 = ctx.createOscillator(), acO2 = ctx.createOscillator(), acMix = gain(0.45), acW = ctx.createWaveShaper(), acF = filter('bp', 1100, 2.4, t), acE = gain(0);
  acO1.type = 'sawtooth'; acO2.type = 'sawtooth'; acO1.frequency.value = 164.81; acO2.frequency.value = 233.08; acW.curve = A.curves.sucia;
  acO1.connect(acMix); acO2.connect(acMix); acMix.connect(acW); acW.connect(acF); acF.connect(acE); acE.connect(sum); acO1.start(t); acO2.start(t); srcs.push(acO1, acO2);

  const B = {
    phase, t0: t, P: 60 / BOSS_BPM[phase], srcs, nodes, mute, out,
    orgSub, orgBody, orgReed, orgReedG, orgF, orgPulse, orgG,
    chOscs, chF3G, chSwell, chG, chVibG,
    kO, kE, kNE, sO, sE, cO1, cO2, cF, cE, cyE, shE, acO1, acO2, acE,
  };
  bossBattleUpdate(B, phase, true);
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(phase === 3 ? 0.36 : phase === 2 ? 0.33 : 0.30, t + 0.35);
  M.bossBeatAt = t - 0.002;
  return B;
}

function bossBattleUpdate(B, phase, immediate = false) {
  const t = now(), tc = immediate ? 0.005 : 0.22;
  B.phase = phase; B.P = 60 / BOSS_BPM[phase];
  const S = (p, v) => (immediate ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, tc));
  S(B.orgF.frequency, phase === 3 ? 1950 : phase === 2 ? 1280 : 750);
  S(B.orgReedG.gain, phase === 3 ? 0.14 : phase === 2 ? 0.10 : 0.055);
  S(B.orgG.gain, phase === 3 ? 0.48 : phase === 2 ? 0.44 : 0.40);
  S(B.chF3G.gain, phase === 3 ? 0.52 : phase === 2 ? 0.34 : 0.16);
  S(B.chG.gain, phase === 3 ? 0.34 : phase === 2 ? 0.28 : 0.22);
  S(B.chVibG.gain, phase === 3 ? 20 : phase === 2 ? 15 : 10);
  const vs = BOSS_CHOIR_VOICES[phase] || BOSS_CHOIR_VOICES[1];
  B.chOscs.forEach((o, i) => S(o.frequency, vs[i]));
  S(B.orgReed[2].frequency, phase >= 2 ? 466.16 : 349.23);
  if (!immediate) S(B.out.gain, phase === 3 ? 0.36 : phase === 2 ? 0.33 : 0.30);
}

function bossBeat(B, k, bt, P, hasMetal) {
  const inBar = k % 4, bar = Math.floor(k / 4), ph = B.phase;
  // Progresión del órgano en Mi frigio (cada compás)
  if (inBar === 0) {
    const root = BOSS_ORGAN_PROG[bar % 4];
    B.orgSub[0].frequency.setTargetAtTime(root * 0.5, bt, 0.015);
    B.orgSub[1].frequency.setTargetAtTime(root, bt, 0.015);
    B.orgBody[0].frequency.setTargetAtTime(root, bt, 0.015);
    B.orgBody[1].frequency.setTargetAtTime(ph >= 2 && bar % 4 === 2 ? root * 1.414 : root * 1.5, bt, 0.015);
    B.orgBody[2].frequency.setTargetAtTime(root * 2, bt, 0.015);
    // Respiración del coro y acento del órgano en el pulso 1
    B.orgPulse.gain.setTargetAtTime(1.18, bt, 0.012); B.orgPulse.gain.setTargetAtTime(0.82, bt + P * 0.65, P * 0.45);
    B.chSwell.gain.setTargetAtTime(1.12, bt, P * 0.35); B.chSwell.gain.setTargetAtTime(0.76, bt + P * 1.8, P * 0.7);
  }
  // Acentos coral/tritono más agresivos en Fases 2 y 3
  if (ph >= 2 && (inBar === 0 || (ph === 3 && inBar === 2) || (inBar === 3 && bar % 2 === 1))) {
    const tri = ph === 3 || (inBar === 3 && bar % 2 === 1);
    B.acO1.frequency.setValueAtTime(tri ? 164.81 : 174.61, bt);
    B.acO2.frequency.setValueAtTime(tri ? 233.08 : 246.94, bt);
    B.acE.gain.setTargetAtTime(ph === 3 ? 0.22 : 0.16, bt, 0.004);
    B.acE.gain.setTargetAtTime(0, bt + P * 0.28, P * 0.18);
  }
  // Si ya hay cadena de metal CC0 activa, sus capas hacen sub/dk/chug/cym/shriek; aquí solo añadimos refuerzo sutil de fase 3.
  // Si NO hay pista CC0 (respaldo u OfflineAudioContext), el sintetizador del jefe toca toda la sección rítmica épica.
  const full = !hasMetal;
  const scale = full ? 1 : 0.42;
  if (full && (inBar === 0 || inBar === 2)) subHit(B, bt, 0.34);
  if (full) {
    const roll = ph >= 2 || inBar === 3;
    if (roll) for (let j = 0; j < 4; j++) kickHit(B, bt + j * P / 4, (ph === 3 ? 0.2 : 0.17) * (j === 0 ? 1 : 0.84));
    else if (inBar === 0 || inBar === 2) kickHit(B, bt, 0.22);
    const phryg = inBar === 3 && bar % 2 === 1;
    const f1 = phryg ? 87.31 : 82.41, f2 = phryg ? (ph >= 2 ? 116.54 : 130.81) : 123.47;
    if (ph === 1 && (inBar === 0 || inBar === 2)) { chugHit(B, bt, 0.18, f1, f2, 0.055); chugHit(B, bt + P / 2, 0.14, f1, f2, 0.045); }
    else if (ph >= 2) { chugHit(B, bt, ph === 3 ? 0.2 : 0.17, f1, f2, 0.044); chugHit(B, bt + P / 2, ph === 3 ? 0.17 : 0.14, f1, f2, 0.038); }
  }
  if ((ph >= 2 && (inBar === 0 || inBar === 2)) || ph === 3) cymHit(B, bt, (ph === 3 ? 0.095 : 0.07) * scale, inBar === 0 ? 0.06 : 0.035);
  if (ph === 3 && inBar === 0 && bar % 2 === 0) shriekSwell(B, bt, 0.08 * scale, P);
}

function bossDeath() {
  const ctx = A.ctx, t = now(), dur = 3.2;
  extKillNow(); cancelSwitch(); freezeReset();
  bossStop(120);
  killBeds(['choir', 'siren', 'slaughter', 'room', 'lowring', 'fallback'], 80);
  if (M.metal) {
    const m = M.metal; M.metal = null;
    m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.linearRampToValueAtTime(0, t + 0.95);
    tapeStop(m, t, 0.24, t + 0.95, m.lp.frequency.value);
  }
  resetDucks(t);
  const mg = A.nodes.mus.gain; mg.cancelScheduledValues(t); mg.setTargetAtTime(1.0, t, 0.08);
  const am = A.nodes.ambiente.gain; am.cancelScheduledValues(t); am.setTargetAtTime(0.7, t, 0.08);

  const srcs = [], nodes = [];
  const out = gain(1, A.nodes.mus);
  const sh = ctx.createWaveShaper(); sh.curve = A.curves.suave; sh.connect(out);
  nodes.push(out);
  let rev = null;
  if (!A.lowQ) { rev = gain(0.5); sh.connect(rev); rev.connect(A.nodes.rev); nodes.push(rev); }

  // 1. Subgrave descendente durante 3,2 s (96 → 22 Hz)
  const sub = ctx.createOscillator(), subG = gain(0);
  sub.type = 'sine'; sub.frequency.setValueAtTime(96, t); sub.frequency.exponentialRampToValueAtTime(22, t + dur - 0.05);
  subG.gain.setValueAtTime(0, t); subG.gain.linearRampToValueAtTime(0.46, t + 0.015);
  subG.gain.setValueAtTime(0.46, t + 0.45); subG.gain.exponentialRampToValueAtTime(0.001, t + dur - 0.04); subG.gain.linearRampToValueAtTime(0, t + dur);
  sub.connect(subG); subG.connect(sh); sub.start(t); sub.stop(t + dur + 0.05); srcs.push(sub);

  // 2. Gong / campana profunda infernal (parciales inarmónicos sobre Mi1/Mi2, cola de 3,2 s)
  const gongPartials = [[61.7, 0.14], [82.41, 0.16], [116.54, 0.11], [166.2, 0.09], [228.5, 0.06], [341, 0.04], [488, 0.025]];
  for (const [f, p] of gongPartials) {
    const o = ctx.createOscillator(), g = gain(0);
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.92, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(p, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur - 0.04); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(sh); o.start(t); o.stop(t + dur + 0.05); srcs.push(o);
  }
  const gongN = noiseSrc('R', t), gongF = filter('bp', [1400, 240, 1400], 1.3, t), gongNG = gain(0);
  gongNG.gain.setValueAtTime(0, t); gongNG.gain.linearRampToValueAtTime(0.24, t + 0.01);
  gongNG.gain.exponentialRampToValueAtTime(0.001, t + 2.6); gongNG.gain.linearRampToValueAtTime(0, t + dur);
  gongN.connect(gongF); gongF.connect(gongNG); gongNG.connect(sh); gongN.stop(t + dur + 0.05); srcs.push(gongN);

  // 3. Estallidos de hielo cristalino y cola reverberante en cascada
  const iceTimes = [0.08, 0.55, 1.15, 1.85];
  iceTimes.forEach((dt, idx) => {
    const at = t + dt, len = Math.min(1.1, dur - dt - 0.05);
    if (len <= 0.05) return;
    const n = noiseSrc('B', at), f = filter('bp', 3600 + idx * 650, 5, at), ng = gain(0);
    ng.gain.setValueAtTime(0, at); ng.gain.linearRampToValueAtTime(0.18 * (1 - 0.14 * idx), at + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.001, at + Math.min(0.45, len)); ng.gain.linearRampToValueAtTime(0, at + len);
    n.connect(f); f.connect(ng); ng.connect(sh); n.stop(at + len + 0.04); srcs.push(n);
    const p1 = ctx.createOscillator(), pg = gain(0);
    p1.type = 'sine'; p1.frequency.setValueAtTime(2400 + idx * 780, at); p1.frequency.exponentialRampToValueAtTime(1600 + idx * 420, at + len);
    pg.gain.setValueAtTime(0, at); pg.gain.linearRampToValueAtTime(0.055 * (1 - 0.12 * idx), at + 0.003);
    pg.gain.exponentialRampToValueAtTime(0.0008, at + len); pg.gain.linearRampToValueAtTime(0, at + len + 0.02);
    p1.connect(pg); pg.connect(sh); p1.start(at); p1.stop(at + len + 0.04); srcs.push(p1);
  });

  sub.onended = () => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* */ } } };
  M.boss = { phase: 'death', t0: t, endAt: t + dur, srcs, nodes };
}

function bossVictory() {
  const ctx = A.ctx, t = now();
  extKillNow(); cancelSwitch(); freezeReset();
  bossStop(M.boss && M.boss.phase === 'death' ? 350 : 250);
  stopNoc(250);
  if (M.metal) {
    const m = M.metal; M.metal = null;
    m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.linearRampToValueAtTime(0, t + 0.35);
    stopChain(m, t + 0.38);
  }
  killBeds(['choir', 'siren', 'slaughter', 'tank', 'room', 'lowring', 'fallback'], 350);
  resetDucks(t);
  const mg = A.nodes.mus.gain; mg.cancelScheduledValues(t); mg.setTargetAtTime(1.0, t, 0.18);
  const am = A.nodes.ambiente.gain; am.cancelScheduledValues(t); am.setTargetAtTime(0.7, t, 0.18);

  const srcs = [], nodes = [];
  const out = gain(0, A.nodes.mus);
  nodes.push(out);

  // Coro luminoso en Mi mayor abierto (E major add9: resolución celestial del Mi frigio/menor del Infierno)
  const chSum = gain(0.14), chLp = filter('lp', 2800, 0.7, t);
  const f1 = filter('bp', 480, 2.6, t), f2 = filter('bp', 1250, 3.6, t), f3 = filter('bp', 2600, 4.5, t);
  const f3g = gain(0.32), chMix = gain(1), chSh = ctx.createWaveShaper(), chBreath = gain(0.88), chOut = gain(0.36);
  chSh.curve = A.curves.suave;
  const vib = ctx.createOscillator(), vibG = gain(7);
  vib.type = 'sine'; vib.frequency.value = 4.9; vib.connect(vibG); vib.start(t); srcs.push(vib);
  const breath = ctx.createOscillator(), breathG = gain(0.1);
  breath.type = 'sine'; breath.frequency.value = 0.14; breath.connect(breathG); breathG.connect(chBreath.gain); breath.start(t); srcs.push(breath);

  const voices = [
    ['triangle', 82.41, 0], ['triangle', 123.47, -4], ['sawtooth', 164.81, 4],
    ['sawtooth', 207.65, -5], ['sawtooth', 246.94, 5],
    ['sawtooth', 329.63, -4], ['triangle', 369.99, 3], ['sawtooth', 415.30, 5],
  ];
  for (const [ty, f, det] of voices) {
    const o = ctx.createOscillator(); o.type = ty; o.frequency.value = f; o.detune.value = det;
    vibG.connect(o.detune); o.connect(chSum); o.start(t); srcs.push(o);
  }
  chSum.connect(chLp); chLp.connect(f1); chLp.connect(f2); chLp.connect(f3);
  f1.connect(chMix); f2.connect(chMix); f3.connect(f3g); f3g.connect(chMix);
  chMix.connect(chSh); chSh.connect(chBreath); chBreath.connect(chOut); chOut.connect(out);

  // Calma estelar: armónicos cristalinos respirando con LFOs lentos + brisa nocturna suave
  const stars = [[659.25, 0.19, 0.022], [987.77, 0.27, 0.018], [1661.22, 0.37, 0.014], [1975.53, 0.43, 0.011]];
  for (const [f, hz, base] of stars) {
    const o = ctx.createOscillator(), g = gain(base), l = ctx.createOscillator(), lg = gain(base * 0.7);
    o.type = 'sine'; o.frequency.value = f; l.type = 'sine'; l.frequency.value = hz;
    l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(out);
    o.start(t); l.start(t); srcs.push(o, l);
  }
  const air = noiseSrc('R', t), airLp = filter('lp', 480, 0.7, t), airHp = filter('hp', 140, 0.7, t), airG = gain(0.022);
  air.connect(airLp); airLp.connect(airHp); airHp.connect(airG); airG.connect(out); srcs.push(air);

  if (!A.lowQ) { const rev = gain(0.55); out.connect(rev); rev.connect(A.nodes.rev); nodes.push(rev); }
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.85, t + 1.3);
  M.boss = { phase: 'victory', t0: t, srcs, nodes };
}

export function boss(phase) {
  if (phase === false || phase == null || phase === 0) {
    bossStop(240);
    if (A.ctx && M.mode === 'red' && M.metal && !M.ext && !M.frz) applyMix(0.4);
    return;
  }
  if (!A.ctx || !A.on) return;
  if (phase === 'death') {
    if (M.boss && M.boss.phase === 'death') return;
    bossDeath();
    return;
  }
  if (phase === 'victory') {
    if (M.boss && M.boss.phase === 'victory') return;
    bossVictory();
    return;
  }
  const p = phase === 1 || phase === 2 || phase === 3 ? phase : 1;
  if (M.beds.fallback) killBed('fallback', 80);
  if (M.boss && typeof M.boss.phase === 'number') {
    if (M.boss.phase === p) return;
    bossBattleUpdate(M.boss, p, false);
  } else {
    bossStop(120);
    M.boss = bossBattleCreate(p);
  }
  if (M.inRun) escUpdate(0);
  if (M.mode === 'red' && M.metal && !M.ext && !M.frz) applyMix(0.35);
  policy();
}

// ── API por estado ──
let curLevel = -1, pendingNoc = false;
function stopAll(rampMs = 1) {
  if (!A.ctx) return;
  cancelSwitch(); extKillNow(); freezeReset(); bossStop(rampMs);
  killAll(rampMs); killBeds(ALL_BEDS(), rampMs);
  if (M.metal) { const m = M.metal; M.metal = null; const t = now(); m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.linearRampToValueAtTime(0, t + rampMs / 1000); stopChain(m, t + rampMs / 1000 + 0.01); }
  stopNoc(rampMs); M.fallbackOn = false; M.nocWait = 0; M.slamHold = 0; resetKills();
}
A.hooks.stopAll = () => { stopAll(1); M.mode = 'off'; };
A.hooks.tank = () => {
  if (!A.ctx) return;
  const b = M.beds.tank || (M.beds.tank = diesel()), g = b.out.gain, t = now();
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.2, t + 1.2); g.setTargetAtTime(0.05, t + 1.2, 0.15); b.level = 0.05;
};
A.hooks.sniperLock = () => { if (M.mode !== 'red') return; duckTo(-9, 0.015, 0.6, 0.13); lpSweep(1200, 0.04, 0.56, 0.4); };   // fija 0,35 s + 0,15: tope de seguridad si el disparo no llega
A.hooks.sniperShot = () => {
  if (M.mode !== 'red') return;
  const t = now(); duckRelease(t + 0.15, 0.13);
  const m = M.metal; if (m) { const p = m.lp.frequency; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.setValueAtTime(1200, t + 0.15); p.exponentialRampToValueAtTime(M.lpRest, t + 0.55); }
};
// Portada: la prensa y el coro (4.12). Si el nocturno suena, −14 dB desde la bajada hasta el final del coro;
// si aún no suena, no arranca hasta que el coro termina y entra con fundido de 2 s.
A.hooks.slam = (T, len) => {
  M.slamHold = T + len;
  if (M.noc && M.mode === 'title') {
    const g = A.nodes.musDuck.gain, t0 = Math.max(now(), T - 0.2);
    g.cancelScheduledValues(t0); g.setTargetAtTime(db(-14), t0, 0.03); g.setTargetAtTime(1, T + len - 0.6, 0.6);
  }
};
// Ganchos que usan las recetas de sfx.js (sin importar este módulo).
A.hooks.extasis = on => (on ? extStart() : extEnd());
A.hooks.ecstasy = A.hooks.extasis;
A.hooks.extKill = (n, x) => extKill(n, x);
A.hooks.bestial = (kind, phase) => music.bestial(kind, phase);
A.hooks.room = (id, phase, info) => (phase === 'barrido' ? music.roomSweep() : music.setRoom(id, info));
A.hooks.boss = phase => boss(phase);
A.hooks.mixInfo = () => ({ tier: M.playTier, earned: E.tier, u: E.u, mode: M.mode, ext: !!M.ext, room: M.room, circle: M.circle, boss: M.boss ? M.boss.phase : null });
A.diagExtra = () => { const m = memory(); return `música ${M.mode} C${M.circle}(${M.room}) T${M.playTier}/${E.tier}(${TIERS[M.playTier]?.name || ''}) u${E.u.toFixed(2)} pts ${E.pts.toFixed(0)}${M.ext ? ' NEGRO' : ''}${M.boss ? ' BOSS:' + M.boss.phase : ''} · descodificado ${m.decodedMB} MB [${Object.keys(m.byTrack).join(' ')}]`; };

export const music = {
  preload,
  boss,
  title() {
    M.mode = 'title'; A.hush = false; M.inRun = false; M.room = 'calle'; M.circle = 0;
    if (!A.ctx) return;
    bossStop(240);
    killBeds(ALL_BEDS().filter(n => n !== 'traffic' && n !== 'real'), 30);
    killBed('traffic', 600); killBed('real', 600);
    const t = now(), mg = A.nodes.mus.gain; mg.cancelScheduledValues(t); mg.setValueAtTime(mg.value, t); mg.linearRampToValueAtTime(1, t + 0.6);
    if (M.noc) clean();
    policy();
  },
  walk() {
    M.mode = 'walk'; M.stress = 0; M.hb = 0; M.walkEv = {}; pendingNoc = false; A.hush = false; M.inRun = false; M.room = 'calle'; M.circle = 0; escReset(); M.playTier = 0;
    retryFailed();
    if (!A.ctx) return;
    bossStop(120);
    const t = now(); resetDucks(t);
    const mg = A.nodes.mus.gain; mg.cancelScheduledValues(t); mg.setValueAtTime(1, t);
    if (M.noc && M.nocPos <= 50) clean();
    else if (tracks.noc.buf) startNoc(0, M.noc ? 250 : 30, 1, M.noc ? 250 : 5);   // fundido cruzado de 250 ms
    else { stopNoc(5); pendingNoc = true; }
    M.nextCar = 3;  // un pulso después de la entrada del tráfico
    policy();
  },
  walkUpdate(seconds, s) {
    M.stress = s; if (!A.ctx || M.mode !== 'walk') return;
    const t = walkBeat(seconds);
    if (pendingNoc && tracks.noc.buf) { if (t < 6) { pendingNoc = false; startNoc(seconds, 400, 1); degrade(s, true); } else pendingNoc = false; }
    if (t >= 2) { const b = bed('traffic', traffic, t >= 10 ? 0.16 : Math.min(0.08, 0.08 * (t - 2) / 1.5), t >= 10 ? 0.1 : 0.05); if (b && Math.abs((b.lpf || 0) - s) > 0.01) { b.lpf = s; b.fs[0].frequency.setTargetAtTime(450 + 950 * s * s, now(), 0.05); } }
    if (t >= 10) bed('traffic2', () => noiseBed('R', [['bp', 900, 0.8]], 'ambiente'), 0.06);
    if (t >= M.nextCar) {
      M.nextCar = t + (t >= 10 ? 1.5 + Math.random() : 3 + 2 * Math.random()); const dir = Math.random() < 0.5 ? 1 : -1;
      voice({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [{ src: 'B', filt: [['bp', { pts: [[0, 500], [800, 1200], [1600, 500]] }, 1]], p: 0.05, a: 600, s: 400, d: 600 }] }, { pan: -0.6 * dir, panRamp: [-0.6 * dir, 0.6 * dir, 1600] });
    }
    const ev = [[4, () => { for (const at of [0, 150]) voice({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [{ src: 'sine', f: 880, p: 0.12, a: 1, d: 300, at, rev: 0.3 }, { src: 'sine', f: 2217, p: 0.03, a: 1, d: 120, at, rev: 0.3 }] }); }],
      [6.3, () => snd('radio', { x: 36, y: 330, k: 0.6 })],
      [8, () => voice({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [{ src: 'sawtooth', srcs: [220, 277].map(f => ({ pts: [[0, f], [298, f], [418, f * 0.97]] })), filt: [['lp', 1800]], p: 0.12, a: 8, s: 380, d: 30 }] })]];
    for (const [sec, fn] of ev) if (t >= sec && !M.walkEv[sec] && t < sec + 0.5) { M.walkEv[sec] = 1; fn(); }
    degrade(s);
  },
  // 8,12 s del paseo: todo a 0 en 5 ms; 280 ms de silencio absoluto (tampoco pasos).
  walkCut() { this.cutAll(); A.hush = true; },
  skip() { this.cutAll(); },
  retry() { this.cutAll(); retryFailed(); escReset(); M.playTier = 0; M.room = 'calle'; M.circle = 0; },
  cutAll() {
    if (!A.ctx) return;
    cancelSwitch(); extKillNow(); freezeReset(); bossStop(5);
    if (M.noc) { M.nocCut = M.nocPos; stopNoc(5); }
    killBeds(ALL_BEDS(), 5);
    killAll(5);
    if (M.metal) { const m = M.metal; M.metal = null; const t = now(); m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.linearRampToValueAtTime(0, t + 0.005); stopChain(m, t + 0.015); }
    M.fallbackOn = false; pendingNoc = false;
    M.mode = 'silence';
  },
  // 3.3 Ruptura: todo de una vez sobre el reloj de audio. El metal entra en el escalón ya ganado (3.4).
  snap(level) {
    M.walkEv = {}; A.hush = false; M.inRun = true;
    if (!A.ctx) { M.mode = 'red'; return; }
    this.cutAll(); M.mode = 'snap'; resetKills();
    escUpdate(0);
    const tR = now() + 0.005, cg = gain(1, A.nodes.cuerpo);
    for (const t of [0.18, 0.27]) { cg.gain.setValueAtTime(1, tR + t); cg.gain.linearRampToValueAtTime(0, tR + t + 0.002); cg.gain.setValueAtTime(0, tR + t + 0.022); cg.gain.linearRampToValueAtTime(1, tR + t + 0.024); }
    cg.gain.setValueAtTime(1, tR + 0.47); cg.gain.linearRampToValueAtTime(0, tR + 0.473);
    const lay = [{ src: 'B', p: 0.9, a: 0, d: 3 }, { src: 'sine', f: [160, 28, 420], p: 0.9, a: 2, s: 438, d: 30 },
      { src: 'B', filt: [['bp', [200, 7000, 470], [1.5, 6, 470]]], p: 0, lin: [0.05, 0.5, 'exp'], s: 470, cut: 3 },
      { src: 'sawtooth', srcs: [1, 1.012, 0.988, 2.01, 0.5].map(k => 311.13 * k), glide: [700, 470], shape: 'rota', filt: [], par: [['lp', 3500, 0.7]], p: 0, lin: [0.03, 0.22, 'exp'], s: 470, cut: 3 }];
    const v = voice({ cat: 'golpe', bed: true, layers: lay }, { at: tR, dest: cg });
    if (v) v.extra.push(cg);
    resetDucks(tR);
    M.lpRest = restLP();
    let tier = -1; for (let i = E.tier; i >= 0; i--) if (tracks[TIERS[i].track].buf) { tier = i; break; }
    const mg = A.nodes.mus.gain; mg.cancelScheduledValues(tR); mg.setValueAtTime(0, tR); mg.setValueAtTime(mixFor(Math.max(0, tier), tier >= 0 && E.tier > tier ? 1 : E.u, false).g, tR + 0.47);
    if (tier >= 0) { const T = TIERS[tier]; M.metal = metalChain(T.track, tR + 0.48, tier); M.metalKey = T.track; M.playTier = tier; M.P = T.beat; M.fallbackOn = false; }
    else { M.fallbackOn = true; M.fallbackUntil = Infinity; M.metalKey = 'm160'; M.playTier = 0; M.P = TIERS[0].beat; const b = M.beds.fallback = fallbackDrone(tR + 0.48); b.level = 0.12; b.out.gain.setValueAtTime(0.12, tR + 0.48); }
    M.tM = tR + 0.48; M.hb = tR + 0.47; curLevel = level;
    voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'sine', f: [70, 35, 500], p: 0.8, a: 1, d: 500 }, { src: 'B', filt: [['hp', 5000]], p: 0.3, a: 1, d: 900 }] }, { at: tR + 0.48 });
    M.redAt = tR + 0.48; M.mode = 'red';
    policy();
  },
  frenzy(on) {
    if (!A.ctx || M.mode !== 'red') return;
    if (on) { applyMix(0.08); return; }
    applyMix(0.4);
    lpSweep(500, 0.12, 0, 0.9);
    const g = A.nodes.pump.gain, t = now(); g.cancelScheduledValues(t); g.setTargetAtTime(1, t, 0.02);
  },
  hurt(kind) {
    if (!A.ctx) return;
    duckTo(-4, 0.005, 0.04, 0.115);
    if (!M.metal || M.mode !== 'red') return;
    if (kind === 'bullet') lpSweep(1200, 0.01, 0, 0.25); else if (kind === 'sniper') lpSweep(900, 0.01, 0, 0.6); else lpSweep(700, 0.01, 0, 0.35);
  },
  lowLife() {
    if (!A.ctx) return;
    const r = restLP(); if (r === M.lpRest) return;
    M.lpRest = r; if (M.metal && M.mode === 'red') M.metal.lp.frequency.setTargetAtTime(r, now(), 0.1);
  },
  duck(kind, n) {
    if (!A.ctx || M.mode !== 'red') return;
    const t = now(); M.kd = (M.kd || []).filter(x => t - x < 0.2); for (let i = 0; i < n; i++) M.kd.push(t);
    if (M.kd.length > 1) duckTo(-6, 0.004, 0.06, 0.075); else if (kind === 'rip') duckTo(-4, 0.004, 0.06, 0.075); else duckTo(-2.5, 0.004, 0.05, 0.055);
    // Bolsillo de 2,4 kHz en el metal: −8 dB con la misma bajada y una vuelta más lenta (130 ms), donde viven hueso y chorro.
    for (const m of [M.metal, M.next && M.next.chain]) if (m) { const g = m.pk.gain; g.cancelScheduledValues(t); g.setTargetAtTime(-8, t, 0.004); g.setTargetAtTime(0, t + 0.09, 0.13); }
  },
  // Escalada: salas/círculos, poderes y ataques bestiales suman puntos (3.4); el círculo fija suelo mínimo y atmósfera (4.15).
  room(id, info) {
    if (!id) return;
    const canon = resolveRoom(id);
    const ci = info && Number.isFinite(info.circle) ? Math.max(0, Math.min(9, info.circle | 0)) : (CIRCLE_INDEX[canon] ?? 0);
    const first = !E.rooms.has(canon);
    if (canon !== M.room) { E.rooms.add(canon); if (M.inRun) E.bonus += first ? ESC.room : ESC.revisit; }
    M.room = canon; M.circle = ci; M.roomNext = {};
    if (M.inRun) {
      escUpdate(0);
      if (A.ctx && M.mode === 'red' && M.metal && !M.ext && !M.frz) applyMix(0.35);
    }
    if (A.ctx && ['red', 'flight', 'lucid'].includes(M.mode)) roomUpdate();
  },
  setRoom(id, info) { this.room(id, info); },
  roomCard(on) {
    if (!A.ctx || !M.metal || M.mode !== 'red') return;
    const p = M.metal.lp.frequency, t = now();
    p.cancelScheduledValues(t); p.setValueAtTime(p.value, t);
    if (on) p.exponentialRampToValueAtTime(900, t + 0.18);
    else p.exponentialRampToValueAtTime(M.lpRest, t + 0.28);
  },
  roomSweep() {
    if (!A.ctx || !M.metal || M.mode !== 'red') return;
    lpSweep(900, 0.25, 0.3, 0.4);   // la música pasa por debajo de la página mientras se barre
  },
  power(tier = 1) {
    if (M.inRun) { E.powers = Math.max(E.powers, tier); E.bonus += ESC.power; }
    if (A.ctx && M.mode === 'red' && M.metal && !M.ext) applyMix(0.25);
  },
  bestial(kind, phase = 'start') {
    if (phase === 'start') { E.bestial++; E.bonus += ESC.bestial; M.bestialHold = now() + 3; }
    if (!A.ctx) return;
    if ((kind === 'hostia' || kind === 'bomba') && phase === 'start') freezeStart(kind);
    if (kind === 'matanza' && phase === 'start') {
      const t = now(), fr = A.nodes.frz.frequency, pre = A.nodes.pre.gain;
      M.frz = { kind, t0: t, nodes: [] };
      fr.cancelScheduledValues(t); fr.setValueAtTime(fr.value, t); fr.exponentialRampToValueAtTime(1100, t + 0.16);
      pre.cancelScheduledValues(t); pre.setValueAtTime(pre.value, t); pre.linearRampToValueAtTime(0.55, t + 0.16);
    }
    if ((kind === 'hostia' && phase === 'hit') || (kind === 'bomba' && phase === 'blast') || (kind === 'matanza' && phase === 'land')) { freezeEnd(); M.bestialHold = now() + 1.2; }
    if (phase === 'end') { if (M.frz) freezeEnd(); M.bestialHold = now() + 0.3; }
  },
  ecstasy(on) { if (on) extStart(); else extEnd(); },
  extasis(on) { this.ecstasy(on); },
  // 3.8 Lucidez y huida
  lucid() {
    if (!A.ctx) return;
    const Z = now();
    cancelSwitch(); freezeReset(); bossStop(80);
    const X = extKillNow();
    killBeds(['choir', 'slaughter', 'siren', 'lowring', 'fallback'], 30);
    killAll(30, v => v.cat === 'armas' || v.prio === 6 || v.tag === 'delirio' || v.beat || v.fill);
    const g = A.nodes.pump.gain; g.cancelScheduledValues(Z); g.setTargetAtTime(1, Z, 0.01);
    const mg = A.nodes.mus.gain; mg.cancelScheduledValues(Z); mg.setValueAtTime(mg.value, Z); mg.linearRampToValueAtTime(0, Z + 0.56);
    if (X) { tapeStop({ s: X.s, lp: X.lp, rate: 0.5 }, Z, 0.14, Z + 0.56, 1400); const o = X.out; setTimeout(() => { try { o.disconnect(); } catch (e) { /* */ } }, 900); if (M.metal) stopChain(M.metal, Z + 0.57); M.metal = null; }
    else if (M.metal) { tapeStop(M.metal, Z, 0.14, Z + 0.56, M.metal.lp.frequency.value); M.metal = null; }
    M.mode = 'lucid'; M.fallbackOn = false;
    resetDucks(Z);
    voice({ cat: 'armas', bed: true, bus: 'ambiente', layers: [{ src: 'sine', f: 4100, p: 0.03, a: 1, tc: 800, d: 4800 }] });
  },
  flight(h) {
    if (!A.ctx || M.mode === 'flight-cut' || M.mode === 'fall') return;
    const s = 0.44 + 0.54 * Math.min(1, h / 10);
    M.stress = s;
    if (M.mode !== 'flight') {
      M.mode = 'flight'; M.hb = 0;
      const t = now(), mg = A.nodes.mus.gain; mg.cancelScheduledValues(t); mg.setValueAtTime(0.8, t);
      if (startNoc(nocPosOk(M.nocCut), 30, 1)) degrade(s, true);
    }
    degrade(s);
    const cops = world.ents.some(e => e.alive && e.kind === 'cop');
    bed('real', () => realSiren(1800), cops ? 0.06 : 0, 0.2);
  },
  flightCut() { this.cutAll(); M.mode = 'flight-cut'; A.hush = true; },
  // 3.5 Caída. blue: muerte en la huida (se para el nocturno en lugar del metal).
  fall(blue) {
    if (!A.ctx) return;
    const C = now();
    cancelSwitch(); freezeReset(); bossStop(60);
    const X = extKillNow();
    killAll(30, v => v.start < C - 0.02 || v.beat || v.fill);
    killBeds(ALL_BEDS(), 30);
    const pg = A.nodes.pump.gain; pg.cancelScheduledValues(C); pg.setTargetAtTime(1, C, 0.005);
    const dg = A.nodes.musDuck.gain; dg.cancelScheduledValues(C); dg.setTargetAtTime(1, C, 0.02); D.until = 0;
    const mg = A.nodes.mus.gain, g0 = mg.value; mg.cancelScheduledValues(C); mg.setValueAtTime(g0, C); mg.linearRampToValueAtTime(g0 * 0.5, C + 0.01); mg.setValueAtTime(g0 * 0.5, C + 0.12); mg.linearRampToValueAtTime(0, C + 0.76);
    let node = blue && M.noc ? M.noc : M.metal;
    if (node === M.noc && M.noc) { M.nocCut = M.nocPos; M.noc = null; node.swayG.gain.setTargetAtTime(0, C, 0.05); node.flutG.gain.setTargetAtTime(0, C, 0.05); }
    if (X) { if (M.metal) stopChain(M.metal, C + 0.02); node = { s: X.s, lp: X.lp, rate: 0.5 }; const o = X.out; setTimeout(() => { try { o.disconnect(); } catch (e) { /* */ } }, 1200); }
    if (node) {
      const p = node.lp.frequency; p.cancelScheduledValues(C); p.setValueAtTime(p.value, C); p.exponentialRampToValueAtTime(800, C + 0.01);
      tapeStop(node, C + 0.12, 0.16, C + 0.76, 800);
    }
    M.metal = null; M.mode = 'fall'; M.fallbackOn = false; M.inRun = false;
    M.freeAt = C + 1.0;   // tras la parada de cinta: soltar todo menos el nocturno y el primer escalón
    voice(recipes.caida_cuerpo(), { at: C + 0.12 });
    [[0.12, 1, 1], [0.38, 0.85, 0.7], [0.72, 0.7, 0.4]].forEach(([d, f, g], i) => beat(C + d, 0.3 * g, f, i === 2));
    voice({ cat: 'gore', bed: true, bus: 'gore', layers: [{ src: 'M', filt: [['lp', 300]], p: 0.14, a: 150, s: 350, d: 160 }, ...[200, 330, 480, 600].map(at => ({ src: 'sine', f: [200, 340, 40], p: 0.07, a: 2, d: 40, at }))] }, { at: C + 0.12 });
  },
  // 3.6 Revelación
  reveal() {
    if (!A.ctx) return;
    M.mode = 'reveal';
    voice({ cat: 'armas', bed: true, bus: 'ambiente', layers: [{ src: 'sine', f: 4100, p: 0.03, a: 1, tc: 800, d: 4800 }] });
    const V = now(), n = 3 + Math.floor(Math.random() * 3), T = [];
    for (let tries = 0; T.length < n && tries < 200; tries++) { const x = 0.6 + Math.random() * 1.8; if (T.every(y => Math.abs(y - x) >= 0.25)) T.push(x); }
    for (const x of T) voice({ cat: 'gore', bed: true, bus: 'gore', layers: [{ src: 'sine', f: [900, 400, 30], p: 0.05, a: 1, d: 30, rev: 0.3 }] }, { at: V + x });
  },
  revealText() {
    if (!A.ctx) return;
    const t = now(), mg = A.nodes.mus.gain; mg.cancelScheduledValues(t); mg.setValueAtTime(0.5, t); resetDucks(t);
    if (startNoc(nocPosOk(M.nocCut), 30, 1)) clean();
    const tb = M.beds.traffic || (M.beds.traffic = traffic()); tb.fs[0].frequency.setValueAtTime(450, t);
    tb.out.gain.cancelScheduledValues(t); tb.out.gain.setValueAtTime(0, t); tb.out.gain.linearRampToValueAtTime(0.04, t + 1.2); tb.level = 0.04;
    if (world.heatAny) { const rs = M.beds.real || (M.beds.real = realSiren(700)); rs.out.gain.cancelScheduledValues(t); rs.out.gain.setValueAtTime(0, t); rs.out.gain.linearRampToValueAtTime(0.02, t + 1.2); rs.level = 0.02; }
    M.mode = 'after';
  },
  result() { snd('ui_pliego'); M.mode = 'after'; },
  // Pausa / visibilidad (§2.3): maestro a 0 (constante 8 ms) y suspender 40 ms después en el reloj de audio.
  // Si iOS ya interrumpió el contexto (llamada), queda marcado en pausa igual: al volver no sonará hasta «Continuar».
  pause() {
    if (!A.ctx || A.going) return;
    setPaused(true); tagPause();
    const t = now(), g = A.nodes.master.gain;
    if (A.ctx.state !== 'running') { g.cancelScheduledValues(t); g.setValueAtTime(0, t); M.paused = true; return; }
    const d = A.pausaAt != null && t - A.pausaAt < 0.05 ? 0.03 : 0; // deja sonar ui_pausa
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(0, t + d, 0.008);
    M.paused = true; suspendAfter(d + 0.04);
  },
  resume() {
    if (!A.ctx || !A.on) return;
    M.paused = false; resumeAudio('continuar');
    const t = now(), g = A.nodes.master.gain; g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(MASTER, t + 0.06);
  },
  // Volver al inicio desde pausa: parar todo sin rampa (contexto suspendido), reanudar y portada.
  quit() {
    if (!A.ctx || !A.on || A.going) return;
    stopAll(1); M.mode = 'off'; M.paused = false; M.inRun = false;
    resumeAudio('inicio');
    const t = now(); resetDucks(t);
    const g = A.nodes.master.gain; g.cancelScheduledValues(t); g.setValueAtTime(MASTER, t);
  },
  // Cada cuadro.
  update(dt = 1 / 60) {
    if (!A.ctx || !A.on || (A.ctx.state !== 'running' && !A.ctx.startRendering)) return;
    const t = now();
    if (M.noc) {
      M.nocPos += Math.max(0, t - M.nocT) * (M.noc.rate || 1); M.nocT = t;
      if (tracks.noc.buf && M.nocPos >= tracks.noc.buf.duration) { M.nocGain = M.noc.out.gain.value; stopNoc(5); M.nocWait = t + 2; }
    } else if (M.nocWait && t >= M.nocWait && ['title', 'after', 'flight'].includes(M.mode)) {
      M.nocWait = 0; M.nocPos = 0;
      if (startNoc(0, 30, M.mode === 'flight' ? 1 : M.nocGain || 1) && M.mode === 'flight') degrade(M.stress, true);
    }
    if (M.mode === 'title' && !M.noc && !M.nocWait && tracks.noc.buf && t >= M.slamHold) startNoc(0, M.slamHold ? 2000 : 30, 1);
    if (M.freeAt && t >= M.freeAt) { M.freeAt = 0; policy(); }
    if (M.inRun) escUpdate(dt);
    if (M.next && t >= M.next.tC - 0.002) completeSwitch();
    if (M.ext && M.ext.tE && t >= M.ext.tE + 0.4) M.ext = null;
    if (M.ext && !M.ext.tE && t - M.ext.t0 >= EXT_SEC + 0.05) extEnd();  // seguro: modo negro dura exactamente 4 s
    if (M.ext && !M.ext.tE) { const X = M.ext; X.e *= Math.exp(-dt / 0.35); X.roar.gain.setTargetAtTime(0.05 + 0.18 * X.e, t, 0.05); }
    if (M.frz && t - M.frz.t0 > 3.2) freezeEnd();                        // seguro: el tiempo no se queda parado (matanza puede durar ~2,8 s)
    if (M.boss && M.boss.phase === 'death' && t >= M.boss.endAt + 0.15) M.boss = null;
    scheduleBeats();
    otherSteps();
    roomUpdate();
    if (M.mode !== 'red') return;
    if (M.boss && (M.boss.phase === 'death' || M.boss.phase === 'victory')) return;
    presences(dt);
    // Subida de busca: agachado de −3 dB (el escalón lo decide escUpdate: la busca pone suelo).
    if (world.level !== curLevel) { curLevel = world.level; M.levelAt = t; duckTo(-3, 0.02, 0.6, 0.15); }
    maybeSwitch(t);
    // Crecimiento dentro del escalón: rampas lentas cuando u avanza.
    if (M.metal && !M.next && !M.ext && !M.frz && Math.abs(uPlay() - M.metal.uApplied) > 0.04) applyMix(1.5);
    // Respaldo → primer escalón cuando esté listo: siguiente múltiplo de 1,5 s desde R+480; el respaldo se funde en 50 ms.
    if (M.fallbackOn && M.fallbackUntil === Infinity && tracks.m160.buf) {
      const k = Math.ceil((t + 0.05 - M.tM) / 1.5), tC = M.tM + k * 1.5;
      M.metal = metalChain('m160', tC, 0); M.metalKey = 'm160'; M.playTier = 0; M.fallbackUntil = tC;
      const b = M.beds.fallback; if (b) { b.out.gain.setValueAtTime(b.level, tC); b.out.gain.linearRampToValueAtTime(0, tC + 0.05); b.stop(tC + 0.07); delete M.beds.fallback; }
    }
    if (M.fallbackOn && t > M.fallbackUntil) M.fallbackOn = false;
    // Lechos de la partida.
    const cops = world.ents.filter(e => e.alive && e.kind === 'cop').length;
    bed('choir', hostChoir, Math.min(0.08, 0.012 * cops), 0.17);
    if (M.beds.siren && curLevel >= 5 && !M.beds.siren.air) killBed('siren', 300);
    bed('siren', () => Object.assign(curLevel >= 5 ? airRaid() : barkBed(), { air: curLevel >= 5 }), curLevel >= 4 && t - (M.levelAt || 0) > 2.5 ? 0.03 : 0, 0.1);
    const n = recentKills();
    bed('slaughter', slaughterBed, M.ext ? 0 : n >= 6 ? (n >= 14 ? 0.28 : 0.22) : 0, n >= 6 ? 0.02 : 0.08);
    if (world.tank && !M.beds.tank) bed('tank', diesel, 0.05, 0.3);
    bed('lowring', () => sines([5800], 'ambiente'), world.player && world.player.lowLife ? 0.02 : 0, 0.1);
  },
  escalation: () => ({ ...E, rooms: [...E.rooms], playTier: M.playTier, circle: M.circle, boss: M.boss ? M.boss.phase : null }),
  memory, TIERS, ESC, CIRCLES, ROOM_ALIAS,
  state: M, tracks,
  reset() { bossStop(10); escReset(); M.playTier = 0; M.inRun = false; M.room = 'calle'; M.circle = 0; M.next = null; M.ext = null; M.frz = null; },
};
