// Arranque: horneado con pantalla de carga, puerta «Toca para entrar», bucle, visibilidad, giro y tamaño.
import { view, measure, scaleCtx } from './view.js';
import { initInput, setGestureHook, takeFired, clearPointers } from './input.js';
import { celJobs, setDPR, buildFloor, buildProps, paperTile, stats, streetFit, PALS } from './art/cels.js';
import { libraryJobs, stats as libStats } from './art/gorelib.js';
import { initLayers, resizeLayers } from './gore.js';
import { setFit } from './entities.js';
import { world } from './world.js';
import { app, tick, draw, toTitle, pauseGame, debug } from './game.js';
import { fxJobs } from './art/fx.js';
import { openRanking, updateRanking } from './ranking.js';
import * as HUD from './hud.js';
import { A, unlock, setOn } from './audio/engine.js';
import * as SFX from './audio/sfx.js';
import { music } from './audio/music.js';
import { saveAudioPref } from './storage.js';
import * as Rooms from './rooms.js'; // salas: sala activa, rehorneado de su fondo, depuración

const { snd } = SFX;
const canvas = document.getElementById('game');
view.canvas = canvas; view.ctx = canvas.getContext('2d', { alpha: false });
measure();
setDPR(view.s);            // celdas a la densidad del lienzo: se dibujan 1:1
initInput(canvas);
A.on = app.soundOn;
if (A.on) music.preload();

// El sonido se programa en el reloj de audio con el impacto a `lead` segundos (AUDIO 4.12). La platina
// tarda en caer exactamente la bajada hidráulica del sonido (SLAM_LEAD), y el gancho se llama en el
// primer cuadro de la portada con lead = lo que falta para el impacto: siseo, servo y aire suenan
// enteros mientras cae y el golpe coincide con el cuadro del impacto.
if (typeof SFX.SLAM_LEAD === 'number') HUD.SLAM.fall = Math.round(SFX.SLAM_LEAD * 1000);
HUD.setSlamHook(lead => {
  if (!app.soundOn || typeof SFX.titleSlam !== 'function') return;
  SFX.titleSlam(typeof SFX.audioNow === 'function' ? SFX.audioNow() + lead : undefined);
});

// Gestos: el audio se crea y reanuda de forma síncrona dentro del toque.
setGestureHook(id => {
  if (id === 'ranking' && world.phase === 'result') openRanking(app);
  if ((id === 'start' || id === 'enter') && app.soundOn) unlock();
  if (id === 'sound') {
    app.soundOn = !app.soundOn; saveAudioPref(app.soundOn);
    if (app.soundOn) { A.on = true; unlock(); setOn(true); snd('ui_si'); music.preload(); music.title(); }
    else { snd('ui_no'); setOn(false); setTimeout(() => { if (A.ctx && !app.soundOn) { music.quit(); setOn(false); A.on = false; A.ctx.suspend(); } }, 130); }
  }
  if (id === 'resume' || id === 'home' || id === 'quit') { if (app.soundOn) unlock(); }
  if (id === 'resume') music.resume();
});

function grainOverlay() {
  const el = document.getElementById('ink');
  el.style.backgroundImage = 'url(' + paperTile().toDataURL() + ')';
}

// ── Horneado por partes para que la carga se vea ──
const t0 = performance.now();
const jobs = [
  () => buildFloor(0, view.H, view.s), () => buildFloor(1, view.H, view.s), () => buildProps(view.s), grainOverlay,
  ...celJobs(), ...fxJobs(), ...libraryJobs(PALS[0]), ...libraryJobs(PALS[1]),
];
const total = jobs.length;
let done = 0, ready = false, gate = false, baked = { H: view.H, s: view.s, play: { ...view.play } }, lastPlay = { ...view.play }, lastFit = streetFit(view.H);

function loadingFrame(u, isGate) {
  const c = view.ctx;
  HUD.beginButtons();
  if (view.landscape) HUD.rotate(c);
  else { scaleCtx(c); HUD.loading(c, u, isGate); }
  HUD.endButtons();
}
function loadFrame() {
  const start = performance.now();
  // Presupuesto por cuadro: 28 ms; con la pestaña oculta rAF se detiene y la carga espera.
  // Un horneado que falla no debe dejar la página colgada en la carga: se informa y se sigue.
  while (done < total && performance.now() - start < 28) { try { jobs[done++](); } catch (e) { console.error('horneado', done - 1, e); } }
  if (done < total) { loadingFrame(done / total, false); requestAnimationFrame(loadFrame); return; }
  stats.ms = Math.round(performance.now() - t0);
  window.__loadStats = { ms: stats.ms, cels: stats.cels, stamps: libStats.stamps, mib: +((stats.bytes + libStats.bytes) / 1048576).toFixed(1) };
  setFit(lastFit = streetFit(view.H));
  initLayers(view.H);
  Rooms.init(); // salas: la calle (ya horneada) es la sala activa
  baked = { H: view.H, s: view.s, play: { ...view.play } }; lastPlay = { ...view.play };
  canvas.dataset.ready = '1';
  if (LINEUP) { lineup(); return; } // salas: lámina de comprobación (?debug&room=id&lineup)
  gate = true; if (window.insanity) window.insanity.gate = true;
  requestAnimationFrame(gateFrame);
}
// ── Salas · lámina de comprobación para quien dibuja (docs/ROOMS.md «Depuración»): ?debug&room=id&lineup
// [&ink=1] [&clean]. Fondo, colisiones, bocas, puertas, cada civil en sus vistas y sus piezas, sin partida.
const Q = new URLSearchParams(location.search), LINEUP = Q.has('debug') && Q.has('lineup');
function lineup() {
  ready = true;
  const pal = Q.get('ink') === '1' ? 1 : 0, ms = Rooms.debug.lineup(Q.get('room') || 'calle');
  world.phase = 'lineup';
  if (window.insanity) Object.assign(window.insanity, { lineup: { ready: true, bakeMs: Math.round(ms) } });
  const loop = now => { requestAnimationFrame(loop); const c = view.ctx; scaleCtx(c); Rooms.drawLineup(c, pal, now / 1000, { shapes: !Q.has('clean') }); };
  requestAnimationFrame(loop);
}
// Puerta: la prensa necesita un toque para poder sonar (los navegadores bloquean el audio antes).
function gateFrame() {
  if (!gate) return;
  let id; while ((id = takeFired())) if (id === 'enter') { enter(); return; }
  loadingFrame(1, true);
  requestAnimationFrame(gateFrame);
}
function enter() {
  if (!gate) return;
  gate = false; ready = true; if (window.insanity) window.insanity.gate = false;
  clearPointers();
  toTitle(); HUD.startSlam();
  last = performance.now();
  requestAnimationFrame(frame);
}
window.addEventListener('keydown', e => {
  if (!gate || e.repeat || !(e.key === 'Enter' || e.key === ' ')) return;
  e.preventDefault(); if (app.soundOn) unlock(); enter();
});
loadingFrame(0, false); { const b = document.getElementById('boot'); if (b) b.remove(); } requestAnimationFrame(loadFrame);

// ── Bucle ──
let last = performance.now(), slow = 0, slowT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = now - last; last = now;
  const dt = Math.min(0.25, Math.max(0, raw / 1000));
  // Calidad baja de audio si la media del cuadro supera 20 ms durante 2 s.
  slowT += dt; slow += raw * dt;
  if (slowT >= 2) { if (slow / slowT > 20 && (world.phase === 'red' || world.phase === 'flight')) A.lowQ = true; slow = 0; slowT = 0; }
  const s = performance.now(), before = world.phase;
  tick(dt);
  // Cada entrada en la portada («Volver al inicio») vuelve a bajar la prensa.
  if (world.phase === 'title' && before !== 'title') HUD.startSlam();
  draw();
  updateRanking(app, world);
  const ms = performance.now() - s, fm = app.frameMs;
  if (fm.length >= 600) fm.copyWithin(0, 1), fm[599] = ms; else fm.push(ms);
}

// ── Visibilidad: pausa al ocultarse y, al volver, sin salto de tiempo ──
function rest() { last = performance.now(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(false); else { rest(); onResize(); } });
window.addEventListener('pagehide', () => pauseGame(false));
// bfcache: la página vuelve congelada; se reanuda en pausa, remedida y sin salto.
window.addEventListener('pageshow', e => { if (e.persisted) { pauseGame(false); rest(); onResize(); } });
// Escritorio: cambiar de ventana pausa (también el Centro de control en iOS).
window.addEventListener('blur', () => { if (ready) pauseGame(false); });

// ── Giro y tamaño ──
// Medir enseguida (el lienzo nunca se ve estirado); rehornear calle y capas con un pequeño retraso.
let resizeTimer = 0;
function onResize() {
  const horizontal = view.landscape;
  const r = measure();
  if (horizontal !== view.landscape) clearPointers();
  if (!ready) { if (!gate) loadingFrame(done / total, false); return; }
  if (view.landscape) { pauseGame(false); return; } // en horizontal se congela todo, también el audio
  if (r.play || r.h) {
    // Posiciones por fracciones del rectángulo anterior; radios y velocidades se conservan.
    const from = lastPlay, to = view.play, nf = streetFit(view.H), of = lastFit;
    const map = e => { e.x = to.x0 + (e.x - from.x0) * (to.x1 - to.x0) / (from.x1 - from.x0); e.y = to.y0 + (e.y - from.y0) * (to.y1 - to.y0) / (from.y1 - from.y0); };
    if (world.player) map(world.player);
    for (const e of world.ents) map(e);
    for (const b of world.bullets) map(b);
    for (const v of world.vehicles) { v.x = nf.ox + (v.x - of.ox) * nf.s / of.s; v.y = nf.oy + (v.y - of.oy) * nf.s / of.s; }
    setFit(lastFit = nf);
    lastPlay = { ...view.play };
  }
  // Al volver al modo vertical, los controles de pausa deben existir antes del siguiente gesto.
  if (horizontal && app.paused) draw();
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(rebake, 150);
}
function rebake() {
  if (view.landscape || !ready) return;
  const p = view.play, q = baked.play;
  const playChanged = p.x0 !== q.x0 || p.x1 !== q.x1 || p.y0 !== q.y0 || p.y1 !== q.y1;
  if (baked.H !== view.H || baked.s !== view.s) { Rooms.rebake(); buildProps(view.s); } // salas: el fondo de la sala activa
  if (baked.H !== view.H || playChanged) resizeLayers(view.H, q, p);
  baked = { H: view.H, s: view.s, play: { ...p } };
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', onResize);

// iOS: interrupción del contexto (llamada entrante) = pérdida de visibilidad.
setInterval(() => { if (A.ctx && A.ctx.state === 'interrupted') pauseGame(false); }, 500);

// ── Depuración: sólo con ?debug en la URL ──
if (Q.has('debug')) {
  window.insanity = { world, app, debug, view, A, music, gate, stats: () => window.__loadStats, enter, rooms: Rooms.debug };
}
