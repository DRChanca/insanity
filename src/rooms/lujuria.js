// Círculo II · Lujuria — Inspirado en el plató de vanidad: borrasca infernal, focos teatrales,
// cortinajes desgarrados, espejos, seductores, vanidosos y plumas en delirio rojo.
import {
  at, box, cards, chair, entryArch, exitGate, featherFan, grid, hatchRect, headset, label, laurel, mic,
  mirror, oval, panel, partOf, revealNote, role, seal, shade, shape, shout, sign,
  specks, stroke, tvcam, pi,
} from './kit.js';

function curtain(c, p, x, dir) {
  at(c, x, 0, dir, 0, () => {
    const d = p.hot
      ? 'M0 140Q52 210 38 320L56 365L34 440L58 525L30 620L48 708L0 760Z'
      : 'M0 140Q46 218 32 332Q46 446 26 562Q44 662 24 752L0 758Z';
    shape(c, d, p.paper, p.dark, 1.15);
    shade(c, d, p, 2.3, -0.5, 0.16);
    c.save(); c.clip(new Path2D(d));
    for (let i = 1; i < 7; i++) {
      const dx = i * 6;
      stroke(c, `M${dx} 148Q${dx + 14} 310 ${dx - 4} 465Q${dx + 12} 620 ${dx} 755`, p.dark, i % 2 ? 0.7 : 1.15);
    }
    c.restore();
  }, 1);
}

function spotlight(c, p, x, y, angle) {
  at(c, x, y, 1, angle, () => {
    shade(c, 'M-7 8L-46 198Q0 218 46 198L7 8Z', p, 4.1, 0.35, 0.048);
    shape(c, 'M-10 -6H10L8 7H-8ZM-8 7L-13 13H13L8 7Z', p.paper, p.dark, 1.2);
    oval(c, 0, 8, 7, 2.4, p.ink);
    if (p.hot) seal(c, p, 0, 9, 6.5, 8);
  });
}

function mirrorPedestal(c, p, x, y, flip) {
  at(c, x, y, flip, 0, () => {
    oval(c, 2, 3, 12, 12, p.ink);
    oval(c, 0, 0, 11, 11, p.paper);
    c.beginPath(); c.arc(0, 0, 11, 0, 2 * pi); c.strokeStyle = p.dark; c.lineWidth = 1.25; c.stroke();
    if (p.hot) seal(c, p, 0, 0, 8, 10);
    else {
      oval(c, 0, 0, 7.5, 7.5, p.paper);
      stroke(c, 'M-5 -5L5 5M-2 -6L6 2', p.ink, 0.75);
    }
  }, 1);
}

function stage(c, p) {
  const edge = 'M68 606Q195 654 322 606L306 714Q195 758 84 714Z';
  shape(c, edge, p.paper, p.ink, 1);
  shade(c, edge, p, 2.4, 0.66, 0.13);
  stroke(c, 'M74 646Q195 686 316 646M80 688Q195 728 310 688', p.dark, 0.75);
  shape(c, 'M116 626Q195 660 274 626L264 662Q195 692 126 662Z', p.paper, p.dark, 1.3);
  for (const x of [138, 195, 252]) chair(c, p, x, 692 - Math.abs(x - 195) * 0.16, 9, pi);
  if (p.hot) {
    for (const x of [136, 195, 254]) seal(c, p, x, 642, x === 195 ? 11 : 6.5, 10);
  } else {
    stroke(c, 'M140 644q14 -9 28 0m54 0q14 -9 28 0', p.ink, 0.9);
    oval(c, 195, 646, 10, 5, p.ink);
    oval(c, 195, 646, 6.5, 3, p.paper);
  }
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  grid(c, p.ink, 0, 128, 390, 624, 42, 0.52, 0.18);
  shade(c, 'M0 0H390V116H0ZM0 756H390V844H0Z', p, 2.3, -0.74, 0.14);
  exitGate(c, p, 'N', 'DESCENSVS · III GVLA', 'AD PLVVIAM GELIDAM');
  // Ráfagas de la borrasca (bufera) cruzando el salón en diagonal
  c.save();
  c.globalAlpha *= p.hot ? 0.56 : 0.34;
  for (let i = 0; i < 11; i++) {
    const y = 165 + i * 54;
    stroke(c, `M24 ${y}Q125 ${y - 26} 195 ${y + 6}Q268 ${y + 34} 366 ${y - 12}`, p.ink, i % 2 ? 0.65 : 1.05);
  }
  c.restore();
  // Gradas de admiradores arriba y barra de focos
  for (const [x, m] of [[86, 1], [304, -1]]) at(c, x, 0, m, 0, () => {
    for (let j = 0; j < 3; j++) {
      const y = 178 + j * 36;
      stroke(c, `M-12 ${y + 12}h74l5 7h-80Z`, p.ink, 0.65);
      for (let i = 0; i < 4; i++) chair(c, p, i * 17, y, 6.2, pi);
    }
  }, 1);
  // Plumas y velos arrastrados por el viento
  for (const [x, y, a] of [[126, 336, -0.4], [262, 344, 0.5], [154, 514, 0.3], [244, 502, -0.6], [195, 456, 0.15]]) {
    at(c, x, y, 1, a, () => {
      shape(c, 'M-14 0Q0 -7 14 0Q0 7 -14 0Z', p.paper, p.dark, 0.75);
      stroke(c, 'M-15 0H15M-6 -3l4 3m2 -4l4 4m-8 4l4 -3', p.ink, 0.55);
    });
  }
  panel(c, p, 144, 304, 102, 26, 0.22);
  label(c, p.hot ? 'PROCELLA AETERNA' : 'SPECTACVLVM', 195, 321, { size: 8.5, color: p.dark });
  stroke(c, 'M36 356H354M36 350l28 -7 28 7 28 -7 28 7 28 -7 28 7 28 -7 28 7 28 -7 28 7 28 -7 10 7', p.dark, 0.72);
  for (const [x, a] of [[68, -0.24], [148, -0.1], [242, 0.1], [322, 0.24]]) spotlight(c, p, x, 362, a);
  curtain(c, p, 0, 1);
  curtain(c, p, 390, -1);
  entryArch(c, p, 'W', 'CIRCVLVS II · LVXVRIA', 'PROCELLA INFERNALIS');
  specks(c, p.ink, 20, 128, 350, 628, 520, 202, 0.17);
}

const fan = featherFan(), glass = mirror(), microphone = mic(), tv = tvcam();
const desireSign = sign('CVPIDO', 'TVRBO');
const banner = (c, p, a, pose) => {
  const x = pose.view === 'side' ? a.head[0] + 20 : a.head[0] + 17, y = a.head[1] + 13;
  desireSign(c, p, { ...a, top: [x, y] }, pose);
};

export default {
  id: 'lujuria',
  name: 'Luxuria',
  short: 'LVXVRIA',
  toward: 'AD LVXVRIAM',
  circle: 2,
  roman: 'II',
  quota: 24,
  phenomenon: 'lujuria',
  bossRoom: false,
  card: { kicker: 'CIRCVLVS II · LVXVRIA', line: '«Procella infernalis numquam requiescit.»' },
  floor,
  props: [
    { id: 'foco-oeste', circle: [96, 420, 11], draw: (c, p) => mirrorPedestal(c, p, 96, 420, 1) },
    { id: 'foco-este', circle: [294, 420, 11], draw: (c, p) => mirrorPedestal(c, p, 294, 420, -1) },
    { id: 'escenario-lujuria', solid: false, draw: stage },
  ],
  civilians: [
    role('seductor', 'Seductor aulicus', 'Praeco Veli', 'D', {
      tone: 68, width: 25, style: 'suit', hair: 16, lean: 4, carry: true, effigy: 'crown',
      accessories: [fan, cards()], relic: 'lujuria-abanico', scale: 0.288,
    }),
    role('vanidosa', 'Vana speculi', 'Sponsa Procellae', 'B', {
      tone: 214, width: 21, hem: 19, bun: true, hair: 42, carry: true, stride: 1.24, effigy: 'lens',
      accessories: [glass, laurel()], relic: 'lujuria-espejo', cut: 'trans',
    }),
    role('tertuliano', 'Adulator clamosus', 'Fauces Cupidinis', 'B', {
      tone: 126, width: 26, hair: 138, lean: 9, angry: true, stride: 1.26, effigy: 'mouth',
      accessories: [microphone, shout()], relic: 'lujuria-microfono',
    }),
    role('camara', 'Spectator camerae', 'Oculus Cubiculi', 'C', {
      tone: 64, width: 28, hem: 13, style: 'vest', shoes: 'boot', hair: 15, stride: 0.68, effigy: 'lens',
      accessories: [headset(), tv], relic: 'lujuria-camara', scale: 0.295, pool: 'big',
    }),
    role('cortesano', 'Aulicus plausus', 'Chorus Plumarum', 'A', {
      tone: 198, width: 22, style: 'vest', shoes: 'sneaker', hair: 82, carry: true, effigy: 'hood',
      accessories: [banner], scale: 0.275,
    }),
  ],
  parts: {
    'lujuria-abanico': { at: [12, -10], draw: partOf(fan) },
    'lujuria-espejo': { at: [10, -14], draw: partOf(glass) },
    'lujuria-microfono': { at: [13, -12], draw: partOf(microphone) },
    'lujuria-camara': { at: [9, -21], draw: partOf(tv) },
  },
  mix: [
    [0, { seductor: 18, vanidosa: 28, tertuliano: 22, camara: 10, cortesano: 22 }],
    [20, { seductor: 24, vanidosa: 26, tertuliano: 24, camara: 16, cortesano: 10 }],
  ],
  spawns: [[66, 286, 86, 0], [238, 286, 86, 0], [32, 466, 0, 96], [358, 466, 0, 96], [134, 744, 122, 0]],
  population: {
    n: 9,
    at: [
      [112, 274, 'cortesano'], [278, 274, 'vanidosa'], [152, 356, 'seductor'], [242, 366, 'tertuliano'],
      [148, 456, 'camara'], [248, 468], [116, 558, 'vanidosa'], [274, 562], [195, 608, 'seductor'], [195, 704],
    ],
  },
  edges: 'NSEW',
  forms: [[0, { marcha: 1, estampida: 3 }], [22, { marcha: 1, estampida: 3, corro: 2 }]],
  police: { mouths: { N: [195, 92, pi], S: [195, 816, 0], W: [18, 430, pi / 2], E: [372, 430, -pi / 2] }, tape: { x: 42, y0: 364, y1: 492 } },
  exits: [{ side: 'N', to: 'gula', at: 195 }],
  reveal: revealNote('CIRCVLVS II · PROCELLA', 'Plaudite, etsi ventus vos rapit.', (c, p) => {
    oval(c, 0, -2, 11, 14, p.dark);
    oval(c, 0, -2, 8.5, 11.5, p.paper);
    stroke(c, 'M0 12v8M-6 -8L5 5M-5 3L6 -7', p.ink, 1);
  }),
};
