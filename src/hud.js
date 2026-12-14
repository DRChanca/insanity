// HUD y pantallas en papel (DESIGN «Estados y pantallas», ART «Calle, letras»).
// Todo se compone como página impresa: una sola tinta por estado sobre papel, filetes finos,
// versalitas de palo seco para rótulos y redonda o cursiva de Times para lo que se lee.
import { W, UI, CHAIN, ECSTASY } from './config.js';
import { world } from './world.js';
import { view } from './view.js';
import { joy, setButtons, pressedId } from './input.js';
import { PALS, getCel, floors } from './art/cels.js';
import { heatProgress } from './police.js';
import { PI, rng, clamp01 } from './util.js';
import { combatHUD } from './art/fx.js';
import { S as ecstasy } from './ecstasy.js';
import { S as boss } from './boss.js';
import { drawHUD as roomHUD, transitioning, exitsOpen, current } from './rooms.js'; // salas: cuota y salidas
import { A } from './audio/engine.js';
import { loadName } from './storage.js';

const DBG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');
function debugAudio(c, pal, y) {
  if (!DBG) return;
  const st = A.ctx ? A.ctx.state : 'none', ses = A.diag?.session || '-';
  const s = `aud:${A.on ? 'on' : 'off'} ctx:${st} ses:${ses} ph:${world.phase}`;
  const x = view.L + 10, f = 'bold 9px ' + SANS;
  const col = pal === 'black' ? '#F6F1E3' : PALS[pal].dark;
  const bg = pal === 'black' ? '#0B0A07' : PALS[pal].paper;
  c.save();
  const w = widthOf(f, s) + 8;
  c.globalAlpha *= 0.78; box(c, x - 4, y - 9, w, 12, bg);
  c.globalAlpha = 0.92; text(c, s, x, y, f, col, 'left');
  c.restore();
}

// Fuentes del sistema con reservas deliberadas: Times/Arial en iOS y macOS; en Android, Linux y
// Windows sin Times, las métricas compatibles (Liberation, Nimbus, Tinos/Arimo) antes que Noto.
// El logotipo y los titulares se ajustan a una anchura medida, así una reserva más ancha no desborda.
export const SERIF = '"Times New Roman", Times, Tinos, "Liberation Serif", "Nimbus Roman", "Noto Serif", Georgia, serif';
export const SANS = 'Arial, Helvetica, Arimo, "Liberation Sans", "Nimbus Sans", Roboto, "Noto Sans", sans-serif';
export const fmt = n => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
export const mmss = t => { t = Math.floor(t); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };

const DASH_JOY = [4, 4], NO_DASH = [];
const hasSpacing = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;

// ── Medidas en caché: nada de measureText por cuadro ──
const widths = new Map();
let measurer = null;
function widthOf(font, s, spacing = 0) {
  const key = font + '|' + spacing + '|' + s;
  let w = widths.get(key);
  if (w === undefined) {
    if (!measurer) measurer = document.createElement('canvas').getContext('2d');
    measurer.font = font;
    w = measurer.measureText(s).width + (hasSpacing ? spacing * s.length : 0);
    if (widths.size > 400) widths.clear();
    widths.set(key, w);
  }
  return w;
}
// Cuerpo que hace caber s en maxW (nunca mayor que size).
const fits = new Map();
function fit(style, size, s, maxW, spacing = 0, family = SERIF) {
  const key = style + size + s + maxW + family;
  let f = fits.get(key);
  if (!f) {
    const pre = style ? style + ' ' : '';
    const w = widthOf(pre + size + 'px ' + family, s, spacing);
    const k = Math.min(1, maxW / w), px = Math.floor(size * k * 2) / 2;
    f = { font: pre + px + 'px ' + family, px, spacing: spacing * k };
    if (fits.size > 400) fits.clear();
    fits.set(key, f);
  }
  return f;
}
export function resetMetrics() { widths.clear(); fits.clear(); }

function text(c, s, x, y, font, color, align = 'center', spacing = 0) {
  c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  if (hasSpacing) c.letterSpacing = spacing + 'px';
  c.fillText(s, x, y);
  if (hasSpacing) c.letterSpacing = '0px';
}
function box(c, x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); }

function band(c, p, h = UI.band) {
  const a = c.globalAlpha; c.globalAlpha = a * UI.bandAlpha; box(c, 0, 0, W, view.T + h, p.paper); c.globalAlpha = a;
}
// Pie de página: banda de papel con filete, para que los botones se lean sobre la calle impresa.
function foot(c, p) {
  const y = view.H - view.B - UI.primary.dy - UI.primary.h / 2 - 18;
  const a = c.globalAlpha; c.globalAlpha = a * UI.bandAlpha; box(c, 0, y, W, view.H - y, p.paper); c.globalAlpha = a;
  box(c, 14 + view.L, y + 0.5, W - 28 - view.L - view.R, 0.8, p.ink);
}

// ── Botones ──
const btns = [];
export function beginButtons() { btns.length = 0; }
export function endButtons() { setButtons(btns.slice()); }
function primary(c, p, id, label, y = view.H - view.B - UI.primary.dy) {
  const { w, h } = UI.primary, x = W / 2, on = pressedId() === id;
  btns.push({ id, x, y, w, h });
  box(c, x - w / 2, y - h / 2, w, h, on ? p.dark : p.paper);
  c.strokeStyle = p.dark; c.lineWidth = 1.4; c.strokeRect(x - w / 2, y - h / 2, w, h);
  c.strokeStyle = on ? p.paper : p.dark; c.lineWidth = 0.6; c.strokeRect(x - w / 2 + 3.5, y - h / 2 + 3.5, w - 7, h - 7);
  text(c, label, x, y + 9, 'italic 27px ' + SERIF, on ? p.paper : p.dark);
}
// Secundario: cursiva subrayada, sin caja (la caja pálida sobre la calle parecía un control de app).
function secondary(c, p, id, label, y = view.H - view.B - UI.secondary.dy, x = W / 2, w = UI.secondary.w) {
  const { h } = UI.secondary, on = pressedId() === id, font = 'italic 21px ' + SERIF;
  btns.push({ id, x, y, w, h });
  const tw = widthOf(font, label);
  text(c, label, x, y + 6, font, on ? p.ink : p.dark);
  box(c, x - tw / 2, y + 11, tw, on ? 1.6 : 0.85, p.ink);
}
function corner(c, p, id, label, w, h) {
  const x = UI.corner.x - view.R, y = view.T + UI.corner.y, on = pressedId() === id;
  btns.push({ id, x, y, w, h });
  text(c, label, x, y + 7, 'italic 20px ' + SERIF, on ? p.ink : p.dark);
  box(c, x - 24, y + 12, 48, on ? 1.6 : 0.85, p.ink);
}

// ── HUD del paseo ──
export function walkHUD(c, stress, skip) {
  const p = PALS[0], L = view.L, T = view.T;
  band(c, p); box(c, L + 14, T + UI.rule, 376 - view.R - L - 14, 0.8, p.ink);
  text(c, 'TENSIO', L + 16, T + 24, 'bold 12px ' + SANS, p.dark, 'left', 0.6);
  const w = 160; box(c, L + 16, T + 33, w, 7, p.ink); box(c, L + 17, T + 34, w - 2, 5, p.paper); box(c, L + 16, T + 33, w * stress, 7, p.ink);
  if (skip) corner(c, p, 'skip', 'Praeteri', UI.skip.w, UI.skip.h);
  debugAudio(c, 0, view.H - view.B - 6);
}
export function hint(c, alpha) {
  if (alpha <= 0 || joy.active) return;
  const a = c.globalAlpha; c.globalAlpha = alpha;
  text(c, view.coarse ? 'Trahe ut ambules' : 'Mure trahe ut ambules', W / 2, view.H * 0.69, 'italic 22px ' + SERIF, PALS[0].dark);
  c.globalAlpha = a;
}

// ── HUD de partida (rojo y huida) ──
const lifeLabel = [];
for (let i = 0; i <= 100; i++) lifeLabel.push('VITA ' + i);
let scoreN = -1, scoreS = '0', bonusN = -1, bonusS = '';
// Modo Demonio: sin medidor de carga (el umbral es oculto y aleatorio, ecstasy.js). Sólo cuando ya está activo,
// una fina regla de hueso de 3 px al pie de la cabecera negra dice cuánto le queda.
function demonFuse(c, y, left, right) {
  const u = clamp01(1 - ecstasy.t / ECSTASY.time);
  box(c, left, y, (right - left) * u, 3, '#F6F1E3');
}

const BOSS_PHASE_ROMAN = ['I', 'II', 'III'];
const BOSS_PHASE_NAME = ['SOLIVM GLACIEI', 'TRES FACIES', 'IMPERATOR ABYSSI'];
function bossBar(c, y, left, right, t, blackOn) {
  if (!boss.active) return;
  const p = PALS[1], paper = '#F6F1E3', black = '#0B0A07';
  const bg = blackOn ? black : paper;
  const fg = blackOn ? paper : p.dark;
  const accent = blackOn ? paper : p.ink;
  const w = right - left;
  const u = clamp01(boss.maxHp > 0 ? boss.hp / boss.maxHp : 0);
  const hurt = !view.reduced && boss.hurtT < 0.08;
  const ph = Math.max(1, Math.min(3, boss.phase || 1));
  const title = boss.dead ? 'LVCIFER · CECIDIT' : `LVCIFER · GRADVS ${BOSS_PHASE_ROMAN[ph - 1]}`;
  const sub = boss.dead ? 'VICTVS' : `${BOSS_PHASE_NAME[ph - 1]} · ${Math.ceil(u * 100)}%`;

  box(c, left - 4, y - 1, w + 8, 25, bg);
  c.strokeStyle = fg; c.lineWidth = 0.8;
  c.strokeRect(left - 4, y - 1, w + 8, 25);

  text(c, title, left, y + 9, 'bold 9px ' + SANS, fg, 'left', 1.0);
  text(c, sub, right, y + 9, fit('bold', 8.5, sub, Math.max(90, w - 118), 0.4, SANS).font, accent, 'right', 0.4);

  const by = y + 13, bh = 8;
  box(c, left, by, w, bh, fg);
  box(c, left + 1, by + 1, w - 2, bh - 2, bg);
  const fw = (w - 2) * u;
  if (fw > 0.5) box(c, left + 1, by + 1, fw, bh - 2, hurt ? bg : accent);
  for (const cut of [1 / 3, 2 / 3]) {
    const nx = left + 1 + (w - 2) * cut;
    box(c, nx - 0.75, by, 1.5, bh, cut <= u && !hurt ? bg : fg);
  }
  void t;
}

export function runHUD(c, pal, t, alpha = 1) {
  const p = PALS[pal], L = view.L, T = view.T, pl = world.player;
  const a0 = c.globalAlpha; c.globalAlpha = alpha;
  if (scoreN !== world.score) { scoreN = world.score; scoreS = fmt(scoreN); }
  const sf = fit('bold', 26, scoreS, 132).font;
  if (world.phase === 'red' && ecstasy.active) {
    const x0 = L + 16, x1 = 374 - view.R;
    box(c, 0, 0, W, T + 70, '#0B0A07');
    const bone = '#F6F1E3';
    text(c, 'DAEMON', L + 16, T + 32, 'bold 21px ' + SERIF, bone, 'left', 0.6);
    text(c, scoreS, W / 2, T + 32, sf, bone);
    text(c, ecstasy.kills + ' CAEDES', L + 16, T + 53, 'bold 11px ' + SANS, bone, 'left', 1);
    text(c, Math.max(0, ECSTASY.time - ecstasy.t).toFixed(1) + ' s', W / 2, T + 53, 'italic 16px ' + SERIF, bone);
    demonFuse(c, T + 66, x0, x1);
    if (!transitioning() && boss.active) bossBar(c, T + 72, x0, x1, t, true);
    if (ecstasy.t < 0.72) {
      const dt = ecstasy.t;
      const y = view.H * (pl.y < view.H / 2 ? 0.72 : 0.33);
      c.save();
      c.globalAlpha *= clamp01((0.72 - dt) / 0.23);
      c.translate(W / 2, y);
      if (!view.reduced) c.rotate(-0.055);
      box(c, -162, -41, 324, 76, '#0B0A07');
      for (const dy of [-37, 30]) box(c, -157, dy, 314, 1, bone);
      text(c, 'M O D V S', 0, -21, 'bold 11px ' + SANS, bone, 'center', 2);
      text(c, 'DAEMONIVM', 0, 21, fit('bold', 53, 'DAEMONIVM', 305, 1).font, bone, 'center', 1);
      c.restore();
    }
    corner(c, { ink: bone, dark: bone }, 'pause', 'Pausa', UI.pause.w, UI.pause.h);
    debugAudio(c, 'black', view.H - view.B - 8);
    c.globalAlpha = a0;
    return;
  }
  band(c, p);
  // vida
  const life = Math.max(0, Math.min(100, Math.ceil(pl.life))), w = 104;
  text(c, lifeLabel[life], L + 16, T + 24, 'bold 12px ' + SANS, p.dark, 'left', 0.6);
  box(c, L + 16, T + 33, w, 7, p.ink); box(c, L + 17, T + 34, w - 2, 5, p.paper); box(c, L + 16, T + 33, w * life / 100, 7, p.ink);
  for (let i = 1; i <= 3; i++) box(c, L + 16 + i * w / 4, T + 33, 1, 7, i * 25 <= life ? p.paper : p.ink);
  // tira de busca
  const lv = world.level, part = heatProgress();
  for (let i = 0; i < 5; i++) {
    const x = L + 16 + i * 13, y = T + 45;
    const stamp = i === lv - 1 && world.levelStamp > 0 && !view.reduced;
    for (let pass = stamp ? 0 : 1; pass < 2; pass++) {
      const o = pass ? 0 : 2;
      c.globalAlpha = alpha * (pass ? 1 : 0.5);
      box(c, x + o, y + o, 10, 10, p.dark); box(c, x + 1 + o, y + 1 + o, 8, 8, p.paper);
      if (i < lv) box(c, x + 1 + o, y + 1 + o, 8, 8, p.dark);
      else if (i === lv) for (let j = 0; j < 8 * part; j += 2) box(c, x + 1 + j + o, y + 1 + o, 1, 8, p.ink);
    }
  }
  c.globalAlpha = alpha;
  text(c, 'VIGILES', L + 84, T + 53, 'bold 9px ' + SANS, p.dark, 'left', 0.6);
  // marcador, cadena
  text(c, scoreS, W / 2, T + 25, sf, p.dark);
  if (world.bonusT > 0 && world.phase === 'red') {
    if (bonusN !== world.bonus) { bonusN = world.bonus; bonusS = '+' + fmt(bonusN); }
    const bx = W / 2 + widthOf(sf, scoreS) / 2 + 5;
    const space = UI.corner.x - view.R - UI.pause.w / 2 - bx;
    if (space > 24) text(c, bonusS, bx, T + 22, fit('italic', 16, bonusS, space).font, p.ink, 'left');
  }
  if (pal === 1) {
    const m = Math.min(CHAIN.maxMult, 1 + Math.floor(world.chain / CHAIN.per));
    text(c, world.frenzy ? 'FVROR  ×5' : MULT[m], W / 2, T + 39, 'bold 11px ' + SANS, p.dark, 'center', 0.6);
    const uw = 78 * (world.chain ? world.chainT / CHAIN.time : 0);
    box(c, W / 2 - uw / 2, T + 42, uw, 2, p.ink);
  }
  corner(c, p, 'pause', 'Pausa', UI.pause.w, UI.pause.h);
  // regla de fase: INSANIA en rojo (parpadeo a 4 Hz bajo 0,25), TENSIO en la huida
  const x0 = L + 16, x1 = 374 - view.R, y = T + 64, v = pal === 1 ? world.madness : Math.min(1, world.flightT / 10);
  box(c, x0, y + 1, x1 - x0, 0.8, p.ink);
  const blink = !view.reduced && pal === 1 && world.madness < 0.25 && Math.floor(t * 8) % 2;
  if (!blink) box(c, x0, y, (x1 - x0) * v, 3, p.dark);
  text(c, pal === 1 ? 'INSANIA' : 'TENSIO', x1, T + 61, 'bold 9px ' + SANS, p.dark, 'right', 0.6);
  if (!transitioning() && boss.active) {
    text(c, 'IX · COCYTVS · IMPERATOR', W / 2, T + 61, 'bold 8px ' + SANS, p.dark, 'center', 0.9);
    bossBar(c, T + 72, x0, x1, t, false);
  }
  roomHUD(c, p, alpha, t);
  if (!transitioning() && (world.phase === 'red' || world.phase === 'flight')) combatHUD(c, pal, t, exitsOpen() && current()?.exits[0]?.side === 'N');
  debugAudio(c, pal, view.H - view.B - 24);
  c.globalAlpha = a0;
}
const MULT = ['×0', '×1', '×2', '×3', '×4', '×5'];

export function revealBand(c, alpha) {
  const p = PALS[0];
  band(c, p); box(c, 14 + view.L, view.T + UI.rule, 362 - view.L - view.R, 0.8, p.ink);
  const a = c.globalAlpha; c.globalAlpha = alpha;
  const f = fit('italic', 36, 'Homines erant.', 330 - view.L - view.R);
  text(c, 'Homines erant.', W / 2, view.T + 44, f.font, p.dark);
  c.globalAlpha = a;
}

export function victoryBand(c, alpha, t = 0) {
  const T = view.T, H = view.H, a = c.globalAlpha;
  const gold = '#F2C14E', bone = '#F6F1E3', night = '#0B0A07';
  c.globalAlpha = clamp01(alpha) * 0.94;
  box(c, 0, 0, W, T + UI.band, night);
  c.globalAlpha = clamp01(alpha);
  box(c, 14 + view.L, T + UI.rule, 362 - view.L - view.R, 1, gold);
  text(c, 'INFERNVM CONFECTVM · PROVIDENTIA', W / 2, T + 22, 'bold 9.5px ' + SANS, gold, 'center', 1.8);
  const quote = '«Et inde exivimus iterum visuri stellas.»';
  const f = fit('italic', 21, quote, 344 - view.L - view.R);
  text(c, quote, W / 2, T + 50, f.font, bone);

  if (world.phase === 'victory') {
    const cy = H * 0.62;
    const pulse = view.reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 2.6);
    c.globalAlpha = clamp01(alpha) * pulse;
    box(c, W / 2 - 44, cy - 30, 88, 0.8, gold);
    text(c, 'IX / IX CIRCVLI · LVCIFER VICTVS', W / 2, cy - 10, 'bold 10px ' + SANS, gold, 'center', 1.9);
    const it = 'Per aspera ad stellas';
    text(c, it, W / 2, cy + 16, fit('italic', 20, it, 326 - view.L - view.R).font, bone);
    box(c, W / 2 - 44, cy + 32, 88, 0.8, gold);
  }
  c.globalAlpha = a;
}

// ── Mando ──
export function drawJoy(c, pal) {
  if (!joy.active) return;
  const p = PALS[pal], a = c.globalAlpha;
  c.globalAlpha = UI.joy.alpha; c.setLineDash(DASH_JOY);
  c.beginPath(); c.arc(joy.ox, joy.oy, UI.joy.ring, 0, 2 * PI); c.lineWidth = 1.5; c.strokeStyle = p.ink; c.stroke();
  c.setLineDash(NO_DASH); c.beginPath(); c.arc(joy.x, joy.y, UI.joy.knob, 0, 2 * PI); c.fillStyle = p.ink; c.fill();
  c.globalAlpha = a;
}

// ── Portada: una prensa hidráulica estampa el logotipo ──
// Tiempos en ms. `fall` es la bajada de la platina y main.js la iguala a SLAM_LEAD del sonido, que
// suena durante esa bajada; todo lo demás cuenta desde el impacto I = fall.
export const SLAM = { fall: 200, flash: 30, stick: 70, lift: 150, shake: 520, amp: 16, settle: 150, dust: 620, record: 300, warn: 360, start: 440, sound: 500, done: 560 };
// Reloj visible (sustituible en pruebas para fotografiar cuadros exactos del golpe).
export const clock = { now: () => performance.now() };
const slam = { t0: -1, fired: false, seed: 1, fx: null, fxKey: '', bake: null, shade: null, shadeS: 0 };
let onImpact = null;
export function setSlamHook(fn) { onImpact = fn; }
export function startSlam() { slam.t0 = clock.now(); slam.fired = false; slam.seed = (slam.seed * 7 + 3) % 997; slam.fx = null; }
export const slamDone = () => slam.t0 >= 0 && clock.now() - slam.t0 >= SLAM.fall + SLAM.done;

const LOGO = 'Insanity';
// El logotipo llena el ancho: hasta 118 px, ajustado a la medida útil (nunca menos de los 80 de antes en 390).
const logoFit = () => fit('bold', 118, LOGO, W - 44 - view.L - view.R, -6);
const PH = 160; // alto de la platina (sin vástagos)

function geom() {
  const lf = logoFit(), base = view.H * 0.26, lw = widthOf(lf.font, LOGO, lf.spacing);
  const x0 = W / 2 - lw / 2, x1 = W / 2 + lw / 2, top = base - lf.px * 0.68, desc = base + lf.px * 0.22, E = desc + 8;
  return { lf, base, x0, x1, top, desc, E, mx0: 9 + view.L, mx1: W - 9 - view.R, my0: top - 16, my1: E };
}

// ── Lo que deja cada golpe (semilla nueva cada vez): chorros, hilos, polvo, grietas, brillos ──
function makeFx(g) {
  const r = rng(911 + slam.seed * 131), cx = W / 2;
  const squirts = [], strings = [], dust = [], cracks = [];
  // tinta exprimida: la plancha aplasta las letras y la tinta sale disparada en chorros gruesos, radiales
  // desde el contorno, más largos hacia los lados (por donde escapa la presión); ninguno alcanza el récord
  const floor = view.H * 0.34 - 24;
  for (let i = 0; i < 20; i++) {
    const x = g.x0 + 8 + (g.x1 - g.x0 - 16) * r(), k = (x - cx) / (cx - g.x0), down = i % 5 !== 2;
    const a = (down ? PI / 2 - k * (0.6 + r() * 0.5) : -PI / 2 + k * (0.5 + r() * 0.6)) + (r() - 0.5) * 0.5;
    const y = down ? g.base - 1 - r() * 3 : g.top + r() * 6, dx = Math.cos(a), dy = Math.sin(a);
    let len = (12 + r() * r() * 34 + (r() < 0.25 ? 30 : 0)) * (1 + 0.6 * Math.abs(k));
    if (dy > 0) len = Math.min(len, (floor - y) / (dy + 0.25));
    squirts.push({ x, y, dx, dy, len, w: 2.6 + r() * 4.2, sag: down ? 0.1 + r() * 0.15 : 0.05, delay: r() * 18 });
  }
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1, a = (side > 0 ? 0 : PI) + (r() - 0.4) * 0.7 * side;
    squirts.push({ x: side > 0 ? g.x1 - 6 : g.x0 + 6, y: g.top + r() * (g.base - g.top), dx: Math.cos(a), dy: Math.sin(a), len: Math.min(side > 0 ? W - g.x1 : g.x0, 12 + r() * 26), w: 2.6 + r() * 2.8, sag: 0.2, delay: r() * 12 });
  }
  for (const s of squirts) { s.wob = (r() - 0.5) * 2; s.beads = []; for (let j = 0, n = 2 + Math.floor(r() * 3); j < n; j++) s.beads.push({ d: 0.78 + j * 0.09 + r() * 0.05, r: Math.max(0.5, s.w * (0.34 - j * 0.07) * (0.7 + r() * 0.6)) }); }
  // hilos de tinta entre la plancha y las letras al despegar
  for (let i = 0; i < 30; i++) strings.push({ x: g.x0 + 6 + r() * (g.x1 - g.x0 - 12), y: g.base - r() * (g.base - g.top) * 0.95, max: 50 + r() * 70, w: 1.4 + r() * 2.2, lean: (r() - 0.5) * 0.25 });
  // polvo, fibras y copos de papel expulsados por debajo del borde
  for (let i = 0; i < 90; i++) {
    const x = r() * W, d = (x - cx) / cx, side = Math.abs(d) < 0.08 ? (r() < 0.5 ? -1 : 1) : Math.sign(d);
    const spd = 240 + r() * 920, kind = r();
    dust.push({ x, y: g.E + r() * 3, vx: side * spd * (0.35 + 0.65 * Math.min(1, Math.abs(d) + 0.25)), vy: 20 + r() * 260, len: 2.5 + r() * 7, rot: r() * PI, spin: (r() - 0.5) * 14, kind: kind < 0.45 ? 0 : kind < 0.88 ? 1 : 2, sz: 0.7 + r() * 1.3 });
  }
  // grietas que salen de las esquinas de la huella de la plancha
  const corners = [[g.mx0, g.my1, -1, 1], [g.mx1, g.my1, 1, 1], [g.mx0, g.my0, -1, -1], [g.mx1, g.my0, 1, -1], [cx + (r() - 0.5) * 80, g.my1, 0, 1]];
  for (const [x, y, sx, sy] of corners) {
    const n = 2 + Math.floor(r() * 2);
    for (let b = 0; b < n; b++) {
      let a = Math.atan2(sy, sx || (r() - 0.5)) + (r() - 0.5) * 1.1, px = x, py = y; const pts = [px, py];
      for (let j = 0, m = 3 + Math.floor(r() * 4); j < m; j++) { a += (r() - 0.5) * 0.9; const l = 3 + r() * 7; px += Math.cos(a) * l; py += Math.sin(a) * l; pts.push(px, py); }
      cracks.push(pts);
    }
  }
  slam.fx = { squirts, strings, dust, cracks, glint: bakeGlints(g, r) };
}

// Brillo de tinta fresca: rayas de papel y un filo de luz arriba a la izquierda, sólo dentro de las letras.
function bakeGlints(g, r) {
  const s = view.s, lf = g.lf, hh = lf.px * 1.4, mk = () => { const a = document.createElement('canvas'); a.width = Math.ceil(W * s); a.height = Math.ceil(hh * s); const x = a.getContext('2d'); x.scale(s, s); return [a, x]; };
  const [a, x] = mk(), [b, y] = mk(), paper = PALS[0].paper;
  text(x, LOGO, W / 2, lf.px, lf.font, '#000', 'center', lf.spacing);
  x.globalCompositeOperation = 'source-in'; x.strokeStyle = paper; x.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const gx = g.x0 + r() * (g.x1 - g.x0), gy = lf.px - r() * lf.px * 0.66, l = 3 + r() * 9;
    x.lineWidth = 0.6 + r() * 1.4; x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + l * 0.5, gy - l * 0.86); x.stroke();
  }
  text(y, LOGO, W / 2, lf.px, lf.font, paper, 'center', lf.spacing);
  y.globalCompositeOperation = 'destination-out'; text(y, LOGO, W / 2 + 1.3, lf.px + 1.5, lf.font, '#000', 'center', lf.spacing);
  x.globalCompositeOperation = 'source-over'; x.globalAlpha = 0.7; x.drawImage(b, 0, 0, W, hh);
  return { a, h: hh, dy: -lf.px };
}

// ── La platina: losa de tinta maciza, grabada a buril, con pernos, placa, banda de peligro ──
function platen(inv) {
  const B = slam.bake;
  if (!B || B.s !== view.s) slam.bake = { s: view.s, n: bakePlaten(false), i: bakePlaten(true) };
  return inv ? slam.bake.i : slam.bake.n;
}
function bakePlaten(inv) {
  const p = PALS[0], s = view.s, a = document.createElement('canvas');
  a.width = Math.ceil(W * s); a.height = Math.ceil(PH * s);
  const g = a.getContext('2d'); g.scale(s, s);
  const ink = inv ? p.paper : p.dark, cut = inv ? p.dark : p.paper, r = rng(4242), body = PH - 34;
  box(g, 0, 0, W, PH, ink);
  // tallas horizontales del buril: gruesas donde el acero coge la luz, finas en la sombra
  g.fillStyle = cut;
  for (let y = 4; y < body - 2; y += 2.4) {
    const v = y / body, k = 0.85 * Math.exp(-(((v - 0.2) / 0.13) ** 2)) + 0.35 * Math.exp(-(((v - 0.8) / 0.07) ** 2)) + 0.03;
    const lw = 0.12 + 0.95 * k;
    for (let x = -r() * 30; x < W;) { const len = 16 + r() * 150 * (0.25 + k); g.globalAlpha = Math.min(1, 0.35 + k); g.fillRect(x, y, len, lw); x += len + 1.5 + r() * 10 * (1 - k); }
  }
  g.globalAlpha = 1;
  // juntas de las tres placas
  for (const x of [W * 0.34, W * 0.66]) { box(g, x - 1.6, 0, 3.2, body, ink); box(g, x + 1.6, 0, 0.7, body, cut); }
  // bisel superior
  box(g, 0, 0, W, 1.3, cut); box(g, 0, 1.3, W, 1.6, ink);
  // pernos de cabeza hexagonal con arandela
  const bolt = (x, y) => {
    g.beginPath(); g.arc(x, y, 6.4, 0, 2 * PI); g.fillStyle = ink; g.fill(); g.strokeStyle = cut; g.lineWidth = 0.7; g.stroke();
    g.beginPath(); for (let i = 0; i < 6; i++) { const t = PI / 6 + i * PI / 3; g.lineTo(x + 4.6 * Math.cos(t), y + 4.6 * Math.sin(t)); } g.closePath();
    g.fillStyle = ink; g.fill(); g.lineWidth = 0.8; g.stroke();
    g.beginPath(); g.arc(x - 0.6, y - 0.6, 2.9, PI * 0.95, PI * 1.55); g.lineWidth = 1.3; g.stroke();
  };
  for (let x = 18; x < W; x += 44) { bolt(x, 12); bolt(x, body - 11); }
  // placa de fabricante
  const lx = W / 2 - 66, ly = 34;
  box(g, lx, ly, 132, 30, ink); g.strokeStyle = cut; g.lineWidth = 1; g.strokeRect(lx + 0.5, ly + 0.5, 131, 29); g.lineWidth = 0.4; g.strokeRect(lx + 3, ly + 3, 126, 24);
  text(g, 'PRELVM HYDRAVLICVM', W / 2, ly + 15, 'bold 8px ' + SANS, cut, 'center', 1.6);
  text(g, 'CC T  ·  N. XVII', W / 2, ly + 24, 'bold 7px ' + SANS, cut, 'center', 1.4);
  // banda de peligro
  const y0 = body, y1 = PH - 9;
  box(g, 0, y0, W, 1.1, cut); box(g, 0, y1 - 1.1, W, 1.1, cut);
  g.save(); g.beginPath(); g.rect(0, y0 + 2.6, W, y1 - y0 - 5.2); g.clip(); g.fillStyle = cut;
  for (let x = -40; x < W + 40; x += 17) { g.beginPath(); g.moveTo(x, y1); g.lineTo(x + 8.5, y1); g.lineTo(x + 8.5 + 22, y0); g.lineTo(x + 22, y0); g.closePath(); g.fill(); }
  g.restore();
  // cara inferior: una talla de luz junto al filo
  g.globalAlpha = 0.75; box(g, 0, PH - 4.5, W, 0.6, cut); g.globalAlpha = 1;
  return a;
}
// Vástagos de los pistones: salen por arriba de la página.
function rods(c, ink, cut, y) {
  if (y < -30) return;
  for (const cx of [W * 0.2, W * 0.8]) {
    box(c, cx - 13, -40, 26, y + 40, ink);
    box(c, cx - 9.5, -40, 2.2, y + 40, cut); box(c, cx - 5.8, -40, 1, y + 40, cut); box(c, cx - 3.4, -40, 0.45, y + 40, cut); box(c, cx + 8.5, -40, 0.5, y + 40, cut);
    box(c, cx - 23, y - 14, 46, 14, ink); c.strokeStyle = cut; c.lineWidth = 0.8; c.strokeRect(cx - 22.5, y - 13.5, 45, 13);
    box(c, cx - 22, y - 10, 44, 0.6, cut);
    for (const bx of [-16, 16]) { c.beginPath(); c.arc(cx + bx, y - 5, 2, 0, 2 * PI); c.fillStyle = cut; c.fill(); }
  }
}
// Sombra arrojada bajo el filo durante la bajada: trama de puntos que engorda hacia el filo.
function shade(p) {
  if (slam.shade && slam.shadeS === view.s) return slam.shade;
  const s = view.s, h = 40, a = document.createElement('canvas');
  a.width = Math.ceil(W * s); a.height = Math.ceil(h * s);
  const g = a.getContext('2d'); g.scale(s, s); g.fillStyle = p.dark;
  const step = 3.6, cs = Math.cos(PI / 8), sn = Math.sin(PI / 8);
  for (let v = -W; v < h + 40; v += step) for (let u = -40; u < W + 80; u += step) {
    const x = u * cs - v * sn, y = u * sn + v * cs; if (x < -3 || x > W + 3 || y < -3 || y > h + 3) continue;
    const k = Math.pow(clamp01(1 - y / h), 1.6), rad = 0.2 + 1.7 * k;
    g.beginPath(); g.arc(x, y, rad, 0, 2 * PI); g.fill();
  }
  slam.shade = a; slam.shadeS = s;
  return a;
}

function stampIn(c, ms, at, draw) {
  if (ms < at) return false;
  if (ms < at + 50 && !view.reduced) { const a = c.globalAlpha; c.globalAlpha = 0.35; c.translate(1.5, -1); draw(); c.translate(-1.5, 1); c.globalAlpha = a; }
  draw();
  return true;
}

function squirt(c, s, grow) {
  // espina curvada por la gravedad; el chorro se afila hasta el 72 % y después se rompe en gotas decrecientes
  const L = s.len * grow, N = 8, pts = [];
  const at = u => { const d = s.len * u * grow; return [s.x + s.dx * d + s.wob * Math.sin(u * 5) * d * 0.06, s.y + s.dy * d + s.sag * d * u]; };
  for (let i = 0; i <= N; i++) pts.push(at(0.72 * i / N));
  c.beginPath();
  const edge = sgn => { for (let i = sgn > 0 ? 0 : N; sgn > 0 ? i <= N : i >= 0; i += sgn) {
    const j = Math.min(N - 1, i), [ax, ay] = pts[j], [bx, by] = pts[j + 1], l = Math.hypot(bx - ax, by - ay) || 1, w = (s.w / 2) * (1 - i / N) ** 0.85;
    c.lineTo(pts[i][0] - (by - ay) / l * w * sgn, pts[i][1] + (bx - ax) / l * w * sgn);
  } };
  edge(1); edge(-1); c.closePath(); c.fill();
  c.beginPath(); c.arc(s.x, s.y, s.w * 0.6, 0, 2 * PI); c.fill();
  if (L > 4) for (const b of s.beads) { if (b.d > grow + 0.05) continue; const [x, y] = at(b.d); c.beginPath(); c.arc(x, y, b.r, 0, 2 * PI); c.fill(); }
}

function plateMark(c, p, g) {
  const { mx0, mx1, my0, my1 } = g, w = mx1 - mx0, h = my1 - my0, a = c.globalAlpha;
  // huella hundida, luz arriba a la izquierda: paredes superior e izquierda en sombra, inferior y derecha con luz
  c.globalAlpha = a * 0.045; box(c, mx0, my0, w, h, p.ink);
  c.globalAlpha = a * 0.6; box(c, mx0, my0, w, 1.1, p.dark); box(c, mx0, my0, 1.1, h, p.dark);
  c.globalAlpha = a; box(c, mx0 + 1.1, my1 - 1.6, w - 1.1, 1.4, p.paper); box(c, mx1 - 1.6, my0 + 1.1, 1.4, h - 1.1, p.paper);
  c.globalAlpha = a * 0.35; box(c, mx0, my1, w + 0.8, 0.7, p.dark); box(c, mx1, my0, 0.7, h, p.dark);
  c.globalAlpha = a;
}

export function title(c, best, soundOn, t) {
  const p = PALS[0], H = view.H, red = view.reduced;
  if (slam.t0 < 0) startSlam();
  let ms = clock.now() - slam.t0;
  const I = red ? 0 : SLAM.fall;
  if (red) ms = Math.max(ms, SLAM.done + SLAM.dust);
  // El sonido se programa en el reloj de audio en el primer cuadro, con el impacto a I ms: la bajada
  // hidráulica (SLAM_LEAD) suena mientras cae la platina y el golpe coincide con el cuadro del impacto.
  if (!slam.fired) { slam.fired = true; if (onImpact) try { onImpact(Math.max(0, I - ms) / 1000); } catch (_) { /* el sonido nunca bloquea */ } }
  const g = geom(), key = H + '|' + view.s + '|' + g.lf.font;
  if (!slam.fx || slam.fxKey !== key) { makeFx(g); slam.fxKey = key; }
  const fx = slam.fx, q = ms - I, R = SLAM.stick;

  // filo inferior de la platina
  let edge = null;
  if (!red) {
    if (q < 0) { const u = ms / I; edge = -14 + (g.E + 14) * u ** 2.6; }
    else if (q < R) edge = g.E - (q > 35 ? 3 * Math.sin(PI / 2 * (q - 35) / (R - 35)) : 0);   // se queda pegada
    else if (q < R + SLAM.lift) { const u = (q - R) / SLAM.lift; edge = g.E - 3 - (g.E + 24) * u ** 1.7; }
  }
  // sacudida de página: hunde, rebota, vibra; y el registro de la calle salta
  let sx = 0, sy = 0, rx = 0, ry = 0;
  if (!red && q >= 0 && q < SLAM.shake) {
    const tt = q / 1000, env = Math.exp(-tt / 0.1) * (1 - q / SLAM.shake), e2 = Math.exp(-tt / 0.16);
    sy = SLAM.amp * env * Math.cos(2 * PI * 15 * tt); sx = 0.5 * SLAM.amp * env * Math.sin(2 * PI * 22 * tt + 0.9);
    rx = 9 * e2 * Math.cos(2 * PI * 9 * tt); ry = -6 * e2 * Math.cos(2 * PI * 11 * tt + 0.4);
  }
  // la figura sale despedida por el golpe y cae
  const cell = getCel(0, 0, 1, 1), hs = cell.s / 2, foot = cell.foot;
  let hop = red ? 0 : 0.5 + 0.5 * Math.sin(t * PI), rot = 0, sq = 1;
  if (!red && q >= 0 && q < 420) {
    const tt = q / 1000;
    if (tt < 0.3) { hop += 520 * tt - 1735 * tt * tt; rot = -0.8 * Math.sin(PI * tt / 0.3); }
    else { const u = (tt - 0.3) / 0.12; hop += 6 * Math.sin(PI * Math.min(1, u)); rot = 0.1 * Math.sin(PI * Math.min(1, u)); if (u < 0.35) sq = 0.8 + 0.2 * u / 0.35; }
  }
  const fxp = view.C.x, fyp = view.C.y + foot;

  // cuadro del impacto: plancha invertida, la página en tinta
  if (!red && q >= 0 && q < SLAM.flash) {
    box(c, -30, -30, W + 60, H + 60, p.dark);
    c.save(); c.translate(sx, sy);
    c.save(); c.translate(fxp, fyp - hop); c.drawImage(cell.paper, -hs, -hs - foot, cell.s, cell.s); c.restore();
    c.strokeStyle = p.paper; c.lineWidth = 0.8; c.beginPath();
    for (const d of fx.dust) if (d.kind === 0) { c.moveTo(d.x, d.y); c.lineTo(d.x + d.vx * 0.03, d.y + d.vy * 0.015); }
    c.stroke();
    rods(c, p.paper, p.dark, g.E - PH); c.drawImage(platen(true), 0, g.E - PH, W, PH);
    c.restore();
    return;
  }

  box(c, 0, 0, W, H, p.paper);
  c.save(); c.translate(sx, sy);
  // la calle, fuera de registro con el golpe
  c.globalAlpha = 0.18; c.drawImage(floors[0], rx, ry, W, H);
  if (!red && q >= 0 && q < 240) { c.globalAlpha = 0.12 * (1 - q / 240); c.drawImage(floors[0], -rx * 1.4, -ry * 1.4 + 4, W, H); }
  c.globalAlpha = 1;
  if (q >= 0) {
    plateMark(c, p, g);
    c.strokeStyle = p.dark; c.lineWidth = 0.7; c.globalAlpha = 0.75; c.beginPath();
    for (const pts of fx.cracks) { c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); }
    c.stroke(); c.globalAlpha = 1;
  }
  // figura y su sombra en el suelo
  if (hop > 3) { c.globalAlpha = 0.22; c.beginPath(); c.ellipse(fxp, fyp, 11 * Math.max(0.35, 1 - hop / 70), 3.4, 0, 0, 2 * PI); c.fillStyle = p.ink; c.fill(); c.globalAlpha = 1; }
  c.save(); c.translate(fxp, fyp - hop); c.rotate(rot); c.scale(1, sq); c.drawImage(cell.art, -hs, -hs - foot, cell.s, cell.s); c.restore();

  if (q >= 0) {
    // tinta exprimida (queda impresa)
    c.fillStyle = p.dark;
    for (const s of fx.squirts) { const u = clamp01((q - s.delay) / 70); if (u > 0) squirt(c, s, red ? 1 : 1 - (1 - u) ** 3); }
    // logotipo: sobreentintado y fuera de registro al destaparse; se asienta en SLAM.settle
    const v = red ? 1 : clamp01((q - R - 40) / SLAM.settle), k = (1 - v) ** 2;
    if (k > 0.01) { c.globalAlpha = 0.45 * (1 - v); logo(c, g.lf, g.base, 3.5 * k, -2.2 * k, p.ink, 0); c.globalAlpha = 1; }
    logo(c, g.lf, g.base, 0, 0, p.dark, 0.5 + 2.6 * k);
    const ga = q < R + 40 ? 0.95 : 0.3 + 0.65 * (1 - clamp01((q - R - 40) / 900));
    c.globalAlpha = ga; c.drawImage(fx.glint.a, 0, g.base + fx.glint.dy, W, fx.glint.h); c.globalAlpha = 1;
  }
  if (edge !== null) {
    // película pegada mientras la platina se resiste y hilos que se estiran y se parten al soltarse
    c.strokeStyle = p.dark;
    if (q >= 35 && q < R) {
      c.lineWidth = 0.7; c.beginPath();
      for (let x = g.x0 - 6; x < g.x1 + 6; x += 3.3) { c.moveTo(x, edge); c.lineTo(x + Math.sin(x) * 0.6, g.E + 0.5); }
      c.stroke();
    }
    if (q >= R) for (const s of fx.strings) {
      const len = s.y - edge;
      if (len <= 0) continue;
      if (len < s.max) {
        const th = s.w * (1 - len / s.max) ** 0.6 + 0.4;
        c.beginPath(); c.moveTo(s.x, s.y); c.quadraticCurveTo(s.x + s.lean * len, s.y - len * 0.5, s.x + s.lean * len * 0.5, edge);
        c.strokeStyle = p.paper; c.lineWidth = th + 1.6; c.stroke(); c.strokeStyle = p.dark; c.lineWidth = th; c.stroke();
        c.fillStyle = p.dark; c.beginPath(); c.arc(s.x + s.lean * len * 0.5, edge, th * 1.2, 0, 2 * PI); c.fill();
      } else if (len < s.max + 40) {
        // roto: una gota cuelga del filo y otra vuelve a la letra
        c.fillStyle = p.dark; c.lineWidth = s.w * 0.6;
        c.beginPath(); c.moveTo(s.x, edge); c.lineTo(s.x, edge + 5); c.stroke();
        c.beginPath(); c.arc(s.x, edge + 5.5, s.w * 0.7, 0, 2 * PI); c.fill();
      }
    }
    if (q < 0) { const u = ms / I, sh = shade(p); c.globalAlpha = 0.15 + 0.6 * u * u; c.drawImage(sh, 0, edge, W, 30 + 30 * (1 - u)); c.globalAlpha = 1; }
    rods(c, p.dark, p.paper, edge - PH);
    c.drawImage(platen(false), 0, edge - PH, W, PH);
  }
  // polvo, fibras y copos de papel barridos hacia los lados
  if (!red && q >= 0 && q < SLAM.dust) {
    const tt = q / 1000, k = 7, dr = (1 - Math.exp(-k * tt)) / k, fall = 140 * tt * tt, a = 1 - q / SLAM.dust;
    if (q < 110) {
      c.globalAlpha = 0.5 * (1 - q / 110); c.strokeStyle = p.ink; c.lineWidth = 0.5; c.beginPath();
      for (let i = 0; i < fx.dust.length; i += 3) { const d = fx.dust[i]; c.moveTo(d.x + d.vx * dr * 0.35, d.y); c.lineTo(d.x + d.vx * dr, d.y + d.vy * dr + fall); }
      c.stroke();
    }
    c.globalAlpha = 0.85 * a; c.strokeStyle = p.dark; c.fillStyle = p.dark; c.lineWidth = 0.7; c.beginPath();
    for (const d of fx.dust) {
      const x = d.x + d.vx * dr, y = d.y + d.vy * dr + fall;
      if (d.kind === 0) { const an = d.rot + d.spin * tt, ux = Math.cos(an) * d.len / 2, uy = Math.sin(an) * d.len / 2; c.moveTo(x - ux, y - uy); c.lineTo(x + ux, y + uy); }
      else if (d.kind === 1) c.rect(x, y, d.sz, d.sz);
    }
    c.stroke(); c.fill();
    c.lineWidth = 0.5;
    for (const d of fx.dust) if (d.kind === 2) {
      const x = d.x + d.vx * dr, y = d.y + d.vy * dr + fall;
      c.save(); c.translate(x, y); c.rotate(d.rot + d.spin * tt); c.fillStyle = p.paper; c.fillRect(-d.sz * 1.6, -d.sz, d.sz * 3.2, d.sz * 2); c.strokeRect(-d.sz * 1.6, -d.sz, d.sz * 3.2, d.sz * 2); c.restore();
    }
    c.globalAlpha = 1;
  }
  c.restore();

  // el resto de la página se estampa después, por orden
  const who = loadName(), rec = who ? `Apex · ${fmt(best)} · ${who}` : 'Apex · ' + fmt(best);
  stampIn(c, q, SLAM.record, () => text(c, rec, W / 2, H * 0.34, fit('italic', 22, rec, W - 40 - view.L - view.R).font, p.dark));
  stampIn(c, q, SLAM.warn, () => text(c, 'VIS GRAPHICA EXTREMA', W / 2, H - view.B - 164, 'bold 10px ' + SANS, p.dark, 'center', 2.2));
  if (q >= SLAM.start) stampIn(c, q, SLAM.start, () => primary(c, p, 'start', 'Incipe'));
  if (q >= SLAM.sound) stampIn(c, q, SLAM.sound, () => secondary(c, p, 'sound', soundOn ? 'Sonus · Ita' : 'Sonus · Non'));
  // los botones se registran una sola vez aunque el doble registro los dibuje dos veces
  dedupe();
  debugAudio(c, 0, H - view.B - 6);
}
function dedupe() { for (let i = btns.length - 1; i > 0; i--) if (btns.findIndex(b => b.id === btns[i].id) < i) btns.splice(i, 1); }
function logo(c, lf, base, dx, dy, color, stroke) {
  c.font = lf.font; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  if (hasSpacing) c.letterSpacing = lf.spacing + 'px';
  c.fillStyle = color; c.fillText(LOGO, W / 2 + dx, base + dy);
  if (stroke > 0) { c.strokeStyle = color; c.lineWidth = stroke; c.lineJoin = 'round'; c.strokeText(LOGO, W / 2 + dx, base + dy); }
  if (hasSpacing) c.letterSpacing = '0px';
}

// ── Pliegos ──
function sheet(c, p, y0, y1) {
  const x0 = W / 2 - 165;
  box(c, x0, y0, 330, y1 - y0, p.paper);
  c.strokeStyle = p.dark; c.lineWidth = 1.2; c.strokeRect(x0, y0, 330, y1 - y0);
  c.lineWidth = 0.5; c.strokeRect(x0 + 4, y0 + 4, 322, y1 - y0 - 8);
}
export function result(c, r) {
  const p = PALS[0], H = view.H;
  const rooms = r.rooms?.rooms || [];
  const tall = !!r.victory || rooms.length > 4;
  // y1 DEBE permanecer en 0.60 * H para no solapar la banda DOM de ranking (--ranking-summary-y = 0.60 * H + 5px)
  const y0 = (tall ? 0.145 : 0.20) * H, y1 = 0.60 * H;
  sheet(c, p, y0, y1);
  text(c, 'Insanity', W / 2, (tall ? 0.205 : 0.27) * H, fit('bold', tall ? 36 : 40, 'Insanity', 290, -2).font, p.dark, 'center', -2);
  if (r.victory) {
    const sy = 0.242 * H, sw = 248, sh = 22;
    box(c, W / 2 - sw / 2, sy - sh / 2, sw, sh, p.dark);
    box(c, W / 2 - sw / 2 + 2, sy - sh / 2 + 2, sw - 4, sh - 4, p.paper);
    text(c, 'PROVIDENTIA · IX/IX CIRCVLI', W / 2, sy + 4, 'bold 10.5px ' + SANS, p.dark, 'center', 1.4);
  }
  // puntos: cifra en negrita grande y la palabra en cursiva, sobre la misma línea base
  const scoreY = (tall ? 0.312 : 0.35) * H + 4;
  const num = fmt(r.score), nf = fit('bold', tall ? 36 : 40, num + ' ', 220), wf = 'italic 22px ' + SERIF;
  const wn = widthOf(nf.font, num), ww = widthOf(wf, ' puncta'), x = W / 2 - (wn + ww) / 2;
  text(c, num, x, scoreY, nf.font, p.dark, 'left');
  text(c, ' puncta', x + wn, scoreY, wf, p.dark, 'left');
  box(c, W / 2 - 30, (tall ? 0.344 : 0.385) * H, 60, 0.8, p.ink);
  const who = loadName();
  const rec = (r.newBest ? 'Novus apex! · ' : 'Apex · ') + fmt(r.best) + (who ? ' · ' + who : '');
  text(c, rec, W / 2, (tall ? 0.382 : 0.42) * H + 4, fit('italic', 20, rec, 306).font, p.dark);
  const people = r.kills === 1 ? '1 homo' : fmt(r.kills) + ' homines';
  const line = r.agents ? people + ' · ' + (r.agents === 1 ? '1 vigil' : fmt(r.agents) + ' vigiles') : people;
  text(c, line, W / 2, (tall ? 0.435 : 0.49) * H, fit('', 18, line, 300).font, p.dark);
  const circleInfo = r.victory
    ? (r.victoryBonus ? `Lucifer victus · +${fmt(r.victoryBonus)}` : 'Lucifer victus · IX/IX')
    : (r.rooms?.circle ? `Circulus ${r.rooms.roman} (${r.rooms.circle}/9)` : '');
  const timeLine = circleInfo ? `Tempus · ${mmss(r.time)}  ·  ${circleInfo}` : 'Tempus · ' + mmss(r.time);
  text(c, timeLine, W / 2, (tall ? 0.480 : (rooms.length > 1 ? 0.53 : 0.55)) * H, fit('', 17.5, timeLine, 302).font, p.dark);
  if (rooms.length > 1) {
    const perRow = rooms.length > 6 ? 5 : 3;
    const rows = [];
    for (let i = 0; i < rooms.length; i += perRow) {
      rows.push(rooms.slice(i, i + perRow).map(rm => (rm.roman || rm.short) + ' ' + fmt(rm.kills)).join(' · '));
    }
    const baseY = tall ? 0.528 * H : 0.56 * H;
    const stepY = rows.length > 2 ? 14 : 16;
    for (let rIdx = 0; rIdx < rows.length && baseY + rIdx * stepY < y1 - 10; rIdx++) {
      const row = rows[rIdx], font = 'bold 9.5px ' + SANS;
      const scale = Math.min(1, 298 / Math.max(1, widthOf(font, row, 0.4)));
      c.save(); c.translate(W / 2, baseY + rIdx * stepY); c.scale(scale, 1);
      text(c, row, 0, 0, font, p.ink, 'center', 0.4); c.restore();
    }
  }
  const rankY = H - view.B - UI.primary.dy - UI.primary.h / 2 - 44;
  // En pantallas cortas, liberar sitio para el nombre y el aviso de validación.
  const compact = (rankY - H * 0.60) * view.k < 114;
  if (!compact) {
    box(c, W / 2 - 117, rankY - 21, 234, 42, p.paper);
    secondary(c, p, 'ranking', 'Ordo mundi', rankY);
  }
  foot(c, p);
  primary(c, p, 'retry', 'Iterum');
  if (compact) {
    const y = H - view.B - UI.secondary.dy;
    secondary(c, p, 'ranking', 'Ordo mundi', y, W / 4, 176);
    secondary(c, p, 'home', 'Ad initium', y, W * 3 / 4, 176);
  } else secondary(c, p, 'home', 'Ad initium');
}
export function pause(c, pal) {
  btns.length = 0; // sólo las acciones de pausa reciben gestos
  const p = PALS[pal], H = view.H, a = c.globalAlpha;
  c.globalAlpha = 0.35; box(c, 0, 0, W, H, p.paper); c.globalAlpha = a;
  sheet(c, p, 0.40 * H, 0.56 * H);
  text(c, 'In mora', W / 2, 0.48 * H + 12, 'italic 38px ' + SERIF, p.dark);
  foot(c, p);
  primary(c, p, 'resume', 'Perge');
  secondary(c, p, 'quit', 'Ad initium');
}
// En horizontal: el lienzo cubre la ventana y se dibuja en px CSS, con su propio encuadre.
export function rotate(c) {
  const p = PALS[0], w = view.win.w, h = view.win.h, d = view.canvas.width / w;
  c.setTransform(d, 0, 0, d, 0, 0);
  box(c, 0, 0, w, h, p.paper);
  const cx = w / 2, cy = h / 2 - 34;
  // un teléfono de línea, girando de horizontal a vertical
  c.strokeStyle = p.dark; c.lineWidth = 1.4;
  c.save(); c.translate(cx, cy); c.rotate(-PI / 2 * 0.18);
  c.beginPath(); c.roundRect ? c.roundRect(-15, -26, 30, 52, 5) : c.rect(-15, -26, 30, 52); c.stroke();
  c.lineWidth = 0.7; c.beginPath(); c.moveTo(-5, 21); c.lineTo(5, 21); c.stroke();
  c.restore();
  c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, 40, -PI * 0.95, -PI * 0.55); c.stroke();
  const ax = cx + 40 * Math.cos(-PI * 0.55), ay = cy + 40 * Math.sin(-PI * 0.55);
  c.beginPath(); c.moveTo(ax - 6, ay - 3); c.lineTo(ax, ay); c.lineTo(ax - 4, ay + 6); c.stroke();
  text(c, 'Verte machinam', cx, cy + 82, 'italic 30px ' + SERIF, p.dark);
}

// ── Carga: prueba de imprenta. La caja del logotipo queda vacía, con marcas de corte, hasta el golpe. ──
export function loading(c, u, gate) {
  const p = PALS[0], H = view.H;
  box(c, 0, 0, W, H, p.paper);
  const lf = logoFit(), base = H * 0.26, lw = widthOf(lf.font, LOGO, lf.spacing);
  const x0 = W / 2 - lw / 2 - 10, x1 = W / 2 + lw / 2 + 10, y0 = base - lf.px * 0.78, y1 = base + lf.px * 0.26;
  c.strokeStyle = p.ink; c.lineWidth = 0.7; c.beginPath();
  for (const [x, y, sx, sy] of [[x0, y0, -1, -1], [x1, y0, 1, -1], [x0, y1, -1, 1], [x1, y1, 1, 1]]) {
    c.moveTo(x + sx * 4, y); c.lineTo(x + sx * 18, y); c.moveTo(x, y + sy * 4); c.lineTo(x, y + sy * 18);
  }
  c.stroke();
  // cruz de registro centrada bajo la caja
  const rx = W / 2, ry = y1 + 26;
  c.beginPath(); c.arc(rx, ry, 5, 0, 2 * PI); c.moveTo(rx - 9, ry); c.lineTo(rx + 9, ry); c.moveTo(rx, ry - 9); c.lineTo(rx, ry + 9); c.stroke();
  const w = 160, x = W / 2 - w / 2, y = H * 0.5;
  text(c, gate ? 'IMPRESSVM' : 'IMPRIMENS', x, y - 9, 'bold 12px ' + SANS, p.dark, 'left', 0.6);
  text(c, Math.floor(u * 100) + ' %', x + w, y - 9, 'bold 12px ' + SANS, p.dark, 'right', 0.6);
  box(c, x, y, w, 7, p.ink); box(c, x + 1, y + 1, w - 2, 5, p.paper); box(c, x, y, w * u, 7, p.ink);
  if (gate) {
    const label = view.coarse ? 'Tange ut intres' : 'Preme ut intres', f = 'italic 26px ' + SERIF, tw = widthOf(f, label);
    text(c, label, W / 2, y + 62, f, p.dark);
    box(c, W / 2 - tw / 2, y + 69, tw, 0.85, p.ink);
    btns.length = 0; btns.push({ id: 'enter', x: W / 2, y: H / 2, w: W * 4, h: H * 2 });
  }
  text(c, 'VIS GRAPHICA EXTREMA', W / 2, H - view.B - 164, 'bold 10px ' + SANS, p.dark, 'center', 2.2);
}
