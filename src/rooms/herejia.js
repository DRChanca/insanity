// Círculo VI · Herejía — Necrópolis ardiente dentro de Dite: sepulcros de piedra con las tapas
// abiertas en llamas, heresiarcas y profetas entre fuego y ceniza.
import {
  at, box, cane, chain, cracks, entryArch, exitGate, flameGlyph, goblet, grid, grimoire, hatchRect,
  label, oval, panel, partOf, revealNote, role, seal, shade, shape, shout, sign,
  specks, stroke, torch, pi,
} from './kit.js';

function sarcophagus(c, p, x, y, w, h, big = false) {
  // Base de piedra tallada
  panel(c, p, x, y, w, h, 0.22);
  // Cavidad ardiente interior
  shape(c, `M${x + 6} ${y + 5}h${w - 12}v${h - 10}h${12 - w}Z`, p.dark, p.ink, 0.9);
  // Tapa pesada apoyada de lado
  shape(c, `M${x + 4} ${y - 8}h${w - 16}l6 8h${16 - w}Z`, p.paper, p.dark, 1.05);
  stroke(c, `M${x + 10} ${y - 4}h${w - 28}`, p.ink, 0.65);
  const count = big ? 3 : 2;
  for (let i = 0; i < count; i++) {
    const fx = x + 18 + i * ((w - 36) / Math.max(1, count - 1));
    flameGlyph(c, p, fx, y + h * 0.58, p.hot ? (big ? 0.95 : 0.78) : 0.56);
  }
  if (p.hot) seal(c, p, x + w / 2, y + h / 2, big ? 10 : 7, 10);
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  grid(c, p.ink, 0, 118, 390, 640, 34, 0.52, 0.22);
  shade(c, 'M0 0H390V116H0ZM0 756H390V844H0ZM0 116H34V756H0ZM356 116H390V756H356Z', p, 2.4, -0.72, 0.15);
  exitGate(c, p, 'N', 'DESCENSVS · VII VIOLENTIA', 'AD PHLEGETHONTEM');
  // Calzada central de losas funerarias
  shape(c, 'M136 124H254V756H136Z', p.paper, p.ink, 0.75);
  // Nichos laterales humeantes (no bloquean); el de la izquierda baja para dejar libre la entrada Oeste
  for (const [x, y] of [[38, 174], [296, 174], [38, 530], [296, 412], [38, 636], [296, 636]]) {
    panel(c, p, x, y, 56, 26, 0.18);
    stroke(c, `M${x + 6} ${y + 8}h44m-44 8h44`, p.ink, 0.65);
    flameGlyph(c, p, x + 28, y + 18, p.hot ? 0.7 : 0.45);
  }
  // Inscripción funeraria central grabada en la piedra
  panel(c, p, 128, 424, 134, 44, 0.09);
  label(c, p.hot ? 'HIC ARDET DOGMA' : 'HIC IACENT HAERETICI', 195, 444, { size: 7.5, color: p.dark, spacing: 1.1 });
  label(c, p.hot ? 'Ignis sine cinere' : 'Sepulcra aperta', 195, 459, { size: 10, font: 'serif', italic: true, spacing: 0, color: p.ink });
  // Grietas de calor por todo el cementerio
  cracks(c, p.dark, [
    'M94 240l22 18 -8 16 14 14', 'M296 244l-24 14 10 18 -16 14',
    'M76 498l38 14 26 -10 22 18', 'M314 502l-36 10 -24 -12 -18 16',
    ...(p.hot ? ['M195 328v82', 'M140 524l55 -24 55 24'] : []),
  ], p.hot ? 1.05 : 0.75, p.hot ? 0.85 : 0.58);
  entryArch(c, p, 'W', 'NECROPOLIS DITIS', 'SEPVLCRA ARDENTIA');
  specks(c, p.ink, 18, 122, 354, 632, 640, 606, 0.21);
}

const tome = grimoire(), flameTorch = torch(), dogmaSign = sign('DOGMA', 'IGNIS');
const banner = (c, p, a, pose) => {
  const x = pose.view === 'side' ? a.head[0] + 19 : a.head[0] + 17, y = a.head[1] + 13;
  dogmaSign(c, p, { ...a, top: [x, y] }, pose);
};

export default {
  id: 'herejia',
  name: 'Haeresis',
  short: 'HAERESIS',
  toward: 'AD HAERESIM',
  circle: 6,
  roman: 'VI',
  quota: 34,
  phenomenon: 'herejia',
  bossRoom: false,
  card: { kicker: 'CIRCVLVS VI · HAERESIS', line: '«Inter sepulcra ardentia sine requie.»' },
  floor,
  props: [
    { id: 'sepulcro-nw', rect: [86, 286, 62, 34], draw: (c, p) => sarcophagus(c, p, 86, 286, 62, 34) },
    { id: 'sepulcro-ne', rect: [242, 286, 62, 34], draw: (c, p) => sarcophagus(c, p, 242, 286, 62, 34) },
    { id: 'sepulcro-s', rect: [148, 566, 94, 30], draw: (c, p) => sarcophagus(c, p, 148, 566, 94, 30, true) },
  ],
  civilians: [
    role('heresiarca', 'Haeresiarcha ardens', 'Sepulcrum Ambulans', 'C', {
      tone: 52, width: 30, hem: 22, hair: 186, beard: true, stride: 0.64, carry: true, effigy: 'flamehead',
      accessories: [tome, flameTorch], relic: 'herejia-grimorio', scale: 0.296, pool: 'big',
    }),
    role('profeta', 'Pseudopropheta', 'Lingua Cineris', 'D', {
      tone: 124, width: 25, hem: 18, lean: 6, angry: true, hair: 146, effigy: 'flamehead',
      accessories: [flameTorch, shout()], relic: 'herejia-antorcha', scale: 0.288,
    }),
    role('epicureo', 'Epicureus sepulcri', 'Anima Mortalis', 'A', {
      tone: 182, width: 25, style: 'suit', hair: 92, carry: true, effigy: 'skull',
      accessories: [goblet(), tome],
    }),
    role('cismatico', 'Agitator dogmatis', 'Scintilla Schismatis', 'B', {
      tone: 212, width: 21, style: 'vest', hair: 24, stride: 1.28, carry: true, effigy: 'horns',
      accessories: [banner], relic: 'herejia-cartel', cut: 'trans',
    }),
    role('inquisidor', 'Custos lapidum', 'Sigillum Ardens', 'C', {
      tone: 64, width: 29, hem: 20, shoes: 'boot', hair: 16, stride: 0.72, effigy: 'hood',
      accessories: [chain(), cane()], scale: 0.292,
    }),
  ],
  parts: {
    'herejia-grimorio': { at: [10, -10], draw: partOf(tome) },
    'herejia-antorcha': { at: [12, -16], draw: partOf(flameTorch) },
    'herejia-cartel': { at: [4, -22], draw: partOf(dogmaSign) },
  },
  mix: [
    [0, { heresiarca: 20, profeta: 22, epicureo: 24, cismatico: 22, inquisidor: 12 }],
    [18, { heresiarca: 26, profeta: 26, epicureo: 16, cismatico: 20, inquisidor: 12 }],
  ],
  spawns: [[102, 134, 186, 0], [32, 360, 0, 120], [358, 360, 0, 120], [116, 734, 158, 0]],
  population: {
    n: 10,
    at: [
      [195, 296, 'heresiarca'], [114, 366, 'epicureo'], [276, 366, 'profeta'], [114, 456, 'cismatico'],
      [276, 456, 'inquisidor'], [195, 502, 'profeta'], [104, 582], [286, 582], [140, 666, 'heresiarca'], [250, 666, 'cismatico'],
    ],
  },
  edges: 'NSEW',
  forms: [[0, { marcha: 2, estampida: 2 }], [18, { marcha: 2, estampida: 2, corro: 2 }]],
  police: { mouths: { N: [195, 92, pi], S: [195, 816, 0], W: [18, 430, pi / 2], E: [372, 430, -pi / 2] }, tape: { x: 42, y0: 366, y1: 492 } },
  exits: [{ side: 'N', to: 'violencia', at: 195 }],
  reveal: revealNote('CIRCVLVS VI · EPITAPHIVM', 'Operculum apertum manebit usque ad finem.', (c, p) => {
    panel(c, p, -16, -6, 32, 18, 0.2);
    flameGlyph(c, p, 0, 2, 0.72);
  }),
};
