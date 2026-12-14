// Círculo IV · Avaricia — Inspirado en la bóveda bancaria: cámara de Pluto, montañas de monedas,
// carriles opuestos donde avaros y pródigos chocan cargando sacos y bloques de piedra.
import {
  at, box, brochure, cane, chair, coinSack, entryArch, exitGate, flatcap, glasses, grid, hatchRect,
  label, oval, panel, partOf, passbook, patch, revealNote, role, scale, seal, shade,
  shape, specks, stroke, pi, tau,
} from './kit.js';

function vault(c, p) {
  panel(c, p, 84, 126, 222, 162, 0.18);
  for (const x of [100, 290]) for (const y of [144, 174, 204, 234, 264]) {
    oval(c, x, y, 3, 3, p.dark);
    stroke(c, `M${x - 1.5} ${y + 1.5}l3 -3`, p.paper, 0.65);
  }
  for (const [r, fill] of [[66, p.dark], [63, p.paper], [58, p.ink], [55, p.paper], [46, p.dark], [44, p.paper]]) {
    oval(c, 195, 206, r, r, fill);
  }
  for (let i = 0; i < 20; i++) {
    const a = i * tau / 20;
    at(c, 195, 206, 1, a, () => {
      oval(c, 51, 0, 1.4, 1.4, p.dark);
      if (p.hot) shape(c, 'M43 -2.6l-9 2.6 9 2.6Z', p.ink);
    });
  }
  if (p.hot) seal(c, p, 195, 206, 28, 16);
  else {
    oval(c, 195, 206, 22, 22, p.ink);
    oval(c, 195, 206, 18, 18, p.paper);
    for (let i = 0; i < 5; i++) at(c, 195, 206, 1, i * tau / 5, () => stroke(c, 'M2 0h16', p.dark, 2.8));
    oval(c, 195, 206, 6, 6, p.ink);
    oval(c, 194, 205, 2.5, 2.5, p.paper);
  }
  label(c, p.hot ? 'CAMERA DEBITI AETERNI' : 'THESAVRVS PLVTONIS', 195, 304, { size: 8.5, color: p.dark });
}

function coinMound(c, p, x, y) {
  oval(c, x + 3, y + 4, 18, 18, p.ink);
  oval(c, x, y, 16, 16, p.paper);
  c.beginPath(); c.arc(x, y, 16, 0, tau); c.strokeStyle = p.dark; c.lineWidth = 1.25; c.stroke();
  for (const [ox, oy, r] of [[-5, -4, 5.5], [6, -3, 5], [0, 5, 6], [-7, 5, 4.5], [7, 6, 4.5], [0, -1, 5.5]]) {
    oval(c, x + ox, y + oy, r, r, p.paper);
    c.beginPath(); c.arc(x + ox, y + oy, r, 0, tau); c.strokeStyle = p.dark; c.lineWidth = 0.8; c.stroke();
    if (p.hot) oval(c, x + ox, y + oy, 1.4, 1.4, p.dark);
  }
  if (p.hot) seal(c, p, x, y, 7, 8);
}

function bullionBlock(c, p) {
  panel(c, p, 152, 338, 86, 18, 0.24);
  for (let i = 0; i < 3; i++) {
    const bx = 160 + i * 24;
    shape(c, `M${bx} 342h20v10h-20Z`, p.paper, p.dark, 0.9);
    stroke(c, `M${bx + 3} 347h14`, p.ink, 0.7);
  }
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  grid(c, p.ink, 0, 0, 390, 844, 39, 0.58, 0.23);
  shade(c, 'M0 0H390V116H0ZM0 756H390V844H0ZM0 126H58V358H0ZM332 126H390V358H332Z', p, 2.45, 0.63, 0.14);
  exitGate(c, p, 'N', 'DESCENSVS · V IRA', 'AD STYGEM');
  at(c, 0, 24, 1, 0, () => vault(c, p)); // la bóveda baja para dejar el umbral Norte despejado
  // Arcos enfrentados de avaros y pródigos chocando en la nave
  c.save();
  c.globalAlpha *= 0.45;
  for (const r of [96, 126, 156]) {
    c.beginPath(); c.arc(195, 560, r, 0, tau);
    c.strokeStyle = p.ink; c.lineWidth = r === 126 ? 1.6 : 0.7; c.stroke();
  }
  for (const s of [-1, 1]) {
    stroke(c, `M${195 + s * 66} 442q${s * 24} 18 0 36m${-s * 4} -7l4 7 6 -4`, p.dark, 1.1);
    stroke(c, `M${195 + s * 66} 678q${s * 24} -18 0 -36m${-s * 4} 7l4 -7 6 4`, p.dark, 1.1);
  }
  c.restore();
  // Ventanillas de cambio y marcadores de deuda
  // ventanillas hacia el centro: la entrada Oeste (y 420) queda libre
  for (const x of [88, 228]) {
    panel(c, p, x, 388, 74, 32, 0.16);
    chair(c, p, x + 37, 376, 7.5, pi);
    label(c, p.hot ? 'DEBET ∞' : (x < 195 ? 'CONGERIT' : 'EFFVNDIT'), x + 37, 408, { size: 7.2, color: p.dark, spacing: 0.6 });
  }
  for (const x of [62, 328]) {
    panel(c, p, x - 28, 694, 56, 34, 0.1);
    label(c, p.hot ? 'DEBET' : 'RELIQVVM', x, 707, { size: 7, spacing: 0.6, color: p.dark });
    label(c, p.hot ? '∞' : '0,00', x, 723, { size: 13, font: 'serif', spacing: 0, color: p.dark });
  }
  entryArch(c, p, 'W', 'CIRCVLVS IV · AVARITIA', 'PONDVS PLVTONIS');
  specks(c, p.ink, 16, 290, 358, 464, 620, 404, 0.2);
}

const sack = coinSack(), bal = scale(), book = passbook(), stick = cane(), leaflet = brochure('∞ %');

export default {
  id: 'avaricia',
  name: 'Avaritia',
  short: 'AVARITIA',
  toward: 'AD AVARITIAM',
  circle: 4,
  roman: 'IV',
  quota: 28,
  phenomenon: 'avaricia',
  bossRoom: false,
  card: { kicker: 'CIRCVLVS IV · AVARITIA', line: '«Quid tenes? Quid effundis?»' },
  floor,
  props: [
    { id: 'boveda-bloque', rect: [152, 338, 86, 18], draw: bullionBlock },
    { id: 'montana-monedas-w', circle: [96, 560, 16], draw: (c, p) => coinMound(c, p, 96, 560) },
    { id: 'montana-monedas-e', circle: [294, 560, 16], draw: (c, p) => coinMound(c, p, 294, 560) },
  ],
  civilians: [
    role('avaro', 'Avarus sacci', 'Baiulus Plumbi', 'C', {
      tone: 62, width: 31, hem: 18, lean: 9, hair: 184, stride: 0.62, carry: true, effigy: 'horns',
      accessories: [sack, book], relic: 'avaricia-saco', scale: 0.296, pool: 'big',
    }),
    role('prodigo', 'Prodigus effusor', 'Iaculator Auri', 'B', {
      tone: 196, width: 22, hem: 16, style: 'suit', hair: 44, bun: true, carry: true, stride: 1.18, effigy: 'crown',
      accessories: [leaflet, bal], relic: 'avaricia-balanza', cut: 'trans',
    }),
    role('banquero', 'Praefectus aerarii', 'Thesaurarius Plutonis', 'D', {
      tone: 48, width: 29, style: 'suit', hair: 168, glasses: true, carry: true, effigy: 'crown',
      accessories: [book, glasses(false)], relic: 'avaricia-libreta', scale: 0.292,
    }),
    role('custodio', 'Custos thesauri', 'Cerberus Arcae', 'C', {
      tone: 66, width: 31, style: 'vest', shoes: 'boot', hair: 12, stride: 0.72, effigy: 'skull',
      accessories: [flatcap(), patch('PLVTO')], scale: 0.292,
    }),
    role('prestamista', 'Fenerator in agmine', 'Peregrinus Usurae', 'A', {
      tone: 152, width: 25, hem: 22, lean: 8, tilt: 0.18, headY: -68, hair: 200, stride: 0.64, effigy: 'hood',
      accessories: [flatcap(), stick, bal], relic: 'avaricia-baston', scale: 0.278,
    }),
  ],
  parts: {
    'avaricia-saco': { at: [10, -8], draw: partOf(sack) },
    'avaricia-balanza': { at: [12, -14], draw: partOf(bal) },
    'avaricia-libreta': { at: [13, -10], draw: partOf(book) },
    'avaricia-baston': { at: [12, 4], draw: (c, p) => at(c, 0, -21, 1, -0.34, () => partOf(stick)(c, p)) },
  },
  mix: [
    [0, { avaro: 26, prodigo: 26, banquero: 14, custodio: 12, prestamista: 22 }],
    [22, { avaro: 28, prodigo: 26, banquero: 20, custodio: 16, prestamista: 10 }],
  ],
  spawns: [[102, 314, 186, 0], [32, 434, 0, 88], [358, 434, 0, 88], [134, 742, 122, 0]],
  population: {
    n: 9,
    at: [
      [108, 318, 'custodio'], [282, 318, 'banquero'], [134, 444, 'avaro'], [256, 444, 'prodigo'],
      [195, 488, 'prestamista'], [148, 560], [242, 560], [132, 646, 'avaro'], [258, 646, 'prodigo'], [195, 706],
    ],
  },
  edges: 'NSEW',
  forms: [[0, { marcha: 3, estampida: 2 }], [24, { marcha: 2, estampida: 2, corro: 1 }]],
  police: { mouths: { N: [64, 94, pi], S: [195, 814, 0], W: [18, 430, pi / 2], E: [372, 430, -pi / 2] }, tape: { x: 42, y0: 368, y1: 494 } },
  exits: [{ side: 'N', to: 'ira', at: 195 }],
  reveal: revealNote('CIRCVLVS IV · RATIO', 'Omne aurum sub luna requiem non dat.', (c, p) => {
    stroke(c, 'M0 -13V12M-13 -9H13M-13 -9l-4 10h8l-4 -10M13 -9l-4 10h8l-4 -10M-7 12H7', p.dark, 1.1);
  }),
};
