// Motor de audio (AUDIO §2): grafo, recursos compartidos, voces con prioridad y robo, receta genérica.
// Con el sonido apagado no se crea contexto ni se descarga música: toda llamada retorna sin hacer nada.

export const A = {
  ctx: null, on: true, lowQ: false, nodes: {}, noise: {}, curves: {},
  voices: [],          // voces de un disparo del reparto (§2.2)
  beds: new Set(),     // voces fuera del reparto (latidos, ruptura, caída…): se paran con killAll
  // Ampliación 2: con 60 enemigos y matanzas en masa, reserva 28 y gore 14; botín y poderes con plaza propia (§2.2).
  caps: { gore: 14, armas: 6, golpe: 3, presencia: 3, pasos: 2, botin: 3, poder: 2 }, pool: 28,
  listeners: [], hooks: {}, hush: false, going: false, gen: 0,
  paused: false,       // pausa del juego (o pérdida de visibilidad): nada reanuda el contexto salvo «Continuar»
  tag: null,           // <audio> mudo en bucle: sólo en iOS sin navigator.audioSession (§2.3)
  diag: { gesture: '-', gestureAt: 0, resume: '-', resumeErr: '', created: '', session: '-' },
  stats: { voices: 0, stolen: 0, dropped: 0, peakLive: 0 },
};

const CAT_BUS = { gore: 'gore', armas: 'armas', golpe: 'cuerpo', presencia: 'ambiente', pasos: 'cuerpo', ui: 'ui', botin: 'ui', poder: 'cuerpo', bestia: 'bestia' };
export const MASTER = 0.70;   // medido: con 0,85 el limitador (ganancia de compensación automática ≈ +3,4 dB) trabajaba casi siempre (AUDIO 5.1)
const DEBUG = typeof location !== 'undefined' && /[?&]debug\b/.test(location.search);

export function now() { return A.ctx ? A.ctx.currentTime : 0; }
export const running = () => !!(A.ctx && A.on && A.ctx.state === 'running');

// Sesión de audio «playback» (Safari 16.4+): así el juego suena con el interruptor de silencio del iPhone puesto,
// siempre respetando la opción de sonido del juego (A.on). Con «ambient» Web Audio quedaba muda en modo silencio.
// Se fija antes de crear el contexto y se repite en cada gesto (iOS puede devolverla a «auto» tras una interrupción).
function setSession() {
  if (!A.on) return;
  try {
    const s = typeof navigator !== 'undefined' && navigator.audioSession;
    if (s) { if (s.type !== 'playback') s.type = 'playback'; A.diag.session = s.type; }
    else A.diag.session = 'n/a';
  } catch (e) { A.diag.session = 'err'; }
}
function resetSession() {
  try {
    const s = typeof navigator !== 'undefined' && navigator.audioSession;
    if (s && s.type === 'playback') { s.type = 'ambient'; A.diag.session = s.type; }
  } catch (e) { /* */ }
}
// En iOS (incluidas versiones con navigator.audioSession, que en Safari/PWA a veces no despiertan el canal de
// reproducción solo con Web Audio), un <audio> no silenciado con WAV PCM de silencio digital en bucle activa el
// canal multimedia en modo silencio. Sólo se crea y suena si A.on && !A.paused && !A.going; se pausa al pausar,
// al ocultar la pestaña o al apagar el sonido del juego (§2.3).
const IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
function silentTag(play) {
  if (!IOS || typeof document === 'undefined') return;
  if (!play) {
    if (A.tag) { try { if (!A.tag.paused) A.tag.pause(); } catch (e) { /* */ } }
    return;
  }
  if (!A.on || A.going || A.paused) return;
  if (!A.tag) {
    // WAV PCM 16-bit mono a 8 kHz de 0,1 s de silencio digital exacto (todo ceros, 1644 bytes).
    const samples = 800, dataBytes = samples * 2, b = new Uint8Array(44 + dataBytes), v = new DataView(b.buffer);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
    w(0, 'RIFF'); v.setUint32(4, 36 + dataBytes, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 16000, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, dataBytes, true);
    let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    const el = document.createElement('audio');
    el.src = 'data:audio/wav;base64,' + btoa(s);
    el.loop = true; el.preload = 'auto'; el.playsInline = true; el.muted = false; el.volume = 1;
    el.disableRemotePlayback = true;
    el.setAttribute('playsinline', ''); el.setAttribute('webkit-playsinline', ''); el.setAttribute('x-webkit-airplay', 'deny');
    A.tag = el;
  }
  try {
    if (A.tag.paused) {
      const p = A.tag.play();
      if (p && p.then) p.then(() => { A.diag.tag = 'ok'; }, () => { A.diag.tag = 'blocked'; });
    }
  } catch (e) { A.diag.tag = 'err'; }
}
export const tagPause = () => silentTag(false);
// Reanudar y registrar el resultado (la promesa de resume() se ignoraba: en el teléfono no había forma de saber si falló).
function resumeCtx(why) {
  const c = A.ctx; if (!c) return;
  A.diag.resume = why + '…';
  try { const p = c.resume(); if (p && p.then) p.then(() => { A.diag.resume = why + ':ok'; }, e => { A.diag.resume = why + ':fallo'; A.diag.resumeErr = String((e && e.name) || e); }); }
  catch (e) { A.diag.resume = why + ':excepción'; A.diag.resumeErr = String((e && e.name) || e); }
}
// Búfer mudo de 1 muestra: el desbloqueo clásico de WebKit.
function poke() { try { const b = A.ctx.createBuffer(1, 1, A.ctx.sampleRate), s = A.ctx.createBufferSource(); s.buffer = b; s.connect(A.ctx.destination); s.start(); } catch (e) { /* */ } }

// Crear y desbloquear dentro del gesto (síncrono). Sirve para «Empezar», «Sonido · Sí», «Toca para entrar» y «Continuar».
export function unlock() {
  if (!A.on) return false;
  // Quitar la marca de pausa antes de reanudar: si onstatechange corre enseguida al volver de pausa o «Volver al inicio»,
  // no debe volver a suspender el contexto recién desbloqueado.
  A.paused = false; A.going = false; A.unlockedAt = performance.now(); A.gen++;
  setSession();
  if (!A.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) { A.diag.created = 'sin Web Audio'; return false; }
    try { A.ctx = new AC({ sampleRate: 44100, latencyHint: 'interactive' }); A.diag.created = '44100'; } catch (e) { A.ctx = new AC(); A.diag.created = 'nativa'; }
    // iOS devuelve el contexto a «running» al acabar una llamada aunque el juego siga en pausa: se vuelve a suspender.
    A.ctx.onstatechange = () => { const c = A.ctx; if (c && (A.paused || !A.on) && c.state === 'running') { silentTag(false); try { c.suspend(); } catch (e) { /* */ } } };
    build();
    for (const f of A.listeners) f();
    // La catedral del coro de portada (5,5 s estéreo) se genera fuera del gesto y antes del impacto.
    setTimeout(() => { if (!A.cathedral && A.ctx) A.cathedral = irBuffer(5.5, 0.8, 0.22, 4321); }, 0);
  }
  if (A.ctx.state !== 'running') resumeCtx('gesto');
  poke(); silentTag(true);
  return true;
}
export function resumeAudio(why = 'reanudar') {
  if (!A.ctx || !A.on || A.going) return false;
  A.paused = false; A.gen++;
  setSession();
  if (A.ctx.state !== 'running') resumeCtx(why);
  poke(); silentTag(true);
  return true;
}
// Segunda red de seguridad (§2.3): el juego desbloquea en `pointerup`; en iOS el gesto que despierta Web Audio o
// el <audio> mudo puede ser `touchstart` o `touchend` (y con touchstart anulado no hay `click`). En cualquier gesto
// confiable, si hay contexto, el sonido está encendido y el juego no está en pausa, reanudar. Nunca crea el contexto.
if (typeof document !== 'undefined') {
  const kick = e => {
    if (!e.isTrusted) return;
    A.diag.gesture = e.type; A.diag.gestureAt = performance.now();
    if (!A.ctx || !A.on || A.going || A.paused) return;
    setSession();
    if (A.ctx.state !== 'running') { resumeCtx(e.type); poke(); }
    silentTag(true);
  };
  for (const t of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'click', 'keydown']) document.addEventListener(t, kick, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) silentTag(false); });
}
export const onContext = f => A.listeners.push(f);
// Usar un contexto ya creado (OfflineAudioContext para medir sin reproducir).
export function useContext(ctx) { A.ctx = ctx; A.voices = []; A.beds = new Set(); A.lowQ = false; A.lowQDone = false; A.going = false; A.paused = false; build(); for (const f of A.listeners) f(); }

function gain(v, to) { const g = A.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
function curve(f) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = f(x); } return c; }

function build() {
  const c = A.ctx, N = A.nodes = {};
  N.limiter = c.createDynamicsCompressor();
  N.limiter.threshold.value = -6; N.limiter.knee.value = 0; N.limiter.ratio.value = 20; N.limiter.attack.value = 0.003; N.limiter.release.value = 0.12;
  N.limiter.connect(c.destination);
  // Paso alto de 30 Hz delante del limitador: lo que hay por debajo no lo da ningún altavoz de teléfono y sólo
  // hace trabajar al limitador (subgraves de K1, K9, ruptura y parada de cinta); quita también la continua.
  N.hp = c.createBiquadFilter(); N.hp.type = 'highpass'; N.hp.frequency.value = 30; N.hp.Q.value = qdb(0.7071); N.hp.connect(N.limiter);
  N.master = gain(MASTER, N.hp);
  // Congelación de la Hostia (4.13): todo lo que pasa por `pre` se hunde (paso bajo 20 kHz → 300 Hz) mientras el
  // tiempo está parado; los sonidos de los ataques bestiales van por `bestia`, directos al maestro (con recorte suave
  // para que el primer ciclo de Hostia/Bomba nunca rebase 0 dBFS antes del ataque de 3 ms del limitador).
  A.curves.suave = curve(x => Math.tanh(1.5 * x) / Math.tanh(1.5));
  A.curves.sucia = curve(x => Math.tanh(4 * x));
  A.curves.rota = curve(x => Math.tanh(12 * x));
  A.curves.rect = curve(x => Math.abs(x));     // rectificador de onda completa: octava arriba (drone de octava, 3.4)
  N.frz = c.createBiquadFilter(); N.frz.type = 'lowpass'; N.frz.frequency.value = 20000; N.frz.Q.value = qdb(0.7071); N.frz.connect(N.master);
  const bsh = c.createWaveShaper(); bsh.curve = A.curves.suave; bsh.connect(N.master);
  N.bestia = gain(0.85, bsh);
  N.pre = gain(1, N.frz);
  N.pump = gain(1, N.pre);        // bombeo de frenesí (separado para no pisar los agachados)
  N.musDuck = gain(1, N.pump);
  N.mus = gain(1, N.musDuck);
  N.sfx = gain(1, N.pre);
  if (DEBUG) { N.meter = c.createAnalyser(); N.meter.fftSize = 2048; N.limiter.connect(N.meter); }
  const sh = c.createWaveShaper(); sh.curve = A.curves.suave; sh.connect(N.sfx);
  N.gore = gain(1, sh);
  N.armas = gain(0.9, N.sfx);
  N.cuerpo = gain(0.8, N.sfx);
  N.ambiente = gain(0.7, N.sfx);
  N.ui = gain(0.8, N.pre);
  // Reverberación: ruido × exp(−t/0,28), polo simple, estéreo, energía 1 (§2.1).
  N.conv = c.createConvolver(); N.conv.normalize = false; N.conv.buffer = irBuffer(0.9, 0.28, 0.35, 1234);   // 0,9 s: la cola de 0,9–1,2 s está por debajo de −32 dB
  N.rev = gain(1, N.conv); N.revRet = gain(0.5, N.sfx); N.conv.connect(N.revRet);
  // Ruidos de 2 s.
  const n = 2 * c.sampleRate;
  const mk = fill => { const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); fill(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) d[i] /= m || 1; return b; };
  A.noise.B = mk(d => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; });
  A.noise.R = mk(d => { let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; } });
  A.noise.M = mk(d => { let y = 0; for (let i = 0; i < n; i++) { y += 0.02 * (Math.random() * 2 - 1); y *= 0.998; d[i] = y; } });
}
// Respuesta de reverberación generada: ruido × exp(−t/τ), polo simple, energía 1.
export function irBuffer(sec, tau, pole, seed) {
  const c = A.ctx, len = Math.floor(sec * c.sampleRate), ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch); let y = 0, e = 0, s = seed + ch * 777;
    const fadeN = Math.floor(0.05 * c.sampleRate);
    for (let i = 0; i < len; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const x = (s / 4294967296 * 2 - 1) * Math.exp(-i / c.sampleRate / tau); y += pole * (x - y); d[i] = y * Math.min(1, (len - i) / fadeN); e += d[i] * d[i]; }
    const k = 1 / Math.sqrt(e); for (let i = 0; i < len; i++) d[i] *= k;
  }
  return ir;
}

// Suspender el contexto tras `sec` en el reloj de audio. El aviso llega con el `ended` de una fuente
// muda (no depende de temporizadores, que el navegador frena en segundo plano); setTimeout es respaldo.
export function suspendAfter(sec, done) {
  const c = A.ctx; if (!c) return;
  let fired = false; const gen = A.gen;
  // Si entretanto se ha reanudado (unlock, Continuar, Sonido · Sí), esta suspensión ya no vale.
  const go = () => { if (fired) return; fired = true; if (gen !== A.gen) return; if (c.state === 'running') c.suspend(); if (done) done(); };
  const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, c.sampleRate); s.connect(c.destination);
  s.onended = go; s.start(c.currentTime + sec);
  setTimeout(go, sec * 1000 + 250);
}

// Sonido · Sí / No (§2.4). Al apagar: `ui_no` ya ha sonado; 90 ms después maestro a 0 en 30 ms,
// parar todo y suspender. `A.going` evita que la parada vuelva a subir el maestro.
export function setOn(on) {
  if (!A.ctx) { A.on = on; if (!on) { silentTag(false); resetSession(); } return; }
  const t = A.ctx.currentTime, g = A.nodes.master.gain;
  if (on) {
    A.going = false; A.on = true; A.gen++; A.paused = false;
    setSession(); resumeCtx('sonido-si'); poke(); silentTag(true);
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(MASTER, t + 0.03);
  } else if (!A.going) {
    A.going = true; silentTag(false);
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setValueAtTime(g.value, t + 0.09); g.linearRampToValueAtTime(0, t + 0.12);
    suspendAfter(0.13, () => { if (A.going) { killAll(0); if (A.hooks.stopAll) A.hooks.stopAll(); A.on = false; resetSession(); } });
  } else {
    silentTag(false); resetSession();
  }
}

// ── Parámetros, fuentes y filtros ──
// v: número | [a, b, ms] (exponencial) | [a, b, ms, 'lin'] | [[t,v],...] escalones | {pts:[[t,v],...], lin} rampas por puntos
export function ramp(param, v, t0, mul = 1, map = null) {
  if (v == null) return;
  const m = x => (map ? map(x * mul) : x * mul), E = x => (map ? m(x) : Math.max(1e-4, m(x)));
  if (typeof v === 'number') { param.setValueAtTime(m(v), t0); return; }
  if (!Array.isArray(v)) {
    const P = v.pts; param.setValueAtTime(m(P[0][1]), t0 + P[0][0] / 1000);
    for (let i = 1; i < P.length; i++) { const [t, x] = P[i]; if (v.lin || map) param.linearRampToValueAtTime(m(x), t0 + t / 1000); else param.exponentialRampToValueAtTime(E(x), t0 + t / 1000); }
    return;
  }
  if (Array.isArray(v[0])) { for (const [t, x] of v) param.setValueAtTime(m(x), t0 + t / 1000); return; }
  const [a, b, ms, kind] = v;
  param.setValueAtTime(m(a), t0);
  if (kind === 'lin' || map) param.linearRampToValueAtTime(m(b), t0 + ms / 1000);
  else param.exponentialRampToValueAtTime(E(b), t0 + ms / 1000);
}
const FT = { lp: 'lowpass', hp: 'highpass', bp: 'bandpass', ls: 'lowshelf', hs: 'highshelf', pk: 'peaking', notch: 'notch' };
// El Q de lowpass/highpass en Web Audio es resonancia en dB; la especificación da Q lineal (0,7 = Butterworth).
export const qdb = q => 20 * Math.log10(Math.max(1e-3, q));
export function filter(type, f, q, t0, fmul = 1) {
  const b = A.ctx.createBiquadFilter(); b.type = FT[type] || type;
  const dB = b.type === 'lowpass' || b.type === 'highpass';
  ramp(b.frequency, f, t0, fmul);
  const qq = q ?? 0.7;
  if (Array.isArray(qq)) ramp(b.Q, [qq[0], qq[1], qq[2] || 100, 'lin'], t0, 1, dB ? qdb : null);
  else b.Q.value = dB ? qdb(qq) : qq;
  return b;
}
export function setQ(b, q, t, tc) { const v = b.type === 'lowpass' || b.type === 'highpass' ? qdb(q) : q; if (tc) b.Q.setTargetAtTime(v, t, tc); else b.Q.setValueAtTime(v, t); }
export function lfo(type, hz, depth, target, t0, dur, from = 0) {
  const o = A.ctx.createOscillator(); o.type = type; ramp(o.frequency, hz, t0);
  const g = gain(from ? 0 : depth); o.connect(g); g.connect(target);
  if (from) g.gain.setValueAtTime(depth, t0 + from);
  o.start(t0); o.stop(t0 + dur + 0.05);
  return o;
}
function osc(type, f, t0, dur, fm) {
  const o = A.ctx.createOscillator(); o.type = type; ramp(o.frequency, f, t0, fm);
  o.start(t0); o.stop(t0 + dur + 0.05); return o;
}
function noiseSrc(type, t0, dur) {
  const s = A.ctx.createBufferSource(); s.buffer = A.noise[type]; s.loop = true;
  s.start(t0, Math.random() * 1.9); s.stop(t0 + dur + 0.05); return s;
}

// Capa: {src|srcs, f, filt:[[type,f,q]], par:[[type,f,q,g]], shape, p, a, s, d, tc, at, am:[type,hz,depth,fromMs],
//        fm:[type,hz,dev], ffm:[type,hz,dev], glide:[cents,ms], vib:[hz|ramp,cents], lin:[p0,p1,'exp'?], cut, rev, bus}
function layer(L, v, t, o) {
  const c = A.ctx, at = t + (L.at || 0) / 1000, a = (L.a ?? 1) / 1000, s = (L.s || 0) / 1000, d = (L.d ?? 100) / 1000;
  const dur = a + s + d, fm = o.fmul || 1, noisy = L.src === 'B' || L.src === 'R' || L.src === 'M';
  let node, main;
  if (noisy) { node = main = noiseSrc(L.src, at, dur); }
  else {
    const fs = L.srcs || [L.f], oscs = fs.map(f => osc(L.src, f, at, dur, fm));
    main = oscs[0];
    for (const os of oscs) {
      if (L.fm) lfo(L.fm[0], L.fm[1], L.fm[2] * fm, os.frequency, at, dur);
      if (L.glide) ramp(os.detune, [0, L.glide[0], L.glide[1], 'lin'], at);
      if (L.vib) lfo('sine', L.vib[0], L.vib[1], os.detune, at, dur);
    }
    if (oscs.length > 1) { node = gain(1); for (const os of oscs) os.connect(node); } else node = main;
  }
  for (const f of L.filt || []) {
    const b = filter(f[0], f[1], f[2], at, fm);
    if (L.ffm && f === L.filt[0]) lfo(L.ffm[0], L.ffm[1], L.ffm[2] * fm, b.frequency, at, dur);
    node.connect(b); node = b;
  }
  if (L.shape) { const w = c.createWaveShaper(); w.curve = A.curves[L.shape]; if (L.shape === 'rota') w.oversample = '2x'; node.connect(w); node = w; }
  if (L.par) { const sum = gain(1); for (const f of L.par) { const b = filter(f[0], f[1], f[2], at, fm); node.connect(b); if (f[3] != null) { const g = gain(f[3]); b.connect(g); g.connect(sum); } else b.connect(sum); } node = sum; }
  if (L.am) {
    const [ty, hz, dp, from] = L.am, g = gain(1);
    if (from) { g.gain.setValueAtTime(1, at); g.gain.setValueAtTime(1 - dp / 2, at + from / 1000); } else g.gain.value = 1 - dp / 2;
    lfo(ty, hz, dp / 2, g.gain, at, dur, from ? from / 1000 : 0); node.connect(g); node = g;
  }
  const env = gain(0); node.connect(env);
  const k = o.gain ?? 1, p = (L.p ?? 0.2) * k, G = env.gain;
  G.setValueAtTime(0, at);
  if (L.lin) {
    const p0 = L.lin[0] * k, p1 = L.lin[1] * k;
    G.linearRampToValueAtTime(p0, at + 0.002);
    if (L.lin[2] === 'exp') G.exponentialRampToValueAtTime(Math.max(1e-4, p1), at + s); else G.linearRampToValueAtTime(p1, at + s);
    G.linearRampToValueAtTime(0, at + s + (L.cut || 5) / 1000);
  } else {
    G.linearRampToValueAtTime(p, at + Math.max(a, 0.0002));
    if (s) G.setValueAtTime(p, at + a + s);
    if (L.tc) { G.setTargetAtTime(0, at + a + s, L.tc / 1000); G.setValueAtTime(0, at + dur); }
    else { G.exponentialRampToValueAtTime(0.001 * Math.max(p, 0.01), at + dur); G.linearRampToValueAtTime(0, at + dur + 0.01); }
  }
  env.connect(outFor(v, L.bus, o));
  if (L.rev && !A.lowQ) { const r = gain(L.rev); env.connect(r); r.connect(A.nodes.rev); v.sends.push(r); }
  v.live++;
  main.onended = () => { if (--v.live <= 0) release(v); };
  return at + dur + 0.02;
}
function outFor(v, bus, o) {
  const b = bus || v.bus;
  if (v.outs[b]) return v.outs[b];
  const out = gain(1), dest = o.dest || A.nodes[b] || A.nodes.cuerpo;
  if (o.pan != null && A.ctx.createStereoPanner) {
    const pn = A.ctx.createStereoPanner(); pn.pan.value = o.pan;
    if (o.panRamp) { const [p0, p1, ms] = o.panRamp; pn.pan.setValueAtTime(p0, v.start); pn.pan.linearRampToValueAtTime(p1, v.start + ms / 1000); }
    out.connect(pn); pn.connect(dest); v.extra.push(pn);
  } else out.connect(dest);
  return (v.outs[b] = out);
}
function release(v) {
  if (v.done) return; v.done = true;
  for (const n of [...Object.values(v.outs), ...v.sends, ...v.extra]) { try { n.disconnect(); } catch (e) { /* */ } }
  A.beds.delete(v);
  const i = A.voices.indexOf(v); if (i >= 0) A.voices.splice(i, 1);
}

// Voz: varias capas. Robo según categoría y prioridad (AUDIO §2.2).
// o: {delay | at, pan, panRamp, gain, fmul, join (sumar a una voz viva sin ocupar otra plaza), dest}
export function voice(spec, o = {}) {
  const c = A.ctx;
  if (!c || !A.on || A.going || c.state === 'closed') return null;
  const tNow = c.currentTime, t = o.at != null ? Math.max(o.at, tNow) : tNow + (o.delay || 0);
  const cat = spec.cat || 'presencia', prio = spec.prio ?? 10, isUI = cat === 'ui', pooled = !isUI && !spec.bed;
  const join = o.join && !o.join.done && !o.join.stolen && o.join.end > tNow ? o.join : null;
  if (A.lowQ && !A.lowQDone) { A.lowQDone = true; try { A.nodes.rev.disconnect(); } catch (e) { /* */ } }  // calidad baja: la convolución deja de procesar
  if (pooled && !join) {
    A.voices = A.voices.filter(x => x.end > tNow && !x.done);
    const cap = A.lowQ ? { ...A.caps, gore: 8, armas: 4 }[cat] : A.caps[cat];
    const victim = arr => arr.reduce((w, x) => (!w || x.prio > w.prio || (x.prio === w.prio && x.start < w.start) ? x : w), null);
    const same = A.voices.filter(x => x.cat === cat);
    if (cap != null && same.length >= cap) { const x = victim(same); if (x.prio < prio) { A.stats.dropped++; return null; } steal(x); }
    if (A.voices.length >= (A.lowQ ? 16 : A.pool)) { const x = victim(A.voices); if (x) { if (x.prio < prio) { A.stats.dropped++; return null; } steal(x); } }
  }
  const v = join || { cat, prio, start: t, end: t, outs: {}, sends: [], extra: [], live: 0, bus: spec.bus || CAT_BUS[cat] || 'cuerpo', bed: !!spec.bed };
  for (const L of spec.layers) { if (!L) continue; const e = layer(L, v, t, o); if (e > v.end) v.end = e; }
  if (!join) {
    A.stats.voices++;
    if (pooled) A.voices.push(v); else if (!isUI) A.beds.add(v);
    const live = A.voices.length + A.beds.size; if (live > A.stats.peakLive) A.stats.peakLive = live;
  }
  return v;
}
// Rampa a 0 de una voz en `ms` y parada de sus fuentes.
export function fade(v, ms = 5, at = null) {
  if (!v || v.done || !A.ctx) return;
  const t = at ?? A.ctx.currentTime;
  for (const out of Object.values(v.outs)) { const g = out.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + ms / 1000); }
  for (const r of v.sends) { const g = r.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + ms / 1000); }
  v.stolen = true; v.end = Math.min(v.end, t + ms / 1000);
}
function steal(v) { A.stats.stolen++; fade(v, 5); const i = A.voices.indexOf(v); if (i >= 0) A.voices.splice(i, 1); }
// Voces a 0 en `ms`. filter(v) decide cuáles; por defecto todas las del reparto y los lechos-voz.
export function killAll(ms = 30, filt = null) {
  if (!A.ctx) return;
  for (const v of [...A.voices, ...A.beds]) if (!filt || filt(v)) fade(v, ms);
  A.voices = A.voices.filter(v => !v.stolen);
}
export const silenceVoices = (ms = 30, keep = null, cats = null) => killAll(ms, v => v !== keep && (!cats || cats.includes(v.cat)));
export const pan = x => Math.max(-1, Math.min(1, (x - 195) / 195)) * 0.6;
export const dist = d => Math.max(0.25, Math.min(1, 1 - (d - 80) / 290));
export { gain };

// La línea de diagnóstico en pantalla con ?debug vive en main/hud; aquí solo exponemos los datos en A.diag / A.diagExtra.
export const setPaused = v => { A.paused = !!v; if (A.paused) silentTag(false); };
