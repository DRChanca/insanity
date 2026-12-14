// Arte de grabado Doré para el Jefe Final: Lucifer, Emperador del Hielo (Cocito, Canto XXXIV).
// Coherente con la plancha de una tinta (azul / rojo) y el modo negro hueso-sobre-negro (ecstasy.active),
// respetando view.reduced y sin shadowBlur para mantener 60 fps en móvil.
import { W, FIELD } from '../config.js';
import { world } from '../world.js';
import { view } from '../view.js';
import { S as boss } from '../boss.js';
import { S as juice } from '../juice.js';
import { PALS } from './cels.js';
import { BLACK, BONE, bossRayBlack, bossRingBlack, bossFissureBlack } from './negro.js';
import { SERIF, SANS } from '../hud.js';
import { PI, TAU, clamp, clamp01 } from '../util.js';

const NO_DASH = [];
const DASH_RAY = [10, 6];
const DASH_RING = [6, 5];

function palOf(pal) {
  return typeof pal === 'number' ? (PALS[pal] || PALS[1]) : (pal || PALS[1]);
}

// ════════════════════════════ 1. Sombra y Fisura de Cocito ════════════════════════════
// Se dibuja bajo los vivos: la grieta dentada helada de la que emerge Lucifer y su sombra proyectada.
export function drawBossShadow(c, pal, t, blackOn = false) {
  if (!boss || !boss.active || boss.deathDone) return;
  const P = palOf(pal);
  const ph = clamp(boss.phase || 1, 1, 3);
  const R = Math.max(36, boss.r || 48);
  const bx = boss.x, by = boss.y;
  const deathK = boss.dead ? clamp01((boss.deathT || 0) / 3.2) : 0;
  const alpha = boss.dead ? clamp01(1 - Math.max(0, deathK - 0.68) / 0.32) : 1;
  if (alpha <= 0.01) return;

  const wp = view.reduced ? 0.35 : (boss.wingPhase || t * 2.6);
  const flap = Math.sin(wp);
  const crackScale = ph === 1 ? 1 : ph === 2 ? 1.24 : 1.48;

  c.save();
  c.globalAlpha *= alpha;
  c.translate(bx, by + R * 0.22);

  // Sombra proyectada colosal (torso + 6 alas sobre el hielo de Cocito)
  c.save();
  c.globalAlpha *= 0.22;
  c.fillStyle = P.dark;
  c.beginPath();
  c.ellipse(0, 12, R * (1.55 + 0.14 * ph), R * 0.56, 0, 0, TAU);
  c.fill();
  // Sombras de las alas extendidas
  const wingShadowSpan = R * (2.15 + 0.32 * (ph - 1) + 0.16 * flap);
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * R * 0.3, 4);
    c.quadraticCurveTo(s * wingShadowSpan * 0.55, -18 - 10 * flap, s * wingShadowSpan, 14 - 8 * flap);
    c.quadraticCurveTo(s * wingShadowSpan * 0.6, 32, s * R * 0.35, 22);
    c.closePath();
    c.fill();
  }
  c.restore();

  // Anillo exterior de hielo quebrado en perspectiva
  const rx = R * (1.28 + 0.12 * (ph - 1));
  const ry = R * (0.48 + 0.05 * (ph - 1));

  // Grietas radiales extensas de Cocito (crecen notablemente de Fase 1 → 2 → 3)
  const crackCount = ph === 1 ? 8 : ph === 2 ? 12 : 16;
  c.lineCap = 'round';
  c.lineJoin = 'miter';
  c.beginPath();
  for (let i = 0; i < crackCount; i++) {
    const a = (i / crackCount) * TAU + (i % 2 ? 0.14 : -0.08);
    const len = R * (0.55 + 0.45 * ((i * 37) % 7) / 6) * crackScale;
    const x0 = Math.cos(a) * rx * 0.85, y0 = Math.sin(a) * ry * 0.85;
    const xm = Math.cos(a + (i % 2 ? 0.14 : -0.14)) * (rx + len * 0.52);
    const ym = Math.sin(a + (i % 2 ? 0.14 : -0.14)) * (ry + len * 0.32);
    const x1 = Math.cos(a) * (rx + len), y1 = Math.sin(a) * (ry + len * 0.55);
    c.moveTo(x0, y0); c.lineTo(xm, ym); c.lineTo(x1, y1);
    if (ph >= 2) {
      const bA = a + (i % 2 ? 0.45 : -0.45);
      c.moveTo(xm, ym);
      c.lineTo(xm + Math.cos(bA) * len * 0.36, ym + Math.sin(bA) * len * 0.22);
    }
  }
  c.strokeStyle = P.paper; c.lineWidth = ph >= 3 ? 3.8 : 3.0; c.stroke();
  c.strokeStyle = P.dark; c.lineWidth = ph >= 3 ? 1.7 : 1.25; c.stroke();

  // Gran fisura dentada del lago helado (abismo bajo la cintura)
  c.beginPath();
  const teeth = 18;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const jag = 0.86 + 0.24 * Math.sin(i * 3.1 + 0.7) + (i % 2 ? 0.08 : -0.06);
    const px = Math.cos(a) * rx * jag;
    const py = Math.sin(a) * ry * jag;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath();
  c.fillStyle = P.dark; c.fill();
  c.lineWidth = 3.6; c.strokeStyle = P.paper; c.stroke();
  c.lineWidth = 1.6; c.strokeStyle = P.dark; c.stroke();

  // Tramado Doré interior del abismo helado
  c.save();
  c.clip();
  c.beginPath();
  for (let y = -ry; y <= ry; y += 4.2) {
    c.moveTo(-rx, y); c.lineTo(rx, y + 6);
  }
  c.strokeStyle = P.ink; c.lineWidth = 0.9; c.stroke();
  // Destellos de escarcha en los labios de la grieta
  c.beginPath();
  for (let i = -4; i <= 4; i++) {
    const x = i * rx * 0.21;
    c.moveTo(x - 5, -ry * 0.55); c.lineTo(x + 2, -ry * 0.15);
  }
  c.strokeStyle = P.paper; c.lineWidth = 0.85; c.stroke();
  c.restore();

  // Agujas de hielo dentadas brotando del borde de la fisura
  const shardN = ph === 1 ? 6 : ph === 2 ? 9 : 12;
  for (let i = 0; i < shardN; i++) {
    const a = PI * 0.08 + (i / (shardN - 1)) * (PI * 0.84);
    const sx = Math.cos(a) * rx * 0.95, sy = Math.sin(a) * ry * 0.92;
    const sh = (9 + (i % 3) * 5) * (0.85 + 0.25 * (ph - 1));
    const sw = 4 + (i % 2) * 2.5;
    c.beginPath();
    c.moveTo(sx - sw, sy + 2);
    c.lineTo(sx + Math.cos(a) * sh * 0.45, sy - sh);
    c.lineTo(sx + sw, sy + 2);
    c.closePath();
    c.fillStyle = P.paper; c.fill();
    c.strokeStyle = P.dark; c.lineWidth = 1.2; c.stroke();
    // Faceta sombreada de buril
    c.beginPath();
    c.moveTo(sx, sy + 2);
    c.lineTo(sx + Math.cos(a) * sh * 0.45, sy - sh);
    c.lineTo(sx + sw, sy + 2);
    c.closePath();
    c.fillStyle = P.ink; c.fill();
  }

  c.restore();
  void blackOn;
}

// ════════════════════════════ 2. Lucifer — Cuerpo, 6 Alas y 3 Rostros ════════════════════════════
// Ala articulada estilo grabado Doré (membrana de murciélago/ángel caído con nervaduras y tramado).
function drawWing(c, P, side, tier, ph, wp, R, hurtFlash) {
  // tier: 0 = superior (más gigante), 1 = media, 2 = inferior
  const phaseLag = tier * 0.55;
  const beat = Math.sin(wp - phaseLag);
  const sweep = Math.cos(wp - phaseLag);

  const phSpread = ph === 1 ? 1.0 : ph === 2 ? 1.16 : 1.3;
  const tierScale = tier === 0 ? 1.0 : tier === 1 ? 0.84 : 0.66;
  const span = R * 2.15 * tierScale * phSpread;

  // Origen en el hombro/espalda
  const sx = side * R * (0.28 + tier * 0.05);
  const sy = -R * (0.72 - tier * 0.24);

  // Ángulo base de elevación de cada par de alas
  const baseLift = tier === 0 ? -0.68 : tier === 1 ? -0.15 : 0.34;
  const amp = (tier === 0 ? 0.32 : tier === 1 ? 0.26 : 0.22) * (ph === 3 ? 1.22 : 1);
  const a1 = baseLift + beat * amp;

  // Articulación del codo (garra alar)
  const l1 = span * 0.46;
  const ex = sx + side * Math.cos(a1) * l1;
  const ey = sy + Math.sin(a1) * l1 - R * 0.14;

  // Punta principal del ala (falange)
  const a2 = a1 + (tier === 0 ? -0.18 : 0.12) + sweep * 0.18;
  const l2 = span * 0.62;
  const tx = ex + side * Math.cos(a2) * l2;
  const ty = ey + Math.sin(a2) * l2;

  // 3 puntas secundarias (dedos de la membrana)
  const f1x = ex + side * Math.cos(a2 + 0.34) * l2 * 0.86;
  const f1y = ey + Math.sin(a2 + 0.34) * l2 * 0.86;
  const f2x = ex + side * Math.cos(a2 + 0.72) * l2 * 0.68;
  const f2y = ey + Math.sin(a2 + 0.72) * l2 * 0.68;
  const f3x = sx + side * R * 0.36;
  const f3y = sy + R * (0.58 + tier * 0.14);

  // Silueta de la membrana festoneada
  c.beginPath();
  c.moveTo(sx, sy);
  c.quadraticCurveTo((sx + ex) * 0.5, (sy + ey) * 0.5 - 8, ex, ey);
  c.quadraticCurveTo((ex + tx) * 0.5, (ey + ty) * 0.5 - 6, tx, ty);
  c.quadraticCurveTo((tx + f1x) * 0.5 - side * 7, (ty + f1y) * 0.5 - 5, f1x, f1y);
  c.quadraticCurveTo((f1x + f2x) * 0.5 - side * 6, (f1y + f2y) * 0.5 - 6, f2x, f2y);
  c.quadraticCurveTo((f2x + f3x) * 0.5 - side * 5, (f2y + f3y) * 0.5 - 5, f3x, f3y);
  c.closePath();

  // Reserva de papel + relleno de membrana
  c.lineJoin = 'round';
  c.lineWidth = 4.2; c.strokeStyle = P.paper; c.stroke();
  c.fillStyle = hurtFlash ? P.paper : (tier === 1 ? P.ink : P.dark);
  c.fill();
  c.lineWidth = 1.6; c.strokeStyle = P.dark; c.stroke();

  if (!hurtFlash) {
    // Tramado Doré (plumaje/pliegues grabados en la membrana)
    c.save();
    c.clip();
    c.beginPath();
    const ribs = ph === 3 ? 9 : 7;
    for (let i = 1; i <= ribs; i++) {
      const k = i / (ribs + 1);
      const bx0 = sx + (ex - sx) * k, by0 = sy + (ey - sy) * k;
      const bx1 = f3x + (f1x - f3x) * k, by1 = f3y + (f1y - f3y) * k;
      c.moveTo(bx0, by0);
      c.quadraticCurveTo((bx0 + bx1) * 0.5 - side * 4, (by0 + by1) * 0.5 + 4, bx1, by1);
    }
    // Segundo haz en el lóbulo exterior
    for (let i = 1; i <= 5; i++) {
      const k = i / 6;
      const bx0 = ex + (tx - ex) * k, by0 = ey + (ty - ey) * k;
      const bx1 = f2x + (tx - f2x) * k, by1 = f2y + (ty - f2y) * k;
      c.moveTo(bx0, by0); c.lineTo(bx1, by1);
    }
    c.strokeStyle = tier === 1 ? P.dark : P.paper;
    c.globalAlpha *= tier === 1 ? 0.52 : 0.34;
    c.lineWidth = 0.85;
    c.stroke();
    c.restore();

    // Nervaduras óseas principales en reserva de papel + filete oscuro
    c.beginPath();
    c.moveTo(ex, ey); c.lineTo(f1x, f1y);
    c.moveTo(ex, ey); c.lineTo(f2x, f2y);
    c.strokeStyle = P.paper; c.lineWidth = 1.9; c.stroke();
    c.strokeStyle = P.dark; c.lineWidth = 0.9; c.stroke();

    // Espolón/brazo principal del ala
    c.beginPath();
    c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(tx, ty);
    c.strokeStyle = P.paper; c.lineWidth = 3.2; c.stroke();
    c.strokeStyle = P.dark; c.lineWidth = 1.6; c.stroke();

    // Espinas de hielo en Fase 2 y 3 (en el codo y puntas)
    if (ph >= 2) {
      const spLen = (ph === 3 ? 13 : 8) * tierScale;
      c.beginPath();
      c.moveTo(ex - side * 2, ey);
      c.lineTo(ex + side * spLen * 0.5, ey - spLen);
      c.lineTo(ex + side * 4, ey + 2);
      c.closePath();
      c.fillStyle = P.paper; c.fill();
      c.strokeStyle = P.dark; c.lineWidth = 1.1; c.stroke();
    }
  }
}

// Corona de escarcha sobre la cabeza central (crece en Fases 2 y 3).
function drawFrostCrown(c, P, R, ph, hurtFlash) {
  const cy = -R * 1.38;
  const hMul = ph === 1 ? 1.0 : ph === 2 ? 1.24 : 1.48;
  const spikes = ph === 1 ? 5 : 7;

  c.save();
  c.translate(0, cy);
  for (let i = 0; i < spikes; i++) {
    const mid = (spikes - 1) / 2;
    const d = i - mid;
    const frac = 1 - Math.abs(d) / (mid + 0.6);
    const x = d * (R * 0.14);
    const h = R * (0.24 + 0.34 * frac) * hMul;
    const w = 3.2 + 2.4 * frac;
    const tilt = d * 2.6;
    c.beginPath();
    c.moveTo(x - w, 4);
    c.lineTo(x + tilt, -h);
    c.lineTo(x + w, 4);
    c.closePath();
    c.fillStyle = P.paper; c.fill();
    c.lineWidth = 1.4; c.strokeStyle = P.dark; c.stroke();
    if (!hurtFlash) {
      // Faceta oscura de grabado en la mitad derecha de cada púa
      c.beginPath();
      c.moveTo(x, 4); c.lineTo(x + tilt, -h); c.lineTo(x + w, 4); c.closePath();
      c.fillStyle = P.ink; c.fill();
    }
  }
  // Aro helado basal de la corona
  c.beginPath();
  c.ellipse(0, 3, R * 0.36, 4.2, 0, 0, TAU);
  c.fillStyle = hurtFlash ? P.paper : P.dark; c.fill();
  c.lineWidth = 1.2; c.strokeStyle = P.paper; c.stroke();
  c.restore();
}

// Tres rostros de Lucifer (central feroz con lágrimas heladas + dos laterales sombríos).
function drawThreeFaces(c, P, R, ph, t, hurtFlash) {
  const hy = -R * 1.08;
  const eyeGlow = ph >= 2;
  const pulse = view.reduced ? 1 : 0.85 + 0.15 * Math.sin(t * 7);

  // ── Dos rostros laterales sombríos (perfil hacia los costados) ──
  for (const s of [-1, 1]) {
    const lx = s * R * 0.37, ly = hy + 3;
    c.save();
    c.translate(lx, ly);
    c.scale(s * 1.12, 1.12);
    // Cráneo de perfil
    c.beginPath();
    c.moveTo(-4, -14);
    c.quadraticCurveTo(10, -14, 13, -4);
    c.lineTo(15, 3);
    c.lineTo(11, 6);
    c.lineTo(12, 13);
    c.quadraticCurveTo(4, 17, -5, 13);
    c.closePath();
    c.lineWidth = 3.2; c.strokeStyle = P.paper; c.stroke();
    c.fillStyle = hurtFlash ? P.paper : P.dark; c.fill();
    c.lineWidth = 1.3; c.strokeStyle = P.dark; c.stroke();

    if (!hurtFlash) {
      // Tramado curvo de mejilla
      c.beginPath();
      for (let j = -6; j <= 8; j += 3.5) {
        c.moveTo(-2, j); c.lineTo(8, j + 2);
      }
      c.strokeStyle = P.paper; c.globalAlpha *= 0.28; c.lineWidth = 0.8; c.stroke();
      c.globalAlpha = 1;
      // Ojo lateral rasgado
      c.beginPath();
      c.moveTo(4, -4); c.lineTo(11, -3); c.lineTo(6, -1); c.closePath();
      c.fillStyle = P.paper; c.fill();
      if (eyeGlow) {
        c.beginPath(); c.arc(7.5, -2.8, 1.2 * pulse, 0, TAU);
        c.fillStyle = P.dark; c.fill();
      }
      // Fauce lateral gruñendo con colmillos
      c.beginPath();
      c.moveTo(4, 6); c.lineTo(12, 5); c.lineTo(11, 10); c.lineTo(4, 9); c.closePath();
      c.fillStyle = P.paper; c.fill();
      c.beginPath(); c.moveTo(6, 6); c.lineTo(6, 9); c.moveTo(9, 5.5); c.lineTo(9, 9.5);
      c.strokeStyle = P.dark; c.lineWidth = 0.9; c.stroke();
    }
    c.restore();
  }

  // ── Rostro central feroz (frente, cuernos cortos, ojos ardientes, lágrimas heladas) ──
  c.save();
  c.translate(0, hy);
  c.scale(1.14, 1.14);

  // Cuernos bajos laterales del Emperador
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(s * 10, -14);
    c.quadraticCurveTo(s * 22, -24, s * (26 + ph * 4), -30 - ph * 3);
    c.quadraticCurveTo(s * 18, -14, s * 13, -7);
    c.closePath();
    c.lineWidth = 2.8; c.strokeStyle = P.paper; c.stroke();
    c.fillStyle = hurtFlash ? P.paper : P.dark; c.fill();
  }

  // Óvalo esculpido del rostro central
  c.beginPath();
  c.moveTo(0, -19);
  c.quadraticCurveTo(16, -18, 16, -4);
  c.quadraticCurveTo(16, 12, 7, 19);
  c.lineTo(0, 22);
  c.lineTo(-7, 19);
  c.quadraticCurveTo(-16, 12, -16, -4);
  c.quadraticCurveTo(-16, -18, 0, -19);
  c.closePath();
  c.lineWidth = 3.8; c.strokeStyle = P.paper; c.stroke();
  c.fillStyle = hurtFlash ? P.paper : P.ink; c.fill();
  c.lineWidth = 1.6; c.strokeStyle = P.dark; c.stroke();

  if (!hurtFlash) {
    // Sombra profunda del ceño y pómulos (buril Doré)
    c.beginPath();
    c.moveTo(-13, -8); c.lineTo(-3, -4); c.lineTo(0, -7); c.lineTo(3, -4); c.lineTo(13, -8);
    c.lineTo(11, -13); c.lineTo(0, -11); c.lineTo(-11, -13);
    c.closePath();
    c.fillStyle = P.dark; c.fill();

    // Hatching en mejillas hundidas
    c.beginPath();
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        c.moveTo(s * 6, 1 + i * 3.2); c.lineTo(s * 13, -1 + i * 3.2);
      }
    }
    c.strokeStyle = P.dark; c.lineWidth = 0.9; c.stroke();

    // Ojos feroces (destellos intensos en Fase 2 y 3)
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 3.2, -3.5);
      c.lineTo(s * 11.2, -6.2);
      c.lineTo(s * 9.8, -1.6);
      c.lineTo(s * 3.5, -1.2);
      c.closePath();
      c.fillStyle = P.paper; c.fill();
      if (ph >= 2) {
        // Destello en cruz de los ojos (Fase 2/3)
        const gl = (ph === 3 ? 9.5 : 6) * pulse;
        const ex = s * 7.2, ey = -3.4;
        c.beginPath();
        c.moveTo(ex - gl, ey); c.lineTo(ex + gl, ey);
        c.moveTo(ex, ey - gl * 0.7); c.lineTo(ex, ey + gl * 0.7);
        c.strokeStyle = P.paper; c.lineWidth = ph === 3 ? 1.7 : 1.1; c.stroke();
      }
      // Pupila vertical
      c.beginPath(); c.moveTo(s * 7.2, -4.8); c.lineTo(s * 7.2, -1.6);
      c.strokeStyle = P.dark; c.lineWidth = 1.2; c.stroke();
    }

    // Lágrimas heladas descendiendo desde los ojos centrales (Canto XXXIV)
    const tearDrop = view.reduced ? 0 : (t * 14) % 10;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(s * 6.5, -0.5);
      c.quadraticCurveTo(s * 5.8, 7, s * 4.5, 16);
      c.strokeStyle = P.paper; c.lineWidth = 1.9; c.stroke();
      // Gota helada cristalina
      c.beginPath();
      c.arc(s * (6.2 - tearDrop * 0.14), 2 + tearDrop * 1.3, 1.7, 0, TAU);
      c.fillStyle = P.paper; c.fill();
    }
    // Puente nasal de buril para dar volumen al rostro
    c.beginPath();
    c.moveTo(0, -6); c.lineTo(0, 4); c.moveTo(-2.5, 4); c.lineTo(2.5, 4);
    c.strokeStyle = P.paper; c.lineWidth = 1.1; c.stroke();

    // Boca abierta con colmillos (más rugiente en Fase 2/3)
    const mouthH = ph === 1 ? 4.5 : ph === 2 ? 6.5 : 8.5;
    c.beginPath();
    c.moveTo(-7.5, 8); c.quadraticCurveTo(0, 6, 7.5, 8);
    c.quadraticCurveTo(6, 8 + mouthH, 0, 9 + mouthH);
    c.quadraticCurveTo(-6, 8 + mouthH, -7.5, 8);
    c.closePath();
    c.fillStyle = P.dark; c.fill();
    // Colmillos blancos en reserva
    c.beginPath();
    for (const fx of [-5, -2, 2, 5]) {
      c.moveTo(fx - 1, 7.8); c.lineTo(fx, 11.4 + (Math.abs(fx) === 5 ? 1.5 : 0)); c.lineTo(fx + 1, 7.8);
    }
    c.fillStyle = P.paper; c.fill();
  }

  c.restore();
}

// Dibuja a Lucifer completo en el orden de vivos.
export function drawBoss(c, pal, t, blackOn = false) {
  if (!boss || !boss.active || boss.deathDone) return;
  const P = palOf(pal);
  const ph = clamp(boss.phase || 1, 1, 3);
  const R = Math.max(36, boss.r || 48);
  const hurtFlash = typeof boss.hurtT === 'number' && boss.hurtT >= 0 && boss.hurtT < 0.08;
  const wp = view.reduced ? 0.35 : (boss.wingPhase || t * 2.6);
  const breath = view.reduced ? 0 : Math.sin(t * 2.4) * 2.2;
  const deathK = boss.dead ? clamp01((boss.deathT || 0) / 3.2) : 0;
  const alpha = boss.dead ? clamp01(1 - Math.max(0, deathK - 0.68) / 0.32) : 1;
  if (alpha <= 0.01) return;

  // Temblor en muerte o impacto
  let jx = 0, jy = 0;
  if (!view.reduced) {
    if (boss.dead) {
      const amp = 4.5 * (1 - deathK * 0.5);
      jx = Math.sin(t * 67) * amp;
      jy = Math.cos(t * 53) * amp * 0.7;
    } else if (hurtFlash) {
      jx = Math.sin(t * 95) * 2.5;
    }
  }

  c.save();
  c.globalAlpha *= alpha;
  c.translate(boss.x + jx, boss.y + jy + breath);

  // ── 1. Seis alas gigantes articuladas (3 por lado: traseras → medias → frontales) ──
  for (const tier of [2, 1, 0]) {
    drawWing(c, P, -1, tier, ph, wp, R, hurtFlash);
    drawWing(c, P, 1, tier, ph, wp, R, hurtFlash);
  }

  // ── 2. Torso demoníaco colosal emergiendo del hielo ──
  const shW = R * (0.84 + 0.06 * (ph - 1));
  const waW = R * 0.56;
  const topY = -R * 0.92;
  const botY = R * 0.16;

  c.beginPath();
  c.moveTo(-waW, botY);
  c.quadraticCurveTo(-waW * 1.05, -R * 0.28, -shW, topY + 10);
  c.quadraticCurveTo(-shW * 0.55, topY - 8, 0, topY - 4);
  c.quadraticCurveTo(shW * 0.55, topY - 8, shW, topY + 10);
  c.quadraticCurveTo(waW * 1.05, -R * 0.28, waW, botY);
  // Borde inferior quebrado donde queda preso en el hielo
  c.lineTo(waW * 0.45, botY + 6);
  c.lineTo(0, botY + 2);
  c.lineTo(-waW * 0.45, botY + 6);
  c.closePath();

  c.lineJoin = 'round';
  c.lineWidth = 4.6; c.strokeStyle = P.paper; c.stroke();
  c.fillStyle = hurtFlash ? P.paper : P.dark; c.fill();
  c.lineWidth = 1.8; c.strokeStyle = P.dark; c.stroke();

  if (!hurtFlash) {
    // Placas pectorales y caja torácica en grabado Doré
    c.save();
    c.clip();
    // Pecho esculpido en tinta media
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * shW * 0.42, topY + R * 0.34, shW * 0.36, R * 0.22, s * -0.18, 0, TAU);
      c.fillStyle = P.ink; c.fill();
      c.strokeStyle = P.paper; c.lineWidth = 1.0; c.stroke();
    }
    // Costillas y musculatura abdominal con rayado horizontal/diagonal
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const ry = topY + R * 0.54 + i * 7.5;
      const rw = waW * (0.85 - i * 0.05);
      c.moveTo(-rw, ry); c.quadraticCurveTo(-rw * 0.4, ry + 3, -3, ry);
      c.moveTo(rw, ry); c.quadraticCurveTo(rw * 0.4, ry + 3, 3, ry);
    }
    c.strokeStyle = P.paper; c.globalAlpha *= 0.42; c.lineWidth = 1.1; c.stroke();
    c.globalAlpha = 1;

    // Grietas de hielo y energía en el pecho (Fase 2, Fase 3 o muerte)
    if (ph >= 2 || boss.dead) {
      c.beginPath();
      c.moveTo(0, topY + 6); c.lineTo(-7, topY + 22); c.lineTo(5, topY + 38); c.lineTo(-4, botY);
      if (ph >= 3 || boss.dead) {
        c.moveTo(-shW * 0.65, topY + 16); c.lineTo(-shW * 0.22, topY + 34); c.lineTo(0, topY + 28);
        c.moveTo(shW * 0.65, topY + 16); c.lineTo(shW * 0.22, topY + 34); c.lineTo(0, topY + 28);
      }
      c.strokeStyle = P.paper; c.lineWidth = ph === 3 || boss.dead ? 2.4 : 1.5; c.stroke();
    }
    c.restore();

    // Hombros con púas de escarcha (Fase 2 y 3)
    if (ph >= 2) {
      for (const s of [-1, 1]) {
        const spH = ph === 3 ? 22 : 14;
        c.beginPath();
        c.moveTo(s * (shW - 8), topY + 8);
        c.lineTo(s * (shW + spH * 0.65), topY - spH * 0.7);
        c.lineTo(s * (shW + 2), topY + 18);
        c.closePath();
        c.fillStyle = P.paper; c.fill();
        c.strokeStyle = P.dark; c.lineWidth = 1.3; c.stroke();
      }
    }
  }

  // ── 3. Brazos colosales y garras emergiendo junto a la fisura ──
  const atkLift = (boss.state === 'charge' || boss.state === 'attack' || boss.state === 'roar')
    ? (view.reduced ? 10 : 12 + 4 * Math.sin(t * 14))
    : (view.reduced ? 0 : 3 * Math.sin(wp));
  for (const s of [-1, 1]) {
    const ax0 = s * (shW * 0.88), ay0 = topY + 16;
    const elx = s * (shW * 1.24), ely = -R * 0.26 - atkLift * 0.5;
    const hx = s * (shW * 0.98), hy = botY + 2 - atkLift;
    c.beginPath();
    c.moveTo(ax0, ay0);
    c.quadraticCurveTo(elx + s * 6, ely, hx, hy);
    c.lineCap = 'round';
    c.lineWidth = 14; c.strokeStyle = P.paper; c.stroke();
    c.lineWidth = 9.5; c.strokeStyle = hurtFlash ? P.paper : P.dark; c.stroke();
    if (!hurtFlash) {
      c.lineWidth = 2.6; c.strokeStyle = P.ink; c.stroke();
    }
    // Tres garras afiladas
    for (let k = -1; k <= 1; k++) {
      const ca = PI * 0.5 + s * (-0.35 + k * 0.36);
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(hx + Math.cos(ca) * 12, hy + Math.sin(ca) * 12);
      c.lineWidth = 3.8; c.strokeStyle = P.paper; c.stroke();
      c.lineWidth = 1.8; c.strokeStyle = P.dark; c.stroke();
    }
  }

  // Collar de hielo frontal sobre la cintura (ancla el torso dentro de la fisura)
  c.beginPath();
  c.moveTo(-waW * 1.12, botY + 4);
  c.lineTo(-waW * 0.65, botY - 8);
  c.lineTo(-waW * 0.2, botY + 5);
  c.lineTo(0, botY - 10);
  c.lineTo(waW * 0.28, botY + 4);
  c.lineTo(waW * 0.72, botY - 7);
  c.lineTo(waW * 1.12, botY + 4);
  c.lineTo(waW * 0.85, botY + 14);
  c.lineTo(-waW * 0.85, botY + 14);
  c.closePath();
  c.fillStyle = P.paper; c.fill();
  c.lineWidth = 1.5; c.strokeStyle = P.dark; c.stroke();

  // ── 4. Corona de escarcha y Tres Rostros ──
  drawFrostCrown(c, P, R, ph, hurtFlash);
  drawThreeFaces(c, P, R, ph, t, hurtFlash);

  // Destello de impacto radial (boss.hurtT < 0.08)
  if (hurtFlash) {
    const k = 1 - clamp01(boss.hurtT / 0.08);
    c.save();
    c.globalAlpha = 0.85 * k;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * PI / 4 + 0.2;
      c.moveTo(Math.cos(a) * R * 0.35, -R * 0.5 + Math.sin(a) * R * 0.35);
      c.lineTo(Math.cos(a) * R * (0.95 + 0.35 * k), -R * 0.5 + Math.sin(a) * R * (0.95 + 0.35 * k));
    }
    c.strokeStyle = P.paper; c.lineWidth = 3.2; c.stroke();
    c.strokeStyle = P.dark; c.lineWidth = 1.2; c.stroke();
    c.restore();
  }

  c.restore();
  void blackOn;
}

// ════════════════════════════ 3. Overlay: Telegrafos, Hazards, Muerte y Cartela ════════════════════════════
// Siempre se dibuja DESPUÉS de negro(ctx) / applyRedNegative para que Modo Demonio nunca los tape.

function drawTelegraphs(c, P, t, blackOn) {
  const list = boss.telegraphs;
  if (!list || !list.length) return;
  const red = view.reduced;

  for (const tg of list) {
    const dur = tg.dur || 1;
    const u = clamp01((tg.t || 0) / dur);
    if (tg.kind === 'ray') {
      const len = tg.len || 420;
      const hw = Math.max(10, tg.r || 22);
      if (blackOn) {
        bossRayBlack(c, tg.x, tg.y, tg.angle || 0, len, hw, u, red);
        continue;
      }
      const pulse = red ? 1 : 0.72 + 0.28 * Math.sin(u * PI * 10);
      c.save();
      c.translate(tg.x, tg.y);
      c.rotate(tg.angle || 0);
      // Banda semitransparente legible
      c.globalAlpha = 0.14 + 0.18 * u;
      c.fillStyle = P.ink;
      c.fillRect(0, -hw, len, hw * 2);
      // Bordes exteriores con reserva de papel
      c.globalAlpha = 0.94;
      c.setLineDash(u > 0.78 ? NO_DASH : DASH_RAY);
      if (!red) c.lineDashOffset = -t * 95;
      c.beginPath();
      c.moveTo(0, -hw); c.lineTo(len, -hw);
      c.moveTo(0, hw); c.lineTo(len, hw);
      c.strokeStyle = P.paper; c.lineWidth = 4.4; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = 1.8; c.stroke();
      c.setLineDash(NO_DASH);
      // Eje central convergente
      const core = Math.max(1.5, hw * (0.14 + 0.68 * u * u));
      c.globalAlpha = (0.55 + 0.45 * u) * pulse;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(len, 0);
      c.strokeStyle = P.paper; c.lineWidth = core * 2 + 2.6; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = Math.max(1.6, core * 1.15); c.stroke();
      // Galones direccionales
      c.globalAlpha = 0.9;
      const ch = Math.min(hw * 0.65, 11);
      for (let d = 38; d < len - 18; d += 44) {
        c.beginPath(); c.moveTo(d - ch, -ch); c.lineTo(d, 0); c.lineTo(d - ch, ch);
        c.strokeStyle = P.paper; c.lineWidth = 3.2; c.stroke();
        c.strokeStyle = P.dark; c.lineWidth = 1.3; c.stroke();
      }
      c.restore();
    } else if (tg.kind === 'ring') {
      const R = Math.max(12, tg.r || 64);
      if (blackOn) {
        bossRingBlack(c, tg.x, tg.y, R, u, red);
        continue;
      }
      const pulse = red ? 1 : 0.78 + 0.22 * Math.sin(u * PI * 10);
      c.save();
      c.translate(tg.x, tg.y);
      c.globalAlpha = 0.12 + 0.16 * u;
      c.beginPath(); c.arc(0, 0, R, 0, TAU);
      c.fillStyle = P.ink; c.fill();
      c.globalAlpha = 0.95;
      c.beginPath(); c.arc(0, 0, R, 0, TAU);
      c.strokeStyle = P.paper; c.lineWidth = 5.0; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = 2.0; c.stroke();
      // Anillo interior de progreso
      c.globalAlpha = 0.88 * pulse;
      c.setLineDash(u > 0.8 ? NO_DASH : DASH_RING);
      c.beginPath(); c.arc(0, 0, Math.max(2, R * u), 0, TAU);
      c.strokeStyle = P.paper; c.lineWidth = 3.6; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = 1.5; c.stroke();
      c.setLineDash(NO_DASH);
      // Muescas radiales
      c.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12 + (red ? 0 : u * 0.5);
        c.moveTo(Math.cos(a) * (R - 5), Math.sin(a) * (R - 5));
        c.lineTo(Math.cos(a) * (R + 5), Math.sin(a) * (R + 5));
      }
      c.strokeStyle = P.paper; c.lineWidth = 3.0; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = 1.2; c.stroke();
      c.restore();
    } else if (tg.kind === 'fissure') {
      const len = tg.len || 240;
      const hw = Math.max(6, tg.r || 16);
      if (blackOn) {
        bossFissureBlack(c, tg.x, tg.y, tg.angle || 0, len, hw, u, red);
        continue;
      }
      const segs = Math.max(5, Math.min(14, Math.floor(len / 26)));
      c.save();
      c.translate(tg.x, tg.y);
      c.rotate(tg.angle || 0);
      c.lineJoin = 'miter';
      const pts = [[0, 0]];
      for (let i = 1; i < segs; i++) {
        const k = i / segs;
        const jag = ((i % 2 ? 1 : -1) * (0.45 + 0.45 * Math.sin(i * 2.7))) * hw * (0.45 + 0.55 * u);
        pts.push([len * k, jag]);
      }
      pts.push([len, 0]);
      c.globalAlpha = 0.2 + 0.25 * u;
      c.beginPath();
      c.moveTo(0, -hw * 0.7); c.lineTo(len, -hw * 0.45); c.lineTo(len, hw * 0.45); c.lineTo(0, hw * 0.7);
      c.closePath();
      c.fillStyle = P.ink; c.fill();
      c.globalAlpha = red ? 0.95 : 0.8 + 0.2 * Math.sin(u * PI * 12);
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.strokeStyle = P.paper; c.lineWidth = 5.4 + 2.2 * u; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = 2.0 + 1.4 * u; c.stroke();
      c.beginPath();
      for (let i = 1; i < pts.length - 1; i++) {
        const [px, py] = pts[i], sg = i % 2 ? 1 : -1;
        c.moveTo(px, py); c.lineTo(px + 6, py + sg * (7 + 7 * u));
      }
      c.strokeStyle = P.paper; c.lineWidth = 3.0; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = 1.25; c.stroke();
      c.restore();
    }
  }
}

function drawHazards(c, P, t, blackOn) {
  const list = boss.hazards;
  if (!list || !list.length) return;
  const casing = blackOn ? BLACK : P.paper;
  const ink = blackOn ? BONE : P.dark;
  const mid = blackOn ? BONE : P.ink;

  for (const hz of list) {
    const dur = hz.dur || 1;
    const u = clamp01((hz.t || 0) / dur);
    const fade = 1 - u * u;
    const R = Math.max(10, hz.r || 42);
    c.save();
    c.globalAlpha = fade;
    c.translate(hz.x, hz.y);

    if (hz.kind === 'ice_burst') {
      // Estrella explosiva de carámbanos de hielo grabado
      const spikes = 10;
      const expand = view.reduced ? 1 : 0.72 + 0.28 * clamp01(u * 4);
      c.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = i * PI / spikes + (hz.x * 0.03);
        const rad = i % 2 === 0 ? R * expand : R * 0.42 * expand;
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = blackOn ? BLACK : P.paper; c.fill();
      c.lineWidth = 4.2; c.strokeStyle = casing; c.stroke();
      c.lineWidth = 2.0; c.strokeStyle = ink; c.stroke();
      // Rayos internos de escarcha
      c.beginPath();
      for (let i = 0; i < spikes; i++) {
        const a = i * TAU / spikes + (hz.x * 0.03);
        c.moveTo(0, 0);
        c.lineTo(Math.cos(a) * R * 0.85 * expand, Math.sin(a) * R * 0.85 * expand);
      }
      c.strokeStyle = mid; c.lineWidth = 1.2; c.stroke();
    } else if (hz.kind === 'shock') {
      // Onda de choque elíptica helada con dientes radiales
      const rNow = R * (view.reduced ? 0.92 : (0.32 + 0.72 * u));
      c.scale(1, 0.72);
      c.beginPath(); c.arc(0, 0, rNow, 0, TAU);
      c.strokeStyle = casing; c.lineWidth = 8.5 * (1 - u) + 3.2; c.stroke();
      c.strokeStyle = ink; c.lineWidth = 4.6 * (1 - u) + 1.4; c.stroke();
      c.beginPath();
      const teeth = 20;
      for (let i = 0; i < teeth; i++) {
        const a = i * TAU / teeth + (view.reduced ? 0 : t * 2);
        c.moveTo(Math.cos(a) * Math.max(2, rNow - 5), Math.sin(a) * Math.max(2, rNow - 5));
        c.lineTo(Math.cos(a) * (rNow + 8 + (i % 2) * 5), Math.sin(a) * (rNow + 8 + (i % 2) * 5));
      }
      c.strokeStyle = mid; c.lineWidth = 1.3; c.stroke();
    } else {
      // 'trail': placa de escarcha dentada persistente en el suelo
      const sides = 7;
      c.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = i * TAU / sides + (hz.x + hz.y) * 0.05;
        const rad = R * (0.78 + 0.24 * Math.sin(i * 2.4));
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad * 0.72;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
      c.globalAlpha = fade * 0.22;
      c.fillStyle = mid; c.fill();
      c.globalAlpha = fade * 0.92;
      c.lineWidth = 3.8; c.strokeStyle = casing; c.stroke();
      c.lineWidth = 1.6; c.strokeStyle = ink; c.stroke();
      // Cruz de cristalización interior
      c.beginPath();
      c.moveTo(-R * 0.45, 0); c.lineTo(R * 0.45, 0);
      c.moveTo(0, -R * 0.32); c.lineTo(0, R * 0.32);
      c.strokeStyle = ink; c.lineWidth = 1.0; c.stroke();
    }

    c.restore();
  }
}

function drawDeathBlasts(c, P, blackOn) {
  const list = boss.deathBlasts;
  if (!list || !list.length) return;
  const casing = blackOn ? BLACK : P.paper;
  const ink = blackOn ? BONE : P.dark;

  for (const db of list) {
    const dur = db.dur || 0.65;
    const u = clamp01((db.t || 0) / dur);
    const fade = 1 - u * u;
    const R = Math.max(20, db.r || 70);
    const rNow = R * (view.reduced ? 0.75 : (0.25 + 0.95 * (1 - (1 - u) ** 2)));

    c.save();
    c.globalAlpha = fade;
    c.translate(db.x, db.y);

    // Anillo expansivo de fractura
    c.beginPath(); c.arc(0, 0, rNow, 0, TAU);
    c.strokeStyle = casing; c.lineWidth = 8 * (1 - u) + 2.4; c.stroke();
    c.strokeStyle = ink; c.lineWidth = 3.8 * (1 - u) + 1.2; c.stroke();

    // Estallido de esquirlas de hielo, plumas caídas y salpicaduras negro/hueso
    const count = view.reduced ? 8 : 14;
    for (let i = 0; i < count; i++) {
      const seed = (db.x * 0.13 + db.y * 0.17 + i * 2.39996);
      const a = seed % TAU;
      const dist = rNow * (0.55 + 0.55 * ((i * 7) % 5) / 4);
      const px = Math.cos(a) * dist;
      const py = Math.sin(a) * dist + (view.reduced ? 0 : u * u * 18);
      const rot = a + (view.reduced ? 0 : u * (i % 2 ? 4.5 : -4.5));
      const sz = (5 + (i % 4) * 2.4) * (1 - u * 0.45);

      c.save();
      c.translate(px, py);
      c.rotate(rot);
      if (i % 3 === 0) {
        // Esquirla de hielo facetada
        c.beginPath();
        c.moveTo(0, -sz * 1.4); c.lineTo(sz * 0.6, 0); c.lineTo(0, sz * 0.9); c.lineTo(-sz * 0.6, 0);
        c.closePath();
        c.fillStyle = BONE; c.fill();
        c.lineWidth = 1.2; c.strokeStyle = BLACK; c.stroke();
      } else if (i % 3 === 1) {
        // Pluma de ala rota estilo Doré
        c.beginPath();
        c.moveTo(-sz * 1.4, 0);
        c.quadraticCurveTo(0, -sz * 0.65, sz * 1.5, 0);
        c.quadraticCurveTo(0, sz * 0.45, -sz * 1.4, 0);
        c.closePath();
        c.fillStyle = blackOn ? BONE : P.dark; c.fill();
        c.strokeStyle = casing; c.lineWidth = 1.0; c.stroke();
      } else {
        // Salpicadura de tinta / hueso
        c.beginPath();
        c.ellipse(0, 0, sz * 0.85, sz * 0.48, 0, 0, TAU);
        c.fillStyle = i % 2 ? BLACK : BONE; c.fill();
        c.strokeStyle = i % 2 ? BONE : BLACK; c.lineWidth = 0.9; c.stroke();
      }
      c.restore();
    }

    c.restore();
  }
}

function drawPhaseBanner(c, P, blackOn) {
  const pb = boss.phaseBanner;
  if (!pb) return;
  const title = typeof pb === 'string' ? pb : (pb.title || pb.text || '');
  if (!title) return;
  // Evitar doble cartela superpuesta si juice.banner está visible (mismo aviso o racha simultánea).
  if (juice && juice.banner && juice.banner.t < (juice.banner.dur || 1.3)) return;
  const sub = typeof pb === 'object' ? (pb.sub || '') : '';
  const dur = (typeof pb === 'object' && pb.dur) || 2.2;
  const pt = (typeof pb === 'object' && typeof pb.t === 'number') ? pb.t : 0.3;
  const u = clamp01(pt / dur);
  if (u >= 1) return;

  const alpha = u < 0.12 ? u / 0.12 : u > 0.78 ? 1 - (u - 0.78) / 0.22 : 1;
  const pop = !view.reduced && u < 0.1 ? 1 + 0.14 * (1 - u / 0.1) ** 2 : 1;
  // Bajo la barra del jefe (T+72…96) y las insignias de botín (hasta T+116): cartela de T+120 a T+172.
  const safeTop = view.T + FIELD.top + 66;
  const y = world.player && world.player.y < safeTop + 60 ? Math.min(view.H - view.B - 96, view.H * 0.72) : safeTop;
  const bg = blackOn ? BLACK : P.paper;
  const fg = blackOn ? BONE : P.dark;
  const accent = blackOn ? BONE : P.ink;

  c.save();
  c.globalAlpha = clamp01(alpha);
  c.translate(W / 2, y);
  c.scale(pop, pop);

  const bw = Math.min(W - view.L - view.R - 28, 290);
  const bh = sub ? 52 : 36;
  c.fillStyle = bg;
  c.fillRect(-bw / 2, -bh / 2, bw, bh);
  c.strokeStyle = fg; c.lineWidth = 2.2;
  c.strokeRect(-bw / 2, -bh / 2, bw, bh);
  c.strokeStyle = accent; c.lineWidth = 0.85;
  c.strokeRect(-bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 8);

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = fg;
  c.font = 'italic bold 19px ' + SERIF;
  c.fillText(title, 0, sub ? -7 : 1, bw - 22);
  if (sub) {
    c.font = 'bold 9.5px ' + SANS;
    c.fillStyle = accent;
    c.fillText(sub, 0, 12, bw - 22);
  }
  c.restore();
}

export function drawBossOverlay(c, pal, t, blackOn = false) {
  if (!boss) return;
  const hasAny = boss.active || (boss.telegraphs && boss.telegraphs.length) ||
    (boss.hazards && boss.hazards.length) || (boss.deathBlasts && boss.deathBlasts.length) ||
    boss.phaseBanner;
  if (!hasAny) return;
  const P = palOf(pal);
  drawTelegraphs(c, P, t, blackOn);
  drawHazards(c, P, t, blackOn);
  drawDeathBlasts(c, P, blackOn);
  drawPhaseBanner(c, P, blackOn);
}
