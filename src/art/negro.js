// Modo negro (Éxtasis · Reserva de hueso, docs/art/NEGRO.md opción IV).
// El mundo se imprime del revés (papel #0B0A07, grabado en hueso #F6F1E3); sólo el protagonista
// vuelve a imprimirse en positivo y el verde flúor (#19E68C / #0B9E5C) queda fuera de la conversión.
//
// Presupuesto de memoria (NEGRO.md):
//   · 1 baldosa de velo perforado: round(65 * dpr)² × 4 bytes (~0,06 MiB a DPR 2).
//   · Hasta 2 celdas positivas del protagonista con expulsión LRU (~0,26 MiB a DPR 2).
//   · Cero lecturas de píxeles, cero filtros CSS, cero copias persistentes de pantalla.
import { W, ECSTASY, UI } from '../config.js';
import { soakLevel } from './cels.js';
import { at, oval, stroke, shape } from './print.js';
import { canvas, clamp01, PI, TAU } from '../util.js';

export const BONE = '#F6F1E3';
export const BLACK = '#0B0A07';
export const BLACK_PAL = { ink: BLACK, mid: '#3A3832', dark: BLACK, paper: BONE, hot: true };

const IN_MS = 120;
const OUT_MS = 160;
const VELO_STEP = 5;   // paso de trama en px lógicos (baldosa 13 × 5 = 65 px lógicos)
const VELO_ALPHA = 0.74;

// Progreso u ∈ [0, 1] de apertura/cierre dentro de los 4 000 ms (NEGRO.md «Movimiento y convivencia»).
// Con movimiento reducido: corte directo (u = 1) durante todo el tramo activo.
export function ecstasyU(tSec, durSec = ECSTASY.time, reduced = false) {
  if (tSec < 0 || tSec >= durSec) return 0;
  if (reduced) return 1;
  const ms = tSec * 1000, dur = durSec * 1000;
  return clamp01(Math.min(ms / IN_MS, (dur - ms) / OUT_MS));
}

// Recorte de entrada/salida: bandas de 4 px desde T+68 con dentado pseudoaleatorio,
// abriendo desde la abscisa px del jugador hacia ambos cantos y cerrando hacia él.
// Devuelve null en la meseta (u >= 1) para omitir el clip.
export function aperturePath(px, u, top, H) {
  if (u >= 1) return null;
  const p = new Path2D();
  const y0 = Math.floor(top);
  // Banda bajo cabecera: el HUD la tapa con negro sólido; evita rendijas al sacudir.
  if (u > 0) p.rect(-48, -48, W + 96, y0 + 48);
  const yEnd = H + 48;
  for (let i = 0, y = y0; y < yEnd; i++, y += 4) {
    const k = clamp01(1.05 * u - 0.01 * ((17 * i) % 6));
    if (k <= 0) continue;
    if (k >= 1) p.rect(-48, y, W + 96, 4);
    else p.rect(px * (1 - k), y, W * k, 4);
  }
  return p;
}

// ── Velo perforado sobre el suelo rojo antes de los vivos (NEGRO.md paso 1) ──
// Baldosa de 65 × 65 lógicos, paso 5, radio 1,8 (0,36 en unidades de malla), ángulo arctan(5/12) ≈ 22,62°.
let veilTile = null, veilN = 0, veilCtx = null, veilPat = null, veilPatScaled = false;

function buildVeilTile(n) {
  const a = canvas(n, n);
  const g = a.getContext('2d');
  g.scale(n / 13, n / 13);
  g.fillStyle = BONE;
  g.fillRect(0, 0, 13, 13);
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = '#000';
  g.beginPath();
  for (let i = -1; i <= 19; i++) {
    for (let j = -7; j <= 14; j++) {
      const x = (12 * i - 5 * j) / 13;
      const y = (5 * i + 12 * j) / 13;
      g.moveTo(x + 0.36, y);
      g.arc(x, y, 0.36, 0, TAU);
    }
  }
  g.fill();
  return a;
}

export function velo(c, paso = VELO_STEP, dpr = 2) {
  const n = Math.max(13, Math.round(13 * paso * dpr));
  const a = buildVeilTile(n);
  const trama = c.createPattern(a, 'repeat');
  if (trama && typeof DOMMatrix !== 'undefined' && typeof trama.setTransform === 'function') {
    trama.setTransform(new DOMMatrix().scale(13 * paso / n));
  }
  return trama;
}

function cachedVeil(c, dpr) {
  const n = Math.max(13, Math.round(13 * VELO_STEP * (dpr || 2)));
  if (!veilTile || veilN !== n) {
    if (veilTile) veilTile.width = veilTile.height = 0;
    veilTile = buildVeilTile(n);
    veilN = n;
    veilCtx = null;
    veilPat = null;
  }
  if (!veilPat || veilCtx !== c) {
    veilCtx = c;
    veilPat = c.createPattern(veilTile, 'repeat');
    veilPatScaled = false;
    if (veilPat && typeof DOMMatrix !== 'undefined' && typeof veilPat.setTransform === 'function') {
      veilPat.setTransform(new DOMMatrix().scale(13 * VELO_STEP / n));
      veilPatScaled = true;
    }
  }
  return { pattern: veilPat, scaled: veilPatScaled, scale: 13 * VELO_STEP / n };
}

// Aplica el velo perforado una sola vez sobre suelo + sangre + restos, anclado a la página.
export function applyVeil(c, dpr, top, H, clip = null) {
  const pat = cachedVeil(c, dpr);
  if (!pat.pattern) return;
  const y0 = Math.max(0, Math.floor(top) - 8);
  c.save();
  if (clip) c.clip(clip);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = VELO_ALPHA;
  c.fillStyle = pat.pattern;
  if (pat.scaled) {
    c.fillRect(-48, y0, W + 96, H - y0 + 48);
  } else {
    const sc = pat.scale;
    c.scale(sc, sc);
    c.fillRect(-48 / sc, y0 / sc, (W + 96) / sc, (H - y0 + 48) / sc);
  }
  c.restore();
}

// ── Conversión a negro (NEGRO.md receta): color negro + difference #FCFAF6 ──
// Entrada opaca. Si se omiten w/h cubre el lienzo físico completo respetando cualquier clip activo.
export function negro(c, w, h) {
  c.save();
  c.globalAlpha = 1;
  if (w == null || h == null) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    w = c.canvas.width;
    h = c.canvas.height;
  }
  c.globalCompositeOperation = 'color';
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'difference';
  c.fillStyle = '#FCFAF6';
  c.fillRect(0, 0, w, h);
  c.restore();
}

// ── Protagonista en positivo (NEGRO.md paso 4) ──
// Lienzo del tamaño físico de la celda: crema opaca + celda roja troquelada + color negro + alfa original.
export function positivo(c, art) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, art.width, art.height);
  c.fillStyle = BONE;
  c.fillRect(0, 0, art.width, art.height);
  c.drawImage(art, 0, 0);
  c.globalCompositeOperation = 'color';
  c.fillStyle = '#000';
  c.fillRect(0, 0, art.width, art.height);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(art, 0, 0);
  c.restore();
}

// Caché acotada a 2 entradas con expulsión LRU; se invalida también por etapa de empapado y referencia art.
const posCache = [];
export function positivePlayerCel(cell) {
  const art = cell.art, soak = soakLevel(), w = art.width, h = art.height;
  for (let i = 0; i < posCache.length; i++) {
    const e = posCache[i];
    if (e.art === art && e.soak === soak && e.w === w && e.h === h) {
      if (i === 1) { posCache[1] = posCache[0]; posCache[0] = e; }
      return e.cv;
    }
  }
  let slot;
  if (posCache.length < 2) {
    const cv = canvas(w, h);
    slot = { art, soak, w, h, cv, ctx: cv.getContext('2d') };
    posCache.unshift(slot);
  } else {
    slot = posCache.pop();
    if (slot.cv.width !== w || slot.cv.height !== h) {
      slot.cv.width = w;
      slot.cv.height = h;
    }
    slot.art = art; slot.soak = soak; slot.w = w; slot.h = h;
    posCache.unshift(slot);
  }
  positivo(slot.ctx, art);
  return slot.cv;
}

// Mordidas opcionales en los cantos (−360…0 ms si el disparador fuera previsible; nunca en movimiento reducido).
export function drawAnticipation(c, u, top, H) {
  if (u <= 0) return;
  const k = clamp01(u), y0 = Math.floor(top);
  c.save();
  c.fillStyle = BLACK;
  for (let y = y0; y < H; y += 4) {
    const w = k * (2 + (((y / 4) * 17) % 7));
    c.fillRect(0, y, w, 4);
    c.fillRect(W - w, y, w, 4);
  }
  c.restore();
}

// ── Avisos y proyectiles sobre modo negro (NEGRO.md paso 5) ──
// Doble trazo: halo negro #0B0A07 (3,4–3,8 px) + núcleo hueso #F6F1E3 (1,25–1,6 px),
// legible tanto sobre la plancha negra como durante el cruce de bandas rojo/negro.
const DASH_LINE = [5, 5], DASH_ARC = [3, 3], NO_DASH = [];

export function lineBlack(c, x0, y0, x1, y1, dashed) {
  c.save();
  c.lineCap = 'round';
  if (dashed) c.setLineDash(DASH_LINE);
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
  c.strokeStyle = BLACK; c.lineWidth = 3.8; c.stroke();
  c.strokeStyle = BONE; c.lineWidth = 1.25; c.stroke();
  if (dashed) c.setLineDash(NO_DASH);
  c.restore();
}

export function aimBlack(c, x, y, tx, ty, locked) {
  const a = Math.atan2(ty - y, tx - x);
  const l = Math.hypot(tx - x, ty - y) + (locked ? 70 : 0);
  at(c, x, y, 1, a, () => {
    if (locked) {
      stroke(c, `M16 0H${l}`, BLACK, 3.8);
      stroke(c, `M16 0H${l}`, BONE, 1.4);
      for (let d = 44; d < l; d += 34) {
        stroke(c, `M${d - 4} -4l4 4l-4 4`, BLACK, 3);
        stroke(c, `M${d - 4} -4l4 4l-4 4`, BONE, 1.25);
      }
    } else {
      c.setLineDash(DASH_LINE);
      stroke(c, `M16 0H${l}`, BLACK, 3.4);
      stroke(c, `M16 0H${l}`, BONE, 1.2);
      c.setLineDash(NO_DASH);
    }
  });
}

export function meleeWarnBlack(c, x, y, R, a) {
  c.save();
  c.beginPath(); c.moveTo(x, y); c.arc(x, y, R, a - PI / 4, a + PI / 4); c.closePath();
  c.setLineDash(DASH_ARC);
  c.strokeStyle = BLACK; c.lineWidth = 3.4; c.stroke();
  c.strokeStyle = BONE; c.lineWidth = 1.25; c.stroke();
  c.setLineDash(NO_DASH);
  c.restore();
}

export function sniperBlack(c, ox, oy, ex, ey, px, py, ringR, locked) {
  c.save();
  c.globalAlpha = locked ? 1 : 0.65;
  c.beginPath(); c.moveTo(ox, oy); c.lineTo(ex, ey);
  c.strokeStyle = BLACK; c.lineWidth = 3.8; c.stroke();
  c.strokeStyle = BONE; c.lineWidth = locked ? 1.6 : 1.25; c.stroke();
  c.beginPath(); c.arc(px, py, ringR, 0, TAU);
  c.strokeStyle = BLACK; c.lineWidth = 3.2; c.stroke();
  c.strokeStyle = BONE; c.lineWidth = 1.25; c.stroke();
  c.restore();
}

export function bulletBlack(c, x, y, a) {
  at(c, x, y, 1, a, () => {
    stroke(c, 'M-16 0H0', BLACK, 4.8);
    stroke(c, 'M-16 0H0', BONE, 2.2);
    stroke(c, 'M-29 0H-20', BLACK, 2.6);
    stroke(c, 'M-29 0H-20', BONE, 1.15);
  });
}

export function flashBlack(c, x, y, a) {
  at(c, x, y, 1, a, () => {
    shape(c, 'M0 0L11 -10L9 -3L24 -6L13 0L26 7L9 3L12 11Z', BONE, BLACK, 1.8);
  });
}

// Diagnóstico del presupuesto de memoria propia del modo negro.
export function negroStats() {
  const tileBytes = veilTile ? veilTile.width * veilTile.height * 4 : 0;
  let cacheBytes = 0;
  for (const e of posCache) cacheBytes += e.w * e.h * 4;
  return { tileBytes, cacheBytes, totalBytes: tileBytes + cacheBytes, entries: posCache.length };
}

export const BAND_TOP = UI.band;
