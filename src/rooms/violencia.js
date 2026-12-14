// Círculo VII · Violencia — Ribera hirviente del Flegetonte, bosque retorcido de los suicidas y
// arenal abrasado: tiranos, centauros flecheros, ramas dolientes y blasfemos en rojo.
import {
  at, box, branch, chain, cracks, entryArch, exitGate, flameGlyph, hatchRect, label, oval,
  panel, partOf, pin, revealNote, ripple, role, seal, shade, shape, shout, spear, specks, stroke, titleBand,
  torch, pi, tau,
} from './kit.js';

function suicideTree(c, p, x, y) {
  oval(c, x + 4, y + 4, 18, 17, p.ink);
  oval(c, x, y, 16, 15, p.paper);
  c.beginPath(); c.arc(x, y, 15, 0, tau); c.strokeStyle = p.dark; c.lineWidth = 1.3; c.stroke();
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6 + 0.25;
    at(c, x, y, 1, a, () => {
      stroke(c, 'M8 0Q18 -7 26 -2M15 -3l6 -6M18 -2l5 6', p.dark, 1.35);
    });
  }
  if (p.hot) seal(c, p, x, y, 8, 10);
  else stroke(c, `M${x - 6} ${y - 4}Q${x} ${y + 3} ${x + 6} ${y - 4}M${x - 4} ${y + 5}Q${x} ${y - 1} ${x + 5} ${y + 5}`, p.dark, 0.9);
}

function basaltBoulder(c, p) {
  const d = 'M154 566L164 552L224 550L238 564L228 580L164 580Z';
  shape(c, d, p.paper, p.dark, 1.35);
  shade(c, d, p, 2, -0.65, 0.22);
  stroke(c, 'M166 562l22 7 24 -9 14 7', p.dark, 0.9);
  if (p.hot) {
    flameGlyph(c, p, 176, 566, 0.65);
    flameGlyph(c, p, 214, 566, 0.65);
  }
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  shade(c, 'M0 0H390V116H0ZM0 756H390V844H0Z', p, 2.4, -0.7, 0.14);
  titleBand(c, p, 'RIPA PHLEGETHONTIS', 'FLVMEN SANGVINIS');
  // Río Flegetonte cruzando la zona alta-media en banda curva grabada
  const river = 'M0 176Q120 144 195 178Q275 212 390 174V268Q275 304 195 270Q120 236 0 268Z';
  shade(c, river, p, 2.1, 0.35, p.hot ? 0.26 : 0.16);
  stroke(c, 'M0 176Q120 144 195 178Q275 212 390 174M0 268Q120 236 195 270Q275 304 390 268', p.dark, 1.25);
  // Remolinos hirvientes en el río
  for (const [x, y] of [[68, 214], [156, 212], [244, 232], [326, 224]]) {
    ripple(c, p.dark, x, y, 22, 11, 3, 0.72, p.hot ? 0.7 : 0.48);
  }
  // Vado de piedra que cruza el río en el centro
  panel(c, p, 152, 166, 86, 114, 0.08);
  for (let y = 182; y <= 264; y += 20) stroke(c, `M156 ${y}H234`, p.ink, 0.65);
  // Bosque de espinos secos en la franja media
  shade(c, 'M0 304H76V504H0ZM314 304H390V504H314Z', p, 2.6, -0.55, 0.12);
  cracks(c, p.dark, [
    'M22 330l38 14 -16 26 24 18', 'M368 334l-38 16 14 28 -22 14',
    'M24 440l42 -12 18 22', 'M366 444l-40 -14 -18 20',
  ], 1.05, 0.65);
  // Arenal ardiente en el tercio inferior con copos de fuego caídos
  shade(c, 'M0 598Q195 574 390 598V756H0Z', p, 3.4, 0.18, 0.09);
  for (const [x, y] of [[68, 634], [132, 668], [262, 662], [324, 636], [96, 712], [294, 714], [195, 686]]) {
    flameGlyph(c, p, x, y, p.hot ? 0.68 : 0.44);
  }
  entryArch(c, p, 'S', 'INTROITVS · VII VIOLENTIA', 'EX VRBE DITIS');
  exitGate(c, p, 'E', 'DESCENSVS · VIII FRAVS', 'AD MALEBOLGIAM');
  label(c, p.hot ? 'SANGVIS FERVENS ET SPINA' : 'CIRCVLVS VII · VIOLENTIA', 195, 756, { size: 9, color: p.dark, spacing: 1.4 });
  specks(c, p.ink, 16, 278, 358, 474, 650, 707, 0.21);
}

const pike = spear(), twig = branch(), ember = torch();

export default {
  id: 'violencia',
  name: 'Violentia',
  short: 'VIOLENTIA',
  toward: 'AD VIOLENTIAM',
  circle: 7,
  roman: 'VII',
  quota: 38,
  phenomenon: 'violencia',
  bossRoom: false,
  card: { kicker: 'CIRCVLVS VII · VIOLENTIA', line: '«Flumen sanguinis ubi violentus fervet.»' },
  floor,
  props: [
    // árboles por encima del umbral Este (y 420 ± 70)
    { id: 'arbol-oeste', circle: [104, 328, 17], draw: (c, p) => suicideTree(c, p, 104, 328) },
    { id: 'arbol-este', circle: [286, 326, 17], draw: (c, p) => suicideTree(c, p, 286, 326) },
    { id: 'roca-flegetonte', rect: [154, 554, 82, 24], draw: basaltBoulder },
  ],
  civilians: [
    role('tirano', 'Tyrannus fluminis', 'Despota Fervens', 'C', {
      tone: 52, width: 31, style: 'suit', shoes: 'boot', angry: true, hair: 158, beard: true, stride: 0.68,
      effigy: 'crown', accessories: [pike, pin()], relic: 'violencia-lanza', scale: 0.298, pool: 'big',
    }),
    role('centauro', 'Centaurus sagittarius', 'Cursus Phlegethontis', 'B', {
      tone: 88, width: 26, lean: 11, angry: true, shoes: 'boot', hair: 24, stride: 1.35, effigy: 'horns',
      accessories: [pike, shout()], relic: 'violencia-lanza', cut: 'trans',
    }),
    role('suicida', 'Arbor dolens', 'Ramus Sanguinans', 'A', {
      tone: 128, width: 24, hem: 22, lean: 7, hair: 78, effigy: 'skull',
      accessories: [twig], relic: 'violencia-rama',
    }),
    role('blasfemo', 'Blasphemus harenae', 'Provocator Prunarum', 'D', {
      tone: 176, width: 25, style: 'vest', angry: true, hair: 192, effigy: 'flamehead',
      accessories: [ember, shout()], relic: 'violencia-brasa', scale: 0.288,
    }),
    role('saqueador', 'Praedator vadi', 'Ungula Ferrea', 'B', {
      tone: 72, width: 26, style: 'vest', shoes: 'boot', hair: 16, stride: 1.24, effigy: 'mouth',
      accessories: [chain(), pike],
    }),
  ],
  parts: {
    'violencia-lanza': { at: [11, -18], draw: partOf(pike) },
    'violencia-rama': { at: [10, -14], draw: partOf(twig) },
    'violencia-brasa': { at: [12, -16], draw: partOf(ember) },
  },
  mix: [
    [0, { tirano: 18, centauro: 28, suicida: 22, blasfemo: 18, saqueador: 14 }],
    [18, { tirano: 24, centauro: 30, suicida: 14, blasfemo: 20, saqueador: 12 }],
  ],
  spawns: [[102, 134, 186, 0], [32, 396, 0, 120], [358, 396, 0, 120], [116, 734, 158, 0]],
  population: {
    n: 10,
    at: [
      [195, 294, 'centauro'], [195, 362, 'tirano'], [112, 434, 'suicida'], [278, 434, 'suicida'],
      [195, 466, 'blasfemo'], [104, 514, 'saqueador'], [286, 514, 'centauro'], [114, 626], [276, 626, 'tirano'], [195, 672, 'blasfemo'],
    ],
  },
  edges: 'NSEW',
  forms: [[0, { marcha: 1, estampida: 3 }], [18, { marcha: 1, estampida: 3, corro: 2 }]],
  police: { mouths: { N: [195, 92, pi], S: [195, 816, 0], W: [18, 430, pi / 2], E: [372, 430, -pi / 2] }, tape: { x: 42, y0: 366, y1: 492 } },
  exits: [{ side: 'E', to: 'fraude', at: 420 }],
  reveal: revealNote('CIRCVLVS VII · PHLEGETHON', 'E quoque ramo fracto verba et sanguis manant.', (c, p) => {
    stroke(c, 'M-13 11L13 -11M8 -12L14 -12L12 -6M-11 -11Q-3 -1 11 11M-4 -4l-6 2M4 4l2 -6', p.dark, 1.2);
  }),
};
