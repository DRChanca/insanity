import {
  at, box, chair, clipboard, cups, desk, door, folders, grid, hatchRect, headset, label, lanyard,
  laptop, oval, panel, partOf, phone, plant, revealNote, role, seal, shade, shape, specks, stroke, pi,
} from './kit.js';

function workstation(c, p, x, y, mirror) {
  at(c, x, y, mirror, 0, () => {
    desk(c, p, 0, 0, 73, 28, { monitor: !p.hot, papers: true });
    chair(c, p, 36, 43, 9.5, pi);
    stroke(c, 'M-6 55H70v-11m-54 -23h9m31 -2h8', p.ink, 0.75);
    if (p.hot) {
      shape(c, 'M25 5q6 -7 12 -3q6 -4 12 3v15q-6 -4 -12 0q-6 -4 -12 0Z', p.paper, p.dark, 0.95);
      stroke(c, 'M37 3v17M28 9l6 1m-6 3l6 1m6 -4l6 -1m-6 5l6 -1', p.ink, 0.65);
      oval(c, 37, 10, 2.4, 2.4, p.dark);
    } else {
      shape(c, 'M53 7h12v8H53Z', p.paper, p.ink, 0.6);
      stroke(c, 'M54 9h9m-9 2h7m-7 2h5', p.ink, 0.55);
    }
  }, 1);
}

function coffee(c, p) {
  panel(c, p, 283, 662, 79, 45, 0.13);
  shape(c, 'M289 668h59v26h-59Z', p.paper, p.dark, 1);
  panel(c, p, 294, 672, 26, 19, 0.27);
  stroke(c, 'M296 678h22m-20 1v7m4 -7v7m4 -7v7m4 -7v7m4 -7v7', p.ink, 0.7);
  for (const x of [328, 339]) {
    oval(c, x, 682, 5, 5, p.ink);
    oval(c, x, 682, 3.5, 3.5, p.paper);
    stroke(c, `M${x + 5} 680q5 2 0 4`, p.dark, 0.75);
    if (p.hot) stroke(c, `M${x} 676q-5 -7 1 -11q4 -3 1 -8`, p.ink, 1.1);
  }
  label(c, p.hot ? 'CÁLICES' : 'CAFÉ', 320, 722, { color: p.ink, size: 8 });
}

function copier(c, p) {
  panel(c, p, 34, 660, 67, 55, 0.18);
  shape(c, 'M39 666H94V692H39ZM43 696H91V708H43Z', p.paper, p.dark, 0.85);
  stroke(c, 'M46 671h31v14H46ZM47 704h39M60 697h14', p.ink, 0.75);
  for (const x of [81, 85, 89]) oval(c, x, 684, 1.1, 1.1, p.ink);
  for (let i = 0; i < 4; i++) {
    shape(c, `M${64 + i * 3} ${692 + i * 3}l16 2 -3 18 -16 -2Z`, p.paper, p.dark, 0.7);
    stroke(c, `M${66 + i * 3} ${697 + i * 3}l11 1m-11 3l8 1`, p.ink, 0.65);
  }
  if (p.hot) seal(c, p, 61, 677, 8);
}

function floor(c, p) {
  box(c, 0, 0, 390, 844, p.paper);
  grid(c, p.ink, 0, 0, 390, 844, 26, 0.48, 0.2);
  shade(c, 'M0 0H390V98H0ZM0 408H390V465H0ZM0 765H390V844H0Z', p, 3.6, 0.67, 0.072);
  for (const x of [20, 294]) for (const y of [265, 481]) {
    hatchRect(c, p, x, y, 76, 158, 3, -0.65, 0.055);
    stroke(c, `M${x} ${y + 136}V${y}h76v14m0 118v26h-64`, p.ink, 0.8);
    for (let j = 0; j < 3; j++) box(c, x + 7 + j * 6, y + 9, 3, 5, p.ink);
  }
  for (const [x, mirror] of [[43, 1], [347, -1]]) {
    workstation(c, p, x, 289, mirror);
    workstation(c, p, x + mirror * 19, 362, mirror);
    workstation(c, p, x + mirror * 19, 500, mirror);
    workstation(c, p, x, 573, mirror);
    plant(c, p, x, 234, 13, x);
    plant(c, p, x - mirror * 4, 747, 14, x + 2);
    stroke(c, `M${x - mirror * 25} 185v199m0 103v158`, p.ink, 0.7);
  }
  panel(c, p, 97, 104, 196, 126, 0.055);
  stroke(c, 'M103 106v113h61m62 0h61V106M109 118h172', p.ink, 0.72);
  for (const x of [107, 282]) {
    box(c, x - 3, 131, 6, 72, p.paper);
    stroke(c, `M${x} 132v71m-2 -23h4m-4 -24h4`, p.ink, 0.85);
  }
  label(c, p.hot ? 'CONCILIO DE OBJETIVOS' : 'SALA DE REUNIONES', 195, 115, { size: 8, color: p.dark });
  stroke(c, 'M0 404H126m138 0h126M0 459H126m138 0h126M146 458v312m98 -312v312', p.ink, 0.7);
  door(c, p, 7, 430, 80, 'W');
  door(c, p, 383, 430, 80, 'E');
  for (const [x, y] of [[139, 321], [243, 321], [138, 539], [247, 539]]) {
    box(c, x, y, 9, 5, p.paper);
    stroke(c, `M${x} ${y}h9v5h-9Zm3 1v3m3 -3v3`, p.ink, 0.63);
  }
  copier(c, p); coffee(c, p);
  label(c, p.hot ? 'TODO ARDE EN TIEMPO REAL' : 'PLANTA 04 · OPERACIONES', 195, 802, { size: 10, color: p.dark, spacing: 1.2 });
  specks(c, p.ink, 14, 88, 362, 731, 580, 41, 0.16);
}

function meeting(c, p) {
  oval(c, 197, 175, 47, 28, p.ink);
  oval(c, 195, 171, 45, 26, p.paper);
  c.save();
  c.globalAlpha *= 0.5;
  hatchRect(c, p, 167, 162, 58, 18, 1.6, 0.72, 0.32);
  c.restore();
  for (let i = 0; i < 8; i++) {
    const a = i * pi / 4;
    chair(c, p, 195 + 59 * Math.cos(a), 171 + 34 * Math.sin(a), 7.5, a - pi / 2);
    if (p.hot) seal(c, p, 195 + 29 * Math.cos(a), 171 + 18 * Math.sin(a), 4, 6);
    else at(c, 195 + 31 * Math.cos(a), 171 + 17 * Math.sin(a), 1, a, () => {
      shape(c, 'M-4 -5H4V5H-4Z', p.paper, p.ink, 0.65);
      stroke(c, 'M-2 -2h4m-4 3h3', p.ink, 0.55);
    });
  }
}

const tray = cups(), computer = laptop(), head = headset();

export default {
  id: 'oficinas', name: 'Oficinas', short: 'OFICINAS',
  card: { kicker: 'Planta 04', line: 'Operaciones · café · reuniones' },
  floor,
  props: [{ id: 'mesa-reuniones', rect: [154, 165, 82, 12], draw: meeting }],
  civilians: [
    role('becario', 'Becario del café', 'El Copero del Humo', 'B', {
      tone: 221, width: 20, hair: 14, shoes: 'sneaker', stride: 1.3, carry: true, effigy: 'horns', accessories: [tray, lanyard()], relic: 'oficinas-cafes', scale: 0.272,
    }),
    role('jefe', 'Jefe de departamento', 'El Azote de los Plazos', 'C', {
      tone: 61, width: 31, hem: 17, style: 'suit', hair: 196, beard: true, stride: 0.62, effigy: 'crown', accessories: [folders()], scale: 0.296, pool: 'big',
    }),
    role('comercial', 'Comercial con diadema', 'La Voz de las Mil Llamadas', 'D', {
      tone: 148, width: 22, style: 'vest', bun: true, hair: 19, effigy: 'mouth', accessories: [head, phone()], scale: 0.278,
    }),
    role('consultor', 'Consultor con portátil', 'El Lector de la Tabla', 'A', {
      tone: 91, width: 24, hem: 14, lean: 7, hair: 90, glasses: true, carry: true, effigy: 'lens', accessories: [computer], relic: 'oficinas-portatil',
    }),
    role('personal', 'Técnica de recursos humanos', 'La Auditora del Alma', 'A', {
      tone: 198, width: 24, style: 'suit', bun: true, hair: 65, carry: true, effigy: 'hood', accessories: [clipboard(), lanyard()], cut: 'trans',
    }),
  ],
  parts: {
    'oficinas-cafes': { at: [13, -8], draw: partOf(tray) },
    'oficinas-portatil': { at: [7, -13], draw: partOf(computer) },
  },
  mix: [[0, { becario: 28, jefe: 10, comercial: 16, consultor: 28, personal: 18 }],
    [18, { becario: 22, jefe: 22, comercial: 26, consultor: 18, personal: 12 }]],
  spawns: [[113, 109, 164, 0], [358, 392, 0, 76], [109, 766, 172, 0], [27, 415, 0, 31]],
  population: { n: 9, at: [[125, 245, 'personal'], [264, 243, 'jefe'], [91, 340, 'consultor'], [281, 340, 'comercial'],
    [195, 279], [190, 363], [310, 452], [101, 553], [199, 568, 'becario'], [297, 556], [212, 700]] },
  edges: 'NSE',
  forms: [[0, { marcha: 2, estampida: 2 }], [23, { marcha: 1, estampida: 3, corro: 1 }]],
  police: { mouths: { N: [194, 90, pi], S: [195, 811, 0], W: [18, 430, pi / 2], E: [372, 430, -pi / 2] }, tape: { x: 41, y0: 369, y1: 494 } },
  exits: [{ side: 'W', to: 'calle', at: 430 }],
  reveal: revealNote('ACTA DE REUNIÓN', 'Se acuerda otra reunión.', (c, p) => {
    box(c, -14, -9, 23, 16, p.ink);
    oval(c, -2.5, -9, 11.5, 4.5, p.dark);
    oval(c, -2.5, -9, 8, 2, p.paper);
    stroke(c, 'M9 -7q12 2 1 11M-16 9h31', p.ink, 1.1);
  }),
};
