// Sala 0 · la calle del cruce. La de siempre, expresada en el formato de las salas (docs/ROOMS.md): sus
// civiles son las figuras 1–4 horneadas al cargar, su reparto son los tramos de SPAWN sobre el reloj rojo,
// entran por el perímetro (sin bocas), sus bocas de policía y su cinta son las de police.js y no tiene
// atrezo sólido. Da acceso a las cuatro salas, una por borde.
import { street } from '../art/street.js';
import { CIVIL, SPAWN } from '../config.js';

const PI = Math.PI;
export default {
  id: 'calle',
  name: 'Calle',
  short: 'CALLE',
  card: { kicker: 'Cruce peatonal', line: 'Café 17 · paso de cebra' },
  floor: street,
  props: [],
  civilians: [
    { id: 'A', name: 'Oficinista con cartera', beast: 'Boca del Infierno', k: 1, ai: 'A', stats: CIVIL.A },
    { id: 'B', name: 'Corredora con visera', beast: 'Parca', k: 2, ai: 'B', stats: CIVIL.B },
    { id: 'C', name: 'Repartidor con mochila', beast: 'Trono', k: 3, ai: 'C', stats: CIVIL.C },
    { id: 'D', name: 'Viandante con paraguas', beast: 'Serafín', k: 4, ai: 'D', stats: CIVIL.D },
  ],
  clock: 'run',
  mix: SPAWN.brackets.map(([s, w]) => [s, { A: w[0], B: w[1], C: w[2], D: w[3] }]),
  spawns: null,
  population: null,
  police: {
    mouths: { N: [150, 118, 2.2], S: [262, 806, -0.5], W: [36, 430, PI / 2 + 0.12], E: [354, 430, -PI / 2 + 0.1] },
    tape: { x: 64, y0: 366, y1: 494 },
  },
  exits: [
    { side: 'E', to: 'oficinas', at: 430 },
    { side: 'N', to: 'congreso', at: 195 },
    { side: 'W', to: 'banco', at: 430 },
    { side: 'S', to: 'plato', at: 195 },
  ],
  reveal: null,
};
