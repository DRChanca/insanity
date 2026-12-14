// Vestíbulo · la calle del cruce. La puerta al descenso por los 9 Círculos del Infierno de Dante: sus
// civiles son las figuras 1–4 horneadas al cargar, su reparto son los tramos de SPAWN sobre el reloj rojo,
// entran por el perímetro (sin bocas), sus bocas de policía y su cinta son las de police.js y no tiene
// atrezo sólido. Al cumplir su cuota (20) abre arriba ('N') el paso al Círculo I · Limbo.
import { street } from '../art/street.js';
import { CIVIL, SPAWN } from '../config.js';

const PI = Math.PI;
export default {
  id: 'calle',
  name: 'Vestibulum',
  short: 'VESTIBVLVM',
  toward: 'AD VESTIBVLVM',
  circle: 0,
  roman: '',
  quota: 20,
  phenomenon: 'vestibulo',
  bossRoom: false,
  card: { kicker: 'VESTIBVLVM · PORTA', line: '«Relinquite omnem spem, vos qui intratis.»' },
  floor: street,
  props: [],
  civilians: [
    { id: 'A', name: 'Scriba cum pera', beast: 'Os Inferni', k: 1, ai: 'A', stats: CIVIL.A },
    { id: 'B', name: 'Cursor pileatus', beast: 'Parca', k: 2, ai: 'B', stats: CIVIL.B },
    { id: 'C', name: 'Tabellarius cum sarcina', beast: 'Thronus', k: 3, ai: 'C', stats: CIVIL.C },
    { id: 'D', name: 'Viator cum umbella', beast: 'Seraphim', k: 4, ai: 'D', stats: CIVIL.D },
  ],
  parts: {},
  clock: 'run',
  mix: SPAWN.brackets.map(([s, w]) => [s, { A: w[0], B: w[1], C: w[2], D: w[3] }]),
  spawns: null,
  population: { n: 0, at: [] },
  edges: 'NSWE',
  police: {
    mouths: { N: [150, 118, 2.2], S: [262, 806, -0.5], W: [36, 430, PI / 2 + 0.12], E: [354, 430, -PI / 2 + 0.1] },
    tape: { x: 64, y0: 366, y1: 494 },
  },
  exits: [
    { side: 'N', to: 'limbo', at: 195 },
  ],
  reveal: null,
};
