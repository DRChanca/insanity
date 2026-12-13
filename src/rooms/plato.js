import {
  at, box, cards, chair, door, grid, hatchRect, headset, label, mic, oval, panel, partOf, revealNote,
  role, seal, shade, shape, shout, sign, specks, stroke, tvcam, pi,
} from './kit.js';

function curtain(c, p, x, direction) {
  at(c, x, 0, direction, 0, () => {
    const d = p.hot
      ? 'M0 460Q44 486 63 607L51 600L53 649L43 638L37 701L27 681L18 763L0 797Z'
      : 'M0 456Q53 482 46 587Q35 653 55 746L42 763Q26 751 13 769L0 771Z';
    shape(c, d, p.paper, p.dark, 1.2);
    shade(c, d, p, 2.4, -0.5, 0.18);
    c.save(); c.clip(new Path2D(d));
    for (let i = 1; i < 9; i++) {
      const dx = i * 5;
      stroke(c, `M${dx} 467Q${dx + 15} 540 ${dx - 2} 613Q${dx - 11} 697 ${dx + 12} 784`, p.dark, i % 2 ? 0.72 : 1.3);
    }
    c.restore();
  }, 1);
}

function spotlight(c, p, x, y, angle) {
  at(c, x, y, 1, angle, () => {
    shade(c, 'M-8 9L-50 214Q0 234 50 214L8 9Z', p, 4.2, 0.37, 0.045);
    shape(c, 'M-11 -7H11L9 8H-9ZM-9 8L-14 14H14L9 8Z', p.paper, p.dark, 1.25);
    stroke(c, 'M-13 9V-8h26V9M-7 -3h14m-13 3h12m-12 3h12', p.ink, 0.8);
    oval(c, 0, 9.5, 8, 2.6, p.ink);
    if (p.hot) seal(c, p, 0, 10, 7, 8);
  });
}

function cameraPedestal(c, p, x, y, a) {
  at(c, x, y, 1, a, () => {
    shape(c, 'M-2 -5L-18 17L-14 20L1 8L15 20L19 17L4 -5Z', p.ink, p.dark, 0.95);
    stroke(c, 'M-15 17l13 -13m5 1l14 12', p.paper, 0.65);
    oval(c, -16, 19, 3.7, 2.7, p.dark);
    oval(c, 16, 19, 3.7, 2.7, p.dark);
    shape(c, 'M-16 -9H15V8H-16ZM-9 -16H9L7 -9H-7Z', p.paper, p.dark, 1.15);
    box(c, 10, -5, 8, 10, p.ink);
    stroke(c, 'M-13 -6v10M-10 -5h11m-11 3h10m-10 3h5', p.ink, 0.68);
    if (p.hot) seal(c, p, 2, -11, 12, 14);
    else {
      oval(c, 18, 0, 4.9, 6, p.dark);
      oval(c, 18, 0, 3.1, 3.7, p.paper);
      oval(c, 18, 0, 1.9, 2.5, p.ink);
      oval(c, -8, -16, 2, 1.4, p.ink);
    }
  });
}

function stage(c, p) {
  const edge = 'M65 633Q195 685 325 633L308 753Q195 801 82 753Z';
  shape(c, edge, p.paper, p.ink, 1);
  shade(c, edge, p, 2.3, 0.67, 0.13);
  stroke(c, 'M65 640Q195 695 325 640M72 680Q195 722 318 680M79 730Q195 773 311 730M82 755Q195 804 308 755', p.dark, 0.8);
  shape(c, 'M110 657Q195 694 280 657L269 697Q195 732 121 697Z', p.paper, p.dark, 1.35);
  for (let x = 132; x <= 258; x += 18) {
    const y = 677 + 10 * (1 - ((x - 195) / 75) ** 2);
    stroke(c, `M${x} ${y}v14`, p.ink, 0.65);
    oval(c, x, y, 3, 1.5, p.ink);
  }
  for (const x of [133, 195, 257]) chair(c, p, x, 730 - Math.abs(x - 195) * 0.18, 10, pi);
  if (p.hot) {
    for (const x of [128, 195, 262]) seal(c, p, x, 661, x === 195 ? 13 : 7, 10);
  } else {
    stroke(c, 'M129 665l9 -12m51 24l6 -10m56 -4l8 -13', p.ink, 1.5);
    for (const x of [150, 193, 239]) {
      shape(c, `M${x - 4} 693h8v8h-8Z`, p.paper, p.ink, 0.65);
      oval(c, x, 693, 4, 1.7, p.ink);
    }
  }
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  grid(c, p.ink, 0, 174, 390, 605, 43, 0.55, 0.18);
  shade(c, 'M0 0H390V119H233V150H157V119H0ZM0 779H390V844H0Z', p, 2.25, -0.74, 0.15);
  for (const x of [0, 340]) {
    hatchRect(c, p, x, 125, 50, 640, 2.3, -0.65, 0.09);
    stroke(c, `M${x + 7} 132v635m33 -633v633`, p.ink, 0.7);
  }
  door(c, p, 195, 102, 90, 'N');
  stroke(c, 'M0 119H149M241 119H390M0 125H148M242 125H390', p.ink, 0.85);
  for (const [x, mirror] of [[85, 1], [305, -1]]) at(c, x, 0, mirror, 0, () => {
    for (let j = 0; j < 5; j++) {
      const y = 187 + j * 38;
      stroke(c, `M-12 ${y + 14}h79l6 8h-86Z`, p.ink, 0.68);
      for (let i = 0; i < 4; i++) chair(c, p, i * 18 + j % 2 * 4, y, 6.7, pi);
    }
  }, 1);
  panel(c, p, 154, 394, 82, 27, 0.23);
  label(c, p.hot ? 'EN EL ABISMO' : 'EN DIRECTO', 195, 412, { size: 9.5, color: p.dark });
  for (const x of [164, 226]) oval(c, x, 407, 1.9, 1.9, p.ink);
  stroke(c, 'M29 475H167M223 475H361M29 469H147M243 469H361M29 469l31 -9 31 9 31 -9 25 9M243 469l25 -9 31 9 31 -9 31 9', p.dark, 0.75);
  for (const [x, a] of [[60, -0.26], [141, -0.11], [249, 0.11], [330, 0.26]]) spotlight(c, p, x, 481, a);
  curtain(c, p, 0, 1);
  curtain(c, p, 390, -1);
  c.save();
  c.setLineDash([6, 3]);
  stroke(c, 'M62 567C117 572 117 619 96 650L95 727M328 570C268 565 287 617 294 654L300 731M184 555h22m-11 -11v22', p.ink, 0.75);
  c.restore();
  label(c, p.hot ? 'EL JUICIO EN DIRECTO' : 'LA SOBREMESA INFINITA', 195, 807, { size: 13, spacing: 1.3, color: p.dark });
  specks(c, p.ink, 19, 131, 352, 650, 540, 81, 0.18);
}

const microphone = mic(), tv = tvcam(), prompt = sign('APLAUSOS');
const applause = (c, p, a, pose) => {
  const x = pose.view === 'side' ? a.head[0] + 21 : a.head[0] + 18, y = a.head[1] + 13;
  prompt(c, p, { ...a, top: [x, y] }, pose);
};

export default {
  id: 'plato', name: 'Plató de televisión', short: 'PLATÓ',
  card: { kicker: 'La Sobremesa Infinita', line: 'Tertulia en directo · público en sala' },
  floor,
  props: [
    { id: 'camara-izquierda', circle: [71, 565, 6], draw: (c, p) => cameraPedestal(c, p, 71, 565, 0.91) },
    { id: 'camara-derecha', circle: [319, 565, 6], draw: (c, p) => cameraPedestal(c, p, 319, 565, 2.2) },
    { id: 'mesa-tertulia', solid: false, draw: stage },
  ],
  civilians: [
    role('presentador', 'Presentador', 'El Heraldo de la Señal', 'D', {
      tone: 63, width: 26, style: 'suit', hair: 15, lean: 4, carry: true, effigy: 'halo', accessories: [cards(), microphone], relic: 'plato-microfono', scale: 0.29,
    }),
    role('tertuliano', 'Tertuliano a gritos', 'La Garganta del Juicio', 'B', {
      tone: 128, width: 27, hair: 142, lean: 10, angry: true, stride: 1.26, effigy: 'mouth', accessories: [shout()], cut: 'trans',
    }),
    role('camara', 'Operadora de cámara', 'El Ojo de la Señal', 'C', {
      tone: 68, width: 28, hem: 13, style: 'vest', shoes: 'boot', hair: 14, stride: 0.68,
      effigy: 'lens', accessories: [headset(), tv], relic: 'plato-camara', scale: 0.295, pool: 'big',
    }),
    role('publico', 'Público con cartel', 'El Coro del Aplauso', 'A', {
      tone: 219, width: 22, style: 'vest', shoes: 'sneaker', hair: 75, carry: true, effigy: 'hood', accessories: [applause], relic: 'plato-cartel', scale: 0.274,
    }),
  ],
  parts: {
    'plato-microfono': { at: [13, -12], draw: partOf(microphone) },
    'plato-camara': { at: [9, -21], draw: partOf(tv) },
    'plato-cartel': { at: [4, -23], draw: partOf(prompt) },
  },
  mix: [[0, { presentador: 14, tertuliano: 31, camara: 11, publico: 44 }],
    [20, { presentador: 22, tertuliano: 37, camara: 21, publico: 20 }]],
  spawns: [[64, 356, 92, 0], [235, 356, 92, 0], [29, 450, 0, 85], [361, 450, 0, 85], [135, 776, 120, 0]],
  population: { n: 9, at: [[91, 254, 'publico'], [293, 284, 'publico'], [138, 342], [259, 365], [139, 472, 'camara'],
    [257, 480], [103, 604], [278, 622], [161, 633, 'tertuliano'], [227, 651, 'presentador'], [194, 737]] },
  edges: 'WES',
  forms: [[0, { marcha: 1, estampida: 3 }], [23, { marcha: 1, estampida: 3, corro: 2 }]],
  police: { mouths: { N: [195, 94, pi], S: [195, 818, 0], W: [18, 426, pi / 2], E: [372, 426, -pi / 2] }, tape: { x: 41, y0: 360, y1: 490 } },
  exits: [{ side: 'N', to: 'calle', at: 195 }],
  reveal: revealNote('AVISO DE REGIDURÍA', 'Aplaudan aunque no haya señal.', (c, p) => {
    panel(c, p, -18, -8, 36, 16, 0.14);
    label(c, 'APLAUSOS', 0, 2.5, { size: 5.2, spacing: 0.1, color: p.dark });
    stroke(c, 'M0 8v9M-12 -12l-4 -5M0 -12v-7M12 -12l4 -5', p.ink, 0.85);
  }),
};
