// Reglas del ranking global compartidas por el juego y por el servidor de pruebas
// (tools/ranking-dev-server.mjs). Son un espejo de supabase/migrations/20261213230000_ranking.sql:
// la autoridad es el SQL (tablas ranking.settings, ranking.banned_terms y ranking.allowed_terms).
// Aquí se repiten para responder al momento mientras se escribe el nombre y para que el servidor de
// pruebas valide igual que el real; tools/ranking-sql-test.mjs comprueba que ambos coinciden.
// Sin DOM: también se importa desde Node.

export const PROTOCOL = 1;
// Sal del resumen de partida. Es pública (está en el juego): sólo frena editar a mano una petición.
export const SALT = 'insanity·ranking·v1';

// Mismos nombres y valores por defecto que las columnas de ranking.settings.
export const LIMITS = {
  name_min: 3, name_max: 12,
  // partida (DESIGN «Combate», «Busca y captura», «Ciclo de locura», «Ampliación 2»)
  score_min: 1, time_max_ms: 10800000, kills_base: 60, kill_rate: 12,
  civil_pts_max: 600, agent_pts_max: 1500, mult_max: 10,
  flight_bonus: 500, flight_cycle_s: 15, heat_levels: [10, 35, 75, 130, 200], heat_slack: 1.25,
  rooms_max: 64, room_kills: 20, bestial_base: 2, bestial_kills: 4, powers_max: 12, power_kills: 5,
  // frecuencia
  device_burst: 8, device_burst_s: 300, device_day: 150, ip_burst: 40, ip_burst_s: 300, ip_day: 1500,
  ip_devices_day: 40, global_minute: 600, rename_day: 12,
  top_max: 50,
};

// ── Nombre ──
// NFC; apóstrofos, guiones y espacios tipográficos (los que pone el teclado del iPhone) a su forma
// simple; espacios seguidos a uno solo, sin espacio al principio ni al final.
export const TYPO = { from: '‘’ʼ´`‐‑‒–—―   ', to: "'''''------   " };
export function cleanName(s) {
  let c = String(s ?? '').normalize('NFC'), out = '';
  for (const ch of c) { const i = TYPO.from.indexOf(ch); out += i < 0 ? ch : TYPO.to[i]; }
  return out.replace(/[ \t\n\r\f\v]+/g, ' ').replace(/^ | $/g, '');
}
// Letras latinas (con tildes, ñ, ç, ü…, ª y º de «Mª»), cifras, espacio, punto, apóstrofo, guion y guion
// bajo. Sin emoji ni otros alfabetos: el ranking se imprime con Times en una sola tinta.
const CHARS = /^[A-Za-z0-9ªºÀ-ÖØ-öø-ÿ .'_-]+$/;
const LETTER = /[A-Za-zªºÀ-ÖØ-öø-ÿ]/;

// Términos vetados: 'a' subcadena literal, 'b' subcadena sin letras repetidas («puuuta»), 'w' palabra o
// nombre entero, 'd' cifras («14 88»). Se comparan contra la clave del nombre: minúsculas, sin tildes
// (la ñ se conserva), cifras leídas como letras (0→o, 1→i o l, 3→e, 4→a, 5→s, 7→t, 8→b, 9→g) y sin
// separadores. Las palabras inocentes de ALLOWED se retiran antes de buscar subcadenas («computadora»).
export const BANNED = [
  // español
  ['puta', 'b'], ['puto', 'b'], ['putit', 'b'], ['mierd', 'b'], ['joder', 'b'], ['cabron', 'b'], ['cojon', 'b'],
  ['gilipo', 'b'], ['maricon', 'b'], ['marica', 'b'], ['bollera', 'a'], ['tortillera', 'a'], ['zorra', 'a'],
  ['perra', 'a'], ['polla', 'a'], ['coño', 'b'], ['subnormal', 'b'], ['retrasad', 'b'], ['mongolo', 'b'],
  ['mongolic', 'b'], ['sudaca', 'b'], ['negrata', 'b'], ['follar', 'a'], ['follad', 'a'], ['violad', 'b'],
  ['violacion', 'b'], ['violar', 'b'], ['pederast', 'b'], ['pedofil', 'b'], ['chingad', 'b'], ['pendej', 'b'],
  ['malparid', 'b'], ['culiao', 'b'], ['mamaguev', 'b'], ['mamahuev', 'b'], ['hdp', 'w'], ['verga', 'b'],
  ['nazi', 'b'], ['hitler', 'b'],
  // inglés
  ['fuck', 'b'], ['fck', 'w'], ['shit', 'b'], ['cunt', 'b'], ['bitch', 'b'], ['whore', 'b'], ['slut', 'b'],
  ['nigg', 'a'], ['fagg', 'a'], ['fag', 'w'], ['retard', 'b'], ['rapist', 'b'], ['rape', 'w'], ['pussy', 'b'],
  ['asshole', 'b'], ['cocksuck', 'b'], ['wank', 'b'], ['twat', 'b'], ['chink', 'w'], ['gook', 'w'],
  ['wetback', 'b'], ['tranny', 'b'], ['dyke', 'w'], ['kkk', 'a'], ['porn', 'b'], ['pedophil', 'b'],
  // cifras
  ['1488', 'd'],
];
export const ALLOWED = [
  'comput', 'diput', 'disput', 'reput', 'imput', 'maricarmen', 'vergara', 'shiitake', 'shitake', 'matsushita',
  'scunthorpe', 'therapist', 'swank', 'ignazi', 'naziona', 'nazim', 'nazir', 'nazif',
];
// Orden fijo de retirada (más largas primero, después por punto de código), igual que en el SQL.
const ALLOWED_ORDER = [...ALLOWED].sort((a, b) => b.length - a.length || (a < b ? -1 : a > b ? 1 : 0));

const FOLD = new Map();
for (const [from, to] of [['àáâãäåÀÁÂÃÄÅª4', 'a'], ['èéêëÈÉÊË3', 'e'], ['ìíîïÌÍÎÏ', 'i'], ['òóôõöøÒÓÔÕÖØº0', 'o'],
  ['ùúûüÙÚÛÜ', 'u'], ['ýÿÝ', 'y'], ['çÇ', 'c'], ['ß5', 's'], ['ðÐ', 'd'], ['Ñ', 'ñ'], ['7', 't'], ['8', 'b'], ['9', 'g']])
  for (const ch of from) FOLD.set(ch, to);
// Tabla de traducción para el SQL (translate(): mismo orden carácter a carácter).
export const FOLD_SQL = { from: [...FOLD.keys()].join(''), to: [...FOLD.values()].join('') };

const isKeyLetter = ch => (ch >= 'a' && ch <= 'z') || ch === 'ñ';
// Palabras del nombre ya plegadas; `one` es la lectura del 1 (i o l).
export function nameTokens(s, one = 'i') {
  const out = []; let cur = '';
  for (const ch of String(s).toLowerCase()) {
    const m = ch === '1' ? one : FOLD.get(ch) ?? ch;
    if (isKeyLetter(m)) cur += m;
    else if (cur) { out.push(cur); cur = ''; }
  }
  if (cur) out.push(cur);
  return out;
}
const collapse = s => s.replace(/(.)\1+/g, '$1');

export function nameBanned(c) {
  const digits = c.replace(/[^0-9]/g, '');
  for (const [term, mode] of BANNED) if (mode === 'd' && digits.includes(term)) return true;
  for (const one of ['i', 'l']) {
    const toks = nameTokens(c, one), k0 = toks.join('');
    let ka = k0;
    for (const a of ALLOWED_ORDER) ka = ka.split(a).join('');
    const kb = collapse(ka);
    for (const [term, mode] of BANNED) {
      if (mode === 'a' && ka.includes(term)) return true;
      if (mode === 'b' && kb.includes(collapse(term))) return true;
      if (mode === 'w' && (k0 === term || toks.includes(term))) return true;
    }
  }
  return false;
}

// null si vale; si no, 'short' | 'long' | 'chars' | 'letter' | 'banned' (mismos códigos que el SQL).
export function nameProblem(raw, L = LIMITS) {
  const c = cleanName(raw), n = [...c].length;
  if (n < L.name_min) return 'short';
  if (n > L.name_max) return 'long';
  if (!CHARS.test(c)) return 'chars';
  if (!LETTER.test(c)) return 'letter';
  if (nameBanned(c)) return 'banned';
  return null;
}

// ── Resumen de partida ──
// SHA-256 propio (sin crypto.subtle, que sólo existe con HTTPS: el juego también se prueba por la wifi
// local con http). Constantes generadas con las raíces de los primeros primos, como en la norma.
const K = new Uint32Array(64), H0 = new Uint32Array(8);
{
  const frac = x => (x - Math.floor(x)) * 4294967296 >>> 0;
  for (let n = 2, i = 0; i < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (!prime) continue;
    if (i < 8) H0[i] = frac(Math.sqrt(n));
    K[i++] = frac(Math.cbrt(n));
  }
}
export function sha256hex(str) {
  const bytes = new TextEncoder().encode(str), l = bytes.length, n = ((l + 9 + 63) >> 6) << 6;
  const m = new Uint8Array(n); m.set(bytes); m[l] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(n - 8, Math.floor(l / 0x20000000)); dv.setUint32(n - 4, (l << 3) >>> 0);
  const h = H0.slice(), w = new Uint32Array(64);
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      w[i] = w[i - 16] + ((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ (a >>> 3)) + w[i - 7] + ((b >>> 17 | b << 15) ^ (b >>> 19 | b << 13) ^ (b >>> 10));
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], k = h[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (k + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k;
  }
  return Array.from(h, x => x.toString(16).padStart(8, '0')).join('');
}
// Mismo orden de campos que ranking.run_digest(); ausentes = cadena vacía.
export const DIGEST_FIELDS = ['v', 'rid', 'device', 'name', 'score', 'kills', 'agents', 'time_ms', 'heat', 'rooms', 'bestial', 'powers'];
export function runDigest(run, salt = SALT) {
  return sha256hex(DIGEST_FIELDS.map(k => (run[k] === null || run[k] === undefined ? '' : String(run[k]))).join('|') + '|' + salt);
}

// ── Verosimilitud ──
// Cotas holgadas derivadas de las reglas de puntuación (ver el SQL, ranking.run_problem). Mismo orden de
// comprobación y mismos códigos. Lo usa el servidor de pruebas; el juego nunca filtra su propia partida.
export function runProblem(r, L = LIMITS) {
  const opt = ['rooms', 'bestial', 'powers'];
  if (['score', 'kills', 'agents', 'time_ms', 'heat'].some(k => r[k] < 0) || opt.some(k => r[k] != null && r[k] < 0)) return 'negative';
  if (r.score < L.score_min) return 'low';
  if (r.time_ms > L.time_max_ms) return 'time';
  if (r.agents > r.kills) return 'agents';
  const t = r.time_ms / 1000;
  if (r.kills > L.kills_base + L.kill_rate * t) return 'kill_rate';
  const pts = (r.kills + r.agents) * L.heat_slack;
  let lv = 0; L.heat_levels.forEach((x, i) => { if (pts >= x) lv = i + 1; });
  if (r.heat > lv) return 'heat';
  const flights = Math.floor(t / L.flight_cycle_s);
  const cap = ((r.kills - r.agents) * L.civil_pts_max + r.agents * L.agent_pts_max) * L.mult_max + flights * L.flight_bonus * r.heat;
  if (r.score > cap) return 'score';
  if (r.rooms != null && (r.rooms > L.rooms_max || r.rooms > 1 + r.kills / L.room_kills)) return 'rooms';
  if (r.bestial != null && r.bestial > L.bestial_base + r.kills / L.bestial_kills) return 'bestial';
  if (r.powers != null && (r.powers > L.powers_max || r.powers > r.kills / L.power_kills)) return 'powers';
  return null;
}

// Inicio del periodo (hoy, semana de lunes a domingo, siempre) en la hora de Madrid, 'AAAA-MM-DD'.
export function periodStart(period, date = new Date(), tz = 'Europe/Madrid') {
  if (period === 'all') return '2000-01-01';
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  if (period === 'day') return day;
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}
