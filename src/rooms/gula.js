// Círculo III · Gula — Lluvia eterna, fango, mesas de banquete destrozadas, glotones,
// devoradores y el trípode / fauces de Cerbero en delirio rojo.
import {
  at, box, chair, clipboard, cracks, cups, entryArch, exitGate, flameGlyph, goblet, grid, hatchRect,
  label, oval, panel, partOf, pin, platter, revealNote, ripple, role, seal, shade,
  shape, shout, specks, stroke, titleBand, pi, tau,
} from './kit.js';

function banquetTable(c, p) {
  panel(c, p, 122, 276, 146, 26, 0.22);
  // Mantel desgarrado y platos volcados
  shape(c, 'M130 276H260L254 307L234 301L212 310L192 302L170 309L148 302L134 308Z', p.paper, p.dark, 0.9);
  for (const x of [146, 178, 212, 244]) {
    oval(c, x, 289, 7, 5, p.paper);
    c.beginPath(); c.ellipse(x, 289, 7, 5, 0, 0, tau); c.strokeStyle = p.ink; c.lineWidth = 0.75; c.stroke();
    if (p.hot) shape(c, `M${x - 4} 289l2 -4 2 4 2 -4 2 4Z`, p.dark);
  }
  for (const x of [142, 195, 248]) {
    chair(c, p, x, 262, 7, 0);
    chair(c, p, x, 318, 7, pi);
  }
}

function cerberusTripod(c, p) {
  oval(c, 198, 562, 22, 22, p.ink);
  oval(c, 195, 558, 19, 19, p.paper);
  c.beginPath(); c.arc(195, 558, 19, 0, tau); c.strokeStyle = p.dark; c.lineWidth = 1.4; c.stroke();
  for (let i = 0; i < 3; i++) {
    const a = -pi / 2 + i * tau / 3;
    at(c, 195, 558, 1, a, () => {
      stroke(c, 'M10 0L24 0', p.dark, 2.2);
      if (p.hot) seal(c, p, 13, 0, 5.5, 6);
      else oval(c, 12, 0, 4, 4, p.ink);
    });
  }
  if (p.hot) {
    seal(c, p, 195, 558, 9, 12);
    flameGlyph(c, p, 195, 556, 0.75);
  } else {
    oval(c, 195, 558, 8, 8, p.dark);
    oval(c, 195, 558, 4.5, 4.5, p.paper);
  }
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  grid(c, p.ink, 0, 120, 390, 640, 36, 0.45, 0.16);
  shade(c, 'M0 0H390V116H0ZM0 756H390V844H0Z', p, 2.5, -0.7, 0.14);
  // Lodazales oscuros en los bordes y charcos de lluvia fría
  shade(c, 'M0 120Q70 260 44 430Q78 590 0 756H0ZM390 120Q320 260 346 430Q312 590 390 756Z', p, 2.2, 0.55, 0.15);
  titleBand(c, p, 'CIRCVLVS III · GVLA', 'FAVCES CERBERI');
  // Charcos concéntricos de lluvia helada
  for (const [x, y, rx, ry] of [[86, 224, 28, 16], [306, 232, 26, 15], [96, 444, 34, 20], [280, 540, 30, 17], [92, 658, 28, 16], [298, 650, 30, 17]]) {
    ripple(c, p.ink, x, y, rx, ry, 3, 0.7, p.hot ? 0.65 : 0.45);
    if (p.hot) shape(c, `M${x - 10} ${y}Q${x} ${y - 9} ${x + 10} ${y}Q${x} ${y + 9} ${x - 10} ${y}Z`, p.paper, p.dark, 0.85);
  }
  // Restos de bancos y vajilla caída
  for (const [x, y, a] of [[68, 344, 0.3], [300, 300, -0.35], [76, 560, -0.25], [300, 610, 0.28]]) {
    at(c, x, y, 1, a, () => {
      hatchRect(c, p, -20, -8, 40, 16, 2, -0.6, 0.22);
      stroke(c, 'M-20 -8h40v16h-40ZM-12 0h24', p.dark, 0.85);
    });
  }
  // Lluvia oblicua grabada a buril sobre todo el suelo
  c.save();
  c.globalAlpha *= p.hot ? 0.36 : 0.26;
  for (let i = 0; i < 42; i++) {
    const x = 18 + (i * 53) % 354, y = 132 + (i * 97) % 600;
    stroke(c, `M${x} ${y}l-8 22`, p.dark, 0.65);
  }
  c.restore();
  cracks(c, p.dark, ['M118 396l34 12 24 -8 42 14', 'M140 622l44 -14 38 11 28 -10'], 0.8, 0.55);
  entryArch(c, p, 'S', 'INTROITVS · III GVLA', 'EX PROCELLA');
  exitGate(c, p, 'E', 'DESCENSVS · IV AVARITIA', 'AD PONDVS AVRI');
  label(c, p.hot ? 'CERBERVS IN LVTO LACERAT' : 'CONVIVIVM PLVVIAE AETERNAE', 195, 756, { size: 9, color: p.dark, spacing: 1.3 });
  specks(c, p.ink, 18, 122, 354, 632, 620, 303, 0.2);
}

const cup = goblet(), tray = platter(), chalices = cups();

export default {
  id: 'gula',
  name: 'Gula',
  short: 'GVLA',
  toward: 'AD GVLAM',
  circle: 3,
  roman: 'III',
  quota: 26,
  phenomenon: 'gula',
  bossRoom: false,
  card: { kicker: 'CIRCVLVS III · GVLA', line: '«Pluvia aeterna, maledicta, frigida et gravis.»' },
  floor,
  props: [
    { id: 'mesa-banquete', rect: [122, 276, 146, 26], draw: banquetTable },
    { id: 'tripode-cerbero', circle: [195, 558, 18], draw: cerberusTripod },
  ],
  civilians: [
    role('gloton', 'Gulosus convivii', 'Venter Insatiabilis', 'C', {
      tone: 138, width: 32, hem: 18, hair: 182, beard: true, stride: 0.6, carry: true, effigy: 'cerberus',
      accessories: [cup, tray], relic: 'gula-copa', scale: 0.298, pool: 'big',
    }),
    role('devorador', 'Vorator luti', 'Tres Fauces', 'B', {
      tone: 72, width: 25, lean: 10, angry: true, hair: 22, stride: 1.24, effigy: 'mouth',
      accessories: [shout(), cup], relic: 'gula-copa', cut: 'trans',
    }),
    role('sumiller', 'Pincerna mersus', 'Pincerna Pluviae', 'D', {
      tone: 56, width: 24, style: 'suit', hair: 52, carry: true, effigy: 'horns',
      accessories: [chalices, pin()], relic: 'gula-calices', scale: 0.285,
    }),
    role('comensal', 'Conviva insatiabilis', 'Esuriens Aeternus', 'A', {
      tone: 196, width: 26, style: 'vest', hair: 112, carry: true, effigy: 'cerberus',
      accessories: [tray], relic: 'gula-bandeja',
    }),
    role('cocinero', 'Structor luti', 'Lanius Cerberi', 'C', {
      tone: 232, width: 29, hem: 16, hair: 190, stride: 0.68, carry: true, effigy: 'skull',
      accessories: [clipboard(), cup], scale: 0.292,
    }),
  ],
  parts: {
    'gula-copa': { at: [12, -10], draw: partOf(cup) },
    'gula-bandeja': { at: [12, -6], draw: partOf(tray) },
    'gula-calices': { at: [13, -8], draw: partOf(chalices) },
  },
  mix: [
    [0, { gloton: 24, devorador: 26, sumiller: 16, comensal: 24, cocinero: 10 }],
    [20, { gloton: 26, devorador: 30, sumiller: 18, comensal: 14, cocinero: 12 }],
  ],
  spawns: [[96, 134, 198, 0], [32, 368, 0, 120], [358, 368, 0, 120], [124, 742, 142, 0]],
  population: {
    n: 9,
    at: [
      [104, 344, 'comensal'], [286, 344, 'gloton'], [195, 376, 'devorador'], [118, 444],
      [272, 444, 'sumiller'], [116, 540, 'cocinero'], [274, 540, 'gloton'], [140, 646], [250, 646, 'devorador'], [195, 692],
    ],
  },
  edges: 'NSEW',
  forms: [[0, { marcha: 2, estampida: 2 }], [22, { marcha: 1, estampida: 2, corro: 2 }]],
  police: { mouths: { N: [195, 92, pi], S: [195, 816, 0], W: [18, 430, pi / 2], E: [372, 430, -pi / 2] }, tape: { x: 42, y0: 366, y1: 492 } },
  exits: [{ side: 'E', to: 'avaricia', at: 420 }],
  reveal: revealNote('CIRCVLVS III · MENSA SECVNDA', 'Ratio sub pluvia gelida solvitur.', (c, p) => {
    shape(c, 'M-10 -12H10L6 2H-6ZM-2 2H2V10H-2ZM-8 10H8V13H-8Z', p.paper, p.dark, 1.1);
    stroke(c, 'M-15 -14l-3 10M15 -12l-3 10M-14 4l-3 10M14 2l-3 10', p.ink, 0.85);
  }),
};
