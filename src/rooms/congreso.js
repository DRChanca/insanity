import {
  at, box, chain, chair, clipboard, door, earpiece, folders, label, mic, oval, panel, partOf,
  phone, pin, revealNote, role, seal, shade, shape, specks, stroke, pi,
} from './kit.js';

function lion(c, p, x, y, mirror) {
  at(c, x, y, mirror, 0, () => {
    panel(c, p, -31, -13, 62, 33, 0.13);
    shape(c, 'M-25 8Q-29 -2 -18 -8Q-10 -14 5 -10L13 -20Q20 -25 28 -17L29 -9L34 -4L30 1L20 0L19 7L31 8L32 13L12 14L3 9Q-14 16 -25 8Z', p.ink, p.dark, 1.1);
    stroke(c, 'M-24 6Q-37 -2 -30 -13Q-26 -17 -19 -15Q-14 -14 -18 -10M-20 5Q-11 0 -7 7M-19 9Q-11 12 -5 7M3 5L12 11H28M20 -2l5 -2 5 1M-29 17h57', p.paper, 1.1);
    for (let i = 0; i < 7; i++) stroke(c, `M${3 + i * 2.8} ${-5 - i * 1.8}q6 4 -1 9`, p.paper, 0.7);
    oval(c, 24, -10, 2.4, 1.7, p.paper);
    oval(c, 24.7, -10, 0.8, 0.9, p.dark);
    if (p.hot) seal(c, p, 16, -24, 9);
  });
}

function bench(c, p, x, y, angle) {
  at(c, x, y, 1, angle, () => {
    shape(c, 'M-15 -11Q0 -16 15 -11L17 4L-17 4Z', p.ink, p.dark, 0.8);
    shape(c, 'M-11 -7Q0 -10 11 -7L12 1H-12Z', p.paper);
    shape(c, 'M-17 5H17L14 12H-14Z', p.paper, p.dark, 0.85);
    stroke(c, 'M-13 9h26M-7 5v4M7 5v4', p.ink, 0.6);
    if (p.hot) {
      shape(c, 'M-15 -11l4 -8 3 6m16 0 3 -6 4 8', p.paper, p.ink, 0.75);
      oval(c, 0, -4, 3.2, 1.7, p.ink);
    } else oval(c, 9, 8, 1.4, 1.3, p.ink);
  });
}

function floor(c, p) {
  const title = p.hot ? 'CÁMARA DEL ÚLTIMO VOTO' : 'HEMICICLO';
  box(c, 0, 0, 390, 844, p.paper);
  shade(c, 'M0 0H390V176H0ZM0 680L110 704L84 844H0ZM390 680L280 704L306 844H390Z', p, 2.5, -0.75, 0.12);
  for (const x of [30, 78, 312, 360]) {
    panel(c, p, x - 11, 77, 22, 107, 0.13);
    for (let i = -6; i <= 6; i += 4) stroke(c, `M${x + i} 88v84`, p.ink, 0.56);
    box(c, x - 15, 173, 30, 8, p.paper);
    stroke(c, `M${x - 15} 173h30v8h-30Z`, p.dark, 0.9);
  }
  panel(c, p, 113, 92, 164, 52, 0.07);
  label(c, title, 195, 115, { size: 12, color: p.dark });
  label(c, p.hot ? 'Acta de condena' : 'Sesión extraordinaria', 195, 132, { size: 11, font: 'serif', italic: true, spacing: 0, color: p.ink });
  stroke(c, 'M0 184H390M0 189H390M0 196H390M0 691H390M0 696H390', p.ink, 0.85);
  shape(c, 'M148 192H242L273 677Q195 697 117 677Z', p.paper, p.ink, 0.75);
  shade(c, 'M155 192H235L257 678H133Z', p, 3.5, 0.6, 0.065);
  const a0 = 0.34, a1 = pi / 2 - 0.26;
  for (const mirror of [1, -1]) at(c, 195, 220, mirror, 0, () => {
    for (let row = 0; row < 5; row++) {
      const rx = 75 + row * 30, ry = 135 + row * 57;
      const x0 = rx * Math.sin(a0), y0 = ry * Math.cos(a0);
      const x1 = rx * Math.sin(a1), y1 = ry * Math.cos(a1);
      stroke(c, `M${x0 - 8} ${y0 + 17}A${rx + 13} ${ry + 17} 0 0 0 ${x1 + 13} ${y1 + 13}`, p.ink, 0.63);
      const n = 2 + Math.floor(row * 0.6);
      for (let i = 0; i < n; i++) {
        const a = a0 + (a1 - a0) * (i + 0.5) / n;
        bench(c, p, rx * Math.sin(a), ry * Math.cos(a), -Math.atan2(ry * Math.sin(a), rx * Math.cos(a)) * 0.65);
      }
    }
  }, 1);
  c.save();
  c.globalAlpha *= 0.39;
  for (const r of [28, 33, 48]) {
    c.beginPath(); c.ellipse(195, 577, r, r * 0.72, 0, 0, 2 * pi);
    c.strokeStyle = p.ink; c.lineWidth = r === 33 ? 2 : 0.65; c.stroke();
  }
  if (p.hot) seal(c, p, 195, 577, 23, 16);
  else stroke(c, 'M175 583l20 -17 20 17ZM181 583v9m9 -9v9m10 -9v9m9 -9v9m-31 0h34', p.ink, 1.2);
  c.restore();
  lion(c, p, 112, 746, 1);
  lion(c, p, 278, 746, -1);
  for (const y of [776, 787, 799, 812, 826]) stroke(c, `M148 ${y}H242`, p.ink, 0.7);
  door(c, p, 195, 817, 94, 'S');
  specks(c, p.ink, 19, 183, 352, 650, 540, 17, 0.2);
}

function tribune(c, p) {
  panel(c, p, 158, 194, 74, 34, 0.23);
  shape(c, 'M166 199H224L215 219H175Z', p.paper, p.dark, 1.2);
  stroke(c, 'M171 202h48M177 215h36', p.ink, 0.8);
  chair(c, p, 195, 181, 9, pi);
  if (p.hot) {
    seal(c, p, 195, 210, 8);
    for (const x of [170, 220]) shape(c, `M${x - 4} 213q-4 -9 4 -19q-1 6 4 10q3 6 0 9Z`, p.paper, p.dark, 0.9);
  } else {
    stroke(c, 'M180 210q0 -9 5 -10M210 210q0 -9 -5 -10', p.dark, 1.4);
    box(c, 190, 204, 10, 7, p.ink);
    stroke(c, 'M192 206h5m-5 2h4', p.paper, 0.55);
  }
}

const mobile = phone(), notes = folders(), microphone = mic();

export default {
  id: 'congreso',
  name: 'Congreso de los Diputados',
  short: 'CONGRESO',
  card: { kicker: 'Sesión extraordinaria', line: 'Hemiciclo · tribuna · galería de prensa' },
  floor,
  props: [{ id: 'tribuna', rect: [171, 204, 48, 12], draw: tribune }],
  civilians: [
    role('movil', 'Diputado del móvil', 'El Oráculo de Bolsillo', 'A', {
      tone: 75, style: 'suit', lean: 8, tilt: 0.22, carry: true, hair: 75, effigy: 'crown', accessories: [mobile, pin()], relic: 'congreso-movil',
    }),
    role('siesta', 'Diputado dormido', 'El Durmiente', 'C', {
      width: 32, tone: 142, style: 'suit', lean: 7, tilt: 0.29, headY: -67, hair: 202, sleep: true, stride: 0.55, effigy: 'hood', scale: 0.29, pool: 'big',
    }),
    role('ujier', 'Ujier de escolta', 'El Custodio del Quórum', 'D', {
      width: 29, tone: 56, style: 'vest', shoes: 'boot', hair: 20, effigy: 'halo', accessories: [chain(), earpiece()], scale: 0.292,
    }),
    role('asesora', 'Asesora taquígrafa', 'La Escriba del Acta', 'B', {
      width: 20, tone: 190, hem: 17, bun: true, hair: 13, carry: true, stride: 1.24, effigy: 'horns', accessories: [notes, clipboard()], cut: 'trans',
    }),
    role('prensa', 'Cronista de la galería', 'La Voz del Último Voto', 'A', {
      width: 23, tone: 218, style: 'vest', hair: 105, glasses: true, carry: true, effigy: 'mouth', accessories: [microphone], relic: 'congreso-microfono',
    }),
  ],
  parts: {
    'congreso-movil': { at: [11, -18], draw: partOf(mobile) },
    'congreso-microfono': { at: [13, -12], draw: partOf(microphone) },
  },
  mix: [[0, { movil: 40, siesta: 12, ujier: 8, asesora: 24, prensa: 16 }],
    [22, { movil: 23, siesta: 23, ujier: 20, asesora: 20, prensa: 14 }]],
  spawns: [[102, 117, 184, 0], [28, 391, 0, 104], [362, 391, 0, 104], [153, 772, 84, 0]],
  population: { n: 9, at: [[95, 260, 'ujier'], [295, 261, 'prensa'], [124, 315, 'asesora'], [255, 325, 'movil'],
    [106, 384, 'siesta'], [286, 382, 'movil'], [83, 480], [306, 482], [119, 546], [267, 552], [200, 627]] },
  edges: 'WES',
  forms: [[0, { marcha: 3, estampida: 1 }], [26, { marcha: 3, estampida: 1, corro: 1 }]],
  police: { mouths: { N: [195, 86, pi], S: [195, 814, 0], W: [18, 445, pi / 2], E: [372, 445, -pi / 2] }, tape: { x: 41, y0: 380, y1: 510 } },
  exits: [{ side: 'S', to: 'calle', at: 195 }],
  reveal: revealNote('ACTA DE LA SESIÓN', 'La moción de siesta se aprueba.', (c, p) => {
    panel(c, p, -12, -16, 24, 32, 0.08);
    stroke(c, 'M-7 -8h13M-7 -4h13M-7 0h13M-7 4h6M-5 9l4 4 9 -9', p.ink, 1);
  }),
};
