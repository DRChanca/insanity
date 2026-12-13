// Dibujo del mundo en una tinta. Orden (DESIGN): calle, sangre seca, sangre fresca, restos, vehículos
// y cinta, sombras, cruz de registro del jugador, vivos con reserva de papel por orden de y, líneas de
// aviso, balas y fogonazos, vuelos, lente. HUD y mando van en hud.js.
import { W, ART, POLICE, PARCA, SNIPER, LIMITS, GORE } from './config.js';
import { world } from './world.js';
import { view } from './view.js';
import { getCel, floors, props, PALS } from './art/cels.js';
import { register, aim, flash, bullet } from './art/street.js';
import { drawGround, drawFlights, drawLens } from './gore.js';
import { poseOf } from './entities.js';
import { TAPE } from './police.js';
import { mapStreet } from './entities.js';
import { canvas, PI, clamp01 } from './util.js';
import { app } from './game.js';

const living = [], warn = [];
const DASH_LINE = [5, 5], DASH_ARC = [3, 3], NO_DASH = [];
const byY = (a, b) => a.y - b.y, byWarn = (a, b) => a._wd - b._wd;
// Tras la primera ruptura el protagonista sigue troquelado también en la huida azul (legibilidad).
const cutBlue = () => { const ph = world.phase; return (ph === 'flight' || ph === 'lucid' || ph === 'fall') && world.t > 0; };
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
  ctx.globalAlpha = ART.shadowAlpha; ctx.drawImage(cell.shadow, -h, -h - foot, s, s); ctx.restore();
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
  let y = e.y, sy = e.squash || 1;
  const pose = poseOf(e);
  if (e.speed >= 1 && pose === 1) y -= 1.5;                         // celdas sw = 0 suben 1,5 px
  if (e.speed < 1 && !view.reduced) y -= 0.5 + 0.5 * Math.sin(t * PI); // respiración de 1 px en 2 s
  if (e.hurtT < 0.1) sy *= 0.85;
  let img = e.kind === 'player' && pal === 0 && cutBlue() && cell.cut ? cell.cut : cell.art;
  if (e.entering > 0) { ctx.globalAlpha = 0.3 + 0.7 * (1 - e.entering / 0.35); img = cell.bare; }
  if (e.kind === 'player' && e.invuln > 0 && Math.floor(e.invuln * 12) % 2) img = cell.bare; // contorno a 6 Hz
  ctx.save(); ctx.translate(e.x, y + cell.foot); ctx.scale(e.flip ? -1 : 1, sy); ctx.translate(0, -cell.foot);
  ctx.drawImage(img, -h, -h, s, s);
  if (e.hurtT < 0.045) ctx.drawImage(cell.paper, -h, -h, s, s);      // destello de herida
  ctx.restore(); ctx.globalAlpha = 1;
}

function line(ctx, p, x0, y0, x1, y1, dashed) {
  ctx.lineCap = 'round';
  if (dashed) ctx.setLineDash(DASH_LINE);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.strokeStyle = p.paper; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = p.dark; ctx.lineWidth = 1; ctx.stroke();
  if (dashed) ctx.setLineDash(NO_DASH);
}

export function drawWorld(ctx, pal, t, opts = {}) {
  const p = PALS[pal], pl = world.player, H = view.H;
  // Bordes de papel: con la sacudida la calle se desplaza y no deben quedar restos del cuadro anterior.
  ctx.fillStyle = p.paper;
  ctx.fillRect(-24, -24, W + 48, 24); ctx.fillRect(-24, H, W + 48, 24); ctx.fillRect(-24, 0, 24, H); ctx.fillRect(W, 0, 24, H);
  ctx.drawImage(floors[pal], 0, 0, W, H);
  if (opts.title) return;
  drawGround(ctx, pal, veilK());
  // vehículos y cinta
  const pr = props[pal];
  if (world.tape) { const a = mapStreet(TAPE.x, TAPE.y0), b = mapStreet(TAPE.x, TAPE.y1); ctx.drawImage(pr.tape.a, a.x, a.y, 5 * (b.y - a.y) / 128, b.y - a.y); }
  for (const v of world.vehicles) {
    const sp = pr[v.kind], u = clamp01(v.t / 0.6), back = 150 * (1 - u) ** 2;
    ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.a); ctx.translate(0, back); ctx.scale(v.s, v.s);
    ctx.drawImage(sp.a, -sp.w / 2, -sp.h / 2, sp.w, sp.h); ctx.restore();
  }
  living.length = 0;
  for (const e of world.ents) if (e.alive) living.push(e);
  const pAlive = pl && !fallen.on;
  // sombras
  for (const e of living) if (!(e.entering > 0)) { const c = celFor(pal, e); drawShadow(ctx, c, e.x, e.y, e.flip); }
  if (pAlive) drawShadow(ctx, celFor(pal, pl), pl.x, pl.y, pl.flip);
  // cruz de registro (sólo en rojo: se troquela al romperse)
  if (pAlive && (pal === 1 || cutBlue())) register(ctx, p, pl.x, pl.y);
  // caído
  if (pl && fallen.on) {
    const c = getCel(pal, 0, fallen.view, 1), h = c.s / 2;
    ctx.save(); ctx.translate(pl.x, pl.y); ctx.rotate(fallen.rot); ctx.scale(fallen.flip ? -1 : 1, fallen.sy);
    ctx.drawImage(c.art, -h, -h, c.s, c.s); ctx.restore();
  }
  living.sort(byY);
  for (const e of living) drawFigure(ctx, pal, e, t);
  // El protagonista se imprime el último de los vivos: nadie lo tapa (se encuentra al instante
  // entre 32 figuras); su reserva de 3 px lo separa de quien quede detrás.
  if (pAlive) drawFigure(ctx, pal, pl, t);
  if (opts.static) return drawLens(ctx, pal);
  // líneas de aviso (máximo 12, las más cercanas)
  if (pAlive) {
    warn.length = 0;
    for (const e of world.ents) if (e.alive && ((e.kind === 'cop' && e.st === 'aim') || (e.type === 'B' && e.st === 'crouch') || (e.tier === 1 && e.st === 'warn'))) { e._wd = (e.x - pl.x) ** 2 + (e.y - pl.y) ** 2; warn.push(e); }
    warn.sort(byWarn);
    for (let i = 0, n = Math.min(warn.length, LIMITS.warnings); i < n; i++) {
      const e = warn[i];
      if (e.type === 'B') line(ctx, p, e.x, e.y, e.x + e.lx * PARCA.line, e.y + e.ly * PARCA.line, true);
      else if (e.tier === 1) {
        const a = Math.atan2(e.wy, e.wx), R = POLICE[1].reach + 8;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.arc(e.x, e.y, R, a - PI / 4, a + PI / 4); ctx.closePath();
        ctx.setLineDash(DASH_ARC); ctx.strokeStyle = p.paper; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = p.dark; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash(NO_DASH);
      } else if (e.locked) { const l = Math.hypot(pl.x - e.x, pl.y - e.y); aim(ctx, p, e.x, e.y, e.x + e.ax * l, e.y + e.ay * l, true); }
      else aim(ctx, p, e.x, e.y, pl.x, pl.y, false);
    }
    const s = world.sniper;
    if (s && (s.phase === 'track' || s.phase === 'lock')) {
      const l = Math.hypot(s.ax, s.ay), ux = s.ax / l, uy = s.ay / l, ex = s.ox + ux * 2000, ey = s.oy + uy * 2000;
      ctx.save(); ctx.globalAlpha = s.phase === 'lock' ? 1 : 0.55;
      ctx.beginPath(); ctx.moveTo(s.ox, s.oy); ctx.lineTo(ex, ey);
      ctx.strokeStyle = p.paper; ctx.lineWidth = 3.6; ctx.stroke(); ctx.strokeStyle = p.dark; ctx.lineWidth = s.phase === 'lock' ? 1.6 : 1; ctx.stroke();
      if (pal === 1) { ctx.beginPath(); ctx.arc(pl.x, pl.y, SNIPER.ring, 0, 2 * PI); ctx.lineWidth = 1.2; ctx.stroke(); }
      ctx.restore();
    }
  }
  for (const b of world.bullets) bullet(ctx, p, b.x, b.y, b.a);
  for (const f of world.flashes) flash(ctx, p, f.x, f.y, f.a);
  // arco del golpe: radio 55, grosor 3→0 en 90 ms
  if (pal === 1 && world.strike && world.strike.t < 0.09 && pAlive) {
    const u = world.strike.t / 0.09, a = world.strike.dir, h = 66 * PI / 180;
    ctx.beginPath(); ctx.arc(pl.x, pl.y, 55, a - h, a + h);
    ctx.strokeStyle = p.paper; ctx.lineWidth = 3 * (1 - u) + 2; ctx.stroke();
    ctx.strokeStyle = p.dark; ctx.lineWidth = 3 * (1 - u); ctx.stroke();
  }
  drawFlights(ctx, pal);
  drawLens(ctx, pal);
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
  ctx.drawImage(A, 0, 0, W, view.H);
  ctx.save(); ctx.beginPath();
  for (let i = 0, y = 0; y < view.H; i++, y += 3) { const r = 402 * u - 3 * ((17 * i) % 5); if (r > 0) ctx.rect(0, y, Math.min(W, r), 3); }
  ctx.clip(); ctx.drawImage(B, 0, 0, W, view.H);
  if (ms >= 180 && ms <= 270 && !view.reduced) { ctx.globalAlpha = 0.35; ctx.drawImage(B, 2, -1, W, view.H); }
  ctx.restore();
}
// Retirada convergente (lucidez y revelación): A queda entre left y right, que se cierran sobre px.
export function drawConverge(ctx, u, px) {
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
// Medido: copiar el lienzo sobre sí mismo obliga a vaciar el dibujo a mitad de cuadro y cuesta más
// en el hilo principal que volver a registrar la escena estática (sólo dura 90 ms).
export function doublePrint(ctx, alpha = 0.3, d = 2) {
  const a = ctx.globalAlpha;
  ctx.globalAlpha = alpha; ctx.translate(d, d);
  drawWorld(ctx, world.ink, 0, STATIC);
  ctx.translate(-d, -d); ctx.globalAlpha = a;
}
const STATIC = { static: true };
