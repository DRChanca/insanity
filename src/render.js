// Dibujo del mundo en una tinta, con modo negro (Éxtasis · Reserva de hueso, docs/art/NEGRO.md IV),
// efectos de poderes en tinta de fase, botín/portadores/ira/salidas en verde flúor (#19E68C / #0B9E5C)
// y ataques bestiales en espacio de mundo. HUD y mando van en hud.js.
import { W, UI, ART, POLICE, PARCA, SNIPER, LIMITS, ECSTASY } from './config.js';
import { world } from './world.js';
import { view } from './view.js';
import { getCel, floors, props, PALS } from './art/cels.js';
import { register, aim, flash, bullet } from './art/street.js';
import { drawGround, drawFlights, drawLens } from './gore.js';
import { poseOf, mapStreet } from './entities.js';
import { TAPE } from './police.js';
import { canvas, PI, clamp01 } from './util.js';
import { app } from './game.js';
import { drawExits, blueWave } from './rooms.js'; // salas: flechas de salida y marea azul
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
import { S as juice } from './juice.js';
import { drawBossShadow, drawBoss, drawBossOverlay } from './art/bossfx.js';
import {
  drawInfernoGround, drawInfernoAir, drawJuiceWorld, drawJuiceOverlay, drawVictoryStars,
} from './art/infernofx.js';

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
  const useBestialCam = live && !blackOn && world.phase === 'red' && (Bestial.S.cam.z !== 1 || Bestial.S.cam.rot !== 0);

  // 1. Sacudida / golpe de cámara controlado por juice.camPunch (siempre cero en view.reduced).
  let punchX = 0, punchY = 0, punchZ = 1;
  if (live && !view.reduced && juice && juice.camPunch) {
    const cp = juice.camPunch;
    if (typeof cp === 'number') {
      if (cp > 0.01) {
        const amp = Math.min(18, cp);
        punchX = Math.sin(t * 73.1) * amp;
        punchY = Math.cos(t * 89.7) * amp * 0.85;
      }
    } else if (typeof cp === 'object') {
      if (typeof cp.x === 'number' || typeof cp.y === 'number') {
        punchX = cp.x || 0;
        punchY = cp.y || 0;
      } else if (typeof cp.amp === 'number' && cp.amp > 0.01) {
        const k = cp.dur > 0 ? 1 - clamp01((cp.t || 0) / cp.dur) : 1;
        const amp = Math.min(18, cp.amp * k);
        punchX = Math.sin(t * 73.1) * amp;
        punchY = Math.cos(t * 89.7) * amp * 0.85;
      }
      if (typeof cp.z === 'number' && cp.z > 0) punchZ = cp.z;
    }
  }
  const usePunch = punchX !== 0 || punchY !== 0 || punchZ !== 1;
  const useCam = useBestialCam || usePunch;

  // Base opaca de papel (cubre sacudida, camPunch y rotación/zum de cámara bestial).
  ctx.fillStyle = p.paper;
  if (useCam) {
    ctx.fillRect(-96, -96, W + 192, H + 192);
    ctx.save();
    if (useBestialCam) Bestial.camera(ctx);
    if (usePunch) {
      if (punchZ !== 1) {
        ctx.translate(W / 2, H / 2);
        ctx.scale(punchZ, punchZ);
        ctx.translate(-W / 2, -H / 2);
      }
      ctx.translate(punchX, punchY);
    }
  } else {
    ctx.fillRect(-24, -24, W + 48, 24); ctx.fillRect(-24, H, W + 48, 24);
    ctx.fillRect(-24, 0, 24, H); ctx.fillRect(W, 0, 24, H);
  }

  ctx.drawImage(floors[pal], 0, 0, W, H);
  if (opts.title) { if (useCam) ctx.restore(); return; }

  // 2. Suelo: sangre/restos + fenómenos de suelo de los 9 Círculos + velo de Modo Demonio.
  drawGround(ctx, pal, veilK());
  if (live) drawInfernoGround(ctx, p);

  // Modo negro IV paso 1: velo perforado sobre el suelo rojo antes de vehículos y vivos.
  const clip = blackOn && uBlack < 1 ? aperturePath(pl ? pl.x : W / 2, uBlack, view.T + BAND_TOP, H) : null;
  if (blackOn) applyVeil(ctx, view.s, view.T + BAND_TOP, H, clip);

  // Efectos de suelo en tinta de fase (corros, aura); el suelo verde se pospone si hay inversión.
  if (live) {
    drawPhaseGround(ctx, pal, t, blackOn);
    if (!inverted) drawGreenGround(ctx, pal, t, false);
  }

  // Vehículos, cinta y humo de tanqueta averiada.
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

  // 3. Sombras (fisura y sombra de Lucifer + vivos + jugador)
  drawBossShadow(ctx, pal, t, blackOn);
  for (const e of living) if (!(e.entering > 0)) { const c = celFor(pal, e); drawShadow(ctx, c, e.x, e.y, e.flip); }
  if (pAlive) drawShadow(ctx, celFor(pal, pl), pl.x, pl.y, pl.flip);

  // Caído
  if (pl && fallen.on) {
    const c = getCel(pal, 0, fallen.view, 1), h = c.s / 2;
    ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(fallen.rot); ctx.scale(fallen.flip ? -1 : 1, fallen.sy);
    ctx.drawImage(c.art, -h, -h, c.s, c.s); ctx.restore();
  }

  // Vivos por orden de y + Lucifer (Emperador del Hielo)
  living.sort(byY);
  for (const e of living) drawFigure(ctx, pal, e, t);
  drawBoss(ctx, pal, t, blackOn);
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
    if (!opts.double && (world.phase === 'victory' || (world.phase === 'result' && app.result?.victory))) {
      drawVictoryStars(ctx, p, world.phase === 'victory' ? app.seqT : 3.4, W, H);
    }
    return;
  }

  // Arco de golpe normal, poderes en tinta de fase, vuelos, fenómenos aéreos de los 9 Círculos y lente.
  if (!blackOn && pAlive) drawStrikeArc(ctx, pal, false);
  drawPhaseTop(ctx, pal);
  drawFlights(ctx, pal);
  drawInfernoAir(ctx, p);
  drawLens(ctx, pal);

  // 4. Conversión de plancha: modo negro IV (con recorte en entrada/salida) o negativo rojo bestial.
  if (blackOn) {
    ctx.save();
    if (clip) ctx.clip(clip);
    negro(ctx);
    ctx.restore();
  } else if (bestialNeg > 0) {
    applyRedNegative(ctx, pal, bestialNeg);
  }

  // Tras la inversión: aros verdes en suelo (bajo el protagonista positivo) y reposición del protagonista.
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

  // Marea azul (rooms.blueWave): sobre el mundo, bajo marcas verdes, flechas de salida, amenazas y HUD.
  const tide = blueWave();
  drawBlueWave(ctx, t, tide);
  // Mantener la silueta recortada al quedar detrás del frente, por debajo de las amenazas.
  if (tide.inBlue && pAlive && (world.phase === 'red' || world.phase === 'flight')) {
    if (blackOn) drawPositivePlayer(ctx, pal, pl, t);
    else drawFigure(ctx, pal, pl, t);
  }

  // Marcas verdes (botín incluyendo 'iman'/'nova', portadores, tanqueta, salidas, bestiales y etiquetas)
  // siempre fuera de la conversión para conservar #19E68C / #0B9E5C.
  drawGreenLiving(ctx, pal, t, blackOn);
  drawExits(ctx, pal, t);
  drawBestialWorld(ctx, pal, t);
  drawLootLabels(ctx, pal, blackOn);

  // Avisos de amenaza, balas y fogonazos mandan sobre protagonista y marcas verdes.
  drawThreats(ctx, pal, p, pl, pAlive, blackOn);

  // Telegrafos letales y hazards de Lucifer + capa Dopamina ×500 en mundo: siempre fuera de Modo Demonio.
  drawBossOverlay(ctx, pal, t, blackOn);
  drawJuiceWorld(ctx, p, blackOn);

  if (useCam) ctx.restore();

  // Capas en espacio de pantalla (sin cámara): destello bestial, fiebre/cartelas y estrellas de victoria.
  if (!blackOn && pal === 1 && world.phase === 'red') bestialScreen(ctx, pal, t, Bestial.S);
  drawJuiceOverlay(ctx, p, W, H, blackOn, tide.active && tide.side === 'N');
  if (tide.inBlue && !opts.double && (world.phase === 'red' || world.phase === 'flight')) {
    // Filetes fríos fijos a pantalla, incluso con sacudida. Sin parpadeo con movimiento reducido.
    const top = view.T + UI.band;
    ctx.save(); ctx.setTransform(view.s, 0, 0, view.s, 0, 0);
    ctx.globalAlpha = view.reduced ? 0.46 : 0.46 + 0.19 * Math.sin(t * PI * 3);
    ctx.strokeStyle = '#96E4FF'; ctx.lineWidth = 5;
    ctx.strokeRect(2.5, top + 2.5, W - 5, H - top - 5);
    ctx.globalAlpha *= 0.38; ctx.lineWidth = 8;
    ctx.strokeRect(9, top + 9, W - 18, H - top - 18);
    ctx.restore();
  }
  if (world.phase === 'victory') drawVictoryStars(ctx, p, app.seqT, W, H);
}

// ── Marea azul ──
// Plancha grabada de azul cobalto (PALS[0]) que avanza desde el extremo opuesto a la salida abierta: de abajo
// arriba si la salida es 'N', de izquierda a derecha si es 'E'. Filo dentado en bandas de 3 px como la ruptura
// (desfase 3((17i) mod 5)), tramado azul, filete oscuro en el frente y galones tenues hacia la salida.
// Se dibuja en espacio de pantalla (sin sacudida ni cámara). Movimiento reducido: sin deriva ni latido.
let blueHatch = null, blueHatchS = 0;
function hatchPattern(ctx, p) {
  const s = view.s;
  if (!blueHatch || blueHatchS !== s) {
    const n = Math.max(6, Math.round(7 * s)), c = canvas(n, n), g = c.getContext('2d');
    g.strokeStyle = p.dark; g.lineWidth = Math.max(1, 0.9 * s); g.globalAlpha = 0.55;
    g.beginPath(); g.moveTo(-1, n + 1); g.lineTo(n + 1, -1); g.moveTo(-1, 1); g.lineTo(1, -1); g.moveTo(n - 1, n + 1); g.lineTo(n + 1, n - 1); g.stroke();
    blueHatch = { c, n }; blueHatchS = s;
  }
  const pat = ctx.createPattern(blueHatch.c, 'repeat');
  if (pat && pat.setTransform && typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix().scale(1 / s, 1 / s));
  return pat;
}
export function drawBlueWave(ctx, t, bw = blueWave()) {
  if (!bw.active || bw.u <= 0) return;
  const p = PALS[0], H = view.H, top = view.T + UI.band, north = bw.side !== 'E', f = bw.front, red = view.reduced;
  const S = north ? W : H; // eje a lo largo del frente
  ctx.save();
  ctx.setTransform(view.s, 0, 0, view.s, 0, 0);
  // región tapada con el filo dentado: cada banda de 3 px adelanta j = 3((17i) mod 5) hacia la salida
  const edges = [];
  ctx.beginPath();
  for (let i = 0, o = 0; o < S; i++, o += 3) {
    const j = 3 * ((17 * i) % 5);
    if (north) { const e = Math.max(top, f - j); edges.push(e); ctx.rect(o, e, 3, H + 24 - e); }
    else { const e = Math.min(W, f + j); edges.push(e); ctx.rect(-24, o, e + 24, 3); }
  }
  ctx.save(); ctx.clip();
  const pulse = bw.urgent && !red ? 0.06 * Math.sin(t * PI * 6) : 0;
  ctx.globalAlpha = 0.74 + pulse; ctx.fillStyle = p.ink; ctx.fillRect(-24, -24, W + 48, H + 48);
  const pat = hatchPattern(ctx, p);
  if (pat) { ctx.globalAlpha = 0.5; ctx.fillStyle = pat; ctx.fillRect(-24, -24, W + 48, H + 48); }
  // sombreado que se oscurece hacia el extremo de origen (la marea es más honda detrás)
  ctx.globalAlpha = 1;
  const g = north ? ctx.createLinearGradient(0, f, 0, H) : ctx.createLinearGradient(f, 0, 0, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, p.dark);
  ctx.globalAlpha = 0.28; ctx.fillStyle = g; ctx.fillRect(-24, -24, W + 48, H + 48);
  // galones hacia la salida, en reserva de papel, cerca del frente
  const drift = red ? 0 : (t * 26) % 28;
  ctx.globalAlpha = 0.26 + (bw.urgent ? 0.14 : 0); ctx.strokeStyle = p.paper; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let k = 0; k < 3; k++) {
    const d = 22 + k * 28 - drift; // distancia detrás del frente
    for (let a = 26; a < S - 12; a += 48) {
      if (north) { const y = f + d + 12; if (y < top || y > H) continue; ctx.moveTo(a - 7, y + 5); ctx.lineTo(a, y - 2); ctx.lineTo(a + 7, y + 5); }
      else { const x = f - d - 12; if (x < 0 || x > W) continue; ctx.moveTo(x - 5, a - 7); ctx.lineTo(x + 2, a); ctx.lineTo(x - 5, a + 7); }
    }
  }
  ctx.stroke();
  ctx.restore();
  // filete oscuro del frente y sombra rayada sobre lo que aún no se ha tragado
  ctx.fillStyle = p.dark; ctx.globalAlpha = 0.95;
  for (let i = 0, o = 0; o < S; i++, o += 3) {
    const e = edges[i];
    if (north) ctx.fillRect(o, e - 0.6, 3, 1.4); else ctx.fillRect(e - 0.8, o, 1.4, 3);
  }
  ctx.globalAlpha = 0.16; ctx.fillStyle = p.ink;
  for (let i = 0, o = 0; o < S; i += 2, o += 6) {
    const e = edges[i];
    if (north) ctx.fillRect(o, e - 7, 1.2, 6); else ctx.fillRect(e + 1, o, 6, 1.2);
  }
  ctx.restore();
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
const STATIC = { static: true, double: true };
