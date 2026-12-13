import {
  at, box, brochure, cane, chair, clipboard, door, flatcap, grid, hatchRect, label, oval, panel,
  partOf, passbook, patch, revealNote, role, seal, shade, shape, specks, stroke, pi, tau,
} from './kit.js';

function vault(c, p) {
  panel(c, p, 83, 91, 224, 173, 0.19);
  for (const x of [100, 290]) for (const y of [113, 141, 169, 197, 225, 251]) {
    oval(c, x, y, 3.2, 3.2, p.dark);
    stroke(c, `M${x - 1.6} ${y + 1.6}l3.2 -3.2`, p.paper, 0.66);
  }
  for (const [r, fill] of [[73, p.dark], [70, p.paper], [65, p.ink], [62, p.paper], [53, p.dark], [51, p.paper]]) {
    oval(c, 195, 176, r, r, fill);
  }
  c.save();
  c.beginPath(); c.arc(195, 176, 50, 0, tau); c.clip();
  hatchRect(c, p, 198, 122, 54, 110, 1.8, -0.5, 0.19);
  c.restore();
  for (let i = 0; i < 24; i++) {
    const a = i * tau / 24;
    at(c, 195, 176, 1, a, () => {
      oval(c, 58, 0, 1.5, 1.5, p.dark);
      if (p.hot) shape(c, 'M49 -3l-10 3 10 3Z', p.ink);
      else stroke(c, 'M66 0h3', p.dark, 0.75);
    });
  }
  for (const y of [150, 203]) {
    panel(c, p, 246, y - 10, 30, 20, 0.13);
    stroke(c, `M255 ${y - 7}v14m9 -14v14`, p.dark, 1);
  }
  if (p.hot) seal(c, p, 195, 176, 31, 16);
  else {
    oval(c, 195, 176, 25, 25, p.ink);
    oval(c, 195, 176, 22, 22, p.paper);
    oval(c, 195, 176, 18, 18, p.dark);
    oval(c, 195, 176, 16, 16, p.paper);
    for (let i = 0; i < 5; i++) at(c, 195, 176, 1, i * tau / 5, () => {
      stroke(c, 'M1 0h20', p.dark, 3.2);
      stroke(c, 'M5 -0.5h15', p.paper, 0.7);
    });
    oval(c, 195, 176, 7, 7, p.ink);
    oval(c, 194, 175, 3, 3, p.paper);
  }
  label(c, p.hot ? 'CÁMARA DEL DÉBITO ETERNO' : 'CÁMARA ACORAZADA', 195, 280, { size: 9, color: p.dark });
}

function teller(c, p, x, i) {
  panel(c, p, x, 323, 83, 38, 0.17);
  shape(c, `M${x + 7} 326h69v17h-69Z`, p.paper, p.dark, 0.85);
  stroke(c, `M${x + 11} 338h62m-53 -9h12m34 0h-10m-15 17v12M${x + 7} 354h69`, p.ink, 0.65);
  box(c, x + 34, 340, 16, 8, p.ink);
  label(c, String(i).padStart(2, '0'), x + 42, 347, { size: 6, color: p.paper, spacing: 0 });
  chair(c, p, x + 43, 309, 8, pi);
  if (p.hot) seal(c, p, x + 42, 331, 6, 8);
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  grid(c, p.ink, 0, 0, 390, 844, 39, 0.6, 0.24);
  shade(c, 'M0 0H390V90H0ZM0 761H390V844H0ZM0 141H58V375H0ZM333 141H390V375H333Z', p, 2.45, 0.63, 0.14);
  c.save();
  c.globalAlpha *= 0.38;
  for (let y = 390; y < 760; y += 39) for (let x = 0; x <= 390; x += 39) {
    shape(c, `M${x} ${y - 4}l4 4 -4 4 -4 -4Z`, p.ink);
  }
  for (const [x, y] of [[40, 390], [54, 618], [313, 390], [321, 717], [201, 740]]) {
    stroke(c, `M${x} ${y}l11 -7 7 3 8 -4 13 3m-28 -2l3 -4`, p.ink, 0.55);
  }
  c.restore();
  vault(c, p);
  for (const [i, x] of [34, 153, 272].entries()) teller(c, p, x, i + 1);
  for (const y of [383, 395, 463, 475, 761, 775]) stroke(c, `M0 ${y}H390`, p.ink, 0.65);
  door(c, p, 383, 430, 92, 'E');
  door(c, p, 7, 430, 92, 'W');
  for (const s of [1, -1]) at(c, s > 0 ? 56 : 334, 538, s, 0, () => {
    stroke(c, 'M0 0q28 10 56 0M0 60q28 7 56 0M0 120q28 10 56 0', p.ink, 1.45);
    for (const y of [0, 60, 120]) for (const x of [0, 56]) {
      oval(c, x, y + 3, 6, 4, p.ink);
      oval(c, x, y, 3, 3, p.paper);
      if (p.hot) shape(c, `M${x - 2} ${y}l2 -7 2 7Z`, p.ink);
    }
    stroke(c, 'M68 20v17m-4 -5 4 5 4 -5M68 81v17m-4 -5 4 5 4 -5', p.ink, 0.7);
  }, 1);
  for (const x of [59, 331]) {
    panel(c, p, x - 27, 699, 54, 36, 0.095);
    label(c, p.hot ? 'DEBE' : 'TURNO', x, 712, { size: 7, spacing: 0.6, color: p.dark });
    label(c, p.hot ? '∞' : '087', x, 729, { size: 15, font: 'serif', spacing: 0, color: p.dark });
  }
  label(c, p.hot ? 'GABELA Y CENIZA' : 'BANCO DEL SALDO', 195, 801, { size: 13, spacing: 2, color: p.dark });
  specks(c, p.ink, 15, 300, 360, 480, 640, 67, 0.2);
}

const leaflet = brochure('7 %'), book = passbook(), stick = cane();

export default {
  id: 'banco', name: 'Banco', short: 'BANCO',
  card: { kicker: 'Banco del Saldo', line: 'Ventanillas · sala de espera · caja fuerte' },
  floor,
  props: [{ id: 'bandeja-ventanilla', rect: [170, 342, 49, 12] }],
  civilians: [
    role('director', 'Director de sucursal', 'El Tesorero de la Gabela', 'D', {
      tone: 49, width: 30, style: 'suit', hair: 172, glasses: true, carry: true, effigy: 'crown', accessories: [book], relic: 'banco-libreta', scale: 0.294,
    }),
    role('preferentes', 'Comercial de preferentes', 'La Vendedora de Sellos', 'B', {
      tone: 192, width: 22, hem: 17, style: 'suit', hair: 47, bun: true, carry: true, stride: 1.15, effigy: 'lens', accessories: [leaflet], relic: 'banco-folleto', cut: 'trans',
    }),
    role('vigilante', 'Guardia de seguridad', 'El Cancerbero de Caja', 'C', {
      tone: 65, width: 32, style: 'vest', shoes: 'boot', hair: 9, stride: 0.7, effigy: 'horns', accessories: [flatcap(), patch('VIGILANCIA')], scale: 0.294, pool: 'big',
    }),
    role('jubilado', 'Jubilado de la cola', 'El Peregrino del Turno', 'A', {
      tone: 151, width: 25, hem: 22, lean: 9, tilt: 0.2, headY: -67, hair: 203, stride: 0.58, effigy: 'hood', accessories: [flatcap(), stick, clipboard()], relic: 'banco-baston', scale: 0.275,
    }),
  ],
  parts: {
    'banco-folleto': { at: [13, -11], draw: partOf(leaflet) },
    'banco-libreta': { at: [13, -10], draw: partOf(book) },
    'banco-baston': { at: [12, 4], draw: (c, p) => at(c, 0, -21, 1, -0.34, () => partOf(stick)(c, p)) },
  },
  mix: [[0, { director: 14, preferentes: 30, vigilante: 12, jubilado: 44 }],
    [22, { director: 24, preferentes: 27, vigilante: 27, jubilado: 22 }]],
  spawns: [[102, 295, 182, 0], [30, 409, 0, 55], [134, 749, 120, 0], [349, 576, 0, 86]],
  population: { n: 9, at: [[89, 291, 'vigilante'], [298, 292, 'director'], [58, 405, 'preferentes'], [123, 481, 'jubilado'],
    [61, 511], [118, 573], [63, 632], [268, 501], [311, 552], [268, 621], [195, 723]] },
  edges: 'NWS',
  forms: [[0, { marcha: 4, estampida: 1 }], [28, { marcha: 3, estampida: 1, corro: 1 }]],
  police: { mouths: { N: [52, 94, pi], S: [195, 811, 0], W: [18, 430, pi / 2], E: [372, 430, -pi / 2] }, tape: { x: 41, y0: 368, y1: 494 } },
  exits: [{ side: 'E', to: 'calle', at: 430 }],
  reveal: revealNote('RESGUARDO DE TURNO', 'El 086 se acaba de ir.', (c, p) => {
    shape(c, 'M-16 -9h32v5q-5 4 0 8v5h-32v-5q5 -4 0 -8Z', p.paper, p.ink, 1.1);
    label(c, '087', 0, 4, { color: p.dark, spacing: 0.5, size: 12 });
  }),
};
