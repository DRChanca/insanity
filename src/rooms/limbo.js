// Círculo I · Limbo — Inspirado en las oficinas neutras: peristilo de mármol agrietado, pupitres de
// burócratas tibios, estatuas rotas y poetas sin esperanza que viven en el deseo.
import {
  at, box, cane, chair, clipboard, cracks, cups, desk, entryArch, exitGate, folders, grid, grimoire,
  hatchRect, label, lanyard, laurel, lyre, oval, panel, partOf, phone, pillar, plant,
  revealNote, role, seal, shade, shape, specks, stroke, titleBand, pi,
} from './kit.js';

function lectern(c, p, x, y, mirror) {
  at(c, x, y, mirror, 0, () => {
    desk(c, p, 0, 0, 68, 26, { monitor: false, papers: true });
    chair(c, p, 34, 40, 8.5, pi);
    stroke(c, 'M-4 51H66v-9', p.ink, 0.7);
    if (p.hot) {
      shape(c, 'M22 4q6 -7 12 -3q6 -4 12 3v14q-6 -4 -12 0q-6 -4 -12 0Z', p.paper, p.dark, 0.95);
      oval(c, 34, 9, 2.5, 2.5, p.dark);
    } else {
      shape(c, 'M18 5h32v14H18Z', p.paper, p.ink, 0.65);
      stroke(c, 'M22 9h24m-24 3h19m-19 3h14', p.ink, 0.55);
    }
  }, 1);
}

function brokenStatue(c, p, x, y, mirror) {
  at(c, x, y, mirror, 0, () => {
    panel(c, p, -18, -16, 36, 32, 0.16);
    oval(c, 0, 0, 10, 8, p.paper);
    stroke(c, 'M-9 -4Q0 -12 9 -4L7 7Q0 11 -7 7ZM-4 -1l9 4m-8 3l6 -6', p.dark, 0.95);
    if (p.hot) seal(c, p, 0, 0, 7, 8);
  }, 1);
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  grid(c, p.ink, 0, 0, 390, 844, 32, 0.52, 0.22);
  shade(c, 'M0 0H390V116H0ZM0 756H390V844H0ZM0 116H36V756H0ZM354 116H390V756H354Z', p, 2.9, -0.68, 0.11);
  titleBand(c, p, 'LIMEN LIMBI', 'NOBILE CASTELLVM');
  // Nave central empedrada con friso clásico
  shape(c, 'M132 126H258V766H132Z', p.paper, p.ink, 0.75);
  shade(c, 'M138 126H252V766H138Z', p, 3.8, 0.65, 0.055);
  // Galerías laterales de burócratas y estatuas rotas
  // a la derecha los pupitres suben para dejar libre la puerta Este (y 420)
  for (const [x, m, ys] of [[42, 1, [286, 376]], [348, -1, [206, 290]]]) {
    lectern(c, p, x, ys[0], m);
    lectern(c, p, x, ys[1], m);
    brokenStatue(c, p, x + m * 24, 622, m);
    plant(c, p, x + m * 16, 178, 12, x);
    plant(c, p, x + m * 16, 704, 12, x + 5);
  }
  // Rosetón clásico del limbo en el suelo
  c.save();
  c.globalAlpha *= 0.42;
  for (const r of [26, 44, 58]) {
    c.beginPath(); c.arc(195, 424, r, 0, 2 * pi);
    c.strokeStyle = p.ink; c.lineWidth = r === 44 ? 1.5 : 0.7; c.stroke();
  }
  if (p.hot) seal(c, p, 195, 424, 24, 14);
  else stroke(c, 'M165 424H225M195 394V454M174 403L216 445M216 403L174 445', p.ink, 0.75);
  c.restore();
  cracks(c, p.dark, [
    'M134 210l18 14 -6 16 14 11', 'M252 330l-20 12 -9 -6 -12 18',
    'M82 470l24 8 11 -10 15 9', 'M304 654l-26 -9 -14 13 -16 -6',
    ...(p.hot ? ['M195 450l-14 28 19 24 -8 32', 'M150 578l44 12 46 -15'] : []),
  ], p.hot ? 1.05 : 0.72, p.hot ? 0.85 : 0.55);
  entryArch(c, p, 'S', 'INTROITVS · I LIMBVS', 'EX VESTIBVLO');
  exitGate(c, p, 'E', 'DESCENSVS · II LVXVRIA', 'AD PROCELLAM');
  label(c, p.hot ? 'SINE SPE IN DESIDERIO' : 'CIRCVLVS I · LIMBVS', 195, 756, { size: 9.5, color: p.dark, spacing: 1.5 });
  specks(c, p.ink, 16, 118, 358, 636, 560, 101, 0.17);
}

function councilTable(c, p) {
  oval(c, 197, 246, 46, 22, p.ink);
  oval(c, 195, 243, 44, 20, p.paper);
  hatchRect(c, p, 166, 236, 58, 14, 1.7, 0.65, 0.25);
  for (let i = 0; i < 6; i++) {
    const a = i * pi / 3;
    chair(c, p, 195 + 54 * Math.cos(a), 243 + 27 * Math.sin(a), 6.5, a - pi / 2);
  }
  if (p.hot) seal(c, p, 195, 243, 9, 10);
  else label(c, 'I', 195, 247, { size: 11, font: 'serif', color: p.dark, spacing: 0 });
}

const files = folders(), harp = lyre(), stick = cane(), tray = cups();

export default {
  id: 'limbo',
  name: 'Limbus',
  short: 'LIMBVS',
  toward: 'AD LIMBVM',
  circle: 1,
  roman: 'I',
  quota: 22,
  phenomenon: 'limbo',
  bossRoom: false,
  card: { kicker: 'CIRCVLVS I · LIMBVS', line: '«Sine spe vivimus in desiderio.»' },
  floor,
  props: [
    { id: 'mesa-limbo', rect: [152, 232, 86, 22], draw: councilTable },
    { id: 'columna-oeste', circle: [92, 520, 14], draw: (c, p) => pillar(c, p, 92, 520, 14, true) },
    { id: 'columna-este', circle: [298, 520, 14], draw: (c, p) => pillar(c, p, 298, 520, 14, true) },
  ],
  civilians: [
    role('burocrata', 'Scriba neuter', 'Scriba sine Parte', 'A', {
      tone: 186, width: 24, style: 'suit', hair: 78, glasses: true, carry: true, effigy: 'hood',
      accessories: [files, clipboard()], relic: 'limbo-carpetas',
    }),
    role('poeta', 'Poeta tepidus', 'Umbra Laureata', 'D', {
      tone: 214, width: 23, hem: 20, hair: 48, carry: true, effigy: 'halo',
      accessories: [laurel(), harp], relic: 'limbo-lira', scale: 0.285,
    }),
    role('filosofo', 'Sapiens sine fide', 'Imago Ambulans', 'C', {
      tone: 122, width: 29, hem: 22, lean: 7, hair: 196, beard: true, stride: 0.62, effigy: 'skull',
      accessories: [stick, grimoire()], relic: 'limbo-baston', scale: 0.295, pool: 'big',
    }),
    role('becario', 'Nuntius limbi', 'Pincerna Fumi', 'B', {
      tone: 224, width: 20, hair: 18, shoes: 'sneaker', stride: 1.28, carry: true, effigy: 'horns',
      accessories: [tray, lanyard()], relic: 'limbo-cafes', scale: 0.272,
    }),
    role('satira', 'Satura marmorea', 'Statua Inquieta', 'A', {
      tone: 156, width: 22, style: 'vest', bun: true, hair: 140, carry: true, effigy: 'lens',
      accessories: [laurel(), phone()], cut: 'trans',
    }),
  ],
  parts: {
    'limbo-carpetas': { at: [10, -8], draw: partOf(files) },
    'limbo-lira': { at: [12, -12], draw: partOf(harp) },
    'limbo-baston': { at: [12, 4], draw: (c, p) => at(c, 0, -20, 1, -0.34, () => partOf(stick)(c, p)) },
    'limbo-cafes': { at: [13, -8], draw: partOf(tray) },
  },
  mix: [
    [0, { burocrata: 28, poeta: 18, filosofo: 12, becario: 24, satira: 18 }],
    [18, { burocrata: 22, poeta: 24, filosofo: 20, becario: 20, satira: 14 }],
  ],
  spawns: [[116, 128, 158, 0], [34, 340, 0, 110], [356, 340, 0, 110], [122, 742, 146, 0]],
  population: {
    n: 9,
    at: [
      [118, 308, 'burocrata'], [272, 308, 'poeta'], [195, 346, 'satira'], [120, 424],
      [270, 424, 'filosofo'], [195, 488, 'becario'], [152, 578], [238, 578], [195, 658, 'poeta'], [118, 690], [272, 690],
    ],
  },
  edges: 'NSEW',
  forms: [[0, { marcha: 2, estampida: 2 }], [22, { marcha: 2, estampida: 2, corro: 1 }]],
  police: { mouths: { N: [195, 90, pi], S: [195, 814, 0], W: [18, 430, pi / 2], E: [372, 430, -pi / 2] }, tape: { x: 42, y0: 368, y1: 494 } },
  exits: [{ side: 'E', to: 'lujuria', at: 420 }],
  reveal: revealNote('CIRCVLVS I · ACTA', 'Nec salvati nec damnati: exspectant.', (c, p) => {
    oval(c, 0, 0, 14, 14, p.paper);
    stroke(c, 'M-13 2Q-11 -12 0 -13Q11 -12 13 2M-10 -4l-4 -4M10 -4l4 -4M0 -13v-5M-8 6H8', p.dark, 1.15);
    label(c, 'I', 0, 4, { size: 11, font: 'serif', color: p.ink, spacing: 0 });
  }),
};
