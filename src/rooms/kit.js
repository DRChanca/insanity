// Herramientas para quien dibuja salas (docs/ROOMS.md). Sólo dibujo: nada de estado ni de motor, y nada
// aquí importa rooms.js (las salas se cargan antes que el motor).
//
// Dos espacios de dibujo, dos maneras de pintar:
//  · Fondo y atrezo (floor, props[].draw): espacio de la sala, 390 × 844 (el encuadre «cubrir» lo ajusta a
//    cada pantalla), pintado directamente con la paleta p = { ink, mid, dark, paper, hot } y los útiles de
//    art/print.js (box, oval, stroke, shape, shade, at). Se hornea una vez por tinta al entrar en la sala.
//  · Figuras y piezas (civilians[].human/delirium, parts[].draw): espacio de 240 × 240 con el origen en la
//    pelvis y +y hacia los pies, en GRIS (0 tinta plena … 255 reserva de papel) con burin(c). printTone lo
//    trama en la tinta de la paleta al hornear; `p` sólo sirve para saber si es el delirio (p.hot).
import { pi, tau, clamp, at, oval, box, stroke, shape, shade, burin, random } from '../art/print.js';
import { forms, eye, hand, face, nape, profile, gait, legFB, armFB, sideGait, sideLeg, sideArm } from '../art/figures.js';
export { pi, tau, clamp, at, oval, box, stroke, shape, shade, burin, random, forms, eye, hand, face, nape };

// ════════════════════════════ Figuras provisionales ════════════════════════════
// Anclas de las figuras de la calle (k 1 oficinista, 2 corredora, 3 repartidor, 4 viandante, 5 agente) en el
// espacio de 240 ya con el ensanche de frente y espalda, medidas en la celda de paso intermedio (sw = 0).
// head: centro de la cabeza; face: delante de la cara; chest: pecho; hand: mano visible delante; top: coronilla.
export const ANCHOR = {
  1: { side: { head: [5, -74], top: [4, -95], face: [18, -70], chest: [16, -40], hand: [50, -2] },
    front: { head: [0, -84], top: [0, -104], face: [0, -80], chest: [0, -46], hand: [32, -12] },
    back: { head: [0, -84], top: [0, -104], face: [0, -80], chest: [0, -46], hand: [-32, -12] } },
  2: { side: { head: [27, -74], top: [24, -94], face: [40, -70], chest: [18, -36], hand: [55, -32] },
    front: { head: [0, -84], top: [0, -104], face: [0, -80], chest: [0, -42], hand: [26, -8] },
    back: { head: [0, -84], top: [0, -104], face: [0, -80], chest: [0, -42], hand: [-26, -8] } },
  3: { side: { head: [25, -64], top: [24, -84], face: [37, -60], chest: [20, -36], hand: [52, -30] },
    front: { head: [0, -74], top: [0, -92], face: [0, -70], chest: [0, -36], hand: [30, -6] },
    back: { head: [0, -74], top: [0, -92], face: [0, -70], chest: [0, -36], hand: [-30, -6] } },
  4: { side: { head: [-6, -44], top: [-6, -60], face: [6, -42], chest: [0, -18], hand: [28, -16] },
    front: { head: [0, -46], top: [0, -62], face: [0, -43], chest: [0, -20], hand: [20, -6] },
    back: { head: [0, -46], top: [0, -62], face: [0, -43], chest: [0, -20], hand: [-20, -6] } },
  5: { side: { head: [6, -80], top: [6, -100], face: [18, -76], chest: [12, -46], hand: [8, 2] },
    front: { head: [0, -86], top: [0, -106], face: [0, -82], chest: [0, -48], hand: [32, -10] },
    back: { head: [0, -86], top: [0, -106], face: [0, -82], chest: [0, -48], hand: [-32, -10] } },
};
// Figura provisional: la figura k de la calle con accesorios encima. Cada accesorio es (c, p, A, pose) con
// A = anclas de la vista. Devuelve una función de dibujo de figura (c, p, pose) lista para human/delirium.
export function adapt(k, ...extras) {
  const form = forms[k];
  return (c, p, pose) => { form(c, p, pose); const A = ANCHOR[k][pose.view || 'side']; for (const x of extras) x(c, p, A, pose); };
}
const V = pose => pose.view || 'side';

// ── Imaginería del delirio (gris) ──
export function flame(c, x, y, s = 1, r = 0) {
  const { P } = burin(c);
  at(c, x, y, s, r, () => {
    P('M-7 0Q-11 -9 -4 -16Q-5 -9 -1 -7Q-2 -16 3 -23Q4 -13 8 -9Q11 -3 7 0Z', 236, 1.3);
    P('M-3 0Q-4 -6 0 -9Q1 -5 3 -3Q4 0 2 0Z', 110, 0);
  });
}
export function halo(c, x, y, r = 13, rays = 14) {
  const { L } = burin(c);
  for (let i = 0; i < rays; i++) { const a = tau * i / rays; L(`M${x + Math.cos(a) * r} ${y + Math.sin(a) * r * 0.45}L${x + Math.cos(a) * (r + 6 + (i % 2) * 4)} ${y + Math.sin(a) * (r + 6 + (i % 2) * 4) * 0.45}`, 1.1, 20); }
  L(`M${x - r} ${y}A${r} ${r * 0.45} 0 1 0 ${x + r} ${y}A${r} ${r * 0.45} 0 1 0 ${x - r} ${y}`, 1.6, 30);
}
export const eyeAt = (c, x, y, s = 0.6, r = 0) => eye(c, x, y, s, r);

// ════════════════════════════ Figuras de interior ════════════════════════════
// El paso viene del grabado de la calle. Cada reparto define su propio vestido, postura y cabeza.
function coat(c, o, pose, shift) {
  const { P, L, E, grad, hatch } = burin(c), v = V(pose);
  const w = o.width || 25, h = o.hem ?? 9, t = o.tone ?? 105, side = v === 'side', back = v === 'back';
  const dx = side ? o.lean || 0 : shift;
  const collar = v === 'back' ? 0 : (side ? dx + 8 : dx);
  P(`M${dx - w} -46Q${dx - w} -56 ${dx - 9} -61L${dx + 10} -61Q${dx + w} -55 ${dx + w} -47L${w - 4} -17L${w + 1} ${h}Q8 ${h + 5} 0 ${h - 1}Q-10 ${h + 5} ${-w - 2} ${h}L${-w + 4} -18Z`,
    grad(-w, 0, w, 0, t * 0.58, t, Math.min(250, t + 39), t * 0.48), 1.8);
  hatch([dx - w + 3, -45, dx - w + 5, -42, dx - w + 13, -40], [-w + 2, h - 4, -w + 9, h, -w + 15, h - 7], 14, t < 115 ? 210 : 45, 0.6);
  L(`M${w - 8} -40Q${w - 16} -21 ${w - 8} ${h}M-4 ${h - 8}L0 ${h - 1}`, 0.9, t < 100 ? 230 : 24);
  if (back) {
    L(`M-8 -58Q0 -52 8 -58M0 -51V${h - 4}M${-w + 5} -17Q0 -9 ${w - 5} -17`, 1.2, t < 100 ? 225 : 30);
  } else if (o.style === 'suit') {
    P(`M${collar - 10} -60L${collar + 8} -60L${collar + 4} -28Z`, 249, 1.2);
    P(`M${collar - 12} -59l-5 12 9 2 -4 5 15 15 -7 -19 -5 -16Z`, t + 12, 1, 24);
    if (!side) P(`M${collar + 8} -60l8 13 -7 2 4 5 -10 14Z`, t + 12, 1, 24);
    P(`M${collar - 1} -55l5 1 -2 6 4 20 -4 5 -3 -5 1 -20Z`, 15, 0);
    for (let y = -23; y <= h - 5; y += 9) E(collar, y, 1.45, 1.45, 23);
    L(`M${w - 16} -24l10 -2M${-w + 6} -13l12 1`, 1.25, 30);
  } else {
    L(`M${collar - 9} -59l8 12 8 -12M${collar - 1} -47V${h - 4}`, 1.4, 25);
    if (o.style === 'vest') {
      P(`M${dx - w + 5} -53l12 -6 6 17 10 -16 10 5 3 35 -44 2Z`, t * 0.72, 1.2);
      L(`M${dx - w + 5} -25l${2 * w - 9} 0`, 2, 223);
    } else {
      for (let y = -39; y < h; y += 8) E(collar + 2, y, 1.25, 1.25, 26);
    }
  }
}

function roomHead(c, o, pose, [x, y]) {
  const v = V(pose), hair = o.hair ?? 18;
  at(c, x, y, o.headScale || 1, o.tilt || 0, () => {
    if (v === 'side') profile(c, -2, 1, 0, o.angry, true);
    else if (v === 'back') nape(c, 0, 0, hair > 180 ? 'calva' : 'corto');
    else face(c, 0, 0, { angry: o.angry, beard: o.beard, glasses: o.glasses });
    const { P, L, E, hatch } = burin(c), b = v === 'back';
    const fringe = v === 'side' ? 'M-17 4Q-24 -9 -16 -18Q-6 -27 13 -17L17 -10L5 -12L-7 -3L-9 10Z'
      : b ? 'M-15 -4Q-16 -23 0 -23Q17 -21 15 -2L12 12Q0 21 -12 12Z'
        : 'M-15 0Q-20 -17 -7 -22Q3 -26 13 -18L17 -8L13 -3L7 -12Q-2 -5 -12 -6L-12 4Z';
    if (hair < 180) {
      if (o.bun) { E(-13, -12, 9, 10, hair); P('M-16 -20Q-27 -12 -23 7L-17 3Q-18 -9 -11 -14Z', hair, 1); }
      P(fringe, hair, 1.1);
      hatch([-13, -9, -10, -15, -5, -17], [9, -13, 9, -17, 7, -21], 7, hair < 110 ? 220 : 25, 0.7);
    }
    if (o.sleep && !b) {
      const d = v === 'side' ? 'M3 -6h12v8H3Z' : 'M-12 -6h24v8h-24Z';
      P(d, 246, 0);
      L(v === 'side' ? 'M4 -2q5 4 10 0' : 'M-11 -2q4 4 8 0M3 -2q4 4 8 0', 1.4);
    }
  });
}

// Cabezas talladas en gris para que compartan la trama y el troquel de las figuras humanas.
export function effigy(kind) {
  return (c, p, a, pose) => {
    const { P, L, E, grad, hatch } = burin(c), back = V(pose) === 'back', side = V(pose) === 'side';
    const [x, y] = a.head;
    at(c, x, y, 1, side ? 0.18 : -0.02, () => {
      const mask = 'M-19 -5Q-21 -23 0 -25Q21 -23 19 -5L16 10L8 16L7 22H-7L-8 16L-16 10Z';
      P(mask, grad(-18, 0, 20, 6, 252, 219, 118, 47), 1.8);
      hatch([-16, -12, -14, -3, -15, 4], [-7, -19, -5, -10, -9, 9], 7, 45, 0.65);
      L('M-12 12Q0 16 12 12M-6 19H6', 0.9, 12);
      if (kind === 'hood') {
        P('M-25 16L-20 -10Q-16 -28 0 -32Q14 -28 21 -9L27 17L11 12L5 20L-9 13Z', grad(-26, 0, 22, 0, 12, 112, 62, 16), 1.8);
        L('M-21 10Q-14 -14 0 -26Q15 -16 23 10M-16 -2l-5 11M20 6l4 4', 1.1, 245);
        if (!back) {
          E(side ? 6 : 0, -3, 11, 12, 10);
          eyeAt(c, side ? 6 : 0, -4, 0.52);
        }
      } else if (kind === 'horns') {
        P('M-18 -10Q-37 -15 -33 -37Q-26 -21 -16 -21ZM18 -10Q37 -15 33 -37Q26 -21 16 -21Z', 239, 1.55);
        L('M-29 -27l5 -1m-4 6 6 -1m-2 6 6 -3M29 -27l-5 -1m4 6 -6 -1m2 6 -6 -3', 1.1, 20);
      } else if (kind === 'crown') {
        P('M-21 -13L-26 -36L-13 -27L-8 -40L0 -29L9 -41L14 -27L26 -36L22 -13Z', grad(-23, 0, 23, 0, 252, 96, 235), 1.55);
        L('M-19 -19H20M-16 -22l3 -4 3 4m7 0 3 -5 3 5m7 0 3 -4 3 4', 1.3, 15);
      } else if (kind === 'halo') {
        halo(c, 0, -27, 24, 20);
        L('M-13 11L-13 21M-8 14v11M8 14v11M13 11v10', 1.2, 26);
      } else if (kind === 'lens') {
        for (const [r, t] of [[25, 30], [21, 243], [17, 75], [13, 8]]) E(side ? 6 : 0, -4, r, r * 0.82, t);
        if (!back) eyeAt(c, side ? 6 : 0, -4, 0.76);
        else L('M-13 -6L13 3M-13 3L13 -6M-10 8L10 -12', 1.3, 240);
        return;
      } else if (kind === 'mouth') {
        P('M-20 1Q0 -19 20 1Q18 23 0 25Q-18 22 -20 1Z', back ? 142 : 9, 1.7);
        if (!back) for (let i = -2; i <= 2; i++) {
          const x = i * 6;
          P(`M${x - 3} 1l3 8 3 -8ZM${x - 3} 18l3 -7 3 7Z`, 251, 0.65);
        }
        return;
      } else if (kind === 'skull') {
        P('M-19 -6Q-20 -25 0 -26Q20 -25 19 -6L15 8L10 13L9 21H-9L-10 13L-15 8Z', grad(-18, 0, 18, 4, 252, 232, 138, 70), 1.8);
        if (!back) {
          E(side ? 3 : -7, -6, 6, 7, 10);
          if (!side) E(7, -6, 6, 7, 10);
          P(`M${side ? 9 : 0} 2l${side ? 4 : -3} 6h${side ? -6 : 6}Z`, 12, 0.8);
          for (let i = -2; i <= 2; i++) L(`M${i * 3.5} 13v8`, 1.1, 14);
        } else L('M-12 -8Q0 -14 12 -8M-10 2Q0 -2 10 2', 1.1, 35);
        return;
      } else if (kind === 'beak') {
        P('M-18 -8Q-18 -26 0 -26Q18 -26 18 -8L15 10H-15Z', grad(-18, 0, 18, 0, 18, 92, 42, 14), 1.8);
        P('M-16 -14Q-32 -20 -28 -36Q-20 -24 -12 -22ZM16 -14Q32 -20 28 -36Q20 -24 12 -22Z', 238, 1.4);
        if (!back) {
          P(side ? 'M10 -4Q28 -4 32 14Q18 11 8 10Z' : 'M-10 0L0 26L10 0Q0 -7 -10 0Z', 246, 1.6);
          eyeAt(c, side ? 7 : 0, -9, 0.65);
        } else L('M-12 -10q12 5 24 0M-10 0q10 5 20 0', 1.1, 220);
        return;
      } else if (kind === 'cerberus') {
        for (const ox of [-14, 14]) {
          P(`M${ox - 9} -2Q${ox} -16 ${ox + 9} -2L${ox + 7} 13H${ox - 7}Z`, 58, 1.3);
          if (!back) P(`M${ox - 5} 4h10l-2 6h-6Z`, 248, 0.7);
        }
        P('M-14 -8Q-14 -24 0 -25Q14 -24 14 -8L12 14L0 22L-12 14Z', grad(-14, 0, 14, 0, 22, 108, 48, 18), 1.7);
        if (!back) {
          eyeAt(c, side ? 5 : 0, -9, 0.62);
          for (let i = -2; i <= 2; i++) P(`M${i * 4.2 - 2} 9l2 7 2 -7Z`, 252, 0.6);
        }
        return;
      } else if (kind === 'flamehead') {
        flame(c, 0, -18, 1.35);
        flame(c, -12, -12, 0.85, -0.3);
        flame(c, 12, -12, 0.85, 0.3);
        if (!back) {
          eyeAt(c, side ? 7 : 0, -6, 0.68);
          P('M-8 8Q0 16 8 8Q0 12 -8 8Z', 12, 1.1);
        }
        return;
      } else if (kind === 'ice') {
        P('M-18 -8L-24 -34L-9 -20L0 -40L9 -20L24 -34L18 -8L13 18L0 26L-13 18Z', grad(-20, -20, 20, 20, 252, 210, 118, 240), 1.65);
        L('M0 -38V24M-15 -14L15 8M15 -14L-15 8', 1.05, 32);
        if (!back) eyeAt(c, side ? 6 : 0, -5, 0.68);
        return;
      }
      if (kind !== 'hood' && !back) {
        eyeAt(c, side ? 7 : 0, -6, 0.72);
        P('M-6 8L0 3L6 8L4 11H-4Z', 12, 0.8);
      }
      if (back) L('M-13 -10q15 6 26 0M-12 -3q13 6 24 0M-10 4q10 6 20 0', 1.1, 37);
    });
  };
}

export function role(id, name, beast, ai, o) {
  const arm = Math.min(248, (o.tone ?? 105) + 35), sleeves = [arm, arm * 0.74, arm * 0.35, arm > 178 ? 55 : 215];
  const shoes = o.shoes || 'shoe', leg = { w: (o.width || 25) * 0.36, t: [111, 58, 12, 221] };
  const monster = effigy(o.effigy);
  const render = hot => (c, p, pose) => {
    const v = V(pose), sw = pose.sw || 0, side = v === 'side';
    const amp = o.stride || 0.86, w = o.width || 25, dx = side ? o.lean || 0 : 0;
    const G = side ? sideGait(sw, { amp, ground: 76 }) : gait(v, sw, { st: amp, hipW: w * 0.38, ground: 74 });
    at(c, 0, side ? G.dy : G.bob, 1, 0, () => {
      let handAt;
      if (side) {
        sideLeg(c, G.far, { ...leg, foot: shoes, boot: shoes === 'boot', t: [70, 38, 4, 190] });
        sideArm(c, [dx + 9, -48], G.armFar, sleeves);
        sideLeg(c, G.near, { ...leg, foot: shoes, boot: shoes === 'boot' });
        coat(c, o, pose, 0);
        handAt = sideArm(c, [dx - 14, -49], o.carry ? [0.28 + sw * 0.08, 1.28] : G.armNear, sleeves);
      } else {
        for (const l of G.legs) legFB(c, l, { ...leg, foot: { kind: shoes, tone: shoes === 'sneaker' ? 244 : 10 } });
        coat(c, o, pose, G.shift);
        for (const { s, z } of G.arms) {
          const x = s * (w - 3) + G.shift, carry = o.carry && s === 1;
          const A = { sh: [x, -47 + sw * s * 2], el: [x + s * 5, -24 + z * 4],
            wr: carry ? [x + 2, -33] : [x + s * (4 - z * 4), -7 + z * 6], hs: 1 + z * 0.09 };
          armFB(c, A, sleeves, { cuff: 238, w: 6.8 });
          if (s === 1) handAt = A.wr;
        }
      }
      const x = side ? dx + 5 : G.shift, y = o.headY || -74;
      const a = { head: [x, y], top: [x, y - 18], face: [x + (side ? 13 : 0), y + 6], chest: [side ? dx + 8 : G.shift, -43], hand: handAt };
      if (hot) monster(c, p, a, pose);
      else roomHead(c, o, pose, a.head);
      for (const accessory of o.accessories || []) accessory(c, p, a, pose);
    });
  };
  const pieces = o.relic ? [o.relic] : [];
  return {
    id, name, beast, ai, stats: o.stats, scale: o.scale || 0.28,
    human: render(false), delirium: render(true),
    gore: { frontal: ['cabeza', ...pieces], lateral: ['brazo', 'pierna', ...pieces],
      desgarro: ['cabeza', 'brazo', 'brazo', ...pieces], cut: o.cut, pool: o.pool },
  };
}

// ════════════════════════════ Accesorios ════════════════════════════
// Todos en gris; el delirio (p.hot) cambia el objeto por su doble apocalíptico: el rasgo que se deforma es el
// que devuelve a la persona en la revelación.

// Móvil en la mano, a la altura de la cara. Delirio: tabla de piedra con llamas.
export const phone = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L } = burin(c), [x, y] = v === 'side' ? [A.face[0] + 10, A.face[1] + 16] : [A.chest[0] + 12, A.chest[1] - 12];
  at(c, x, y, 1, v === 'side' ? -0.35 : 0.08, () => {
    if (p.hot) { P('M-10 -13Q-10 -21 0 -21Q10 -21 10 -13L10 14L-10 14Z', 214, 1.6); L('M-6 -11h12M-6 -6h12M-6 -1h12M-6 4h12M-6 9h8', 0.9, 50); flame(c, 0, -21, 0.75); }
    else { P('M-7 -12L7 -12L7 12L-7 12Z', 15, 1.4); P('M-5 -9L5 -9L5 7L-5 7Z', 252, 0); L('M-3 -6h6M-3 -3h4M-3 0h6', 0.8, 110); }
  });
};
// Micrófono de mano con la bola de espuma. Delirio: la bola es un ojo.
export const mic = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L, E } = burin(c), [x, y] = A.hand;
  at(c, x, y, 1, v === 'side' ? -0.9 : -0.25, () => {
    L('M0 0L0 -22', 4.6, 10); L('M0 0L0 -22', 2, 200);
    if (p.hot) eyeAt(c, 0, -30, 0.62, pi / 2);
    else { E(0, -30, 10, 10, 30); E(-3, -33, 4, 4, 140); P('M-5 -16h10v5h-10Z', 250, 1); }
  });
};
// Montón de carpetas bajo el brazo. Delirio: rollos sellados.
export const folders = () => (c, p, A, pose) => {
  const { P, L, E } = burin(c), v = V(pose), [x, y] = v === 'side' ? [A.chest[0] - 4, A.chest[1] + 6] : [A.hand[0] - Math.sign(A.hand[0]) * 6, A.hand[1] - 8];
  at(c, x, y, 1, v === 'side' ? 0.15 : 0, () => {
    if (p.hot) for (let i = 0; i < 3; i++) { P(`M-14 ${-12 + i * 9}h28v8h-28Z`, 240 - i * 20, 1.2); E(-14, -8 + i * 9, 3, 4, 200); E(9, -8 + i * 9, 3.6, 3.6, 10); }
    else for (let i = 0; i < 3; i++) { P(`M-15 ${-13 + i * 8}h30v8h-30Z`, [250, 120, 200][i], 1.2); L(`M-12 ${-9 + i * 8}h10`, 0.8, i === 1 ? 240 : 20); }
  });
};
// Portátil abierto en las manos. Delirio: libro abierto con un ojo.
export const laptop = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L } = burin(c), [x, y] = v === 'side' ? [A.hand[0] - 10, A.hand[1] - 22] : [A.chest[0], A.chest[1] + 18];
  at(c, x, y, 1, 0, () => {
    if (p.hot) { P('M-22 -2Q-11 -10 0 -4Q11 -10 22 -2L22 12Q11 6 0 12Q-11 6 -22 12Z', 246, 1.4); L('M0 -4V12', 1, 40); eyeAt(c, -10, 3, 0.38); eyeAt(c, 10, 3, 0.38); }
    else { P('M-20 -18L20 -18L20 4L-20 4Z', 30, 1.4); P('M-17 -15L17 -15L17 1L-17 1Z', 200, 0); P('M-22 4L22 4L25 10L-25 10Z', 120, 1.2); L('M-12 -10h16M-12 -6h10', 0.8, 60); }
  });
};
// Diadema con micrófono de teleoperador. Delirio: corona de espinas.
export const headset = () => (c, p, A, pose) => {
  const { L, E } = burin(c), v = V(pose), [x, y] = A.head;
  if (p.hot) { for (let i = -3; i <= 3; i++) L(`M${x + i * 5} ${y - 16 + Math.abs(i)}l${i * 1.5} -8`, 1.4, 10); L(`M${x - 17} ${y - 12}Q${x} ${y - 22} ${x + 17} ${y - 12}`, 2.2, 20); return; }
  L(`M${x - 16} ${y - 2}Q${x} ${y - 30} ${x + 16} ${y - 2}`, 2.6, 15);
  if (v !== 'back') { E(x + (v === 'side' ? -2 : 16), y, 4, 5, 20); L(`M${x + (v === 'side' ? 0 : 16)} ${y + 3}Q${x + 14} ${y + 16} ${x + (v === 'side' ? 16 : 6)} ${y + 14}`, 1.6, 15); }
};
// Corbata (de frente). Delirio: lengua bífida de serpiente.
export const tie = (tone = 30) => (c, p, A, pose) => {
  if (V(pose) !== 'front') return;
  const { P } = burin(c), [x, y] = A.chest;
  if (p.hot) { P(`M${x - 2} ${y - 16}L${x + 2} ${y - 16}L${x + 3} ${y + 14}L${x + 7} ${y + 24}L${x + 1} ${y + 17}L${x} ${y + 26}L${x - 1} ${y + 17}L${x - 7} ${y + 24}L${x - 3} ${y + 14}Z`, 30, 1.1); return; }
  P(`M${x - 3} ${y - 17}L${x + 3} ${y - 17}L${x + 2} ${y - 13}L${x + 5} ${y + 12}L${x} ${y + 18}L${x - 5} ${y + 12}L${x - 2} ${y - 13}Z`, tone, 1.1);
};
// Gafas (oscuras: de escolta). Delirio: más ojos.
export const glasses = (dark = false) => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L, E } = burin(c), [x, y] = A.head, t = dark ? 8 : 235;
  if (p.hot) { eyeAt(c, x + (v === 'side' ? 10 : -7), y - 3, 0.3); eyeAt(c, x + (v === 'side' ? 3 : 7), y - 10, 0.26); return; }
  if (v === 'side') { P(`M${x + 6} ${y - 6}h10v7h-10Z`, t, 1.4); L(`M${x + 6} ${y - 4}L${x - 8} ${y - 3}`, 1.2, 10); return; }
  for (const s of [-1, 1]) P(`M${x + s * 2} ${y - 6}h${s * 11}v8h${-s * 11}Z`, t, 1.4);
  L(`M${x - 2} ${y - 4}h4`, 1.2, 10);
};
// Pinganillo: cable rizado de la oreja al cuello.
export const earpiece = () => (c, p, A, pose) => {
  const { L } = burin(c), v = V(pose), [x, y] = A.head, ex = x + (v === 'side' ? -4 : 13);
  L(`M${ex} ${y}q3 3 0 5q-3 3 0 5q3 3 0 5q-3 3 0 5`, 1.3, p.hot ? 250 : 20);
};
// Acreditación colgada del cuello (con texto corto).
export const lanyard = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L } = burin(c), [x, y] = A.chest;
  L(`M${x - 8} ${y - 18}L${x} ${y}L${x + 8} ${y - 18}`, 1, 20);
  P(`M${x - 6} ${y}h12v14h-12Z`, p.hot ? 200 : 250, 1.2); L(`M${x - 4} ${y + 5}h8M${x - 4} ${y + 9}h6`, 0.7, 60);
};
// Bandeja de cafés del becario. Delirio: cálices humeantes.
export const cups = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L, E } = burin(c), [x, y] = A.hand;
  at(c, x, y - 4, 1, 0, () => {
    P('M-16 0h32v3h-32Z', 40, 1);
    for (const i of [-11, -3, 5, 13]) {
      if (p.hot) { P(`M${i - 3} 0L${i - 4} -8h8l-1 8Z`, 180, 1); L(`M${i} -9q2 -4 0 -8`, 0.8, 120); }
      else { P(`M${i - 3.4} 0L${i - 4} -9h8L${i + 3.4} 0Z`, 245, 1); E(i, -9, 4, 1.4, 90); }
    }
  });
};
// Carpeta de pinza con hoja rayada.
export const clipboard = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L } = burin(c), [x, y] = v === 'side' ? [A.hand[0] - 6, A.hand[1] - 10] : [A.chest[0] + 10, A.chest[1] + 6];
  at(c, x, y, 1, v === 'side' ? -0.25 : 0.12, () => {
    P('M-10 -14h20v28h-20Z', 120, 1.2); P('M-8 -11h16v23h-16Z', p.hot ? 210 : 252, 0); P('M-4 -16h8v5h-8Z', 15, 1);
    if (p.hot) eyeAt(c, 0, 1, 0.34); else L('M-6 -6h12M-6 -2h12M-6 2h12M-6 6h8', 0.8, 70);
  });
};
// Bastón hasta el suelo. Delirio: báculo con llama.
export const cane = () => (c, p, A, pose) => {
  const { L } = burin(c), [x, y] = A.hand, gx = x + 6;
  L(`M${x} ${y}L${gx} 78`, 3.6, 10); L(`M${x} ${y}L${gx} 78`, 1.4, 150);
  if (p.hot) flame(c, x, y - 2, 0.7); else L(`M${x - 8} ${y - 4}Q${x - 4} ${y - 10} ${x} ${y}`, 3.4, 10);
};
// Gorra plana de jubilado.
export const flatcap = () => (c, p, A, pose) => {
  const { P } = burin(c), v = V(pose), [x, y] = A.top;
  if (p.hot) { halo(c, x, y - 2, 11, 12); return; }
  if (v === 'side') P(`M${x - 13} ${y + 8}Q${x - 10} ${y - 4} ${x + 6} ${y}L${x + 18} ${y + 7}L${x - 13} ${y + 10}Z`, 70, 1.4);
  else P(`M${x - 16} ${y + 10}Q${x - 14} ${y - 2} ${x} ${y - 2}Q${x + 14} ${y - 2} ${x + 16} ${y + 10}Z`, 70, 1.4);
};
// Cartel sostenido en alto con un rótulo (p. ej. «APLAUSOS»). Delirio: filacteria «PLAUDITE».
export function sign(text, hotText = 'PLAUDITE') {
  return (c, p, A, pose) => {
    const { P, L } = burin(c), [x, y] = A.top, v = V(pose), sx = v === 'side' ? x + 10 : x;
    L(`M${A.hand[0]} ${A.hand[1] + 4}L${sx} ${y - 33}`, 3, 10);
    at(c, sx, y - 40, 1, 0, () => {
      if (p.hot) P('M-34 -8Q-38 0 -34 8L-30 6Q30 12 34 6Q38 0 34 -6L30 -8Q-30 -14 -34 -8Z', 246, 1.4);
      else P('M-32 -11h64v22h-64Z', 252, 1.6);
      c.save(); c.fillStyle = 'rgb(10,10,10)'; c.font = 'bold 12px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(p.hot ? hotText : text, 0, 1); c.restore();
    });
  };
}
// Cámara de televisión al hombro. Delirio: el ojo que todo lo ve.
export const tvcam = () => (c, p, A, pose) => {
  const { P, L, E } = burin(c), v = V(pose), [x, y] = A.head, cx = v === 'side' ? x + 4 : x + 18;
  at(c, cx, y + 4, 1, 0, () => {
    if (p.hot) { eyeAt(c, v === 'side' ? 14 : 0, -2, 0.8); halo(c, v === 'side' ? 14 : 0, -2, 16, 16); return; }
    P('M-18 -10h34v18h-34Z', 40, 1.4); P(v === 'side' ? 'M16 -8h12v14h-12Z' : 'M-8 -8h14v14h-14Z', 90, 1.2);
    E(v === 'side' ? 28 : -1, -1, 5, 6, 10); E(v === 'side' ? 28 : -1, -1, 2.4, 3, 200);
    L('M-14 -12h14', 1.6, 200); P('M-4 -16h8v6h-8Z', 20, 1);
  });
};
// Tarjetas del presentador.
export const cards = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L } = burin(c), [x, y] = A.hand;
  at(c, x, y - 8, 1, v === 'side' ? -0.5 : 0.2, () => {
    P('M-7 -10h14v18h-14Z', p.hot ? 225 : 252, 1.2); P('M-4 -12h14v18h-14Z', p.hot ? 200 : 246, 1.2);
    if (p.hot) flame(c, 3, -12, 0.45); else L('M-1 -8h8M-1 -5h8M-1 -2h6', 0.7, 60);
  });
};
// Grito: líneas que salen de la boca. Delirio: lengua de fuego.
export const shout = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { L } = burin(c), [x, y] = A.face, dir = v === 'side' ? 1 : 0;
  if (p.hot) { flame(c, x + (dir ? 10 : 0), y + 14, 0.6, dir ? pi / 2 : pi); return; }
  for (let i = -1; i <= 1; i++) { const a = (dir ? 0 : pi / 2) + i * 0.45; L(`M${x + Math.cos(a) * 12} ${y + 8 + Math.sin(a) * 12}l${Math.cos(a) * 9} ${Math.sin(a) * 9}`, 1.6, 15); }
};
// Cadena de ujier sobre el pecho.
export const chain = () => (c, p, A, pose) => {
  const { E } = burin(c), v = V(pose), [x, y] = A.chest; if (v === 'back') return;
  const w = v === 'side' ? 8 : 16;
  for (let i = 0; i <= 8; i++) { const a = pi * i / 8; E(x + Math.cos(a) * w, y - 14 + Math.sin(a) * 12, 1.8, 1.8, p.hot ? 250 : 40); }
  E(x, y - 1, 4, 4, p.hot ? 240 : 200);
};
// Folleto (de preferentes) con su rótulo. Delirio: pergamino sellado.
export function brochure(text = '7 %') {
  return (c, p, A, pose) => {
    const v = V(pose); if (v === 'back') return;
    const { P, E } = burin(c), [x, y] = A.hand;
    at(c, x, y - 10, 1, v === 'side' ? -0.4 : 0.15, () => {
      if (p.hot) { P('M-9 -12Q-11 0 -9 12L9 12Q11 0 9 -12Z', 240, 1.3); E(0, 8, 4, 4, 30); return; }
      P('M-10 -13h20v26h-20Z', 252, 1.3); P('M-10 -13h20v8h-20Z', 40, 0);
      c.save(); c.fillStyle = 'rgb(20,20,20)'; c.font = 'bold 9px Arial, sans-serif'; c.textAlign = 'center'; c.fillText(text, 0, 7); c.restore();
    });
  };
}
// Libreta de ahorros. Delirio: libro de los siete sellos.
export const passbook = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, E } = burin(c), [x, y] = A.hand;
  at(c, x, y - 6, 1, 0.2, () => { P('M-8 -10h16v20h-16Z', p.hot ? 70 : 110, 1.3); if (p.hot) for (let i = 0; i < 3; i++) E(-3 + i * 3, 0, 1.6, 1.6, 250); else P('M-5 -6h10v3h-10Z', 240, 0); });
};
// Parche bordado con un rótulo («SEGURIDAD»).
export function patch(text) {
  return (c, p, A, pose) => {
    const v = V(pose), { P } = burin(c), [x, y] = A.chest;
    const w = v === 'side' ? 22 : 34;
    P(`M${x - w / 2} ${y - 6}h${w}v11h${-w}Z`, p.hot ? 60 : 245, 1.1);
    c.save(); c.fillStyle = p.hot ? 'rgb(240,240,240)' : 'rgb(20,20,20)'; c.font = 'bold 7px Arial, sans-serif'; c.textAlign = 'center'; c.fillText(text, x, y + 2.5, w - 2); c.restore();
  };
}
// Insignia en la solapa (genérica: ningún partido).
export const pin = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { E } = burin(c), [x, y] = A.chest;
  if (p.hot) { halo(c, x - 8, y - 14, 4, 8); return; }
  E(x - (v === 'side' ? -2 : 9), y - 14, 3.4, 3.4, 40); E(x - (v === 'side' ? -2 : 9), y - 14, 1.6, 1.6, 230);
};
// Corona de laurel clásica. Delirio: corona de espinas en llamas.
export const laurel = () => (c, p, A, pose) => {
  const { P, L } = burin(c), [x, y] = A.top;
  if (p.hot) {
    L(`M${x - 18} ${y + 6}Q${x} ${y - 6} ${x + 18} ${y + 6}`, 2, 16);
    for (let i = -3; i <= 3; i++) L(`M${x + i * 5} ${y + 2}l${i * 1.8} -10`, 1.3, 12);
    flame(c, x, y - 4, 0.65);
    return;
  }
  L(`M${x - 17} ${y + 8}Q${x} ${y - 4} ${x + 17} ${y + 8}`, 1.6, 28);
  for (let i = -3; i <= 3; i++) {
    const lx = x + i * 5, ly = y + 3 + Math.abs(i) * 1.1;
    P(`M${lx} ${ly}q-3 -6 0 -10q3 4 0 10Z`, 225, 0.9);
  }
};
// Lira clásica en la mano. Delirio: costillar tensado como arpa.
export const lyre = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L } = burin(c), [x, y] = A.hand;
  at(c, x, y - 10, 1, v === 'side' ? -0.35 : 0.1, () => {
    P('M-11 8Q-15 -8 -8 -16L-5 -14Q-10 -6 -7 6H7Q10 -6 5 -14L8 -16Q15 -8 11 8Z', p.hot ? 242 : 210, 1.3);
    L('M-9 -14H9M-4 -14V6M0 -14V6M4 -14V6', 0.9, p.hot ? 12 : 40);
    if (p.hot) eyeAt(c, 0, -4, 0.34);
  });
};
// Abanico de plumas / velo de lujuria. Delirio: ala de arpía con ojo.
export const featherFan = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L } = burin(c), [x, y] = A.hand;
  at(c, x, y - 8, 1, v === 'side' ? -0.5 : 0.25, () => {
    if (p.hot) {
      P('M0 8L-20 -12L-11 -9L-10 -20L-2 -11L4 -22L10 -10L20 -14Z', 42, 1.4);
      eyeAt(c, 0, -6, 0.42);
      return;
    }
    P('M0 8L-19 -11Q0 -23 19 -11Z', 246, 1.3);
    for (let i = -3; i <= 3; i++) L(`M0 8L${i * 5.2} ${-13 + Math.abs(i)}`, 0.9, 55);
  });
};
// Espejo de mano. Delirio: espejo agrietado con ojo vigilante.
export const mirror = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L, E } = burin(c), [x, y] = v === 'side' ? [A.face[0] + 12, A.face[1] + 10] : [A.hand[0], A.hand[1] - 12];
  at(c, x, y, 1, v === 'side' ? -0.25 : 0.15, () => {
    L('M0 8V22', 3.4, 24);
    E(0, -4, 11, 14, 48); E(0, -4, 8.5, 11.5, p.hot ? 220 : 250);
    if (p.hot) { eyeAt(c, 0, -4, 0.42); L('M-6 -12L4 4M-7 2L7 -8', 0.9, 15); }
    else L('M-4 -9L3 -2M-3 -3L4 4', 0.85, 145);
  });
};
// Copa de banquete. Delirio: cáliz calavera humeante.
export const goblet = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L, E } = burin(c), [x, y] = A.hand;
  at(c, x, y - 8, 1, v === 'side' ? -0.2 : 0.1, () => {
    P('M-10 -14H10L6 0H-6ZM-2 0H2V10H-2ZM-8 10H8V13H-8Z', p.hot ? 65 : 220, 1.3);
    if (p.hot) { E(0, -16, 8, 3, 18); flame(c, 0, -18, 0.55); }
    else E(0, -14, 10, 2.8, 110);
  });
};
// Fuente de banquete. Delirio: fauces en bandeja.
export const platter = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, E } = burin(c), [x, y] = A.hand;
  at(c, x, y - 4, 1, 0, () => {
    E(0, 0, 19, 5, 45); E(0, -1, 15, 3, 244);
    if (p.hot) {
      P('M-13 -2Q0 -17 13 -2Z', 16, 1.3);
      for (let i = -2; i <= 2; i++) P(`M${i * 4.5 - 2} -2l2 -5 2 5Z`, 250, 0.6);
    } else {
      P('M-12 -2Q-11 -13 0 -14Q11 -13 12 -2Z', 195, 1.2);
      E(0, -15, 3, 2.2, 40);
    }
  });
};
// Saco de monedas / bloque de avaricia. Delirio: fardo encadenado con calavera.
export const coinSack = () => (c, p, A, pose) => {
  const { P, L, E } = burin(c), v = V(pose), [x, y] = v === 'side' ? [A.chest[0] + 6, A.chest[1] + 8] : [A.hand[0], A.hand[1] - 4];
  at(c, x, y, 1, v === 'side' ? 0.18 : 0, () => {
    P('M-8 -15L8 -15L5 -9Q16 -2 14 14Q0 21 -14 14Q-16 -2 -5 -9Z', p.hot ? 58 : 210, 1.5);
    L('M-7 -9H7', 2, 16);
    if (p.hot) { E(-4, 2, 2.8, 3.2, 245); E(4, 2, 2.8, 3.2, 245); L('M-5 10H5', 1.4, 245); }
    else { E(0, 3, 6.5, 6.5, 248); L('M0 -2V8M-3 1H3M-3 5H3', 1.2, 24); }
  });
};
// Balanza de usurero. Delirio: grilletes con garfios.
export const scale = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L } = burin(c), [x, y] = A.hand;
  at(c, x, y - 14, 1, 0, () => {
    L('M0 -12V14M-15 -8H15', 2, 18);
    for (const s of [-14, 14]) {
      L(`M${s} -8L${s - 5} 4M${s} -8L${s + 5} 4`, 1, 30);
      P(`M${s - 6} 4Q${s} 10 ${s + 6} 4Z`, p.hot ? 24 : 230, 1.1);
    }
    if (p.hot) eyeAt(c, 0, -14, 0.36);
  });
};
// Remo / pértiga de la Estigia. Delirio: tridente / alabarda ósea.
export const oar = () => (c, p, A, pose) => {
  const { P, L } = burin(c), [x, y] = A.hand;
  at(c, x, y, 1, V(pose) === 'side' ? -0.35 : -0.18, () => {
    L('M0 44V-42', 3.4, 14); L('M0 44V-42', 1.2, 175);
    if (p.hot) P('M-11 -30L-9 -48L-3 -38L0 -52L3 -38L9 -48L11 -30Z', 242, 1.4);
    else P('M-6 -20L-8 -44H8L6 -20Z', 175, 1.3);
  });
};
// Antorcha encendida. Delirio: tea infernal gigante.
export const torch = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L } = burin(c), [x, y] = A.hand;
  at(c, x, y - 6, 1, v === 'side' ? -0.45 : -0.15, () => {
    L('M0 10V-14', 4.2, 20);
    P('M-6 -14H6L4 -20H-4Z', 55, 1.2);
    flame(c, 0, -20, p.hot ? 1.15 : 0.72);
  });
};
// Grimorio herético. Delirio: libro ardiendo con sello.
export const grimoire = () => (c, p, A, pose) => {
  const v = V(pose); if (v === 'back') return;
  const { P, L } = burin(c), [x, y] = v === 'side' ? [A.hand[0] - 4, A.hand[1] - 12] : [A.chest[0] + 8, A.chest[1] + 6];
  at(c, x, y, 1, v === 'side' ? -0.25 : 0.1, () => {
    P('M-13 -14H13V14H-13Z', p.hot ? 35 : 85, 1.4);
    P('M-10 -11H10V11H-10Z', p.hot ? 228 : 246, 0.8);
    if (p.hot) { eyeAt(c, 0, 0, 0.36); flame(c, 0, -14, 0.65); }
    else L('M-6 -5H6M0 -8V8M-6 5H6', 1.1, 25);
  });
};
// Lanza de tirano / centauro. Delirio: pica dentada con llama.
export const spear = () => (c, p, A, pose) => {
  const { P, L } = burin(c), [x, y] = A.hand;
  at(c, x, y, 1, V(pose) === 'side' ? -0.42 : -0.2, () => {
    L('M0 42V-38', 3, 14);
    if (p.hot) { P('M-8 -30L0 -56L8 -30L3 -34L0 -22L-3 -34Z', 244, 1.4); flame(c, 0, -52, 0.55); }
    else P('M-6 -32L0 -52L6 -32Z', 225, 1.3);
  });
};
// Rama retorcida de los suicidas. Delirio: zarza espinosa con ojo.
export const branch = () => (c, p, A, pose) => {
  const { L } = burin(c), [x, y] = A.hand;
  at(c, x, y - 6, 1, V(pose) === 'side' ? -0.4 : 0.15, () => {
    L('M0 16Q-5 -2 2 -20Q8 -30 14 -38M-1 -6Q-11 -16 -14 -28M3 -18Q12 -22 18 -20', 3.2, 18);
    if (p.hot) {
      L('M-14 -28l-5 -6m5 6l2 -8M14 -38l6 -4m-6 4l-3 -7', 1.5, 12);
      eyeAt(c, 1, -18, 0.35);
    }
  });
};
// Látigo de Malebolge. Delirio: azote de serpientes.
export const whip = () => (c, p, A, pose) => {
  const { L } = burin(c), [x, y] = A.hand;
  at(c, x, y - 4, 1, V(pose) === 'side' ? -0.2 : 0.1, () => {
    L('M0 6V-10', 3.6, 16);
    L('M0 -10Q18 -24 26 -6Q32 10 16 14Q4 16 12 2', p.hot ? 2.6 : 1.9, 14);
    if (p.hot) L('M26 -6l8 -4M26 -6l6 5M16 14l4 7', 1.3, 12);
  });
};
// Serpiente enroscada de la 7ª fosa. Delirio: víbora bicéfala.
export const serpent = () => (c, p, A, pose) => {
  const { P, L, E } = burin(c), [x, y] = A.hand;
  at(c, x, y - 6, 1, 0, () => {
    L('M-10 18Q10 12 -6 2Q-16 -8 8 -18Q16 -22 10 -28', p.hot ? 4.2 : 3.2, 22);
    L('M-10 18Q10 12 -6 2Q-16 -8 8 -18Q16 -22 10 -28', 1.2, 225);
    P('M5 -28L14 -34L17 -26Z', 240, 1.1);
    E(12, -29, 1.3, 1.3, 10);
    if (p.hot) L('M16 -30l7 -4m-7 4l7 2', 1.2, 12);
  });
};
// Esquirla de hielo de Cocito. Delirio: cristal de escarcha con ojo.
export const iceShard = () => (c, p, A, pose) => {
  const { P, L } = burin(c), [x, y] = A.hand;
  at(c, x, y - 10, 1, V(pose) === 'side' ? -0.38 : 0.12, () => {
    P('M-8 14L-11 -8L0 -32L11 -8L8 14L0 22Z', p.hot ? 248 : 234, 1.4);
    L('M0 -30V20M-9 -6L9 6M9 -6L-9 6', 0.9, 36);
    if (p.hot) eyeAt(c, 0, -4, 0.36);
  });
};

// ════════════════════════════ Piezas propias (despiece) ════════════════════════════
// Una pieza se dibuja en el espacio de las piezas (225 unidades de lado, eje proximal en (0,0)), en gris. Sus
// objetos llevan la misma escala que los accesorios de las figuras. wound() remata un corte de carne.
export function partOf(acc) {
  // reutiliza un accesorio dibujado en su sitio: lo centra con unas anclas ficticias
  const A = { head: [0, 0], top: [0, 10], face: [0, -10], chest: [0, 14], hand: [0, 20] };
  return (g, p) => acc(g, p, A, { view: 'front', sw: 0 });
}

// ════════════════════════════ Fondo: útiles de suelo ════════════════════════════
// Rótulo impreso: versalitas de palo seco o cursiva de Times, en la tinta dada.
export function label(c, text, x, y, o = {}) {
  const { size = 9, color, font = 'sans', align = 'center', spacing = 1.4, rot = 0, bold = true, italic = false, alpha = 1, maxW } = o;
  c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha *= alpha;
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
  c.font = (italic ? 'italic ' : '') + (bold && !italic ? 'bold ' : '') + size + 'px ' + (font === 'serif' ? '"Times New Roman", Times, Tinos, "Liberation Serif", serif' : 'Arial, Helvetica, Arimo, "Liberation Sans", sans-serif');
  if ('letterSpacing' in c) c.letterSpacing = spacing + 'px';
  if (maxW) c.fillText(text, 0, 0, maxW); else c.fillText(text, 0, 0);
  c.restore();
}
// Retícula de losetas o moqueta: líneas finas cada `step`.
export function grid(c, color, x, y, w, h, step, lw = 0.5, alpha = 0.35) {
  c.save(); c.globalAlpha *= alpha; c.strokeStyle = color; c.lineWidth = lw; c.beginPath();
  for (let i = x; i <= x + w + 0.01; i += step) { c.moveTo(i, y); c.lineTo(i, y + h); }
  for (let j = y; j <= y + h + 0.01; j += step) { c.moveTo(x, j); c.lineTo(x + w, j); }
  c.stroke(); c.restore();
}
// Rayado de sombra en un rectángulo (la matriz del suelo de la calle, art/print.js shade).
export const hatchRect = (c, p, x, y, w, h, pitch = 2.2, angle = -0.6, alpha = 0.14) => shade(c, `M${x} ${y}h${w}v${h}h${-w}Z`, p, pitch, angle, alpha);
export function panel(c, p, x, y, w, h, alpha = 0.14) {
  const d = `M${x} ${y}h${w}v${h}h${-w}Z`;
  shape(c, d, p.paper, p.dark, 1.1);
  shade(c, d, p, 2.1, -0.65, alpha);
  stroke(c, `M${x + 3} ${y + h - 3}v${6 - h}h${w - 6}`, p.dark, 0.65);
}
export function seal(c, p, x, y, r, rays = 12) {
  oval(c, x, y, r, r, p.paper);
  for (let i = 0; i < rays; i++) {
    const a = i * tau / rays;
    at(c, x, y, 1, a, () => stroke(c, `M${r - 3} 0H${r + 4 + i % 2 * 3}`, p.ink, 0.65));
  }
  c.beginPath(); c.arc(x, y, r - 2, 0, tau);
  c.strokeStyle = p.dark; c.lineWidth = 0.85; c.stroke();
  shape(c, `M${x - r * 0.58} ${y}q${r * 0.58} ${-r * 0.64} ${r * 1.16} 0q${-r * 0.58} ${r * 0.64} ${-r * 1.16} 0Z`, p.paper, p.ink, 0.9);
  oval(c, x, y, r * 0.24, r * 0.26, p.dark);
  oval(c, x - r * 0.07, y - r * 0.09, r * 0.075, r * 0.075, p.paper);
}
// Cartela azul de la revelación: la escena recupera el objeto corriente de la sala.
export function revealNote(title, text, draw) {
  return (c, p, u, { view }) => {
    const y = view.T + 94;
    c.globalAlpha *= u;
    panel(c, p, 59, y, 272, 62, 0.035);
    if (draw) at(c, 89, y + 31, 1, 0, () => draw(c, p));
    stroke(c, `M115 ${y + 11}v40`, p.ink, 0.6);
    label(c, title, 126, y + 24, { align: 'left', size: 8.5, color: p.dark, maxW: 196 });
    label(c, text, 126, y + 42, { align: 'left', size: 12, font: 'serif', italic: true, spacing: 0, color: p.dark, maxW: 196 });
  };
}
// Grano: motas sueltas de tinta en un área (semilla fija: el mismo fondo en las dos tintas).
export function specks(c, color, x, y, w, h, n, seed = 7, alpha = 0.6) {
  const r = random(seed); c.save(); c.globalAlpha *= alpha;
  for (let i = 0; i < n; i++) oval(c, x + r() * w, y + r() * h, 0.15 + r() * 0.5, 0.15 + r() * 0.3, color, r() * pi);
  c.restore();
}
// Mesa vista desde arriba: tablero de papel con filete, sombra rayada a la derecha, cosas encima.
export function desk(c, p, x, y, w, h, o = {}) {
  shape(c, `M${x} ${y}h${w}v${h}h${-w}Z`, p.paper, p.dark, 1.2);
  shade(c, `M${x + w} ${y + 3}h4v${h}h${-w}v-3h${w - 4}Z`, p, 1.6, -0.7, 0.35);
  if (o.monitor) { box(c, x + w / 2 - 9, y + 3, 18, 4, p.dark); box(c, x + w / 2 - 2, y + 7, 4, 3, p.ink); box(c, x + w / 2 - 8, y + h - 9, 16, 4, p.ink); }
  if (o.papers) for (let i = 0; i < 3; i++) { const r = random(i + Math.round(x + y)); at(c, x + 6 + r() * (w - 14), y + 6 + r() * (h - 14), 1, r() - 0.5, () => { box(c, -4, -5, 8, 10, p.paper); stroke(c, 'M-4 -5h8v10h-8Z', p.ink, 0.5); }); }
}
// Silla de oficina desde arriba.
export function chair(c, p, x, y, r = 7, a = 0) {
  at(c, x, y, 1, a, () => { oval(c, 0, 0, r, r, p.dark); oval(c, 0, -1, r - 2, r - 2.4, p.paper); shape(c, `M${-r + 1} ${r - 2}Q0 ${r + 4} ${r - 1} ${r - 2}L${r - 2} ${r}Q0 ${r + 6} ${-r + 2} ${r}Z`, p.ink); });
}
// Planta en maceta desde arriba.
export function plant(c, p, x, y, r = 12, seed = 3) {
  const q = random(seed); oval(c, x, y, r * 0.55, r * 0.55, p.dark); oval(c, x, y, r * 0.42, r * 0.42, p.ink);
  for (let i = 0; i < 9; i++) { const a = tau * i / 9 + q(); at(c, x, y, 1, a, () => shape(c, `M0 0Q${r * 0.4} -3 ${r} 0Q${r * 0.4} 3 0 0Z`, i % 2 ? p.ink : p.dark)); }
}
// Puerta en un muro (hueco con hojas abiertas), vista desde arriba. side: 'N','S','W','E' = muro donde está.
export function door(c, p, x, y, w, side) {
  const horiz = side === 'N' || side === 'S';
  if (horiz) { box(c, x - w / 2, y - 3, w, 6, p.paper); stroke(c, `M${x - w / 2} ${y}a${w / 2} ${w / 2} 0 0 ${side === 'N' ? 1 : 0} ${w / 2} ${side === 'N' ? w / 2 : -w / 2}`, p.ink, 0.6); }
  else { box(c, x - 3, y - w / 2, 6, w, p.paper); stroke(c, `M${x} ${y - w / 2}a${w / 2} ${w / 2} 0 0 ${side === 'W' ? 1 : 0} ${side === 'W' ? w / 2 : -w / 2} ${w / 2}`, p.ink, 0.6); }
}
// ── Grabado Doré para los 9 Círculos: grietas, columnas, llamas, ondas y arcos ──
export function cracks(c, color, lines, lw = 0.85, alpha = 0.72) {
  c.save(); c.globalAlpha *= alpha;
  for (const d of lines) stroke(c, d, color, lw);
  c.restore();
}
export function pillar(c, p, x, y, r = 13, broken = false) {
  oval(c, x + 3, y + 4, r + 1, r + 1, p.ink);
  oval(c, x, y, r, r, p.paper);
  c.beginPath(); c.arc(x, y, r, 0, tau); c.strokeStyle = p.dark; c.lineWidth = 1.25; c.stroke();
  c.beginPath(); c.arc(x, y, r * 0.74, 0, tau); c.strokeStyle = p.ink; c.lineWidth = 0.7; c.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    at(c, x, y, 1, a, () => stroke(c, `M${r * 0.76} 0H${r}`, p.ink, 0.65));
  }
  if (broken) {
    stroke(c, `M${x - r * 0.55} ${y - r * 0.35}l${r * 0.5} ${r * 0.45}l${r * 0.48} ${-r * 0.25}M${x - 2} ${y + 1}l${-r * 0.25} ${r * 0.5}`, p.dark, 0.95);
  }
  if (p.hot) seal(c, p, x, y, r * 0.48, 8);
}
export function flameGlyph(c, p, x, y, s = 1, rot = 0) {
  at(c, x, y, s, rot, () => {
    shape(c, 'M-7 0Q-12 -10 -4 -18Q-5 -10 -1 -7Q-2 -18 4 -25Q5 -14 9 -9Q12 -3 7 0Z', p.paper, p.dark, 1.15);
    shape(c, 'M-3 0Q-4 -7 0 -11Q2 -6 4 -3Q5 0 2 0Z', p.ink);
  });
}
export function ripple(c, color, x, y, rx, ry, n = 3, lw = 0.65, alpha = 0.55) {
  c.save(); c.globalAlpha *= alpha; c.strokeStyle = color; c.lineWidth = lw;
  for (let i = 1; i <= n; i++) {
    c.beginPath(); c.ellipse(x, y, rx * i / n, ry * i / n, 0, 0, tau); c.stroke();
  }
  c.restore();
}
export function radialCrack(c, color, cx, cy, r0, r1, rays = 12, seed = 13, lw = 0.85) {
  const rnd = random(seed);
  for (let i = 0; i < rays; i++) {
    const a = (i + (rnd() - 0.5) * 0.35) * tau / rays;
    const mid = (r0 + r1) * 0.5, j = (rnd() - 0.5) * 0.16;
    const x0 = cx + Math.cos(a) * r0, y0 = cy + Math.sin(a) * r0;
    const xm = cx + Math.cos(a + j) * mid, ym = cy + Math.sin(a + j) * mid;
    const x1 = cx + Math.cos(a - j * 0.6) * r1, y1 = cy + Math.sin(a - j * 0.6) * r1;
    stroke(c, `M${x0.toFixed(1)} ${y0.toFixed(1)}L${xm.toFixed(1)} ${ym.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`, color, lw);
  }
}
// ── Puertas del descenso ──
// Todas las salas salen sólo por arriba ('N', x 195) o por la derecha ('E', y 420) y se entra por el borde
// opuesto ('S' abajo o 'W' a la izquierda). El umbral de salida queda siempre libre de atrezo sólido
// (rooms.js check: franja de 140 px desde el borde, ±70 px en el eje de la puerta).
const GATE = { N: 195, S: 195, E: 420, W: 420 };
// Puerta de salida en el mismo borde: dintel con letrero, vano abierto y gradas que suben hacia él.
export function exitGate(c, p, side, text, hotText = text) {
  const t = p.hot ? hotText : text;
  if (side === 'E') {
    const y = GATE.E;
    box(c, 316, y - 76, 74, 152, p.paper); // umbral limpio: nada del suelo tapa la puerta
    for (let i = 0; i < 4; i++) {
      const h = 96 - i * 8, x = 322 + i * 9;
      stroke(c, `M${x} ${y - h / 2}V${y + h / 2}`, p.dark, 0.85);
    }
    panel(c, p, 356, y - 74, 28, 148, 0.08);
    door(c, p, 372, y, 96, 'E');
    label(c, t, 366, y, { size: 8, color: p.dark, spacing: 1.3, rot: pi / 2, maxW: 140 });
    return;
  }
  const x = GATE.N;
  box(c, 104, 64, 182, 84, p.paper);
  panel(c, p, 108, 70, 174, 30, 0.08);
  label(c, t, x, 89, { size: 8.5, color: p.dark, spacing: 1.4, maxW: 166 });
  door(c, p, x, 104, 96, 'N');
  for (let i = 0; i < 4; i++) {
    const w = 96 - i * 8, y = 140 - i * 9;
    stroke(c, `M${x - w / 2} ${y}H${x + w / 2}`, p.dark, 0.85);
  }
}
// Arco de llegada en el borde opuesto a la salida de la sala anterior.
export function entryArch(c, p, side, text, hotText = text) {
  const t = p.hot ? hotText : text;
  if (side === 'W') {
    const y = GATE.W;
    box(c, 0, y - 76, 80, 152, p.paper);
    for (let i = 0; i < 4; i++) {
      const h = 96 - i * 8, x = 58 - i * 11;
      stroke(c, `M${x} ${y - h / 2}V${y + h / 2}`, p.dark, 0.85);
    }
    door(c, p, 22, y, 92, 'W');
    label(c, t, 68, y, { size: 8.5, color: p.dark, spacing: 1.5, rot: -pi / 2, maxW: 150 });
    return;
  }
  const x = GATE.S, y = 788;
  box(c, 140, 770, 110, 74, p.paper);
  for (let i = 0; i < 4; i++) {
    const w = 96 - i * 8, sy = y + i * 11;
    stroke(c, `M${x - w / 2} ${sy}H${x + w / 2}`, p.dark, 0.85);
  }
  door(c, p, x, 818, 92, 'S');
  label(c, t, x, 780, { size: 8.5, color: p.dark, spacing: 1.5, maxW: 220 });
}
// Cartela de título arriba, sin puerta (salas que salen por la derecha).
export function titleBand(c, p, title, hotTitle = title) {
  panel(c, p, 108, 86, 174, 30, 0.08);
  label(c, p.hot ? hotTitle : title, 195, 105, { size: 8.5, color: p.dark, spacing: 1.4, maxW: 166 });
}
