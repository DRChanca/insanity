// Fenómenos de los 9 Círculos del Infierno (grabado Doré) + capa Dopamina ×500 (juice)
// + cielo estrellado de victoria («Y salimos a volver a ver las estrellas.»).
// Sin shadowBlur para garantizar 60 fps fluidos en móvil; respeta view.reduced y modo negro.
import { W, FIELD, LOOT_INK } from '../config.js';
import { world } from '../world.js';
import { view } from '../view.js';
import { S as inferno } from '../inferno.js';
import { S as juice } from '../juice.js';
import { S as boss } from '../boss.js';
import { PALS } from './cels.js';
import { BLACK, BONE } from './negro.js';
import { SERIF, SANS } from '../hud.js';
import { PI, TAU, clamp, clamp01, rng } from '../util.js';

const NO_DASH = [];
const DASH_WARN = [6, 5];
const DASH_WIND = [10, 6];
const DASH_TRACK = [8, 6];

const GREEN = LOOT_INK.ink;
const GREEN_DARK = '#072C20';
const GOLD = '#F2C14E';
const GOLD_DARK = '#261704';

function palOf(p) {
  return typeof p === 'number' ? (PALS[p] || PALS[1]) : (p || PALS[1]);
}

// ════════════════════════════ 1. Fenómenos sobre el suelo (9 Círculos) ════════════════════════════
export function drawInfernoGround(c, p) {
  if (!inferno) return;
  const P = palOf(p);
  const red = view.reduced;
  const t = inferno.t || 0;

  // A. Vórtices en espiral Doré (Lujuria / vientos infernales)
  const vortices = inferno.vortices;
  if (vortices && vortices.length) {
    for (const v of vortices) {
      const R = Math.max(16, v.r || 54);
      const dir = v.dir || 1;
      const ph = red ? 0 : (v.phase || t * 2.4 * dir);
      c.save();
      c.translate(v.x, v.y);
      c.scale(1, 0.72);

      // Anillo exterior de viento con reserva
      c.globalAlpha = 0.75;
      c.setLineDash(DASH_WIND);
      if (!red) c.lineDashOffset = -ph * 20;
      c.beginPath(); c.arc(0, 0, R, 0, TAU);
      c.strokeStyle = P.paper; c.lineWidth = 3.4; c.stroke();
      c.strokeStyle = P.ink; c.lineWidth = 1.4; c.stroke();
      c.setLineDash(NO_DASH);

      // Tres brazos espirales de buril Doré
      c.globalAlpha = 0.85;
      c.beginPath();
      for (let arm = 0; arm < 3; arm++) {
        const a0 = ph + arm * (TAU / 3);
        for (let s = 0; s <= 14; s++) {
          const k = s / 14;
          const r = 4 + (R - 5) * k;
          const a = a0 + dir * k * 2.55;
          const px = Math.cos(a) * r, py = Math.sin(a) * r;
          if (s === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
      }
      c.strokeStyle = P.paper; c.lineWidth = 3.0; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = 1.3; c.stroke();

      // Ojo del remolino
      c.beginPath(); c.arc(0, 0, Math.max(4, R * 0.14), 0, TAU);
      c.fillStyle = P.paper; c.fill();
      c.strokeStyle = P.dark; c.lineWidth = 1.2; c.stroke();
      c.restore();
    }
  }

  // B. Géiseres y grietas hirvientes (Ira / Violencia: Estigia y Flegetonte)
  const geysers = inferno.geysers;
  if (geysers && geysers.length) {
    for (const g of geysers) {
      const R = Math.max(14, g.r || 36);
      const warn = g.warn || 0.7;
      const dur = g.dur || 1.4;
      const gt = g.t || 0;
      c.save();
      c.translate(g.x, g.y);

      if (gt < warn) {
        // Aviso: grieta humeante con anillos de presión
        const u = clamp01(gt / warn);
        c.scale(1, 0.56);
        c.globalAlpha = 0.2 + 0.25 * u;
        c.beginPath(); c.arc(0, 0, R, 0, TAU);
        c.fillStyle = P.ink; c.fill();

        c.globalAlpha = 0.92;
        c.setLineDash(DASH_WARN);
        c.beginPath(); c.arc(0, 0, R, 0, TAU);
        c.strokeStyle = P.paper; c.lineWidth = 4.0; c.stroke();
        c.strokeStyle = P.dark; c.lineWidth = 1.7; c.stroke();
        c.setLineDash(NO_DASH);

        // Grietas radiales abriéndose
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = i * TAU / 6 + (g.x * 0.04);
          const l = R * (0.3 + 0.65 * u);
          c.moveTo(0, 0);
          c.lineTo(Math.cos(a + 0.15) * l * 0.5, Math.sin(a + 0.15) * l * 0.5);
          c.lineTo(Math.cos(a) * l, Math.sin(a) * l);
        }
        c.strokeStyle = P.dark; c.lineWidth = 1.4; c.stroke();
      } else {
        // Erupción: cráter hirviente + columna espumosa de buril
        const actT = gt - warn;
        const actDur = Math.max(0.2, dur - warn);
        const u = clamp01(actT / actDur);
        const env = u < 0.15 ? u / 0.15 : u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1;
        const h = (38 + R * 1.15) * env;

        // Cráter elíptico en el suelo
        c.save();
        c.scale(1, 0.55);
        c.beginPath(); c.arc(0, 0, R, 0, TAU);
        c.fillStyle = P.dark; c.fill();
        c.lineWidth = 3.2; c.strokeStyle = P.paper; c.stroke();
        c.lineWidth = 1.5; c.strokeStyle = P.dark; c.stroke();
        c.restore();

        // Columna eruptiva con curvas de grabado
        const w0 = R * 0.52 * env;
        const sway = red ? 0 : Math.sin(t * 18 + g.x) * 4;
        c.beginPath();
        c.moveTo(-w0, 0);
        c.quadraticCurveTo(-w0 * 0.7 + sway, -h * 0.55, -w0 * 1.15 + sway, -h);
        c.quadraticCurveTo(sway, -h - 10 * env, w0 * 1.15 + sway, -h);
        c.quadraticCurveTo(w0 * 0.7 + sway, -h * 0.55, w0, 0);
        c.closePath();
        c.lineWidth = 3.6; c.strokeStyle = P.paper; c.stroke();
        c.fillStyle = P.ink; c.fill();
        c.lineWidth = 1.4; c.strokeStyle = P.dark; c.stroke();

        // Estrías verticales y burbujas en reserva
        c.beginPath();
        for (let i = -2; i <= 2; i++) {
          const ox = i * w0 * 0.36;
          c.moveTo(ox, -4); c.lineTo(ox * 1.2 + sway, -h * 0.85);
        }
        c.strokeStyle = P.paper; c.lineWidth = 1.1; c.stroke();
        for (let i = 0; i < 4; i++) {
          const bx = sway + (i - 1.5) * w0 * 0.65;
          const by = -h * (0.75 + 0.3 * ((i * 3) % 4) / 3) - (red ? 0 : ((t * 40 + i * 11) % 14));
          c.beginPath(); c.arc(bx, by, 2.2 + (i % 2), 0, TAU);
          c.fillStyle = P.paper; c.fill();
          c.strokeStyle = P.dark; c.lineWidth = 0.9; c.stroke();
        }
      }
      c.restore();
    }
  }

  // C. Tumbas ardientes y pilares de fuego (Herejía — Círculo VI)
  const pillars = inferno.pillars;
  if (pillars && pillars.length) {
    for (const pl of pillars) {
      const R = Math.max(16, pl.r || 38);
      const warn = pl.warn || 0.75;
      const dur = pl.dur || 1.6;
      const pt = pl.t || 0;
      c.save();
      c.translate(pl.x, pl.y);

      if (pt < warn) {
        // Aviso: losa sepulcral entreabierta con llamas asomando
        const u = clamp01(pt / warn);
        const rw = R * 1.05, rh = R * 0.56;
        c.fillStyle = P.paper; c.globalAlpha = 0.7;
        c.fillRect(-rw, -rh, rw * 2, rh * 2);
        c.globalAlpha = 0.95;
        c.strokeStyle = P.dark; c.lineWidth = 2.0;
        c.strokeRect(-rw, -rh, rw * 2, rh * 2);
        // Hendidura central de la tumba ensanchándose
        const slit = Math.max(2, rh * 0.55 * u);
        c.fillStyle = P.dark;
        c.fillRect(-rw * 0.82, -slit * 0.5, rw * 1.64, slit);
        // Aro de peligro
        c.save(); c.scale(1, 0.58);
        c.setLineDash(DASH_WARN);
        c.beginPath(); c.arc(0, 0, R, 0, TAU);
        c.strokeStyle = P.paper; c.lineWidth = 3.8; c.stroke();
        c.strokeStyle = P.dark; c.lineWidth = 1.6; c.stroke();
        c.setLineDash(NO_DASH);
        c.restore();
      } else {
        // Pilar de fuego Doré alzándose desde la tumba
        const actT = pt - warn;
        const actDur = Math.max(0.2, dur - warn);
        const u = clamp01(actT / actDur);
        const env = u < 0.14 ? u / 0.14 : u > 0.78 ? 1 - (u - 0.78) / 0.22 : 1;
        const h = (64 + R * 1.35) * env;
        const rw = R * 0.95, rh = R * 0.45;

        // Brocal de piedra del sepulcro
        c.fillStyle = P.dark;
        c.fillRect(-rw, -rh * 0.5, rw * 2, rh);
        c.strokeStyle = P.paper; c.lineWidth = 2.2;
        c.strokeRect(-rw, -rh * 0.5, rw * 2, rh);

        // Lenguas de fuego talladas en xilografía (exterior oscura + lenguas laterales + núcleo de papel)
        const flick = red ? 0 : Math.sin(t * 22 + pl.x) * 5;
        c.beginPath();
        c.moveTo(-R * 0.78 * env, 0);
        c.quadraticCurveTo(-R * 1.04 * env, -h * 0.28, -R * 0.62 * env + flick * 0.5, -h * 0.58);
        c.quadraticCurveTo(-R * 0.55 * env, -h * 0.42, -R * 0.36 * env + flick * 0.6, -h * 0.74);
        c.quadraticCurveTo(-R * 0.12 * env + flick * 0.8, -h * 0.88, flick * 0.6, -h);
        c.quadraticCurveTo(R * 0.16 * env + flick * 0.8, -h * 0.86, R * 0.38 * env + flick * 0.5, -h * 0.7);
        c.quadraticCurveTo(R * 0.54 * env, -h * 0.44, R * 0.64 * env + flick * 0.4, -h * 0.56);
        c.quadraticCurveTo(R * 1.04 * env, -h * 0.28, R * 0.78 * env, 0);
        c.closePath();
        c.lineWidth = 3.6; c.strokeStyle = P.paper; c.stroke();
        c.fillStyle = P.dark; c.fill();

        // Núcleo incandescente en reserva de papel + rayas de tinta
        c.beginPath();
        c.moveTo(-R * 0.42 * env, -2);
        c.quadraticCurveTo(-R * 0.28 * env + flick * 0.5, -h * 0.5, flick * 0.4, -h * 0.76);
        c.quadraticCurveTo(R * 0.28 * env + flick * 0.5, -h * 0.5, R * 0.42 * env, -2);
        c.closePath();
        c.fillStyle = P.paper; c.fill();
        c.beginPath();
        c.moveTo(0, -4); c.quadraticCurveTo(flick * 0.3, -h * 0.35, flick * 0.3, -h * 0.6);
        c.strokeStyle = P.ink; c.lineWidth = 1.6; c.stroke();
      }
      c.restore();
    }
  }

  // D. Marcas, latigazos (Fraude) e impactos en suelo (Gula / Cocito / etc.)
  const strikes = inferno.strikes;
  if (strikes && strikes.length) {
    for (const s of strikes) {
      const R = Math.max(14, s.r || 36);
      const dur = s.dur || 0.8;
      const u = clamp01((s.t || 0) / dur);
      const isWhip = s.kind === 'whip' || s.kind === 'lash' || inferno.kind === 'fraude';
      c.save();
      c.translate(s.x, s.y);

      if (!s.hit) {
        // Telegrafo antes del impacto
        c.globalAlpha = 0.85;
        if (isWhip) {
          const ang = ((s.x * 0.03 + s.y * 0.02) % 1.4) - 0.7;
          c.rotate(ang);
          c.setLineDash(DASH_WARN);
          c.beginPath();
          c.moveTo(-R, -4); c.quadraticCurveTo(0, 10, R, -4);
          c.strokeStyle = P.paper; c.lineWidth = 4.4; c.stroke();
          c.strokeStyle = P.dark; c.lineWidth = 1.8; c.stroke();
          c.setLineDash(NO_DASH);
        } else {
          c.scale(1, 0.62);
          c.beginPath(); c.arc(0, 0, R, 0, TAU);
          c.strokeStyle = P.paper; c.lineWidth = 3.8; c.stroke();
          c.setLineDash(DASH_WARN);
          c.strokeStyle = P.dark; c.lineWidth = 1.5; c.stroke();
          c.setLineDash(NO_DASH);
          c.beginPath(); c.arc(0, 0, Math.max(3, R * (1 - u)), 0, TAU);
          c.strokeStyle = P.ink; c.lineWidth = 1.3; c.stroke();
        }
      } else {
        // Impacto activo / marca dejada
        const fade = 1 - u * u;
        c.globalAlpha = fade;
        if (isWhip) {
          const ang = ((s.x * 0.03 + s.y * 0.02) % 1.4) - 0.7;
          c.rotate(ang);
          // Restallido de látigo grabado en arco
          c.beginPath();
          c.moveTo(-R * 1.15, -6);
          c.quadraticCurveTo(0, 14, R * 1.15, -6);
          c.quadraticCurveTo(0, 5, -R * 1.15, -6);
          c.closePath();
          c.fillStyle = P.dark; c.fill();
          c.strokeStyle = P.paper; c.lineWidth = 1.8; c.stroke();
          // Muescas de flagelo
          c.beginPath();
          for (let i = -3; i <= 3; i++) {
            const x = i * R * 0.26;
            c.moveTo(x, -2); c.lineTo(x + 4, 9);
          }
          c.strokeStyle = P.ink; c.lineWidth = 1.1; c.stroke();
        } else {
          // Cráter / estallido de granizo o fisura helada
          c.scale(1, 0.64);
          c.beginPath(); c.arc(0, 0, R * (0.55 + 0.45 * u), 0, TAU);
          c.strokeStyle = P.paper; c.lineWidth = 5 * fade + 1.5; c.stroke();
          c.strokeStyle = P.dark; c.lineWidth = 2.4 * fade + 0.8; c.stroke();
          c.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = i * PI / 4 + 0.25;
            c.moveTo(Math.cos(a) * R * 0.25, Math.sin(a) * R * 0.25);
            c.lineTo(Math.cos(a) * R * 0.95, Math.sin(a) * R * 0.95);
          }
          c.strokeStyle = P.ink; c.lineWidth = 1.3; c.stroke();
        }
      }
      c.restore();
    }
  }

  // E. Telegrafos en el suelo para los cantos rodantes (Avaricia)
  const boulders = inferno.boulders;
  if (boulders && boulders.length) {
    for (const b of boulders) {
      if (b.active && !(b.warnT > 0)) continue;
      const spd = Math.hypot(b.vx || 0, b.vy || 0);
      if (spd < 0.01) continue;
      const ux = (b.vx || 0) / spd, uy = (b.vy || 0) / spd;
      const nx = -uy, ny = ux;
      const hw = Math.max(12, (b.r || 24) * 0.88);
      const len = 360;
      c.save();
      c.globalAlpha = 0.72;
      c.setLineDash(DASH_TRACK);
      if (!red) c.lineDashOffset = -t * 70;
      c.beginPath();
      c.moveTo(b.x + nx * hw, b.y + ny * hw);
      c.lineTo(b.x + nx * hw + ux * len, b.y + ny * hw + uy * len);
      c.moveTo(b.x - nx * hw, b.y - ny * hw);
      c.lineTo(b.x - nx * hw + ux * len, b.y - ny * hw + uy * len);
      c.strokeStyle = P.paper; c.lineWidth = 3.6; c.stroke();
      c.strokeStyle = P.dark; c.lineWidth = 1.4; c.stroke();
      c.setLineDash(NO_DASH);
      // Galones de dirección del canto rodante
      for (let d = 36; d < len; d += 56) {
        const cx = b.x + ux * d, cy = b.y + uy * d;
        c.beginPath();
        c.moveTo(cx - ux * 8 + nx * 8, cy - uy * 8 + ny * 8);
        c.lineTo(cx, cy);
        c.lineTo(cx - ux * 8 - nx * 8, cy - uy * 8 - ny * 8);
        c.strokeStyle = P.paper; c.lineWidth = 3.0; c.stroke();
        c.strokeStyle = P.dark; c.lineWidth = 1.3; c.stroke();
      }
      c.restore();
    }
  }

  // F. Grietas sutiles ambientales de Cocito (círculo 9)
  if (inferno.kind === 'cocito' || inferno.circle === 9) {
    c.save();
    c.globalAlpha = 0.14;
    c.strokeStyle = P.ink;
    c.lineWidth = 1.1;
    c.beginPath();
    const H = view.H;
    c.moveTo(12, FIELD.top + 30); c.lineTo(54, FIELD.top + 56); c.lineTo(38, FIELD.top + 96);
    c.moveTo(W - 14, FIELD.top + 42); c.lineTo(W - 62, FIELD.top + 74); c.lineTo(W - 40, FIELD.top + 114);
    c.moveTo(18, H - 56); c.lineTo(74, H - 88); c.lineTo(96, H - 62);
    c.moveTo(W - 20, H - 48); c.lineTo(W - 76, H - 82); c.lineTo(W - 94, H - 44);
    c.stroke();
    c.restore();
  }
}

// ════════════════════════════ 2. Fenómenos en el aire (Cantos Rodantes + Partículas) ════════════════════════════
export function drawInfernoAir(c, p) {
  if (!inferno) return;
  const P = palOf(p);
  const red = view.reduced;

  // A. Cantos rodantes de Avaricia (grandes esferas de oro/monedas girando)
  const boulders = inferno.boulders;
  if (boulders && boulders.length) {
    for (const b of boulders) {
      const R = Math.max(14, b.r || 24);
      if (!b.active) {
        if (b.warnT > 0) {
          // Marca de entrada en el borde
          c.save();
          c.globalAlpha = 0.82;
          c.beginPath(); c.arc(b.x, b.y, R * 0.55, 0, TAU);
          c.strokeStyle = P.paper; c.lineWidth = 3.8; c.stroke();
          c.strokeStyle = P.dark; c.lineWidth = 1.8; c.stroke();
          c.restore();
        }
        continue;
      }

      const rot = red ? 0.35 : (b.rot || 0);
      c.save();
      // Sombra en el suelo
      c.globalAlpha = 0.24;
      c.fillStyle = P.dark;
      c.beginPath(); c.ellipse(b.x, b.y + R * 0.72, R * 0.92, R * 0.36, 0, 0, TAU); c.fill();
      c.globalAlpha = 1;

      // Líneas de velocidad tras la esfera
      const spd = Math.hypot(b.vx || 0, b.vy || 0);
      if (!red && spd > 20) {
        const ux = b.vx / spd, uy = b.vy / spd, nx = -uy, ny = ux;
        c.beginPath();
        for (let i = -1; i <= 1; i++) {
          const ox = nx * i * R * 0.55, oy = ny * i * R * 0.55;
          c.moveTo(b.x + ox - ux * (R + 3), b.y + oy - uy * (R + 3));
          c.lineTo(b.x + ox - ux * (R + 22 - Math.abs(i) * 6), b.y + oy - uy * (R + 22 - Math.abs(i) * 6));
        }
        c.strokeStyle = P.paper; c.lineWidth = 3.0; c.stroke();
        c.strokeStyle = P.dark; c.lineWidth = 1.2; c.stroke();
      }

      // Esfera grabada de oro y monedas apelmazadas
      c.translate(b.x, b.y);
      c.beginPath(); c.arc(0, 0, R, 0, TAU);
      c.lineWidth = 4.2; c.strokeStyle = P.paper; c.stroke();
      c.fillStyle = P.paper; c.fill();
      c.lineWidth = 2.0; c.strokeStyle = P.dark; c.stroke();

      // Recorte interior: monedas girando + media luna de tramado Doré
      c.save();
      c.clip();
      // Hemisferio en sombra con rayado
      c.beginPath(); c.arc(R * 0.28, R * 0.26, R * 0.96, 0, TAU);
      c.fillStyle = P.ink; c.fill();
      // Monedas troqueladas que rotan con b.rot
      c.rotate(rot);
      const coins = 6;
      for (let i = 0; i < coins; i++) {
        const a = i * TAU / coins;
        const cx = Math.cos(a) * R * 0.48, cy = Math.sin(a) * R * 0.48;
        const cr = R * 0.28;
        c.beginPath(); c.arc(cx, cy, cr, 0, TAU);
        c.fillStyle = i % 2 ? P.paper : P.mid; c.fill();
        c.lineWidth = 1.2; c.strokeStyle = P.dark; c.stroke();
        // Relieve interior de moneda
        c.beginPath(); c.arc(cx, cy, cr * 0.55, 0, TAU);
        c.strokeStyle = P.dark; c.lineWidth = 0.7; c.stroke();
      }
      // Moneda central brillante
      c.beginPath(); c.arc(0, 0, R * 0.3, 0, TAU);
      c.fillStyle = P.paper; c.fill();
      c.lineWidth = 1.4; c.strokeStyle = P.dark; c.stroke();
      c.beginPath(); c.moveTo(-R * 0.14, 0); c.lineTo(R * 0.14, 0); c.moveTo(0, -R * 0.14); c.lineTo(0, R * 0.14);
      c.strokeStyle = P.dark; c.lineWidth = 1.0; c.stroke();
      c.restore();

      // Brillo especular fijo en el cuadrante iluminado
      c.beginPath(); c.arc(-R * 0.34, -R * 0.34, R * 0.18, 0, TAU);
      c.fillStyle = P.paper; c.fill();

      c.restore();
    }
  }

  // B. Pool de partículas de los 9 Círculos (sin shadowBlur, ultrarrápido)
  const parts = inferno.particles;
  if (!parts || !parts.length) return;

  c.save();
  for (let i = 0; i < parts.length; i++) {
    const pt = parts[i];
    const maxL = pt.maxLife || 1;
    const lifeK = clamp01((pt.life || 0) / maxL);
    const fade = lifeK < 0.18 ? lifeK / 0.18 : lifeK > 0.8 ? (1 - lifeK) / 0.2 : 1;
    const sz = Math.max(1.2, pt.sz || 3);
    const k = pt.kind || 'ash';

    c.globalAlpha = clamp01(fade) * 0.88;

    if (k === 'spark' || k === 'ember' || k === 'brasa' || k === 'chispa' || k === 'blood_spark') {
      const a = Math.hypot(pt.vx || 0, pt.vy || 0) > 1 ? Math.atan2(pt.vy, pt.vx) : (pt.rot || 0);
      const len = sz * (k === 'blood_spark' ? 2.8 : 2.4);
      const x1 = pt.x - Math.cos(a) * len, y1 = pt.y - Math.sin(a) * len;
      c.beginPath(); c.moveTo(pt.x, pt.y); c.lineTo(x1, y1);
      c.strokeStyle = P.dark; c.lineWidth = sz * 0.95 + 1.2; c.stroke();
      c.strokeStyle = k === 'blood_spark' ? P.ink : P.paper; c.lineWidth = Math.max(1, sz * 0.55); c.stroke();
      if (k === 'blood_spark') {
        c.beginPath(); c.arc(pt.x, pt.y, Math.max(1, sz * 0.45), 0, TAU);
        c.fillStyle = P.paper; c.fill();
      }
    } else if (k === 'mist') {
      c.globalAlpha *= 0.48;
      c.beginPath();
      c.ellipse(pt.x, pt.y, sz * 2.8, Math.max(1.2, sz * 0.72), 0, 0, TAU);
      c.fillStyle = P.ink; c.fill();
      c.strokeStyle = P.paper; c.lineWidth = 0.7; c.stroke();
    } else if (k === 'coin' || k === 'moneda' || k === 'gold') {
      const rx = Math.max(0.9, sz * Math.abs(Math.cos(red ? 0.5 : (pt.rot || 0))));
      c.beginPath(); c.ellipse(pt.x, pt.y, rx, sz * 0.95, 0, 0, TAU);
      c.fillStyle = P.paper; c.fill();
      c.strokeStyle = P.dark; c.lineWidth = 1.1; c.stroke();
    } else if (k === 'petal' || k === 'wind' || k === 'ribbon' || k === 'cinta') {
      const a = pt.rot || Math.atan2(pt.vy || 0, pt.vx || 1);
      const dx = Math.cos(a) * sz * 2.1, dy = Math.sin(a) * sz * 2.1;
      c.beginPath();
      c.moveTo(pt.x - dx, pt.y - dy);
      c.quadraticCurveTo(pt.x - dy * 0.45, pt.y + dx * 0.45, pt.x + dx, pt.y + dy);
      c.strokeStyle = P.paper; c.lineWidth = sz * 0.7 + 1.1; c.stroke();
      c.strokeStyle = P.ink; c.lineWidth = Math.max(0.9, sz * 0.42); c.stroke();
    } else if (k === 'hail' || k === 'granizo') {
      const a = Math.hypot(pt.vx || 0, pt.vy || 0) > 1 ? Math.atan2(pt.vy, pt.vx) : 1.2;
      const len = sz * 2.8;
      c.beginPath();
      c.moveTo(pt.x, pt.y);
      c.lineTo(pt.x - Math.cos(a) * len, pt.y - Math.sin(a) * len);
      c.strokeStyle = P.dark; c.lineWidth = sz * 0.8 + 1.3; c.stroke();
      c.strokeStyle = P.paper; c.lineWidth = Math.max(1, sz * 0.45); c.stroke();
    } else if (k === 'ice' || k === 'snow' || k === 'crystal' || k === 'flake' || k === 'copo') {
      const x = pt.x, y = pt.y;
      c.beginPath();
      c.moveTo(x, y - sz); c.lineTo(x + sz * 0.7, y); c.lineTo(x, y + sz); c.lineTo(x - sz * 0.7, y);
      c.closePath();
      c.fillStyle = P.paper; c.fill();
      c.strokeStyle = P.dark; c.lineWidth = 0.9; c.stroke();
    } else if (k === 'bubble' || k === 'mud' || k === 'blood') {
      c.beginPath(); c.arc(pt.x, pt.y, sz, 0, TAU);
      c.fillStyle = P.ink; c.fill();
      c.strokeStyle = P.paper; c.lineWidth = 0.9; c.stroke();
    } else {
      // 'ash' / 'ceniza' / por defecto: copo de ceniza grabado
      const x = pt.x, y = pt.y;
      c.beginPath();
      c.moveTo(x - sz, y); c.lineTo(x, y - sz * 0.65); c.lineTo(x + sz, y); c.lineTo(x, y + sz * 0.65);
      c.closePath();
      c.fillStyle = P.ink; c.fill();
      c.strokeStyle = P.paper; c.lineWidth = 0.75; c.stroke();
    }
  }
  c.restore();
}

// ════════════════════════════ 3. Dopamina ×500 en mundo (Anillos + Popups) ════════════════════════════
// Siempre fuera de la inversión de modo negro para máxima legibilidad sobre rojo, azul y negro.
function resolveJuiceColor(color, P, blackOn) {
  if (color === 'green') return { fill: GREEN, stroke: GREEN_DARK, echo: BONE };
  if (color === 'gold') return { fill: GOLD, stroke: GOLD_DARK, echo: BONE };
  if (color === 'bone') return { fill: BONE, stroke: BLACK, echo: BLACK };
  // 'ink' (por defecto)
  return blackOn
    ? { fill: BONE, stroke: BLACK, echo: BLACK }
    : { fill: P.dark, stroke: BONE, echo: P.ink };
}

// Buscar hueco sólo al crear, agrupar o redimensionar. Reservar el tamaño máximo del golpe de entrada.
function placePopup(c, pop) {
  c.font = 'italic bold 16px ' + SERIF;
  const width = c.measureText(pop.text).width;
  c.font = 'bold 9.5px ' + SANS;
  const scale = pop.scale * (view.reduced ? 1 : 1.32);
  const half = (Math.max(width, c.measureText(pop.sub).width) / 2 + 4) * scale;
  const x = clamp(pop.x, view.L + half, W - view.R - half);
  const top = view.T + (boss.active ? 124 : 96), bottom = view.H - view.B - 60;
  const base = clamp(pop.y, top, bottom);
  let y = base;
  for (let i = 0; i <= 8; i++) {
    const row = base + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 64;
    if (row < top || row > bottom) continue;
    const occupied = juice.popups.some(other => other.layout &&
      Math.abs(other.layout.x - x) < half + other.layout.half &&
      Math.abs(other.y + other.layout.dy - row) < 60);
    if (!occupied) { y = row; break; }
  }
  return { x, half, dy: y - pop.y };
}

export function drawJuiceWorld(c, p, blackOn = false) {
  if (!juice) return;
  const P = palOf(p);
  const red = view.reduced;

  // A. Anillos expansivos de impacto
  const rings = juice.rings;
  if (rings && rings.length) {
    c.save();
    for (const rg of rings) {
      const dur = rg.dur || 0.32;
      const u = clamp01((rg.t || 0) / dur);
      if (u >= 1) continue;
      const e = red ? 0.8 : 1 - (1 - u) ** 2;
      const r0 = rg.r0 || 8, r1 = rg.r1 || 64;
      const r = r0 + (r1 - r0) * e;
      const col = resolveJuiceColor(rg.color, P, blackOn);
      const fade = 1 - u * u;

      c.globalAlpha = fade;
      c.beginPath(); c.arc(rg.x, rg.y, r, 0, TAU);
      c.strokeStyle = col.stroke; c.lineWidth = 5.4 * (1 - u) + 1.8; c.stroke();
      c.strokeStyle = col.fill; c.lineWidth = 2.6 * (1 - u) + 0.9; c.stroke();

      if (!red && r > 22) {
        c.globalAlpha = fade * 0.45;
        c.beginPath(); c.arc(rg.x, rg.y, r * 0.78, 0, TAU);
        c.strokeStyle = col.fill; c.lineWidth = 1.0; c.stroke();
      }
    }
    c.restore();
  }

  // B. Números y palabras flotantes en tipografía de imprenta (legibles sobre rojo, azul y negro)
  const popups = juice.popups;
  if (popups && popups.length) {
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';

    for (const pop of popups) {
      const dur = pop.dur || 0.75;
      const u = clamp01((pop.t || 0) / dur);
      if (u >= 1) continue;
      const alpha = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
      const scBase = pop.scale || 1;
      const punch = !red && u < 0.14 ? 1 + 0.32 * (1 - u / 0.14) ** 2 : 1;
      const sc = scBase * punch;
      const col = resolveJuiceColor(pop.color, P, blackOn);
      const { x, dy } = pop.layout ??= placePopup(c, pop);
      const y = Math.max(view.T + (boss.active ? 120 : 92), pop.y + dy);

      c.save();
      c.globalAlpha = clamp01(alpha);
      c.translate(x, y);
      c.scale(sc, sc);

      const text = pop.text != null ? String(pop.text) : '';
      if (text) {
        c.font = 'italic bold 16px ' + SERIF;
        c.strokeStyle = col.stroke;
        c.lineWidth = 4.6;
        c.strokeText(text, 0, 0);
        c.fillStyle = col.fill;
        c.fillText(text, 0, 0);
      }
      if (pop.sub) {
        c.font = 'bold 9.5px ' + SANS;
        c.strokeStyle = col.stroke;
        c.lineWidth = 3.4;
        c.strokeText(String(pop.sub), 0, 13);
        c.fillStyle = col.fill;
        c.fillText(String(pop.sub), 0, 13);
      }
      c.restore();
    }
    c.restore();
  }
}

// ════════════════════════════ 4. Overlay Dopamina ×500 (Fiebre + Cartela) ════════════════════════════
export function drawJuiceOverlay(c, p, w = W, h = view.H, blackOn = false, northOpen = false) {
  if (!juice) return;
  const P = palOf(p);
  const red = view.reduced;

  // A. Viñeta sutil de fiebre (omitida en view.reduced; respeta la banda HUD superior)
  const fever = clamp01(juice.fever || 0);
  if (fever > 0.02 && !red) {
    const topY = view.T + 68;
    const edge = 22 + 24 * fever;
    const ink = blackOn ? BONE : P.ink;
    const a = (0.08 + 0.16 * fever);

    c.save();
    // Degradados laterales e inferior ligeros (sin shadowBlur)
    const gL = c.createLinearGradient(0, 0, edge, 0);
    gL.addColorStop(0, ink); gL.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha = a;
    c.fillStyle = gL; c.fillRect(0, topY, edge, h - topY);

    const gR = c.createLinearGradient(w, 0, w - edge, 0);
    gR.addColorStop(0, ink); gR.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gR; c.fillRect(w - edge, topY, edge, h - topY);

    const gB = c.createLinearGradient(0, h, 0, h - edge * 1.15);
    gB.addColorStop(0, ink); gB.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gB; c.fillRect(0, h - edge * 1.15, w, edge * 1.15);

    // Finas líneas de buril en las esquinas cuando la fiebre supera 0.45
    if (fever > 0.45) {
      c.globalAlpha = (fever - 0.45) * 0.42;
      c.strokeStyle = ink;
      c.lineWidth = 1.0;
      c.beginPath();
      for (let i = 0; i < 6; i++) {
        const d = 10 + i * 7;
        c.moveTo(0, topY + d); c.lineTo(d, topY);
        c.moveTo(w, topY + d); c.lineTo(w - d, topY);
        c.moveTo(0, h - d); c.lineTo(d, h);
        c.moveTo(w, h - d); c.lineTo(w - d, h);
      }
      c.stroke();
    }
    c.restore();
  }

  // B. Cartela estampada (¡MASACRE!, ¡INFERNAL!, ¡PROVIDENCIA!)
  // En banda alta-media sin tapar el HUD superior (FIELD.top) ni al jugador.
  const bn = juice.banner;
  if (bn && bn.title) {
    const dur = bn.dur || 1.3;
    const u = clamp01((bn.t || 0) / dur);
    if (u < 1) {
      const alpha = u < 0.08 ? u / 0.08 : u > 0.78 ? 1 - (u - 0.78) / 0.22 : 1;
      const pop = !red && u < 0.1 ? 1 + 0.16 * (1 - u / 0.1) ** 2 : 1;
      const pl = world.player;
      // Bajo insignias de botín (hasta T+94) o barra del jefe + insignias (hasta T+116), sin solape.
      const safeTop = view.T + FIELD.top + (northOpen ? 96 : boss.active ? 74 : 44);
      // Si el jugador está justo en la banda alta, baja la cartela a la banda media-baja.
      const y = pl && pl.y < safeTop + 68 ? Math.min(h - view.B - 96, h * 0.68) : safeTop;

      const col = resolveJuiceColor(bn.color, P, blackOn);
      const cardBg = blackOn ? BLACK : BONE;
      const isRed = bn.color === 'red';
      const borderCol = bn.color === 'green' ? GREEN : bn.color === 'gold' ? GOLD : isRed ? (blackOn ? BONE : PALS[1].ink) : (blackOn ? BONE : P.dark);
      const titleCol = bn.color === 'green' ? (blackOn ? GREEN : GREEN_DARK)
        : bn.color === 'gold' ? (blackOn ? GOLD : GOLD_DARK)
        : isRed ? (blackOn ? BONE : PALS[1].dark)
        : (blackOn ? BONE : P.dark);

      const maxW = w - view.L - view.R - 32;
      const bw = Math.min(maxW, 276);
      const bh = bn.sub ? 52 : 38;

      c.save();
      c.globalAlpha = clamp01(alpha);
      c.translate(w / 2, y);
      if (!red) c.rotate(-0.035);
      c.scale(pop, pop);

      // Doble impresión breve al entrar (estilo imprenta)
      if (!red && u < 0.12) {
        c.save();
        c.globalAlpha *= 0.35;
        c.strokeStyle = borderCol; c.lineWidth = 2.2;
        c.strokeRect(-bw / 2 + 3, -bh / 2 - 2, bw, bh);
        c.restore();
      }

      // Sello rectangular de papel/negro con filete doble
      c.fillStyle = cardBg;
      c.fillRect(-bw / 2, -bh / 2, bw, bh);
      c.strokeStyle = borderCol; c.lineWidth = 2.4;
      c.strokeRect(-bw / 2, -bh / 2, bw, bh);
      c.strokeStyle = col.fill; c.lineWidth = 0.85;
      c.strokeRect(-bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 8);

      // Ornamentos laterales (rombos de imprenta)
      for (const s of [-1, 1]) {
        const rx = s * (bw / 2 - 12);
        c.beginPath();
        c.moveTo(rx, -4); c.lineTo(rx + 4, 0); c.lineTo(rx, 4); c.lineTo(rx - 4, 0);
        c.closePath();
        c.fillStyle = borderCol; c.fill();
      }

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'italic bold 22px ' + SERIF;
      c.fillStyle = titleCol;
      c.fillText(bn.title, 0, bn.sub ? -7 : 1, bw - 34);

      if (bn.sub) {
        c.font = 'bold 9.5px ' + SANS;
        c.fillStyle = blackOn ? BONE : P.ink;
        c.fillText(bn.sub, 0, 12, bw - 34);
      }

      c.restore();
    }
  }
}

// ════════════════════════════ 5. Victoria: «Y salimos a volver a ver las estrellas.» ════════════════════════════
// Campo estelar determinista precalculado una vez (cero asignaciones por cuadro).
const STARS = (() => {
  const r = rng(1321); // Año de la muerte de Dante
  const list = [];
  for (let i = 0; i < 78; i++) {
    list.push({
      x: r(),
      y: r() * 0.82,
      sz: i < 10 ? 2.4 + r() * 2.2 : 0.7 + r() * 1.4,
      gold: i < 14 || r() < 0.28,
      tw: 1.5 + r() * 3.5,
      ph: r() * TAU,
      at: r() * 0.65,
      cross: i < 10,
    });
  }
  return list;
})();

// Cuatro estrellas australes del Purgatorio I (cruz poética de salida del Infierno)
const FOUR_STARS = [
  { x: 0.50, y: 0.21, sz: 6.2 },
  { x: 0.41, y: 0.28, sz: 4.6 },
  { x: 0.59, y: 0.27, sz: 4.8 },
  { x: 0.50, y: 0.35, sz: 5.2 },
];

function drawBurinStar(c, x, y, r, color) {
  c.beginPath();
  c.moveTo(x, y - r); c.lineTo(x + r * 0.22, y - r * 0.22);
  c.lineTo(x + r, y); c.lineTo(x + r * 0.22, y + r * 0.22);
  c.lineTo(x, y + r); c.lineTo(x - r * 0.22, y + r * 0.22);
  c.lineTo(x - r, y); c.lineTo(x - r * 0.22, y - r * 0.22);
  c.closePath();
  c.fillStyle = color; c.fill();
}

export function drawVictoryStars(c, p, seqT = 0, w = W, h = view.H) {
  const red = view.reduced;
  const openU = red ? 1 : clamp01(seqT / 1.8);
  const starU = red ? 1 : clamp01((seqT - 0.25) / 2.2);

  c.save();

  // 1. Cielo nocturno de grabado oscuro abriéndose progresivamente
  const grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#070A16');
  grad.addColorStop(0.55, '#0D1326');
  grad.addColorStop(1, '#0B0A07');
  c.globalAlpha = 0.25 + 0.72 * openU;
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);

  // 2. Rayos celestiales finos de buril irradiando desde lo alto
  if (starU > 0) {
    const cx = w * 0.5, cy = h * 0.27;
    c.save();
    c.globalAlpha = 0.14 * starU;
    c.strokeStyle = GOLD;
    c.lineWidth = 0.9;
    c.beginPath();
    const rays = 24;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + (red ? 0 : seqT * 0.03);
      const r0 = 26 + (i % 2) * 14;
      const r1 = Math.max(w, h) * (0.45 + (i % 3) * 0.16);
      c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    }
    c.stroke();

    // Aureola grabada concéntrica muy sutil
    c.globalAlpha = 0.1 * starU;
    c.strokeStyle = BONE;
    c.setLineDash([4, 6]);
    c.beginPath(); c.arc(cx, cy, 92, 0, TAU); c.stroke();
    c.beginPath(); c.arc(cx, cy, 148, 0, TAU); c.stroke();
    c.setLineDash(NO_DASH);
    c.restore();
  }

  // 3. Campo de estrellas en tinta hueso y dorado
  for (let i = 0; i < STARS.length; i++) {
    const st = STARS[i];
    const appear = red ? 1 : clamp01((starU - st.at) / 0.35);
    if (appear <= 0) continue;
    const tw = red ? 1 : 0.65 + 0.35 * Math.sin(seqT * st.tw + st.ph);
    const sx = st.x * w, sy = st.y * h;
    const col = st.gold ? GOLD : BONE;
    c.globalAlpha = appear * tw * 0.92;
    if (st.cross) {
      drawBurinStar(c, sx, sy, st.sz * (0.85 + 0.2 * tw), col);
    } else {
      c.fillStyle = col;
      c.beginPath(); c.arc(sx, sy, st.sz, 0, TAU); c.fill();
    }
  }

  // 4. Las cuatro estrellas principales (motivo dantesco)
  if (starU > 0.15) {
    const k = red ? 1 : clamp01((starU - 0.15) / 0.65);
    for (let i = 0; i < FOUR_STARS.length; i++) {
      const fs = FOUR_STARS[i];
      const tw = red ? 1 : 0.82 + 0.18 * Math.sin(seqT * 2.4 + i * 1.4);
      const sx = fs.x * w, sy = fs.y * h;
      c.globalAlpha = k * tw;
      drawBurinStar(c, sx, sy, fs.sz * 1.65, GOLD);
      drawBurinStar(c, sx, sy, fs.sz * 0.95, BONE);
    }
  }

  // 5. Silueta de la boca del abismo abriéndose en los bordes inferiores (grabado Doré)
  const part = red ? 1 : openU;
  const edgeW = w * (0.28 * (1 - part * 0.62));
  c.globalAlpha = 0.82;
  c.fillStyle = BLACK;
  c.beginPath();
  c.moveTo(0, h); c.lineTo(0, h * 0.42);
  c.quadraticCurveTo(edgeW, h * 0.68, w * 0.28, h);
  c.closePath();
  c.moveTo(w, h); c.lineTo(w, h * 0.42);
  c.quadraticCurveTo(w - edgeW, h * 0.68, w * 0.72, h);
  c.closePath();
  c.fill();

  // Finas líneas de rayado horizontal en el horizonte oscuro
  c.globalAlpha = 0.18;
  c.strokeStyle = BONE;
  c.lineWidth = 0.7;
  c.beginPath();
  for (let y = h * 0.78; y < h; y += 6) {
    c.moveTo(0, y); c.lineTo(w, y);
  }
  c.stroke();

  c.restore();
  void p;
}
