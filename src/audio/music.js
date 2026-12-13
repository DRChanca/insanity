// Música por estado (AUDIO §3) y lechos persistentes (tráfico, latido, sirenas, coro, matanza, pitido).
// Todo lo que tiene que caer a compás se programa en el reloj de audio; setTimeout sólo para trabajo sin sonido.
import { A, now, onContext, gain, filter, setQ, voice, killAll, fade, MASTER, suspendAfter, pan as panOf } from './engine.js';
import { world } from '../world.js';
import { snd, presences, recentKills, resetKills, recipes } from './sfx.js';

const FILES = { noc: 'assets/audio/chopin_nocturno_op9_n2.m4a', m160: 'assets/audio/metal_160.m4a', m200: 'assets/audio/metal_200.m4a' };
const LOOP = { m160: 96, m200: 108 }, BEAT = { m160: 0.375, m200: 0.3 };
const tracks = { noc: {}, m160: {}, m200: {} }; // {bytes, buf, failed, retried, loopStart, decoding, fetching}
const c = x => Math.max(0, Math.min(1, x));
const db = x => 10 ** (x / 20);

// ── Carga (§2.5): bytes al arrancar si el sonido está encendido, descodificación al crear el contexto ──
export async function preload() {
  if (!A.on) return;
  for (const k of ['noc', 'm160', 'm200']) {
    const T = tracks[k];
    if (T.bytes || T.buf || T.fetching || T.failed) continue;
    T.fetching = true;
    try { const r = await fetch(FILES[k]); if (!r.ok) throw new Error(r.status); T.bytes = await r.arrayBuffer(); }
    catch (e) { T.failed = true; }
    T.fetching = false;
    if (A.ctx) decodeQueue();
  }
}
function decode(k) {
  const T = tracks[k];
  if (T.buf || T.decoding || !T.bytes || !A.ctx) return Promise.resolve(T.buf);
  T.decoding = true;
  return new Promise(res => { try { A.ctx.decodeAudioData(T.bytes.slice(0), b => res(b), () => res(null)); } catch (e) { res(null); } }).then(b => {
    T.decoding = false;
    if (!b) { T.failed = true; return null; }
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
    T.buf = b; T.bytes = null; // los bytes ya no hacen falta
    return b;
  });
}
async function decodeQueue() { await decode('noc'); await decode('m160'); if (world.level >= 2) await decode('m200'); }
onContext(() => { decodeQueue(); });
// Un fallo se reintenta una sola vez en el siguiente «Empezar» o «Reintentar».
function retryFailed() {
  let any = false;
  for (const k of Object.keys(tracks)) { const T = tracks[k]; if (T.failed && !T.retried) { T.failed = false; T.retried = true; any = true; } }
  if (any) preload().then(() => { if (A.ctx) decodeQueue(); });
}
export const trackState = () => Object.fromEntries(Object.entries(tracks).map(([k, T]) => [k, { decoded: !!T.buf, failed: !!T.failed, loopStart: T.loopStart, duration: T.buf ? T.buf.duration : 0, channels: T.buf ? T.buf.numberOfChannels : 0 }]));

// ── Estado ──
const M = { noc: null, nocPos: 0, nocCut: 0, nocWait: 0, nocT: 0, metal: null, metalKey: null, tM: 0, mode: 'off', stress: 0, beds: {}, hb: 0,
  fallbackOn: false, fallbackUntil: Infinity, walkEv: {}, beats: [], steps: new Map(), lpRest: 20000, slamHold: 0 };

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
  if (M.mode === 'walk' || M.mode === 'flight') {
    if (M.mode === 'walk' && world.walkT < 6) return;
    const s = M.stress, period = 1 - 0.58 * s, g = 0.25 + 0.45 * c((s - 0.44) / 0.54);
    if (M.hb < t) M.hb = t + 0.02;
    while (M.hb < horizon) { beat(M.hb, g); M.hb += period; }
  } else if (M.mode === 'red') {
    const key = M.metalKey || 'm160', P = BEAT[key], every = world.frenzy ? 1 : 2;
    const k0 = Math.max(0, Math.ceil((Math.max(t, M.hb) - M.tM) / P - 1e-6));
    for (let k = k0; M.tM + k * P < horizon; k++) {
      const bt = M.tM + k * P; if (bt < t - 0.002 || bt <= M.hb + 1e-4) continue;
      if (world.frenzy) pump(bt);
      if (k % every === 0) beat(bt, (world.frenzy ? 0.45 : 0.3) * low, 1, false, P < 0.32 && world.frenzy ? 0.12 : 0.15);
      if (M.fallbackOn && bt < M.fallbackUntil) fallbackBeat(bt);
      M.hb = bt;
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
    if (s.acc >= every) { s.acc %= every; if (i < 2) snd(walk ? 'paso_azul' : 'paso_rojo', { x: e.x, y: e.y, walkT: 0, gain: walk ? (world.walkT >= 10 ? 0.5 : 0.3) : 0.35 }); }
  }
  for (const e of M.steps.keys()) if (!seen.has(e)) M.steps.delete(e);
}

// ── Metal (3.4) ──
const SAT_POST = 0.12, SAT_DRY = 0.5;
// musGanancia por busca (medido: ver AUDIO 5.1), estante bajo dB, estante alto dB, envío de suciedad.
const LEVELS = [[1.20, 0, -3, 0], [1.25, 0, -1.5, 0], [1.30, 1, 0, 0.10], [1.36, 2, 1.5, 0.18], [1.40, 2, 2, 0.22], [1.45, 3, 3, 0.30]];
function metalChain(key, when, level) {
  const ctx = A.ctx, T = tracks[key], s = ctx.createBufferSource(); s.buffer = T.buf; s.loop = true;
  s.loopStart = T.loopStart; s.loopEnd = T.loopStart + LOOP[key];
  const t = now(), ls = filter('ls', 90, 0.7, t), hs = filter('hs', 5000, 0.7, t), lp = filter('lp', M.lpRest, 0.7, t), hp = filter('hp', 20, 0.7, t), pk = filter('pk', 2400, 0.8, t);
  pk.gain.value = 0;   // «bolsillo»: se abre en cada baja para que K1–K4 no queden enmascarados (5.2)
  // Envío de suciedad compensado: el camino saturado sale a la sonoridad del seco (post 0,12) y el seco cede la mitad
  // del envío, así el nivel de busca sube suciedad sin subir 6–9 dB de sonoridad (medido; ver AUDIO 3.4).
  const dry = gain(1), drive = gain(3), sh = ctx.createWaveShaper(), post = gain(SAT_POST), send = gain(0), out = gain(1, A.nodes.mus);
  sh.curve = A.curves.sucia;
  s.connect(ls); ls.connect(hs); hs.connect(pk); pk.connect(lp); lp.connect(hp); hp.connect(dry); hp.connect(drive); drive.connect(sh); sh.connect(post); post.connect(send);
  dry.connect(out); send.connect(out);
  // Valores del nivel desde el primer instante (nada de temporizadores).
  const [, lo, hi, sat] = LEVELS[Math.max(0, Math.min(5, level))];
  ls.gain.value = lo; hs.gain.value = hi; send.gain.value = sat; dry.gain.value = 1 - SAT_DRY * sat;
  s.start(when, T.loopStart);
  s.onended = () => { try { out.disconnect(); } catch (e) { /* */ } };
  return { s, ls, hs, pk, lp, hp, send, dry, out, key };
}
function applyLevel(L, ramp = 0.4) {
  const m = M.metal, t = now(), [g, lo, hi, sat] = LEVELS[Math.max(0, Math.min(5, L))], fr = world.frenzy, tc = ramp / 3;
  A.nodes.mus.gain.setTargetAtTime(g * (fr ? 1.12 : 1), t, tc);
  if (!m) return;
  m.ls.gain.setTargetAtTime(lo, t, tc); m.hs.gain.setTargetAtTime(hi + (fr ? 3 : 0), t, tc); const sd = sat + (fr ? 0.25 : 0); m.send.gain.setTargetAtTime(sd, t, tc); m.dry.gain.setTargetAtTime(1 - SAT_DRY * sd, t, tc);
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
  const r = node.s.playbackRate; r.cancelScheduledValues(t0); r.setValueAtTime(node.rate || 1, t0); r.setTargetAtTime(0.05, t0, tc);
  const p = node.lp.frequency; p.cancelScheduledValues(t0); p.setValueAtTime(lpFrom, t0); p.exponentialRampToValueAtTime(200, endT);
  try { node.s.stop(endT + 0.01); } catch (e) { /* */ }
}

// ── API por estado ──
let curLevel = -1, switching = false, pendingNoc = false;
function stopAll(rampMs = 1) {
  if (!A.ctx) return;
  killAll(rampMs); killBeds(ALL_BEDS(), rampMs);
  if (M.metal) { const m = M.metal; M.metal = null; const t = now(); m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.linearRampToValueAtTime(0, t + rampMs / 1000); try { m.s.stop(t + rampMs / 1000 + 0.01); } catch (e) { /* */ } }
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

export const music = {
  preload,
  title() {
    M.mode = 'title'; A.hush = false;
    if (!A.ctx) return;
    killBeds(ALL_BEDS().filter(n => n !== 'traffic' && n !== 'real'), 30);
    killBed('traffic', 600); killBed('real', 600);
    const t = now(), mg = A.nodes.mus.gain; mg.cancelScheduledValues(t); mg.setValueAtTime(mg.value, t); mg.linearRampToValueAtTime(1, t + 0.6);
    if (M.noc) clean();
  },
  walk() {
    M.mode = 'walk'; M.stress = 0; M.hb = 0; M.walkEv = {}; pendingNoc = false; A.hush = false;
    retryFailed();
    if (!A.ctx) return;
    const t = now(); resetDucks(t);
    const mg = A.nodes.mus.gain; mg.cancelScheduledValues(t); mg.setValueAtTime(1, t);
    if (M.noc && M.nocPos <= 50) clean();
    else if (tracks.noc.buf) startNoc(0, M.noc ? 250 : 30, 1, M.noc ? 250 : 5);   // fundido cruzado de 250 ms
    else { stopNoc(5); pendingNoc = true; }
    M.nextCar = t + 1;  // el primero 1 s después de que empiece el tráfico (segundo 2)
  },
  walkUpdate(t, s) {
    M.stress = s; if (!A.ctx || M.mode !== 'walk') return;
    if (pendingNoc && tracks.noc.buf) { if (t < 6) { pendingNoc = false; startNoc(t, 400, 1); degrade(s, true); } else pendingNoc = false; }
    if (t >= 2) { const b = bed('traffic', traffic, t >= 10 ? 0.16 : Math.min(0.08, 0.08 * (t - 2) / 1.5), t >= 10 ? 0.1 : 0.05); if (b && Math.abs((b.lpf || 0) - s) > 0.01) { b.lpf = s; b.fs[0].frequency.setTargetAtTime(450 + 950 * s * s, now(), 0.05); } }
    if (t >= 10) bed('traffic2', () => noiseBed('R', [['bp', 900, 0.8]], 'ambiente'), 0.06);
    if (t >= 2 && now() >= M.nextCar + (t < 3 ? 1 : 0)) {
      M.nextCar = now() + (t >= 10 ? 1.5 + Math.random() : 3 + 2 * Math.random()); const dir = Math.random() < 0.5 ? 1 : -1;
      voice({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [{ src: 'B', filt: [['bp', { pts: [[0, 500], [800, 1200], [1600, 500]] }, 1]], p: 0.05, a: 600, s: 400, d: 600 }] }, { pan: -0.6 * dir, panRamp: [-0.6 * dir, 0.6 * dir, 1600] });
    }
    const ev = [[4, () => { for (const at of [0, 150]) voice({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [{ src: 'sine', f: 880, p: 0.12, a: 1, d: 300, at, rev: 0.3 }, { src: 'sine', f: 2217, p: 0.03, a: 1, d: 120, at, rev: 0.3 }] }); }],
      [6.3, () => snd('radio', { x: 36, y: 330, k: 0.6 })],
      [8, () => voice({ cat: 'presencia', prio: 11, bus: 'ambiente', layers: [{ src: 'sawtooth', srcs: [220, 277].map(f => ({ pts: [[0, f], [298, f], [418, f * 0.97]] })), filt: [['lp', 1800]], p: 0.12, a: 8, s: 380, d: 30 }] })]];
    for (const [sec, fn] of ev) if (t >= sec && !M.walkEv[sec] && t < sec + 0.5) { M.walkEv[sec] = 1; fn(); }
    degrade(s);
  },
  // 11,6 s del paseo: todo a 0 en 5 ms; 400 ms de silencio absoluto (tampoco pasos).
  walkCut() { this.cutAll(); A.hush = true; },
  skip() { this.cutAll(); },
  retry() { this.cutAll(); retryFailed(); },
  cutAll() {
    if (!A.ctx) return;
    if (M.noc) { M.nocCut = M.nocPos; stopNoc(5); }
    killBeds(ALL_BEDS(), 5);
    killAll(5);
    if (M.metal) { const m = M.metal; M.metal = null; const t = now(); m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.linearRampToValueAtTime(0, t + 0.005); try { m.s.stop(t + 0.015); } catch (e) { /* */ } }
    M.fallbackOn = false; pendingNoc = false;
    M.mode = 'silence';
  },
  // 3.3 Ruptura: todo de una vez sobre el reloj de audio.
  snap(level) {
    M.walkEv = {}; A.hush = false;
    if (!A.ctx) { M.mode = 'red'; return; }
    this.cutAll(); M.mode = 'snap'; resetKills();
    const tR = now() + 0.005, cg = gain(1, A.nodes.cuerpo);
    for (const t of [0.18, 0.27]) { cg.gain.setValueAtTime(1, tR + t); cg.gain.linearRampToValueAtTime(0, tR + t + 0.002); cg.gain.setValueAtTime(0, tR + t + 0.022); cg.gain.linearRampToValueAtTime(1, tR + t + 0.024); }
    cg.gain.setValueAtTime(1, tR + 0.47); cg.gain.linearRampToValueAtTime(0, tR + 0.473);
    const lay = [{ src: 'B', p: 0.9, a: 0, d: 3 }, { src: 'sine', f: [160, 28, 420], p: 0.9, a: 2, s: 438, d: 30 },
      { src: 'B', filt: [['bp', [200, 7000, 470], [1.5, 6, 470]]], p: 0, lin: [0.05, 0.5, 'exp'], s: 470, cut: 3 },
      { src: 'sawtooth', srcs: [1, 1.012, 0.988, 2.01, 0.5].map(k => 311.13 * k), glide: [700, 470], shape: 'rota', filt: [], par: [['lp', 3500, 0.7]], p: 0, lin: [0.03, 0.22, 'exp'], s: 470, cut: 3 }];
    const v = voice({ cat: 'golpe', bed: true, layers: lay }, { at: tR, dest: cg });
    if (v) v.extra.push(cg);
    const mg = A.nodes.mus.gain; mg.cancelScheduledValues(tR); mg.setValueAtTime(0, tR); mg.setValueAtTime(LEVELS[Math.max(0, Math.min(5, level))][0], tR + 0.47);
    resetDucks(tR);
    M.lpRest = restLP();
    const key = level >= 4 && tracks.m200.buf ? 'm200' : 'm160';
    if (tracks[key].buf) { M.metal = metalChain(key, tR + 0.48, level); M.metalKey = key; M.fallbackOn = false; }
    else { M.fallbackOn = true; M.fallbackUntil = Infinity; M.metalKey = 'm160'; const b = M.beds.fallback = fallbackDrone(tR + 0.48); b.level = 0.12; b.out.gain.setValueAtTime(0.12, tR + 0.48); }
    M.tM = tR + 0.48; M.hb = tR + 0.47; curLevel = level; switching = false; M.level4Ready = level >= 4 ? !!tracks.m200.buf : null;
    voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'sine', f: [70, 35, 500], p: 0.8, a: 1, d: 500 }, { src: 'B', filt: [['hp', 5000]], p: 0.3, a: 1, d: 900 }] }, { at: tR + 0.48 });
    M.redAt = tR + 0.48; M.mode = 'red';
  },
  frenzy(on) {
    if (!A.ctx || M.mode !== 'red') return;
    if (on) { applyLevel(Math.max(0, world.level), 0.08); return; }
    applyLevel(Math.max(0, world.level), 0.4);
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
    const m = M.metal; if (m) { const g = m.pk.gain; g.cancelScheduledValues(t); g.setTargetAtTime(-8, t, 0.004); g.setTargetAtTime(0, t + 0.09, 0.13); }
  },
  // 3.8 Lucidez y huida
  lucid() {
    if (!A.ctx) return;
    const Z = now();
    killBeds(['choir', 'slaughter', 'siren', 'lowring', 'fallback'], 30);
    killAll(30, v => v.cat === 'armas' || v.prio === 6 || v.tag === 'delirio' || v.beat);
    const g = A.nodes.pump.gain; g.cancelScheduledValues(Z); g.setTargetAtTime(1, Z, 0.01);
    const mg = A.nodes.mus.gain; mg.cancelScheduledValues(Z); mg.setValueAtTime(mg.value, Z); mg.linearRampToValueAtTime(0, Z + 0.56);
    if (M.metal) { tapeStop(M.metal, Z, 0.14, Z + 0.56, M.metal.lp.frequency.value); M.metal = null; }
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
    killAll(30, v => v.start < C - 0.02 || v.beat);
    killBeds(ALL_BEDS(), 30);
    const pg = A.nodes.pump.gain; pg.cancelScheduledValues(C); pg.setTargetAtTime(1, C, 0.005);
    const dg = A.nodes.musDuck.gain; dg.cancelScheduledValues(C); dg.setTargetAtTime(1, C, 0.02); D.until = 0;
    const mg = A.nodes.mus.gain, g0 = mg.value; mg.cancelScheduledValues(C); mg.setValueAtTime(g0, C); mg.linearRampToValueAtTime(g0 * 0.5, C + 0.01); mg.setValueAtTime(g0 * 0.5, C + 0.12); mg.linearRampToValueAtTime(0, C + 0.76);
    const node = blue && M.noc ? M.noc : M.metal;
    if (node === M.noc && M.noc) { M.nocCut = M.nocPos; M.noc = null; node.swayG.gain.setTargetAtTime(0, C, 0.05); node.flutG.gain.setTargetAtTime(0, C, 0.05); }
    if (node) {
      const p = node.lp.frequency; p.cancelScheduledValues(C); p.setValueAtTime(p.value, C); p.exponentialRampToValueAtTime(800, C + 0.01);
      tapeStop(node, C + 0.12, 0.16, C + 0.76, 800);
    }
    M.metal = null; M.mode = 'fall'; M.fallbackOn = false;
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
  pause() {
    if (!A.ctx || A.going || A.ctx.state !== 'running') return;
    const t = now(), d = A.pausaAt != null && t - A.pausaAt < 0.05 ? 0.03 : 0, g = A.nodes.master.gain; // deja sonar ui_pausa
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(0, t + d, 0.008);
    M.paused = true; suspendAfter(d + 0.04);
  },
  resume() {
    if (!A.ctx || !A.on) return;
    M.paused = false; A.gen++; try { A.ctx.resume(); } catch (e) { /* */ }
    const t = now(), g = A.nodes.master.gain; g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(MASTER, t + 0.06);
  },
  // Volver al inicio desde pausa: parar todo sin rampa (contexto suspendido), reanudar y portada.
  quit() {
    if (!A.ctx || !A.on || A.going) return;
    stopAll(1); M.mode = 'off'; M.paused = false; A.gen++;
    try { A.ctx.resume(); } catch (e) { /* */ }
    const t = now(); resetDucks(t);
    const g = A.nodes.master.gain; g.cancelScheduledValues(t); g.setValueAtTime(MASTER, t);
  },
  // Cada cuadro.
  update(dt = 1 / 60) {
    if (!A.ctx || !A.on || A.ctx.state !== 'running') return;
    const t = now();
    if (M.noc) {
      M.nocPos += Math.max(0, t - M.nocT) * (M.noc.rate || 1); M.nocT = t;
      if (tracks.noc.buf && M.nocPos >= tracks.noc.buf.duration) { M.nocGain = M.noc.out.gain.value; stopNoc(5); M.nocWait = t + 2; }
    } else if (M.nocWait && t >= M.nocWait && ['title', 'after', 'flight'].includes(M.mode)) {
      M.nocWait = 0; M.nocPos = 0;
      if (startNoc(0, 30, M.mode === 'flight' ? 1 : M.nocGain || 1) && M.mode === 'flight') degrade(M.stress, true);
    }
    if (M.mode === 'title' && !M.noc && !M.nocWait && tracks.noc.buf && t >= M.slamHold) startNoc(0, M.slamHold ? 2000 : 30, 1);
    scheduleBeats();
    otherSteps();
    if (M.mode !== 'red') return;
    presences(dt);
    if (!tracks.m200.buf && world.level >= 2) { if (!tracks.m200.bytes && !tracks.m200.fetching && !tracks.m200.failed) preload(); else decode('m200'); }
    // Subida de busca: rampa de 400 ms y agachado de −3 dB.
    if (world.level !== curLevel) {
      if (world.level >= 4 && curLevel < 4) M.level4Ready = !!tracks.m200.buf;
      curLevel = world.level; applyLevel(curLevel); M.levelAt = t; duckTo(-3, 0.02, 0.6, 0.15);
    }
    // Cambio a metal_200 en límite de compás (≥ 0,45 s por delante); si llegó tarde, en compás múltiplo de 4.
    if (curLevel >= 4 && M.metalKey === 'm160' && !switching && tracks.m200.buf && M.metal) {
      switching = true;
      const bar = 1.5, step = M.level4Ready ? 1 : 4; let k = Math.ceil((t + 0.45 - M.tM) / bar); k = Math.ceil(k / step) * step;
      const tC = M.tM + k * bar, old = M.metal;
      old.hp.frequency.cancelScheduledValues(tC - 0.375); old.hp.frequency.setValueAtTime(20, tC - 0.375); old.hp.frequency.exponentialRampToValueAtTime(1200, tC);
      for (let i = 0; i < 6; i++) voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'B', filt: [['bp', 1800, 1]], p: 0.15 + 0.06 * i, a: 1, d: 29 }] }, { at: tC - 0.375 + i * 0.0625 });
      old.out.gain.setValueAtTime(1, tC); old.out.gain.linearRampToValueAtTime(0, tC + 0.01); try { old.s.stop(tC + 0.02); } catch (e) { /* */ }
      M.metal = metalChain('m200', tC, curLevel); M.metalKey = 'm200'; M.tM = tC; M.hb = tC - 0.001;
      if (world.frenzy) applyLevel(curLevel, 0.01);
      voice({ cat: 'golpe', bed: true, bus: 'cuerpo', layers: [{ src: 'sine', f: [70, 35, 500], p: 0.8, a: 1, d: 500 }, { src: 'B', filt: [['hp', 5000]], p: 0.3, a: 1, d: 900 }] }, { at: tC });
    }
    // Respaldo → metal_160 cuando esté lista: siguiente múltiplo de 1,5 s desde R+480; el respaldo se funde en 50 ms.
    if (M.fallbackOn && M.fallbackUntil === Infinity && tracks.m160.buf) {
      const k = Math.ceil((t + 0.05 - M.tM) / 1.5), tC = M.tM + k * 1.5;
      M.metal = metalChain('m160', tC, curLevel); M.metalKey = 'm160'; M.fallbackUntil = tC;
      const b = M.beds.fallback; if (b) { b.out.gain.setValueAtTime(b.level, tC); b.out.gain.linearRampToValueAtTime(0, tC + 0.05); b.stop(tC + 0.07); delete M.beds.fallback; }
    }
    if (M.fallbackOn && t > M.fallbackUntil) M.fallbackOn = false;
    // Lechos de la partida.
    const cops = world.ents.filter(e => e.alive && e.kind === 'cop').length;
    bed('choir', hostChoir, Math.min(0.08, 0.012 * cops), 0.17);
    if (M.beds.siren && curLevel >= 5 && !M.beds.siren.air) killBed('siren', 300);
    bed('siren', () => Object.assign(curLevel >= 5 ? airRaid() : barkBed(), { air: curLevel >= 5 }), curLevel >= 4 && t - (M.levelAt || 0) > 2.5 ? 0.03 : 0, 0.1);
    const n = recentKills();
    bed('slaughter', slaughterBed, n >= 6 ? 0.22 : 0, n >= 6 ? 0.02 : 0.08);
    if (world.tank && !M.beds.tank) bed('tank', diesel, 0.05, 0.3);
    bed('lowring', () => sines([5800], 'ambiente'), world.player && world.player.lowLife ? 0.02 : 0, 0.1);
  },
  state: M, tracks,
};
void panOf; void fade;
