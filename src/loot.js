// Botín (DESIGN «Ampliación 2 · Botín»). Algunas altas llegan marcadas con la tinta de botín; al morir sueltan
// su objeto, que se recoge pasando por encima (radio 18), caduca a los 9 s y parpadea los 2 últimos. También en
// la huida: los civiles marcados que mueren por bala sueltan el suyo y aparecen objetos sueltos en sitios
// arriesgados, el motivo para no limitarse a correr.
//   vida      +25 de vida            locura   rellena la locura (en la huida: la ruptura llega en 0,5 s)
//   ira       carga el ataque bestial x2       puntos ×2 durante 10 s
//   furia     velocidad ×1,28 y recarga ×0,6 durante 8 s     soborno  baja un nivel de busca
// API para salas: setTheme(id) elige el objeto propio de cada sala para el mismo efecto (LOOT.themes; en el
// Congreso el soborno es un sobre). clear() retira lo que hay en el suelo al cambiar de sala.
import { LOOT, PLAYER, FLIGHT, MADNESS } from './config.js';
import { world } from './world.js';
import { view } from './view.js';
import * as E from './entities.js';
import * as B from './bestial.js';
import * as Pz from './police.js';
import { S as ecstasy } from './ecstasy.js';
import { sfx } from './sfxgate.js';
import { music } from './audio/music.js';
import { clamp, TAU } from './util.js';

export const TYPES = ['vida', 'locura', 'ira', 'x2', 'furia', 'soborno'];
export const LABEL = { vida: 'VIDA +' + LOOT.vida, locura: 'LOCURA', ira: 'IRA', x2: 'PUNTOS ×2', furia: 'FURIA', soborno: 'SOBORNO · BUSCA −1' };
// Estado visible (art/fx.js lo lee).
export const S = { items: [], labels: [], theme: 'calle', x2: 0, furia: 0, fi: 0, seq: 1 };
export function reset() { S.items.length = 0; S.labels.length = 0; Object.assign(S, { theme: 'calle', x2: 0, furia: 0, fi: 0, seq: 1 }); }
export function startFlight() { S.fi = 0; }
export function resize(pt) {
  for (const it of S.items) { pt(it, 'x', 'y'); pt(it, 'x0', 'y0'); }
  for (const label of S.labels) pt(label, 'x', 'y');
}
export function setTheme(id) { S.theme = LOOT.themes[id] ? id : 'calle'; }
export const theme = () => LOOT.themes[S.theme];
export function clear() { S.items.length = 0; S.labels.length = 0; for (const e of world.ents) if (e.loot) e.loot = null; }

export const scoreMul = () => (S.x2 > 0 ? LOOT.x2.mul : 1);
export const speedMul = () => (S.furia > 0 ? LOOT.furia.speed : 1);
export const cdMul = () => (S.furia > 0 ? LOOT.furia.cd : 1);

function pick(weights) {
  let sum = 0; for (const k in weights) if (k !== 'soborno' || world.level > 0) sum += weights[k];
  let r = E.random() * sum;
  for (const k in weights) { if (k === 'soborno' && world.level <= 0) continue; r -= weights[k]; if (r < 0) return k; }
  return 'vida';
}

// Marca: cada figura nueva se decide una vez (venga del director, de la policía o de una sala).
function markNew() {
  let marked = 0;
  for (const e of world.ents) if (e.alive && e.loot) marked++;
  for (const e of world.ents) {
    if (!e.alive || e._lk) continue;
    e._lk = 1;
    if (e.kind === 'walker' || marked >= LOOT.mark.maxMarked) continue;
    if (E.random() < (e.kind === 'cop' || e.uniform ? LOOT.mark.cop : LOOT.mark.civil)) { e.loot = pick(LOOT.weights); marked++; sfx('botin_marca', { x: e.x, y: e.y, type: e.loot }); }
  }
}

// Al morir un marcado: el objeto salta del cuerpo y queda en el suelo.
export function onDeath(e, byPlayer) {
  if (!e.loot) return;
  let type = e.loot; e.loot = null;
  if (type === 'soborno' && world.level <= 0) type = 'x2';
  const a = E.random() * TAU, d = 10 + E.random() * 10;
  drop(type, e.x, e.y, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d);
  sfx('botin_suelta', { type, x: e.x, y: e.y, byPlayer });
}
export function drop(type, x0, y0, x1 = x0, y1 = y0) {
  if (S.items.length >= LOOT.max) expire(S.items[0]);
  const f = view.field;
  const it = { id: S.seq++, type, x0, y0, x: clamp(x1, f.x0, f.x1), y: clamp(y1, f.y0, f.y1), t: 0 };
  S.items.push(it);
  return it;
}
function expire(it) {
  const i = S.items.indexOf(it); if (i < 0) return;
  S.items.splice(i, 1);
  S.labels.push({ text: '', x: it.x, y: it.y, t: 0, puff: true });
  sfx('botin_caduca', { type: it.type, x: it.x, y: it.y });
}

function apply(it) {
  const p = world.player, type = it.type;
  if (type === 'vida') {
    p.life = Math.min(PLAYER.life, p.life + LOOT.vida);
    if (p.lowLife && p.life > 35) { p.lowLife = false; music.lowLife?.(p.life); }
  } else if (type === 'locura') {
    if (world.phase === 'flight') world.flightT = Math.max(world.flightT, FLIGHT.time - LOOT.locuraFlight); // la locura vuelve
    else { world.madness = 1; world.madT = 0; world.madHold = MADNESS.hold; }
  } else if (type === 'ira') B.fill();
  else if (type === 'x2') S.x2 = LOOT.x2.time;
  else if (type === 'furia') S.furia = LOOT.furia.time;
  else if (type === 'soborno') Pz.bribe();
  S.labels.push({ text: LABEL[type], x: it.x, y: it.y - 16, t: 0, type });
  sfx('botin_' + type, { x: it.x, y: it.y, flight: world.phase === 'flight' });
}

// Objetos sueltos de la huida: a 130–215 px del jugador, del lado de la policía si la hay.
function flightDrop() {
  const p = world.player, f = view.field, K = LOOT.flight;
  let cx = 0, cy = 0, n = 0;
  for (const e of world.ents) if (e.alive && e.kind === 'cop') { cx += e.x; cy += e.y; n++; }
  const base = n ? Math.atan2(cy / n - p.y, cx / n - p.x) : E.random() * TAU;
  for (let k = 0; k < 16; k++) {
    const a = base + (E.random() - 0.5) * (k < 8 ? 2.2 : TAU), d = K.dist[0] + E.random() * (K.dist[1] - K.dist[0]);
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (x < f.x0 + 6 || x > f.x1 - 6 || y < f.y0 + 6 || y > f.y1 - 6) continue;
    const type = pick(K.weights);
    drop(type, x, y - 40, x, y);
    sfx('botin_suelta', { type, x, y, flight: true });
    return;
  }
}

export function step(dt) {
  const p = world.player;
  markNew();
  if (S.x2 > 0 && (S.x2 -= dt) <= 0) { S.x2 = 0; sfx('botin_fin_x2'); }
  if (S.furia > 0 && (S.furia -= dt) <= 0) { S.furia = 0; sfx('botin_fin_furia'); }
  // huida: objetos a su hora
  if (world.phase === 'flight') {
    while (S.fi < LOOT.flight.at.length && world.flightT >= LOOT.flight.at[S.fi]) { S.fi++; flightDrop(); }
  }
  for (let i = S.items.length - 1; i >= 0; i--) {
    const it = S.items[i];
    it.t += dt;
    if (it.t >= LOOT.life) { expire(it); continue; }
    const meterPaused = ecstasy.active && (it.type === 'locura' || it.type === 'ira');
    if (!meterPaused && it.t >= LOOT.pop && Math.hypot(it.x - p.x, it.y - p.y) <= LOOT.radius) { S.items.splice(i, 1); apply(it); }
    else if (!it.warned && it.t >= LOOT.life - LOOT.blink) { it.warned = true; sfx('botin_aviso', { type: it.type, x: it.x, y: it.y }); }
  }
  for (let i = S.labels.length - 1; i >= 0; i--) if ((S.labels[i].t += dt) > 0.9) S.labels.splice(i, 1);
}

// Depuración: objeto a (dx, dy) del jugador.
export function spawn(type, dx = 40, dy = 0) { const p = world.player; return drop(type, p.x, p.y, p.x + dx, p.y + dy); }
export function markSome(n = 3) { let k = 0; for (const e of world.ents) if (e.alive && !e.loot && e.kind !== 'walker' && k < n) { e.loot = TYPES[k % TYPES.length]; e._lk = 1; k++; } return k; }
