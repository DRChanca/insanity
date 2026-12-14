// Círculo IX · Cocito (Sala de Jefe · Lucifer) — Gran lago helado concéntrico dividido en las
// cuatro zonas de la traición (Caína, Antenora, Ptolomea y Judeca) con grietas radiales. Sin
// salida física: el descenso concluye al derrotar al emperador del doloroso reino.
import {
  at, box, chain, cracks, entryArch, goblet, iceShard, label, oval, panel, partOf, radialCrack,
  revealNote, role, seal, serpent, shade, shape, spear, specks, stroke, titleBand, pi, tau,
} from './kit.js';

function iceSpire(c, p, x, y) {
  const d = `M${x} ${y - 16}L${x + 12} ${y - 5}L${x + 9} ${y + 12}L${x} ${y + 16}L${x - 10} ${y + 11}L${x - 12} ${y - 6}Z`;
  shape(c, d, p.paper, p.dark, 1.35);
  shade(c, d, p, 1.9, -0.55, 0.22);
  stroke(c, `M${x} ${y - 15}V${y + 15}M${x - 11} ${y - 5}L${x + 9} ${y + 11}M${x + 11} ${y - 5}L${x - 9} ${y + 10}`, p.ink, 0.8);
  if (p.hot) seal(c, p, x, y, 6.5, 8);
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  const cx = 195, cy = 480;
  // Borde de abismo helado alrededor del lago
  shade(c, 'M0 0H390V116H0ZM0 762H390V844H0Z', p, 2.2, -0.7, 0.16);
  // Borde norte cerrado: muro de hielo sin salida física (se llega por el Sur, desde la Fraude)
  titleBand(c, p, 'FINIS ABYSSI · NVLLVS EXITVS', 'IMPERATOR REGNI DOLOROSI');
  cracks(c, p.dark, ['M18 132l58 -10 52 12 66 -9 68 11 56 -12 54 10'], 1.1, 0.7);
  // Cuatro anillos concéntricos de Cocito: Caína, Antenora, Ptolomea, Judeca
  for (const [r, lw, a] of [[310, 0.7, 0.3], [240, 0.9, 0.38], [170, 1.15, 0.46], [104, 1.4, 0.56], [48, 1.6, 0.7]]) {
    c.save(); c.globalAlpha *= a;
    c.beginPath(); c.arc(cx, cy, r, 0, tau);
    c.strokeStyle = r <= 104 ? p.dark : p.ink;
    c.lineWidth = lw; c.stroke();
    c.restore();
  }
  // Sombreo cristalino en anillos alternos
  shade(c, `M${cx - 240} ${cy}A240 240 0 1 0 ${cx + 240} ${cy}A240 240 0 1 0 ${cx - 240} ${cy}ZM${cx - 170} ${cy}A170 170 0 1 1 ${cx + 170} ${cy}A170 170 0 1 1 ${cx - 170} ${cy}Z`, p, 3.2, 0.65, 0.085);
  shade(c, `M${cx - 104} ${cy}A104 104 0 1 0 ${cx + 104} ${cy}A104 104 0 1 0 ${cx - 104} ${cy}ZM${cx - 48} ${cy}A48 48 0 1 1 ${cx + 48} ${cy}A48 48 0 1 1 ${cx - 48} ${cy}Z`, p, 2.5, -0.55, p.hot ? 0.16 : 0.1);
  // Grietas radiales profundas saliendo del centro donde yace Lucifer
  radialCrack(c, p.dark, cx, cy, 44, 300, 16, 909, p.hot ? 1.1 : 0.82);
  radialCrack(c, p.ink, cx, cy, 18, 130, 8, 991, 0.72);
  // Siluetas heladas atrapadas bajo la placa de hielo
  c.save(); c.globalAlpha *= 0.34;
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8 + 0.35, r = 136 + (i % 2) * 66;
    const fx = cx + Math.cos(a) * r, fy = cy + Math.sin(a) * r;
    oval(c, fx, fy, 6, 8, p.ink, a);
    oval(c, fx - 2, fy - 2, 1.3, 1.3, p.paper);
    oval(c, fx + 2, fy - 2, 1.3, 1.3, p.paper);
  }
  c.restore();
  // Sello central de Judeca (trono helado de Lucifer)
  if (p.hot) {
    seal(c, p, cx, cy, 34, 18);
    for (let i = 0; i < 3; i++) {
      const a = -pi / 2 + i * tau / 3;
      seal(c, p, cx + Math.cos(a) * 68, cy + Math.sin(a) * 68, 10, 8);
    }
  } else {
    oval(c, cx, cy, 32, 32, p.paper);
    c.beginPath(); c.arc(cx, cy, 32, 0, tau); c.strokeStyle = p.dark; c.lineWidth = 1.4; c.stroke();
    stroke(c, `M${cx - 24} ${cy}H${cx + 24}M${cx} ${cy - 24}V${cy + 24}M${cx - 17} ${cy - 17}L${cx + 17} ${cy + 17}M${cx + 17} ${cy - 17}L${cx - 17} ${cy + 17}`, p.ink, 0.9);
  }
  // Nombres de las cuatro zonas grabados en el hielo
  label(c, 'CAINA', cx, 198, { size: 7.5, color: p.ink, spacing: 2, alpha: 0.65 });
  label(c, 'ANTENORA', cx, 266, { size: 7.5, color: p.ink, spacing: 2, alpha: 0.65 });
  label(c, 'PTOLOMAEA', cx, 336, { size: 7.5, color: p.ink, spacing: 2, alpha: 0.65 });
  label(c, 'IVDECCA', cx, 424, { size: 7.5, color: p.dark, spacing: 2, alpha: 0.78 });
  // Entrada por el Sur (la Fraude sale por arriba)
  entryArch(c, p, 'S', 'INTROITVS · IX COCYTVS', 'REGNVM DOLOROSVM');
  specks(c, p.ink, 16, 120, 358, 636, 520, 909, 0.16);
}

const shard = iceShard(), pike = spear(), cup = goblet(), links = chain();

export default {
  id: 'cocito',
  name: 'Cocytus',
  short: 'COCYTVS',
  toward: 'AD COCYTVM',
  circle: 9,
  roman: 'IX',
  quota: 0,
  bossRoom: true,
  phenomenon: 'cocito',
  card: { kicker: 'CIRCVLVS IX · COCYTVS', line: '«Imperator regni dolorosi.»' },
  floor,
  props: [
    { id: 'esquirla-w', circle: [90, 260, 13], draw: (c, p) => iceSpire(c, p, 90, 260) },
    { id: 'esquirla-e', circle: [300, 260, 13], draw: (c, p) => iceSpire(c, p, 300, 260) },
  ],
  civilians: [
    role('caina', 'Proditor Cainae', 'Fratricida Gelidus', 'A', {
      tone: 214, width: 24, hem: 18, hair: 186, carry: true, effigy: 'ice',
      accessories: [shard, links], relic: 'cocito-esquirla',
    }),
    role('antenora', 'Proditor Antenorae', 'Transfuga Pruinae', 'B', {
      tone: 162, width: 25, style: 'vest', shoes: 'boot', hair: 48, stride: 1.28, effigy: 'skull',
      accessories: [pike, shard], relic: 'cocito-lanza', cut: 'trans',
    }),
    role('ptolomea', 'Proditor Ptolomaeae', 'Hospes Glaciei', 'D', {
      tone: 188, width: 25, style: 'suit', hair: 120, carry: true, effigy: 'hood',
      accessories: [cup, shard], relic: 'cocito-copa', scale: 0.288,
    }),
    role('judeca', 'Umbra Iudeccae', 'Echo Imperatoris', 'C', {
      tone: 64, width: 31, hem: 22, shoes: 'boot', hair: 202, stride: 0.66, effigy: 'ice',
      accessories: [links, serpent()], relic: 'cocito-cadena', scale: 0.298, pool: 'big',
    }),
  ],
  parts: {
    'cocito-esquirla': { at: [10, -14], draw: partOf(shard) },
    'cocito-lanza': { at: [11, -18], draw: partOf(pike) },
    'cocito-copa': { at: [12, -10], draw: partOf(cup) },
    'cocito-cadena': { at: [8, -6], draw: partOf(links) },
  },
  mix: [
    [0, { caina: 30, antenora: 28, ptolomea: 24, judeca: 18 }],
    [18, { caina: 20, antenora: 30, ptolomea: 24, judeca: 26 }],
  ],
  spawns: [[102, 134, 186, 0], [32, 340, 0, 140], [358, 340, 0, 140], [116, 720, 158, 0]],
  population: {
    n: 8,
    at: [
      [112, 336, 'caina'], [278, 336, 'antenora'], [96, 480, 'ptolomea'], [294, 480, 'judeca'],
      [126, 616, 'caina'], [264, 616, 'antenora'], [195, 654, 'judeca'], [195, 346, 'ptolomea'],
    ],
  },
  edges: 'NSEW',
  forms: [[0, { marcha: 2, estampida: 2, corro: 1 }], [18, { marcha: 1, estampida: 2, corro: 3 }]],
  police: { mouths: { N: [195, 92, pi], S: [195, 790, 0], W: [18, 460, pi / 2], E: [372, 460, -pi / 2] }, tape: { x: 42, y0: 396, y1: 524 } },
  exits: [],
  reveal: revealNote('CIRCVLVS IX · COCYTVS', 'Hinc exivimus iterum visuri stellas.', (c, p) => {
    for (const r of [14, 9, 4]) {
      c.beginPath(); c.arc(0, 0, r, 0, tau);
      c.strokeStyle = p.dark; c.lineWidth = r === 14 ? 1.15 : 0.7; c.stroke();
    }
    stroke(c, 'M-15 0H15M0 -15V15M-11 -11L11 11M11 -11L-11 11', p.ink, 0.85);
  }),
};
