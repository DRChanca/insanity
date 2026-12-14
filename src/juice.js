// Capa de dopamina ×500: popups de daño/puntos, anillos de impacto, banners de racha/fase,
// golpe de cámara y fiebre acumulada. Pools estrictamente acotados (sin basura por cuadro).
import { view } from './view.js';
import { sfx } from './sfxgate.js';
import { clamp } from './util.js';

const MAX_POPUPS = 24;
const MAX_RINGS = 14;
const VALID_COLORS = new Set(['ink', 'green', 'gold', 'bone']);

const MILESTONES = [
  { at: 5, title: 'CAEDES!', sub: 'SERIES ×5', color: 'ink' },
  { at: 15, title: 'FVROR!', sub: 'SERIES ×15', color: 'red' },
  { at: 30, title: 'INFERNALIS!', sub: 'SERIES ×30', color: 'gold' },
  { at: 50, title: 'APOCALYPSIS!', sub: 'SERIES ×50', color: 'gold' },
  { at: 80, title: 'PROVIDENTIA!', sub: 'SERIES ×80', color: 'bone' },
];

export const S = {
  popups: [],
  rings: [],
  banner: null,
  camPunch: 0,
  fever: 0,
  bestStreak: 0,
};

let lastMilestone = 0;

function normColor(color) {
  if (VALID_COLORS.has(color)) return color;
  if (color === 'red') return 'ink';
  return 'ink';
}

export function reset() {
  S.popups.length = 0;
  S.rings.length = 0;
  S.banner = null;
  S.camPunch = 0;
  S.fever = 0;
  S.bestStreak = 0;
  lastMilestone = 0;
}

export function resize(pt) {
  for (const p of S.popups) { pt(p, 'x', 'y'); p.layout = null; }
  for (const r of S.rings) pt(r, 'x', 'y');
}

export function popup(x, y, text, opts = {}) {
  while (S.popups.length >= MAX_POPUPS) S.popups.shift();
  const item = {
    x,
    y,
    vy: opts.vy ?? -48,
    text: String(text),
    sub: opts.sub ? String(opts.sub) : '',
    t: 0,
    dur: opts.dur ?? 0.72,
    scale: opts.scale ?? 1,
    color: normColor(opts.color || 'ink'),
  };
  S.popups.push(item);
  return item;
}

export function ring(x, y, maxR, opts = {}) {
  while (S.rings.length >= MAX_RINGS) S.rings.shift();
  const item = {
    x,
    y,
    r0: opts.r0 ?? 8,
    r1: maxR,
    t: 0,
    dur: opts.dur ?? 0.34,
    color: normColor(opts.color || 'ink'),
  };
  S.rings.push(item);
  return item;
}

export function banner(title, sub = '', color = 'red') {
  S.banner = {
    title: String(title),
    sub: String(sub || ''),
    t: 0,
    dur: 1.45,
    color,
  };
  return S.banner;
}

export function punch(amp) {
  if (view.reduced) {
    S.camPunch = 0;
    return;
  }
  S.camPunch = Math.min(18, Math.max(S.camPunch, amp));
}

// Agrupar sólo la rotulación de puntos. Cada tanda mantiene su sonido, sus anillos y su racha.
function scorePopup(count, x, y, pts, chain, frenzy) {
  let pop;
  for (let i = S.popups.length - 1; i >= 0; i--) {
    const prev = S.popups[i];
    if (prev.kills && prev.t < 0.2 && Math.abs(prev.x - x) < 76 && Math.abs(prev.y - y) < 44) {
      pop = prev;
      break;
    }
  }
  if (!pop) pop = popup(x, y, '');
  pop.kills = (pop.kills || 0) + count;
  pop.points = (pop.points || 0) + pts;
  const n = pop.kills, multi = n >= 2;
  pop.text = '+' + Math.round(pop.points);
  pop.sub = n >= 6 ? `LANIENA ×${n}` : n >= 4 ? `ATROX ×${n}!`
    : n === 3 ? 'TRIPLVM!' : multi ? 'DVPLVM!' : chain >= 5 ? '×' + chain : '';
  pop.color = frenzy || n >= 4 || pop.color === 'gold' ? 'gold' : multi ? 'green' : 'ink';
  pop.scale = multi ? Math.min(1.55, 1.05 + n * 0.09) : frenzy ? 1.12 : 0.96;
  pop.dur = multi ? 0.86 : 0.64;
  pop.vy = multi ? -54 : -44;
  pop.layout = null;
}

export function onKills(count, x, y, pts, chain, frenzy) {
  if (!count || count <= 0) return;
  const ch = chain || 0;
  if (ch > S.bestStreak) S.bestStreak = ch;
  if (ch < lastMilestone) lastMilestone = 0;

  S.fever = clamp(S.fever + count * (frenzy ? 0.095 : 0.055), 0, 1);

  scorePopup(count, x, y - (count >= 2 ? 16 : 12), pts || 0, ch, frenzy);
  if (count >= 2) {
    sfx('multikill', { count, x, y, frenzy: !!frenzy });
    ring(x, y, Math.min(115, 36 + count * 13), {
      r0: 10,
      dur: 0.34,
      color: frenzy ? 'gold' : 'green',
    });
    if (count >= 4) {
      ring(x, y, Math.min(82, 24 + count * 8), { r0: 4, dur: 0.24, color: 'bone' });
    }
    punch(Math.min(13, 3.5 + count * 1.45));
  } else {
    if (frenzy) ring(x, y, 36, { r0: 6, dur: 0.24, color: 'ink' });
    punch(frenzy ? 3.5 : 1.8);
  }

  let hitMilestone = null;
  for (const m of MILESTONES) {
    if (ch >= m.at && m.at > lastMilestone) hitMilestone = m;
  }
  if (hitMilestone) {
    lastMilestone = hitMilestone.at;
    banner(hitMilestone.title, hitMilestone.sub, hitMilestone.color);
    ring(x, y, 130, { r0: 16, dur: 0.44, color: normColor(hitMilestone.color) });
    punch(9.5);
    sfx('racha_hito', { streak: hitMilestone.at, title: hitMilestone.title, x, y });
  }
}

export function step(dt) {
  if (!dt || dt <= 0) return;

  for (let i = S.popups.length - 1; i >= 0; i--) {
    const p = S.popups[i];
    p.t += dt;
    if (!view.reduced) p.y += p.vy * dt;
    p.vy *= Math.max(0, 1 - dt * 2.6);
    if (p.t >= p.dur) S.popups.splice(i, 1);
  }

  for (let i = S.rings.length - 1; i >= 0; i--) {
    const r = S.rings[i];
    r.t += dt;
    if (r.t >= r.dur) S.rings.splice(i, 1);
  }

  if (S.banner) {
    S.banner.t += dt;
    if (S.banner.t >= S.banner.dur) S.banner = null;
  }

  if (view.reduced) {
    S.camPunch = 0;
  } else if (S.camPunch > 0) {
    S.camPunch = Math.max(0, S.camPunch - dt * 36);
  }

  if (S.fever > 0) {
    const decay = S.fever > 0.7 ? 0.11 : 0.075;
    S.fever = Math.max(0, S.fever - dt * decay);
  }
}
