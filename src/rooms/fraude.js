// Círculo VIII · Fraude — Inspirado en el hemiciclo del Congreso llevado a Malebolge: diez fosas
// concéntricas de engaño, púlpito del falso consejo, leones-gárgola, látigos y serpientes.
import {
  at, box, chair, coinSack, entryArch, exitGate, flameGlyph, folders, grimoire, label, mic,
  oval, panel, partOf, phone, revealNote, role, seal, serpent, shade, shape, shout, specks, stroke,
  tie, whip, pi, tau,
} from './kit.js';

function gargoyle(c, p, x, y, mirror) {
  at(c, x, y, mirror, 0, () => {
    panel(c, p, -28, -12, 56, 30, 0.14);
    shape(c, 'M-22 7Q-26 -2 -16 -8Q-9 -13 4 -9L12 -18Q19 -22 25 -15L26 -8L30 -4L27 1L18 0L17 6L28 7L29 12L11 13L3 8Q-13 14 -22 7Z', p.ink, p.dark, 1.05);
    stroke(c, 'M-20 5Q-32 -2 -26 -12M3 5L11 10H25', p.paper, 1);
    oval(c, 22, -9, 2.2, 1.6, p.paper);
    if (p.hot) seal(c, p, 14, -22, 8, 10);
  });
}

function bolgiaBench(c, p, x, y, angle) {
  at(c, x, y, 1, angle, () => {
    shape(c, 'M-14 -10Q0 -15 14 -10L16 4L-16 4Z', p.ink, p.dark, 0.8);
    shape(c, 'M-10 -6Q0 -9 10 -6L11 1H-11Z', p.paper);
    shape(c, 'M-16 5H16L13 11H-13Z', p.paper, p.dark, 0.85);
    if (p.hot) oval(c, 0, -4, 3, 1.6, p.ink);
  });
}

function pulpit(c, p) {
  panel(c, p, 160, 218, 70, 28, 0.24);
  shape(c, 'M167 222H223L215 240H175Z', p.paper, p.dark, 1.2);
  chair(c, p, 195, 206, 8, pi);
  if (p.hot) {
    seal(c, p, 195, 231, 8, 10);
    flameGlyph(c, p, 171, 234, 0.65);
    flameGlyph(c, p, 219, 234, 0.65);
  } else {
    stroke(c, 'M180 231q0 -8 5 -9M210 231q0 -8 -5 -9', p.dark, 1.3);
    box(c, 190, 226, 10, 6, p.ink);
  }
}

function simoniacPit(c, p, x, y) {
  oval(c, x + 2, y + 3, 15, 15, p.ink);
  oval(c, x, y, 14, 14, p.paper);
  c.beginPath(); c.arc(x, y, 14, 0, tau); c.strokeStyle = p.dark; c.lineWidth = 1.3; c.stroke();
  oval(c, x, y, 9, 9, p.dark);
  flameGlyph(c, p, x, y + 3, p.hot ? 0.82 : 0.52);
  if (p.hot) seal(c, p, x, y, 6.5, 8);
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  shade(c, 'M0 0H390V182H0ZM0 688L114 712L86 844H0ZM390 688L276 712L304 844H390Z', p, 2.45, -0.75, 0.13);
  exitGate(c, p, 'N', 'PVTEVS GIGANTVM · IX COCYTVS', 'AD LACVM GELIDVM');
  // Columnas estriadas en la cabecera del hemiciclo
  for (const x of [30, 76, 314, 360]) {
    panel(c, p, x - 11, 88, 22, 92, 0.14);
    for (let i = -6; i <= 6; i += 4) stroke(c, `M${x + i} 96v74`, p.ink, 0.56);
  }
  // Pasarela central de Malebolge
  shape(c, 'M148 190H242L272 678Q195 696 118 678Z', p.paper, p.ink, 0.78);
  shade(c, 'M156 190H234L256 678H134Z', p, 3.4, 0.6, 0.068);
  // Fosas y escaños semicirculares concéntricos
  const a0 = 0.34, a1 = pi / 2 - 0.25;
  for (const mirror of [1, -1]) at(c, 195, 222, mirror, 0, () => {
    for (let row = 0; row < 5; row++) {
      const rx = 74 + row * 29, ry = 132 + row * 56;
      const x0 = rx * Math.sin(a0), y0 = ry * Math.cos(a0);
      const x1 = rx * Math.sin(a1), y1 = ry * Math.cos(a1);
      stroke(c, `M${x0 - 8} ${y0 + 16}A${rx + 13} ${ry + 16} 0 0 0 ${x1 + 13} ${y1 + 12}`, p.ink, 0.65);
      const n = 2 + Math.floor(row * 0.6);
      for (let i = 0; i < n; i++) {
        const a = a0 + (a1 - a0) * (i + 0.5) / n;
        bolgiaBench(c, p, rx * Math.sin(a), ry * Math.cos(a), -Math.atan2(ry * Math.sin(a), rx * Math.cos(a)) * 0.65);
      }
    }
  }, 1);
  // Emblema central de serpientes y látigos
  c.save();
  c.globalAlpha *= 0.44;
  for (const r of [26, 34, 48]) {
    c.beginPath(); c.ellipse(195, 578, r, r * 0.74, 0, 0, tau);
    c.strokeStyle = p.ink; c.lineWidth = r === 34 ? 1.8 : 0.65; c.stroke();
  }
  if (p.hot) seal(c, p, 195, 578, 22, 16);
  else stroke(c, 'M172 578q11 -12 23 0t23 0M176 588q19 -14 38 0', p.dark, 1.15);
  c.restore();
  gargoyle(c, p, 108, 742, 1);
  gargoyle(c, p, 282, 742, -1);
  entryArch(c, p, 'W', 'MALEBOLGIA · X FOSSAE', 'CAMERA FALSI CONSILII');
  specks(c, p.ink, 18, 182, 354, 570, 560, 808, 0.2);
}

const mobile = phone(), bull = grimoire(), scourge = whip(), viper = serpent();

export default {
  id: 'fraude',
  name: 'Fraus',
  short: 'FRAVS',
  toward: 'AD FRAVDEM',
  circle: 8,
  roman: 'VIII',
  quota: 42,
  phenomenon: 'fraude',
  bossRoom: false,
  card: { kicker: 'CIRCVLVS VIII · FRAVS', line: '«Fossae fraudis, flagella et serpentes.»' },
  floor,
  props: [
    { id: 'pulpito-fraude', rect: [164, 224, 62, 18], draw: pulpit },
    { id: 'fosa-oeste', circle: [102, 512, 14], draw: (c, p) => simoniacPit(c, p, 102, 512) },
    { id: 'fosa-este', circle: [288, 512, 14], draw: (c, p) => simoniacPit(c, p, 288, 512) },
  ],
  civilians: [
    role('adulador', 'Adulator subsellii', 'Lingua Bifida', 'A', {
      tone: 76, style: 'suit', lean: 8, tilt: 0.2, carry: true, hair: 74, effigy: 'crown',
      accessories: [mobile, tie(20)], relic: 'fraude-movil',
    }),
    role('simoniaco', 'Simoniacus fossae', 'Mercator Bullarum', 'C', {
      tone: 142, width: 31, style: 'suit', lean: 6, hair: 196, stride: 0.62, carry: true, effigy: 'flamehead',
      accessories: [coinSack(), bull], relic: 'fraude-bula', scale: 0.295, pool: 'big',
    }),
    role('malebranche', 'Malebranchus flagelli', 'Harpago Picis', 'B', {
      tone: 48, width: 24, style: 'vest', shoes: 'boot', angry: true, hair: 12, stride: 1.32, effigy: 'beak',
      accessories: [scourge, shout()], relic: 'fraude-latigo', cut: 'trans',
    }),
    role('ladron', 'Fur serpentium', 'Ophidius Malebolgiae', 'D', {
      tone: 112, width: 23, hem: 16, hair: 38, carry: true, effigy: 'lens',
      accessories: [viper], relic: 'fraude-serpiente', scale: 0.285,
    }),
    role('consejero', 'Consiliarius fraudulentus', 'Flamma Occulta', 'A', {
      tone: 204, width: 24, style: 'suit', glasses: true, hair: 108, carry: true, effigy: 'hood',
      accessories: [mic(), folders()],
    }),
  ],
  parts: {
    'fraude-movil': { at: [11, -18], draw: partOf(mobile) },
    'fraude-bula': { at: [10, -10], draw: partOf(bull) },
    'fraude-latigo': { at: [12, -10], draw: partOf(scourge) },
    'fraude-serpiente': { at: [10, -14], draw: partOf(viper) },
  },
  mix: [
    [0, { adulador: 26, simoniaco: 16, malebranche: 24, ladron: 18, consejero: 16 }],
    [18, { adulador: 20, simoniaco: 22, malebranche: 28, ladron: 18, consejero: 12 }],
  ],
  spawns: [[102, 134, 186, 0], [30, 388, 0, 108], [360, 388, 0, 108], [148, 742, 94, 0]],
  population: {
    n: 10,
    at: [
      [114, 296, 'consejero'], [276, 296, 'adulador'], [134, 358, 'malebranche'], [256, 358, 'ladron'],
      [114, 434, 'simoniaco'], [276, 434, 'adulador'], [195, 476, 'malebranche'], [148, 566], [242, 566, 'ladron'], [195, 646, 'simoniaco'],
    ],
  },
  edges: 'NSEW',
  forms: [[0, { marcha: 2, estampida: 2 }], [18, { marcha: 2, estampida: 2, corro: 2 }]],
  police: { mouths: { N: [195, 92, pi], S: [195, 816, 0], W: [18, 442, pi / 2], E: [372, 442, -pi / 2] }, tape: { x: 42, y0: 376, y1: 506 } },
  exits: [{ side: 'N', to: 'cocito', at: 195 }],
  reveal: revealNote('CIRCVLVS VIII · MALEBOLGIA', 'Rogatio fraudis omnium suffragiis probatur.', (c, p) => {
    stroke(c, 'M-12 10Q6 6 -6 -2Q-14 -8 6 -13M5 -13l6 -2 -2 6M-8 -8L10 10', p.dark, 1.25);
    oval(c, 0, 0, 4, 4, p.ink);
  }),
};
