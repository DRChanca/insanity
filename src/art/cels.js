// Celdas de juego horneadas al cargar (ART «De la matriz al sprite» y «Celdas de animación»).
// Adaptación directa de cel() de la lámina: original a tamaño físico, printTone con paso GS,
// reserva de papel horneada y, en el protagonista rojo, filete oscuro (silueta troquelada).
import { blue, red, pi, sheet, at, printTone, silhouette, grain, box } from './print.js';
import { forms, scale } from './figures.js';
import { soak } from './blood.js';
import { street, patrol } from './street.js';
import { ART, W, REF_H, GORE } from '../config.js';

export const PALS = [blue, red];
export const VIEWS = ['side', 'front', 'back'];
// Índices de pose: 0 sw=1, 1 sw=0, 2 sw=−1, 3 reach 0,25, 4 reach 0,12.
export const POSES = [{ sw: 1 }, { sw: 0 }, { sw: -1 }, { reach: 0.25 }, { reach: 0.12 }];

export const stats = { cels: 0, stamps: 0, bytes: 0, ms: 0, celMs: 0 };
let DPR = 2;
export const celDPR = () => DPR;

// cels[pal][k][view][pose]
const cels = [[], []];
for (const c of cels) for (let k = 0; k < 10; k++) c.push(VIEWS.map(() => [null, null, null, null, null]));

function half(src, color) {
  const a = sheet(Math.ceil(src.width / 2), Math.ceil(src.height / 2)), g = a.getContext('2d');
  g.drawImage(src, 0, 0, a.width, a.height);
  g.globalCompositeOperation = 'source-in'; box(g, 0, 0, a.width, a.height, color);
  return a;
}

// Reserva (doce copias de la silueta en papel) y, en el jugador rojo, filete oscuro de 1,1 px.
function compose(bare, k, p, cut = !k && p.hot) {
  const n = bare.width, art = sheet(n), g = art.getContext('2d');
  const r = (k ? ART.halo : ART.haloPlayer) * DPR, halo = silhouette(bare, p.paper);
  if (cut) {
    const line = silhouette(bare, p.dark), R = r + ART.outline * DPR;
    for (let j = 0; j < 16; j++) g.drawImage(line, R * Math.cos(j * pi / 8), R * Math.sin(j * pi / 8));
  }
  for (let j = 0; j < 12; j++) g.drawImage(halo, r * Math.cos(j * pi / 6), r * Math.sin(j * pi / 6));
  g.drawImage(bare, 0, 0);
  return art;
}

function build(k, p, pose) {
  const R = roomForms[k], sc = R ? R.scale : scale[k];   // figura de sala (k ≥ ROOM_K) o de la calle
  const z = Math.ceil(240 * sc * DPR), m = 6 * DPR, n = z + 2 * m, f = z / 240;
  const a = sheet(n), c = a.getContext('2d');
  c.setTransform(f, 0, 0, f, n / 2, n / 2); (R ? R.form : forms[k])(c, p, pose);
  const bare = printTone(a, p, ART.GS, 701);
  a.width = a.height = 0; // el original en gris ya no hace falta
  const cell = { k, p, art: null, bare, clean: null, shadow: half(bare, p.ink), paper: half(bare, p.paper), n, s: n / DPR, f, foot: 120 * sc * 0.74 };
  if (!k) cell.clean = bare; // el protagonista guarda la celda limpia para recomponer el empapado
  cell.art = compose(bare, k, p);
  if (!k && !p.hot) cell.cut = compose(bare, 0, p, true); // troquelado azul para la huida
  if (R) { cell.bare = null; bare.width = bare.height = 0; roomStats.cels++; roomStats.bytes += n * n * 4 * 1.5; return cell; } // sala: sin celda limpia (render usa art)
  stats.cels++; stats.bytes += n * n * 4 * (1.5 + (cell.clean ? 1 : 0));
  return cell;
}

// ── Figuras de sala (rooms.js, docs/ROOMS.md): índices k ≥ ROOM_K que se hornean al entrar en la sala
// (durante la ficha del barrido de página) y se liberan al salir. Mismo horneado que las de la calle:
// 3 vistas × 3 pasos × 2 tintas = 18 celdas por figura, sin la celda limpia (render dibuja art).
export const ROOM_K = 10;
const roomForms = {};
export const roomStats = { cels: 0, bytes: 0 };
// def = { form(c, p, pose), scale }. Devuelve los trabajos de horneado (uno por celda).
export function figureJobs(k, def) {
  roomForms[k] = def;
  for (const c of cels) c[k] = VIEWS.map(() => [null, null, null, null, null]);
  const jobs = [];
  for (let v = 0; v < 3; v++) for (let ps = 0; ps < 3; ps++) for (let pal = 0; pal < 2; pal++) jobs.push(() => { if (roomForms[k] === def) put(pal, k, v, ps); });
  return jobs;
}
const zero = a => { if (a) a.width = a.height = 0; };
export function freeFigure(k) {
  if (k < ROOM_K) return;
  for (const c of cels) {
    const rows = c[k]; if (!rows) continue;
    for (const row of rows) for (const cell of row) if (cell) {
      roomStats.cels--; roomStats.bytes -= cell.n * cell.n * 4 * 1.5;
      zero(cell.art); zero(cell.shadow); zero(cell.paper); zero(cell.bare);
    }
    c[k] = undefined;
  }
  delete roomForms[k];
}
export const figureReady = k => !!(cels[0][k] && cels[1][k] && cels[0][k].every(r => r[0] && r[1] && r[2]) && cels[1][k].every(r => r[0] && r[1] && r[2]));

function put(pi_, k, v, pose) { cels[pi_][k][v][pose] = build(k, PALS[pi_], { view: VIEWS[v], ...POSES[pose] }); }

// Lista de trabajos de horneado. ART cuenta 154 celdas; el ciclo de locura (DESIGN) añade la huida
// azul, en la que civiles y policía caminan con su estampa azul: 9 figuras × 3 vistas × 3 pasos en
// las dos tintas, más el golpe rojo del protagonista = 81 + 81 + 15 + 9 = 186.
export function celJobs() {
  const jobs = [];
  for (let v = 0; v < 3; v++) {
    for (let k = 1; k < 10; k++) for (let ps = 0; ps < 3; ps++) { jobs.push(() => put(1, k, v, ps)); jobs.push(() => put(0, k, v, ps)); }
    for (let ps = 0; ps < 5; ps++) jobs.push(() => put(1, 0, v, ps));
    for (let ps = 0; ps < 3; ps++) jobs.push(() => put(0, 0, v, ps));
  }
  return jobs;
}

export function setDPR(d) { DPR = d; }

// Celda con reservas: devuelve la más cercana disponible.
export function getCel(pal, k, view, pose) {
  const row = cels[pal][k][view];
  return row[pose] || row[1] || row[0] || cels[pal][k][0][1];
}

// Empapado del abrigo: recomponer las celdas del protagonista sin printTone. En rojo las 15;
// en azul las 9 de la huida (el jugador conserva su empapado al volver la lucidez).
let soakStage = 0;
export function setSoak(stage) {
  if (stage === soakStage) return;
  soakStage = stage;
  for (let pal = 0; pal < 2; pal++) for (let v = 0; v < 3; v++) for (let ps = 0; ps < 5; ps++) {
    const cell = cels[pal][0][v][ps]; if (!cell) continue;
    let bare = cell.clean;
    if (stage) { bare = sheet(cell.n); bare.getContext('2d').drawImage(cell.clean, 0, 0); soak(bare, PALS[pal], stage, cell.f, cell.n / 2); }
    cell.bare = bare; cell.art = compose(bare, 0, PALS[pal]);
    if (!pal) cell.cut = compose(bare, 0, PALS[pal], true);
  }
}
export const soakLevel = () => soakStage;
export function stageFor(kills) { let s = 0; GORE.soakAt.forEach((n, i) => { if (kills >= n) s = i; }); return s; }



// ── Calle: una vez por tinta, a resolución de pantalla, con encuadre «cubrir» sobre 390 × 844 ──
export const floors = [null, null];
export function streetFit(H) {
  const s = Math.max(1, H / REF_H);
  return { s, ox: (W - W * s) / 2, oy: (H - REF_H * s) / 2 };
}
// draw(c, paleta) compone el fondo de la sala en su espacio de 390 × 844 (rooms.js); por defecto, la calle.
export function buildFloor(pal, H, dpr, draw = street) {
  const a = sheet(W * dpr, H * dpr), c = a.getContext('2d'), fit = streetFit(H);
  c.fillStyle = PALS[pal].paper; c.fillRect(0, 0, a.width, a.height);
  c.setTransform(dpr * fit.s, 0, 0, dpr * fit.s, dpr * fit.ox, dpr * fit.oy);
  draw(c, PALS[pal]);
  c.resetTransform(); grain(c, a.width, a.height);
  if (floors[pal] && floors[pal] !== a) floors[pal].width = floors[pal].height = 0; // liberar el anterior al instante
  floors[pal] = a; return a;
}
// Salas: al salir de una sala sus fondos se liberan antes de hornear los de la siguiente (nunca dos a la vez).
export function freeFloors() { for (let i = 0; i < 2; i++) if (floors[i]) { floors[i].width = floors[i].height = 0; floors[i] = null; } }

// ── Vehículos: coche patrulla y tanqueta horneados por tinta (ART «Policía: marcas de aviso») ──
export const props = [{}, {}];
export function buildProps(dpr) {
  for (let i = 0; i < 2; i++) {
    const p = PALS[i];
    for (const [name, arm, w, h] of [['car', false, 90, 130], ['tank', true, 70, 120]]) {
      const a = sheet(w * dpr, h * dpr), c = a.getContext('2d');
      c.scale(dpr, dpr); patrol(c, p, w / 2, h / 2, 0, arm);
      props[i][name] = { a, w, h };
    }
    // Cinta: dados alternos de 5 × 6.
    const t = sheet(5 * dpr, 132 * dpr), c = t.getContext('2d'); c.scale(dpr, dpr);
    for (let y = 0; y < 128; y += 12) { box(c, 0, y, 5, 6, p.dark); box(c, 0, y + 6, 5, 6, p.paper); }
    props[i].tape = { a: t, w: 5, h: 132 };
  }
}

// Mosaico de papel para la capa de grano (como el velo .ink de la lámina).
export function paperTile() {
  const a = sheet(300); grain(a.getContext('2d'), 300, 300); return a;
}
export { at };
