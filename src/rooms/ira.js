// Círculo V · Ira — El pantano de la Estigia ante los muros de hierro de Dite: barca de Flegias,
// piedras de paso, burbujas de los acidiosos e iracundos a dentelladas entre barro y espuma.
import {
  at, box, cane, chain, cracks, entryArch, exitGate, flameGlyph, hatchRect, label, oar, oval,
  panel, partOf, patch, revealNote, ripple, role, seal, shade, shape, shout, specks, stroke, titleBand, torch,
  pi, tau,
} from './kit.js';

function skiff(c, p) {
  const hull = 'M144 372Q166 356 195 356Q224 356 246 372Q224 388 195 388Q166 388 144 372Z';
  shape(c, hull, p.paper, p.dark, 1.35);
  shade(c, hull, p, 2.2, -0.5, 0.17);
  for (const x of [168, 195, 222]) stroke(c, `M${x} 360v24`, p.dark, 1.15);
  stroke(c, 'M158 372h74M148 372l-14 -12M242 372l14 12', p.ink, 0.9);
  if (p.hot) {
    seal(c, p, 195, 372, 8.5, 10);
    flameGlyph(c, p, 152, 368, 0.65);
  }
}

function marshRock(c, p, x, y) {
  const d = `M${x - 16} ${y + 2}L${x - 10} ${y - 14}L${x + 6} ${y - 15}L${x + 16} ${y - 3}L${x + 11} ${y + 13}L${x - 8} ${y + 15}Z`;
  shape(c, d, p.paper, p.dark, 1.3);
  shade(c, d, p, 2, -0.7, 0.24);
  stroke(c, `M${x - 7} ${y - 8}l7 9 7 -5`, p.dark, 0.85);
  ripple(c, p.ink, x, y, 24, 19, 2, 0.6, 0.45);
  if (p.hot) seal(c, p, x, y, 6, 8);
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  // Aguas estancadas de la Estigia con rayado denso en las orillas
  shade(c, 'M0 0H390V118H0ZM0 118H96Q118 300 84 480Q114 630 88 746H0ZM390 118H294Q272 300 306 480Q276 630 302 746H390ZM0 746H390V844H0Z', p, 2.3, 0.48, 0.16);
  titleBand(c, p, 'CIRCVLVS V · STYX', 'PALVS IRAE');
  // Ondas del pantano y espuma horizontal grabada
  c.save();
  c.globalAlpha *= p.hot ? 0.54 : 0.36;
  for (let y = 148; y < 730; y += 26) {
    stroke(c, `M18 ${y}q38 -6 76 0t76 0t76 0t76 0t50 0`, p.ink, 0.65);
  }
  c.restore();
  // Pasarela de losas hundidas en el centro del pantano
  for (const [x, y, w, h] of [[156, 166, 78, 34], [148, 224, 94, 38], [158, 286, 74, 34], [150, 424, 90, 42], [158, 492, 74, 38], [148, 634, 94, 38], [156, 694, 78, 34]]) {
    panel(c, p, x, y, w, h, 0.12);
  }
  // Burbujas y suspiros de los acidiosos sumergidos
  for (const [x, y, r] of [[56, 212, 18], [332, 224, 16], [62, 340, 22], [318, 300, 18], [58, 476, 20], [324, 540, 18], [66, 660, 22], [324, 668, 20]]) {
    ripple(c, p.dark, x, y, r, r * 0.65, 3, 0.72, 0.55);
    oval(c, x - 3, y - 2, 2.2, 2.2, p.paper);
    if (p.hot) stroke(c, `M${x - 7} ${y + 2}l4 -8 3 6 4 -7 3 8`, p.dark, 0.85);
  }
  // Almenas de hierro de los muros de Dite flanqueando el descenso Sur
  for (const [x, w] of [[0, 140], [250, 140]]) {
    hatchRect(c, p, x, 742, w, 24, 1.9, -0.7, 0.25);
    stroke(c, `M${x} 742h${w}M${x} 766h${w}`, p.dark, 1.15);
    for (let bx = x + 12; bx < x + w - 12; bx += 22) shape(c, `M${bx} 742v-10h12v10Z`, p.paper, p.dark, 0.9);
  }
  cracks(c, p.dark, ['M162 240l26 8 18 -6', 'M164 446l30 -10 24 12', 'M158 652l38 6 26 -9'], 0.8, 0.6);
  entryArch(c, p, 'S', 'INTROITVS · V IRA', 'EX THESAVRO PLVTONIS');
  exitGate(c, p, 'E', 'MVRI DITIS · VI HAERESIS', 'PORTA FERRI ARDENTIS');
  specks(c, p.ink, 16, 124, 358, 616, 600, 505, 0.2);
}

const paddle = oar(), flameTorch = torch(), links = chain();

export default {
  id: 'ira',
  name: 'Ira',
  short: 'IRA',
  toward: 'AD IRAM',
  circle: 5,
  roman: 'V',
  quota: 30,
  phenomenon: 'ira',
  bossRoom: false,
  card: { kicker: 'CIRCVLVS V · IRA', line: '«Non manu tantum feriebant, sed dentibus.»' },
  floor,
  props: [
    { id: 'barca-flegias', rect: [148, 360, 94, 24], draw: skiff },
    { id: 'roca-estigia-w', circle: [104, 578, 15], draw: (c, p) => marshRock(c, p, 104, 578) },
    { id: 'roca-estigia-e', circle: [286, 578, 15], draw: (c, p) => marshRock(c, p, 286, 578) },
  ],
  civilians: [
    role('iracundo', 'Iracundus luti', 'Morsus', 'B', {
      tone: 96, width: 26, lean: 11, angry: true, hair: 16, stride: 1.32, effigy: 'mouth',
      accessories: [shout(), paddle], relic: 'ira-remo', cut: 'trans',
    }),
    role('barquero', 'Remex Phlegyae', 'Portitor Furens', 'D', {
      tone: 58, width: 28, style: 'vest', shoes: 'boot', angry: true, hair: 34, effigy: 'horns',
      accessories: [paddle, flameTorch], relic: 'ira-antorcha', scale: 0.292,
    }),
    role('acidioso', 'Acediosus mersus', 'Suspirium Caeni', 'C', {
      tone: 146, width: 31, hem: 22, lean: 10, tilt: 0.24, headY: -66, hair: 166, sleep: true, stride: 0.58,
      effigy: 'hood', accessories: [cane()], scale: 0.294, pool: 'big',
    }),
    role('pendenciero', 'Rixator ripae', 'Pugnus Stygis', 'B', {
      tone: 122, width: 25, angry: true, hair: 24, stride: 1.25, effigy: 'skull',
      accessories: [shout(), links], relic: 'ira-cadena',
    }),
    role('centinela', 'Vigil Ditis', 'Furia Muri', 'A', {
      tone: 46, width: 27, style: 'vest', shoes: 'boot', hair: 18, effigy: 'beak',
      accessories: [flameTorch, patch('DIS')],
    }),
  ],
  parts: {
    'ira-remo': { at: [10, -14], draw: partOf(paddle) },
    'ira-antorcha': { at: [12, -16], draw: partOf(flameTorch) },
    'ira-cadena': { at: [8, -6], draw: partOf(links) },
  },
  mix: [
    [0, { iracundo: 30, barquero: 16, acidioso: 16, pendenciero: 24, centinela: 14 }],
    [18, { iracundo: 32, barquero: 20, acidioso: 14, pendenciero: 22, centinela: 12 }],
  ],
  spawns: [[102, 134, 186, 0], [32, 286, 0, 120], [358, 286, 0, 120], [122, 720, 146, 0]],
  population: {
    n: 10,
    at: [
      [112, 274, 'iracundo'], [278, 274, 'pendenciero'], [195, 306, 'barquero'], [96, 444, 'acidioso'],
      [294, 444, 'centinela'], [195, 456, 'iracundo'], [152, 540], [238, 540, 'pendenciero'], [148, 654], [242, 654, 'barquero'],
    ],
  },
  edges: 'NSEW',
  forms: [[0, { marcha: 1, estampida: 3 }], [20, { marcha: 1, estampida: 3, corro: 2 }]],
  police: { mouths: { N: [195, 92, pi], S: [195, 816, 0], W: [18, 430, pi / 2], E: [372, 430, -pi / 2] }, tape: { x: 42, y0: 366, y1: 492 } },
  exits: [{ side: 'E', to: 'herejia', at: 420 }],
  reveal: revealNote('CIRCVLVS V · STYX', 'Sub luto rancor adhuc bullit.', (c, p) => {
    ripple(c, p.ink, 0, 4, 15, 7, 3, 0.8, 0.8);
    stroke(c, 'M-12 10L11 -12M6 -14L14 -6', p.dark, 1.4);
  }),
};
