// Dibujo del mundo en una tinta, con modo negro (Éxtasis · Reserva de hueso, docs/art/NEGRO.md IV),
// efectos de poderes en tinta de fase, botín/portadores/ira/salidas en verde flúor (#19E68C / #0B9E5C)
// y ataques bestiales en espacio de mundo. HUD y mando van en hud.js.
import { W, ART, POLICE, PARCA, SNIPER, LIMITS, ECSTASY } from './config.js';
import { world } from './world.js';
import { view } from './view.js';
import { getCel, floors, props, PALS } from './art/cels.js';
import { register, aim, flash, bullet } from './art/street.js';
import { drawGround, drawFlights, drawLens } from './gore.js';
import { poseOf, mapStreet } from './entities.js';
import { TAPE } from './police.js';
import { canvas, PI, clamp01 } from './util.js';
import { app } from './game.js';
import { drawExits } from './rooms.js'; // salas: flechas de salida
import { S as ecstasy } from './ecstasy.js';
import * as Bestial from './bestial.js';
import { bestialScreen } from './art/fx.js';
import {
  BLACK_PAL, BAND_TOP, ecstasyU, aperturePath, applyVeil, negro, positivePlayerCel,
  lineBlack, aimBlack, meleeWarnBlack, sniperBlack, bulletBlack, flashBlack,
} from './art/negro.js';
import {
  drawPhaseGround, drawTankSmoke, drawLungeFX, drawMirrorHalo, drawPlayerArms,
  drawStrikeArc, drawPhaseTop, applyRedNegative,
  drawGreenGround, drawGreenLiving, drawLootLabels, drawBestialWorld,
} from './art/worldfx.js';

const living = [], warn = [];
const DASH_LINE = [5, 5], DASH_ARC = [3, 3], NO_DASH = [];
const byY = (a, b) => a.y - b.y, byWarn = (a, b) => a._wd - b._wd;
// Tras la primera ruptura el protagonista sigue troquelado también en la huida azul (legibilidad).
const cutBlue = () => { const ph = world.phase; return (ph === 'flight' || ph === 'lucid' || ph === 'snap' || ph === 'fall') && world.t > 0; };
// Velo de los restos en azul (ART, regla 1): toda la partida azul posterior a la primera ruptura
// (lucidez, huida, ruptura de vuelta, caída). Se levanta sólo en la revelación: en 600 ms si se muere en
// azul; si se muere en rojo, la retirada convergente descubre la calle azul ya sin velo.
function veilK() {
  const ph = world.phase;
  if (world.t <= 0) return 0;
  if (ph === 'flight' || ph === 'lucid' || ph === 'snap' || ph === 'fall') return 1;
  if (ph === 'reveal' && app.deathInk === 0) return 1 - clamp01(app.seqT / 0.6);
  return 0;
}
export const fallen = { on: false, rot: 0, sy: 1, view: 0, flip: false, pose: 1 };

function drawShadow(ctx, cell, x, y, flip) {
  const s = cell.s, h = s / 2, foot = cell.foot;
  ctx.save(); ctx.translate(x, y + foot); ctx.transform(flip ? -1 : 1, 0, ART.shadowSkew, ART.shadowSquash, 0, 0);
  ctx.globalAlpha *= ART.shadowAlpha; ctx.drawImage(cell.shadow, -h, -h - foot, s, s); ctx.restore();
}
function celFor(pal, e) {
  if (e.kind === 'player') {
    let pose = poseOf(e);
    if (pal === 1 && e.strikeT < 0.09) pose = 3; else if (pal === 1 && e.strikeT < 0.23) pose = 4;
    return getCel(pal, 0, e.view, pose);
  }
  const pose = e.kind === 'cop' && (e.st === 'aim' || e.st === 'burst') ? 1 : e.squash !== 1 ? 0 : poseOf(e);
  return getCel(pal, e.k, e.view, pose);
}
function drawFigure(ctx, pal, e, t) {
  const cell = celFor(pal, e), s = cell.s, h = s / 2;
  let y = e.y - (e.lift || 0), sy = e.squash || 1;
  const pose = poseOf(e);
  if (e.speed >= 1 && pose === 1) y -= 1.5;                         // celdas sw = 0 suben 1,5 px
  if (e.speed < 1 && !view.reduced) y -= 0.5 + 0.5 * Math.sin(t * PI); // respiración de 1 px en 2 s
  if (e.hurtT < 0.1) sy *= 0.85;
  let img = e.kind === 'player' && pal === 0 && cutBlue() && cell.cut ? cell.cut : cell.art;
  ctx.save(); // Conservar el 30 % de la segunda impresión también entre figuras.
  if (e.entering > 0) { ctx.globalAlpha *= 0.3 + 0.7 * (1 - e.entering / 0.35); img = cell.bare || cell.art; }
  ctx.translate(e.x, y + cell.foot); ctx.scale(e.flip ? -1 : 1, sy); ctx.translate(0, -cell.foot);
  ctx.drawImage(img, -h, -h, s, s);
  if (e.hurtT < 0.045) ctx.drawImage(cell.paper, -h, -h, s, s);      // destello de herida
  else if (e.kind === 'player' && e.invuln > 0) {
    // La inmunidad aclara el grabado interior sin quitarle nunca la reserva.
    ctx.globalAlpha *= view.reduced ? 0.25 : 0.25 + 0.15 * Math.cos(e.invuln * 8 * PI);
    ctx.drawImage(cell.paper, -h, -h, s, s);
  }
  ctx.restore();
}
// Protagonista en positivo sobre el modo negro (NEGRO.md paso 4): misma pose, espejo, compresión,
// ancla e inmunidad que en rojo, conservando la reserva de 3 px y el filete de 1,1.
function drawPositivePlayer(ctx, pal, pl, t) {
  const cell = celFor(pal, pl), s = cell.s, h = s / 2;
  let y = pl.y - (pl.lift || 0), sy = pl.squash || 1;
  const pose = poseOf(pl);
  if (pl.speed >= 1 && pose === 1) y -= 1.5;
  if (pl.speed < 1 && !view.reduced) y -= 0.5 + 0.5 * Math.sin(t * PI);
  if (pl.hurtT < 0.1) sy *= 0.85;
  const img = positivePlayerCel(cell);
  ctx.save();
  ctx.translate(pl.x, y + cell.foot); ctx.scale(pl.flip ? -1 : 1, sy); ctx.translate(0, -cell.foot);
  ctx.drawImage(img, -h, -h, s, s);
  if (pl.hurtT < 0.045) ctx.drawImage(cell.paper, -h, -h, s, s);
  else if (pl.invuln > 0) {
    ctx.globalAlpha *= view.reduced ? 0.25 : 0.25 + 0.15 * Math.cos(pl.invuln * 8 * PI);
    ctx.drawImage(cell.paper, -h, -h, s, s);
  }
  ctx.restore();
}

function line(ctx, p, x0, y0, x1, y1, dashed) {
  ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash(DASH_LINE);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.strokeStyle = p.paper; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = p.dark; ctx.lineWidth = 1; ctx.stroke();
  if (dashed) ctx.setLineDash(NO_DASH);
}

// Avisos de amenaza, balas y fogonazos: siempre por encima del protagonista y de las marcas verdes
// (NEGRO.md paso 5, TRANSICIONES.md #3). En modo negro usan doble trazo negro/hueso.
function drawThreats(ctx, pal, p, pl, pAlive, blackOn) {
  if (pAlive) {
    warn.length = 0;
    for (const e of world.ents) {
      if (e.alive && ((e.kind === 'cop' && e.st === 'aim') || (e.type === 'B' && e.st === 'crouch') || (e.tier === 1 && e.st === 'warn'))) {
        e._wd = (e.x - pl.x) ** 2 + (e.y - pl.y) ** 2;
        warn.push(e);
      }
    }
    warn.sort(byWarn);
    for (let i = 0, n = Math.min(warn.length, LIMITS.warnings); i < n; i++) {
      const e = warn[i];
      if (e.type === 'B') {
        const x1 = e.x + e.lx * PARCA.line, y1 = e.y + e.ly * PARCA.line;
        if (blackOn) lineBlack(ctx, e.x, e.y, x1, y1, true);
        else line(ctx, p, e.x, e.y, x1, y1, true);
      } else if (e.tier === 1) {
        const a = Math.atan2(e.wy, e.wx), R = POLICE[1].reach + 8;
        if (blackOn) meleeWarnBlack(ctx, e.x, e.y, R, a);
        else {
          ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, R, a - PI / 4, a + PI / 4); ctx.closePath();
          ctx.setLineDash(DASH_ARC); ctx.strokeStyle = p.paper; ctx.lineWidth = 3; ctx.stroke();
          ctx.strokeStyle = p.dark; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash(NO_DASH);
        }
      } else if (e.locked) {
        const l = Math.hypot(pl.x - e.x, pl.y - e.y), tx = e.x + e.ax * l, ty = e.y + e.ay * l;
        if (blackOn) aimBlack(ctx, e.x, e.y, tx, ty, true);
        else aim(ctx, p, e.x, e.y, tx, ty, true);
      } else {
        if (blackOn) aimBlack(ctx, e.x, e.y, pl.x, pl.y, false);
        else aim(ctx, p, e.x, e.y, pl.x, pl.y, false);
      }
    }
    const s = world.sniper;
    if (s && (s.phase === 'track' || s.phase === 'lock')) {
      const l = Math.hypot(s.ax, s.ay);
      if (l > 0) {
        const ux = s.ax / l, uy = s.ay / l, ex = s.ox + ux * 2000, ey = s.oy + uy * 2000;
        if (blackOn) sniperBlack(ctx, s.ox, s.oy, ex, ey, pl.x, pl.y, SNIPER.ring, s.phase === 'lock');
        else {
          ctx.save(); ctx.globalAlpha = s.phase === 'lock' ? 1 : 0.55;
          ctx.beginPath(); ctx.moveTo(s.ox, s.oy); ctx.lineTo(ex, ey);
          ctx.strokeStyle = p.paper; ctx.lineWidth = 3.6; ctx.stroke();
          ctx.strokeStyle = p.dark; ctx.lineWidth = s.phase === 'lock' ? 1.6 : 1; ctx.stroke();
          if (pal === 1) { ctx.beginPath(); ctx.arc(pl.x, pl.y, SNIPER.ring, 0, 2 * PI); ctx.lineWidth = 1.2; ctx.stroke(); }
          ctx.restore();
        }
      }
    }
  }
  for (const b of world.bullets) {
    if (blackOn) bulletBlack(ctx, b.x, b.y, b.a);
    else bullet(ctx, p, b.x, b.y, b.a);
  }
  for (const f of world.flashes) {
    if (blackOn) flashBlack(ctx, f.x, f.y, f.a);
    else flash(ctx, p, f.x, f.y, f.a);
  }
}

export function drawWorld(ctx, pal, t, opts = {}) {
  const p = PALS[pal], pl = world.player, H = view.H;
  const live = !opts.static && !opts.title;
  const blackActive = live && pal === 1 && world.phase === 'red' && !!ecstasy.active;
  const uBlack = blackActive ? ecstasyU(ecstasy.t, ECSTASY.time, view.reduced) : 0;
  const blackOn = blackActive && uBlack > 0;
  // Nunca superponer el negativo de Hostia sobre Éxtasis (NEGRO.md «Prioridad propuesta»).
  const bestialNeg = live && !blackOn && pal === 1 && world.phase === 'red' && Bestial.S.seq && Bestial.S.neg > 0 ? Bestial.S.neg : 0;
  const inverted = blackOn || bestialNeg > 0;
  const useCam = live && !blackOn && world.phase === 'red' && (Bestial.S.cam.z !== 1 || Bestial.S.cam.rot !== 0);

  // Base opaca de papel (cubre sacudida y rotación/zum de cámara bestial).
  ctx.fillStyle = p.paper;
  if (useCam) {
    ctx.fillRect(-96, -96, W + 192, H + 192);
    ctx.save();
    Bestial.camera(ctx);
  } else {
    ctx.fillRect(-24, -24, W + 48, 24); ctx.fillRect(-24, H, W + 48, 24);
    ctx.fillRect(-24, 0, 24, H); ctx.fillRect(W, 0, 24, H);
  }

  ctx.drawImage(floors[pal], 0, 0, W, H);
  if (opts.title) { if (useCam) ctx.restore(); return; }

  // 1. Suelo: sangre seca, sangre fresca, charcos, sellos creciendo y restos.
  drawGround(ctx, pal, veilK());

  // Modo negro IV paso 1: velo perforado sobre el suelo rojo antes de vehículos y vivos.
  const clip = blackOn && uBlack < 1 ? aperturePath(pl ? pl.x : W / 2, uBlack, view.T + BAND_TOP, H) : null;
  if (blackOn) applyVeil(ctx, view.s, view.T + BAND_TOP, H, clip);

  // Efectos de suelo en tinta de fase (corros, aura); el suelo verde se pospone si hay inversión.
  if (live) {
    drawPhaseGround(ctx, pal, t, blackOn);
    if (!inverted) drawGreenGround(ctx, pal, t, false);
  }

  // 2. Vehículos, cinta y humo de tanqueta averiada.
  const pr = props[pal];
  if (world.tape) {
    const a = mapStreet(TAPE.x, TAPE.y0), b = mapStreet(TAPE.x, TAPE.y1);
    ctx.drawImage(pr.tape.a, a.x, a.y, 5 * (b.y - a.y) / 128, b.y - a.y);
  }
  for (const v of world.vehicles) {
    const sp = pr[v.kind], u = clamp01(v.t / 0.6), back = 150 * (1 - u) ** 2;
    ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.a); ctx.translate(0, back); ctx.scale(v.s, v.s);
    ctx.drawImage(sp.a, -sp.w / 2, -sp.h / 2, sp.w, sp.h); ctx.restore();
  }
  if (live) drawTankSmoke(ctx, pal, t);

  living.length = 0;
  for (const e of world.ents) if (e.alive) living.push(e);
  const pAlive = pl && !fallen.on;

  // Sombras
  for (const e of living) if (!(e.entering > 0)) { const c = celFor(pal, e); drawShadow(ctx, c, e.x, e.y, e.flip); }
  if (pAlive) drawShadow(ctx, celFor(pal, pl), pl.x, pl.y, pl.flip);

  // Caído
  if (pl && fallen.on) {
    const c = getCel(pal, 0, fallen.view, 1), h = c.s / 2;
    ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(fallen.rot); ctx.scale(fallen.flip ? -1 : 1, fallen.sy);
    ctx.drawImage(c.art, -h, -h, c.s, c.s); ctx.restore();
  }

  // Vivos por orden de y
  living.sort(byY);
  for (const e of living) drawFigure(ctx, pal, e, t);
  if (live) drawLungeFX(ctx, pal);

  // El protagonista se imprime el último de los vivos (en la meseta negra se omite aquí porque se repone en positivo).
  if (pAlive && !(blackOn && uBlack >= 1)) {
    if (pal === 1 || cutBlue()) register(ctx, p, pl.x, pl.y);
    if (live) drawPlayerArms(ctx, p, t);
    drawFigure(ctx, pal, pl, t);
    if (live && !blackOn) drawMirrorHalo(ctx, pal, t, false);
  }
  if (opts.static) {
    drawLens(ctx, pal);
    if (useCam) ctx.restore();
    return;
  }

  // Arco de golpe normal, poderes en tinta de fase, chorros y piezas en vuelo (fuera del velo del suelo).
  if (!blackOn && pAlive) drawStrikeArc(ctx, pal, false);
  drawPhaseTop(ctx, pal);
  drawFlights(ctx, pal);
  drawLens(ctx, pal);

  // 3. Conversión de plancha: modo negro IV (con recorte en entrada/salida) o negativo rojo bestial.
  if (blackOn) {
    ctx.save();
    if (clip) ctx.clip(clip);
    negro(ctx);
    ctx.restore();
  } else if (bestialNeg > 0) {
    applyRedNegative(ctx, pal, bestialNeg);
  }

  // 4. Tras la inversión: aros verdes en suelo (bajo el protagonista positivo) y reposición del protagonista.
  if (inverted) {
    drawGreenGround(ctx, pal, t, blackOn);
    if (pAlive) {
      if (blackOn) {
        ctx.save();
        if (clip) ctx.clip(clip);
        register(ctx, BLACK_PAL, pl.x, pl.y);
        drawPlayerArms(ctx, BLACK_PAL, t);
        drawPositivePlayer(ctx, pal, pl, t);
        drawStrikeArc(ctx, pal, true);
        ctx.restore();
      } else {
        // Negativo rojo (Hostia/Bomba): una sola pasada final del protagonista en positivo.
        register(ctx, p, pl.x, pl.y);
        drawPlayerArms(ctx, p, t);
        drawFigure(ctx, pal, pl, t);
        drawMirrorHalo(ctx, pal, t, false);
      }
    }
  }

  // 5. Marcas verdes (botín, portadores, chispas de tanqueta, salidas, ataques bestiales y etiquetas de recogida)
  //    siempre fuera de la conversión para conservar #19E68C / #0B9E5C.
  drawGreenLiving(ctx, pal, t, blackOn);
  drawExits(ctx, pal, t);
  drawBestialWorld(ctx, pal, t);
  drawLootLabels(ctx, pal, blackOn);

  // Avisos de amenaza, balas y fogonazos mandan sobre protagonista y marcas verdes.
  drawThreats(ctx, pal, p, pl, pAlive, blackOn);

  if (useCam) ctx.restore();

  // Pantalla bestial sin cámara (destello y sello del nombre del ataque).
  if (!blackOn && pal === 1 && world.phase === 'red') bestialScreen(ctx, pal, t, Bestial.S);
}

// ── Cambio de plancha ──
let A = null, B = null;
function scene(c) { if (!c || c.width !== view.canvas.width || c.height !== view.canvas.height) c = canvas(view.canvas.width, view.canvas.height); return c; }
export function freeze(palA, palB, t) {
  A = scene(A); B = scene(B);
  const s = view.s;
  for (const [c, pal] of [[A, palA], [B, palB]]) {
    const g = c.getContext('2d'); g.setTransform(s, 0, 0, s, 0, 0); drawWorld(g, pal, t, { static: false });
  }
}
// Ruptura: bandas de 3 px avanzan hasta x = 402u − 3((17i) mod 5); sobreimpresión (+2,−1) al 35 % entre 180 y 270 ms.
export function drawSnap(ctx, ms) {
  const u = ms / 480;
  if (view.reduced) return ctx.drawImage(u < 0.5 ? A : B, 0, 0, W, view.H);
  ctx.drawImage(A, 0, 0, W, view.H);
  ctx.save(); ctx.beginPath();
  for (let i = 0, y = 0; y < view.H; i++, y += 3) { const r = 402 * u - 3 * ((17 * i) % 5); if (r > 0) ctx.rect(0, y, Math.min(W, r), 3); }
  ctx.clip(); ctx.drawImage(B, 0, 0, W, view.H);
  if (ms >= 180 && ms <= 270) { ctx.globalAlpha = 0.35; ctx.drawImage(B, 2, -1, W, view.H); }
  ctx.restore();
}
// Retirada convergente (lucidez y revelación): A queda entre left y right, que se cierran sobre px.
export function drawConverge(ctx, u, px) {
  if (view.reduced) return ctx.drawImage(u < 0.5 ? A : B, 0, 0, W, view.H);
  ctx.drawImage(B, 0, 0, W, view.H);
  ctx.save(); ctx.beginPath();
  for (let i = 0, y = 0; y < view.H; i++, y += 3) {
    const n = (17 * i) % 5, k = clamp01(1.04 * u - n * 0.01), left = k * px, right = W - (W - px) * k;
    if (right > left) ctx.rect(left, y, right - left, 3);
  }
  ctx.clip(); ctx.drawImage(A, 0, 0, W, view.H); ctx.restore();
}
export const frozenB = () => B;

// Doble impresión (desgarro, remate): la plancha se vuelve a estampar desplazada 2 px al 30 %.
// Omitida en movimiento reducido, modo negro (planchas en registro) y secuencias bestiales.
export function doublePrint(ctx, alpha = 0.3, d = 2) {
  if (view.reduced || Bestial.S.seq || (world.phase === 'red' && ecstasy.active)) return;
  const a = ctx.globalAlpha;
  ctx.globalAlpha = alpha; ctx.translate(d, d);
  drawWorld(ctx, world.ink, 0, STATIC);
  ctx.translate(-d, -d); ctx.globalAlpha = a;
}
const STATIC = { static: true };
