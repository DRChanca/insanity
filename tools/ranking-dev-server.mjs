#!/usr/bin/env node
// Servidor de pruebas del ranking global (docs/RANKING.md): el mismo API que el proyecto de Supabase
// (PostgREST: /rest/v1/rpc/submit_score, get_ranking, set_name) con las mismas validaciones, en memoria y
// sin dependencias. Sirve además el juego con src/ranking.config.js apuntando a sí mismo, así que basta con:
//
//   node tools/ranking-dev-server.mjs                 → http://localhost:54321/  (y por la wifi: http://<IP>:54321/)
//
// Opciones: --port 54321  --host 0.0.0.0  --no-site (sólo API)  --api-url <url> (la que escribe en la config
// servida)  --live (usa la config real de Supabase)  --unconfigured (sin ranking)
// --latency <ms>  --fail <0..1>  --seed <n>  --quiet
//
// Controles para pruebas (sin clave):
//   GET  /__dev/state                     almacén, modo y ajustes
//   POST /__dev/mode   {latency, fail, down, stall, drop}   latencia, fallos 500, caída 503, sin respuesta, corte
//   POST /__dev/settings {device_burst: 2, ...}              cambia límites (mismos nombres que ranking.settings)
//   POST /__dev/seed   {n, period?}                          n jugadores falsos con partidas verosímiles
//   POST /__dev/clock  {days}                                adelanta el reloj (cambio de día y de semana)
//   POST /__dev/ban    {name | device}  · /__dev/hide {name}  moderación
//   POST /__dev/reset                                        vacía todo
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEV_KEY = 'sb_publishable_dev-local-key';

// src/ranking-rules.js es un módulo ES sin package.json: Node moderno lo detecta solo; en versiones
// antiguas se carga como data: URL.
async function loadRules() {
  const file = path.join(ROOT, 'src/ranking-rules.js');
  try { return await import(pathToFileURL(file).href); }
  catch (_) { return import('data:text/javascript;charset=utf-8,' + encodeURIComponent(fs.readFileSync(file, 'utf8'))); }
}
const R = await loadRules();

// ── Almacén en memoria con las mismas reglas que supabase/migrations/…_ranking.sql ──
export function createStore() {
  const S = {
    settings: { ...R.LIMITS, accept: true, tz: 'Europe/Madrid', digest_salt: R.SALT, require_digest: true },
    players: new Map(), scores: [], attempts: [], seq: 1, aseq: 1, offset: 0,
  };
  const now = () => new Date(Date.now() + S.offset);
  const start = per => R.periodStart(per, now(), S.settings.tz);
  const order = (a, b) => b.score - a.score || a.at - b.at || a.id - b.id;
  const ago = s => now().getTime() - s * 1000;

  function standing(dev, per, st) {
    const m = S.scores.find(r => r.device === dev && r.period === per && r.start === st);
    if (!m) return null;
    const rows = S.scores.filter(o => o.period === per && o.start === st);
    const above = rows.filter(o => !o.hidden && o.device !== dev && order(o, m) < 0).length;
    const p = S.players.get(dev);
    return {
      rank: 1 + above, total: rows.filter(o => !o.hidden || o.device === dev).length, name: p.name,
      score: m.score, kills: m.kills, agents: m.agents, time_ms: m.time_ms, heat: m.heat,
      rooms: m.rooms, bestial: m.bestial, powers: m.powers, start: st,
    };
  }
  function rateCheck(kind, dev, ip) {
    const L = S.settings, A = S.attempts;
    if (A.filter(a => a.at > ago(60)).length >= L.global_minute) return { ok: false, reason: 'rate', retry: 60 };
    if (kind === 'name') {
      if (A.filter(a => a.device === dev && a.kind === 'name' && a.at > ago(86400)).length >= L.rename_day) return { ok: false, reason: 'rate', retry: 3600 };
    } else {
      const day = A.filter(a => a.device === dev && a.kind === 'submit' && a.at > ago(86400));
      if (day.filter(a => a.at > ago(L.device_burst_s)).length >= L.device_burst) return { ok: false, reason: 'rate', retry: L.device_burst_s };
      if (day.length >= L.device_day) return { ok: false, reason: 'rate', retry: 3600 };
    }
    if (ip) {
      const day = A.filter(a => a.ip === ip && a.at > ago(86400));
      if (day.filter(a => a.at > ago(L.ip_burst_s)).length >= L.ip_burst) return { ok: false, reason: 'rate', retry: L.ip_burst_s };
      const devs = new Set(day.map(a => a.device));
      if (day.length >= L.ip_day || (!devs.has(dev) && devs.size >= L.ip_devices_day)) return { ok: false, reason: 'rate', retry: 3600 };
    }
    return null;
  }
  const log = (kind, dev, ip, ok, reason, run) => S.attempts.push({ id: S.aseq++, at: now().getTime(), kind, device: dev, ip, ok, reason, run });
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  // Entero de un valor JSON, como ranking.jint(): null si falta o no es un entero.
  const jint = v => (typeof v === 'number' && Number.isInteger(v) && Math.abs(v) < 1e15 ? v : null);
  const present = (o, k) => o[k] !== undefined && o[k] !== null;

  function submit(run, ip) {
    const L = S.settings;
    if (!L.accept) return { ok: false, reason: 'closed' };
    if (!run || typeof run !== 'object' || Array.isArray(run) || !UUID.test(String(run.device ?? '')) || typeof run.name !== 'string' || jint(run.v) !== 1) return { ok: false, reason: 'bad' };
    const dev = run.device.toLowerCase(), rid = run.rid == null ? null : String(run.rid).slice(0, 40);
    const v = {};
    for (const k of ['score', 'kills', 'agents', 'time_ms', 'heat', 'rooms', 'bestial', 'powers']) v[k] = jint(run[k]);
    if (['score', 'kills', 'agents', 'time_ms', 'heat'].some(k => v[k] === null) || ['rooms', 'bestial', 'powers'].some(k => v[k] === null && present(run, k))) return { ok: false, reason: 'bad' };
    if (rid !== null && S.attempts.some(a => a.device === dev && a.kind === 'submit' && a.ok && a.at > ago(2 * 86400) && a.run && String(a.run.rid) === rid)) {
      const ranks = {}; for (const per of ['day', 'week', 'all']) ranks[per] = standing(dev, per, start(per));
      return { ok: true, dup: true, name: S.players.get(dev)?.name ?? null, improved: { day: false, week: false, all: false }, ranks };
    }
    const rate = rateCheck('submit', dev, ip);
    if (rate) return rate;
    const name = R.cleanName(run.name), np = R.nameProblem(name, L);
    if (np) { log('submit', dev, ip, false, 'name:' + np, run); return { ok: false, reason: 'name', detail: np }; }
    if (L.require_digest && run.digest !== R.runDigest(run, L.digest_salt)) { log('submit', dev, ip, false, 'digest', run); return { ok: false, reason: 'digest' }; }
    const rp = R.runProblem(v, L);
    if (rp) { log('submit', dev, ip, false, 'implausible:' + rp, run); return { ok: false, reason: 'implausible' }; }
    let p = S.players.get(dev);
    if (!p) { p = { name, banned: false, created: now().getTime(), updated: now().getTime() }; S.players.set(dev, p); }
    else { p.name = name; p.updated = now().getTime(); }
    const improved = {}, ranks = {};
    for (const per of ['day', 'week', 'all']) {
      const st = start(per);
      let row = S.scores.find(r => r.device === dev && r.period === per && r.start === st);
      if (!row) { row = { id: S.seq++, device: dev, period: per, start: st, score: -1 }; S.scores.push(row); }
      improved[per] = v.score > row.score;
      if (improved[per]) Object.assign(row, { score: v.score, kills: v.kills, agents: v.agents, time_ms: v.time_ms, heat: v.heat, rooms: v.rooms, bestial: v.bestial, powers: v.powers, at: now().getTime(), hidden: p.banned });
      ranks[per] = standing(dev, per, st);
    }
    log('submit', dev, ip, true, null, run);
    return { ok: true, dup: false, name, improved, ranks };
  }

  function getRanking(period, device, limit) {
    const L = S.settings, per = ['day', 'week', 'all'].includes(period) ? period : 'day', st = start(per);
    const lim = Math.min(Math.max(Number.isFinite(limit) ? limit : 20, 1), L.top_max);
    const rows = S.scores.filter(r => r.period === per && r.start === st && (!r.hidden || r.device === device)).sort(order);
    return {
      period: per, start: st, now: now().toISOString(), total: rows.length,
      top: rows.slice(0, lim).map((r, i) => ({ rank: i + 1, name: S.players.get(r.device).name, score: r.score, kills: r.kills, agents: r.agents, time_ms: r.time_ms, heat: r.heat, rooms: r.rooms, me: r.device === device })),
      me: device ? standing(device, per, st) : null,
    };
  }

  function setName(device, name, ip) {
    if (!S.settings.accept) return { ok: false, reason: 'closed' };
    if (!device) return { ok: false, reason: 'bad' };
    const rate = rateCheck('name', device, ip);
    if (rate) return rate;
    const c = R.cleanName(name), np = R.nameProblem(c, S.settings);
    log('name', device, ip, !np, np ? 'name:' + np : null, { name });
    if (np) return { ok: false, reason: 'name', detail: np };
    const p = S.players.get(device);
    if (p) { p.name = c; p.updated = now().getTime(); }
    return { ok: true, name: c, stored: Boolean(p) };
  }

  function seed(n, per = 'all') {
    const syl = ['ma', 'ri', 'lu', 'pe', 'jo', 'sa', 'ca', 'no', 'ta', 'le', 'vi', 'ro', 'da', 'ne', 'fe', 'li', 'gu', 'be', 'to', 'mi'];
    let x = 1234567 + S.seq;
    const rnd = () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < n; i++) {
      const dev = crypto.randomUUID();
      let name = '';
      for (let k = 0, m = 2 + Math.floor(rnd() * 3); k < m; k++) name += syl[Math.floor(rnd() * syl.length)];
      name = name[0].toUpperCase() + name.slice(1);
      if (rnd() < 0.3) name += String(Math.floor(rnd() * 99));
      if (R.nameProblem(name)) name = 'Jugador' + i;
      const t = 30 + rnd() ** 2 * 600, kills = Math.floor(t * (0.6 + rnd() * 1.6)), agents = Math.floor(kills * rnd() * 0.15);
      const score = Math.floor((kills - agents) * 150 * (1 + rnd() * 2) + agents * 450 * (1 + rnd() * 2));
      let heat = 0; R.LIMITS.heat_levels.forEach((h, j) => { if (kills + agents >= h) heat = j + 1; });
      S.players.set(dev, { name: name.slice(0, 12), banned: false, created: now().getTime(), updated: now().getTime() });
      for (const p of per === 'all' ? ['day', 'week', 'all'] : [per]) S.scores.push({ id: S.seq++, device: dev, period: p, start: start(p), score, kills, agents, time_ms: Math.round(t * 1000), heat, rooms: null, bestial: null, powers: null, at: now().getTime() - Math.floor(rnd() * 3600e3), hidden: false });
    }
  }

  return { S, submit, getRanking, setName, seed, now };
}

// ── HTTP ──
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'apikey, authorization, content-type, prefer, accept, accept-profile, content-profile, x-client-info',
  'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'access-control-max-age': '600',
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.m4a': 'audio/mp4', '.md': 'text/plain; charset=utf-8' };

function parseArgs(argv) {
  const o = { port: 54321, host: '0.0.0.0', site: true, apiUrl: null, live: false, unconfigured: false, latency: 0, fail: 0, seed: 0, quiet: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], next = () => argv[++i];
    if (a === '--port') o.port = Number(next());
    else if (a === '--host') o.host = next();
    else if (a === '--no-site') o.site = false;
    else if (a === '--api-url') o.apiUrl = next();
    else if (a === '--live') o.live = true;
    else if (a === '--unconfigured') o.unconfigured = true;
    else if (a === '--latency') o.latency = Number(next());
    else if (a === '--fail') o.fail = Number(next());
    else if (a === '--seed') o.seed = Number(next());
    else if (a === '--quiet') o.quiet = true;
    else if (a === '--help' || a === '-h') { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\nimport ')[0]); process.exit(0); }
  }
  return o;
}

export function startServer(opts = {}) {
  const o = { ...parseArgs([]), ...opts };
  const store = createStore();
  const mode = { latency: o.latency, fail: o.fail, down: false, stall: false, drop: false };
  if (o.seed) store.seed(o.seed);

  const send = (res, status, body, headers = {}) => {
    const data = typeof body === 'string' ? body : JSON.stringify(body);
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS, ...headers });
    res.end(data);
  };
  const readBody = req => new Promise(resolve => { let b = ''; req.on('data', d => { b += d; if (b.length > 65536) req.destroy(); }); req.on('end', () => resolve(b)); req.on('error', () => resolve('')); });
  const clientIp = req => {
    const h = req.headers;
    if (h['cf-connecting-ip']) return String(h['cf-connecting-ip']).trim();
    if (h['x-forwarded-for']) { const a = String(h['x-forwarded-for']).split(','); return a[a.length - 1].trim(); }
    if (h['x-real-ip']) return String(h['x-real-ip']).trim();
    return req.socket.remoteAddress || null;
  };
  const log = (...a) => { if (!o.quiet) console.log(new Date().toISOString().slice(11, 23), ...a); };

  async function api(req, res, url) {
    const t0 = Date.now();
    const done = (status, body) => {
      const go = () => { send(res, status, body); log(req.method, url.pathname + url.search, '→', status, body && body.ok === false ? body.reason + (body.detail ? ':' + body.detail : '') : '', (Date.now() - t0) + ' ms'); };
      if (mode.latency > 0) setTimeout(go, mode.latency); else go();
    };
    // Como el gateway de Supabase: hace falta la clave pública en «apikey»; «Authorization», si va, tiene
    // que ser la misma clave o un JWT.
    const key = req.headers.apikey || url.searchParams.get('apikey');
    if (!key) return done(401, { message: 'No API key found in request', hint: 'No `apikey` request header or url param was found.' });
    if (key !== DEV_KEY) return done(401, { message: 'Invalid API key', hint: 'Double check your Supabase `anon` or `service_role` API key.' });
    const auth = req.headers.authorization;
    if (auth && auth !== 'Bearer ' + key && !/^Bearer eyJ/.test(auth)) return done(401, { message: 'Invalid JWT' });
    if (mode.drop) { log(req.method, url.pathname, '→ (conexión cortada)'); req.socket.destroy(); return; }
    if (mode.stall) { log(req.method, url.pathname, '→ (sin respuesta)'); return; }
    if (mode.down) return done(503, { message: 'dev: servicio caído' });
    if (mode.fail > 0 && Math.random() < mode.fail) return done(500, { message: 'dev: fallo simulado' });

    const m = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/);
    if (!m) {
      const table = url.pathname.replace(/^\/rest\/v1\/?/, '') || '';
      if (!table) return done(403, { message: 'Access to schema is forbidden', hint: 'Accessing the schema via the Data API is only allowed using a secret API key.' });
      const prof = req.headers['accept-profile'] || req.headers['content-profile'];
      if (prof && prof !== 'public') return done(406, { code: 'PGRST106', message: 'Invalid schema: ' + prof, hint: 'Only the following schemas are exposed: public, graphql_public' });
      return done(404, { code: 'PGRST205', message: `Could not find the table 'public.${table}' in the schema cache` });
    }
    let args = Object.fromEntries(url.searchParams);
    if (req.method === 'POST') {
      const raw = await readBody(req);
      try { args = raw ? JSON.parse(raw) : {}; } catch (_) { return done(400, { code: 'PGRST102', message: 'Empty or invalid json' }); }
    } else if (req.method !== 'GET') return done(405, { code: 'PGRST101', message: 'Only GET and POST verbs are allowed for functions' });
    const fn = m[1], ip = clientIp(req);
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (fn === 'submit_score') {
      if (req.method !== 'POST') return done(405, { code: 'PGRST101', message: 'Only POST is allowed for volatile functions' });
      return done(200, store.submit(args.run, ip));
    }
    if (fn === 'get_ranking') {
      const dev = args.p_device ?? null;
      if (dev !== null && !UUID.test(String(dev))) return done(400, { code: '22P02', message: `invalid input syntax for type uuid: "${dev}"` });
      return done(200, store.getRanking(args.p_period ?? 'day', dev ? String(dev).toLowerCase() : null, args.p_limit == null ? 20 : Number(args.p_limit)));
    }
    if (fn === 'set_name') {
      if (req.method !== 'POST') return done(405, { code: 'PGRST101', message: 'Only POST is allowed for volatile functions' });
      const dev = args.p_device ?? null;
      if (dev !== null && !UUID.test(String(dev))) return done(400, { code: '22P02', message: `invalid input syntax for type uuid: "${dev}"` });
      return done(200, store.setName(dev ? String(dev).toLowerCase() : null, args.p_name ?? null, ip));
    }
    return done(404, { code: 'PGRST202', message: `Could not find the function public.${fn} in the schema cache` });
  }

  async function dev(req, res, url) {
    const body = req.method === 'POST' ? await readBody(req).then(b => { try { return b ? JSON.parse(b) : {}; } catch (_) { return {}; } }) : {};
    const S = store.S, what = url.pathname.slice(7);
    if (what === 'state') return send(res, 200, { mode, settings: S.settings, offset_days: S.offset / 864e5, players: [...S.players].map(([d, p]) => ({ device: d, ...p })), scores: S.scores, attempts: S.attempts.slice(-200) });
    if (what === 'mode') { Object.assign(mode, body); log('modo', JSON.stringify(mode)); return send(res, 200, mode); }
    if (what === 'settings') { Object.assign(S.settings, body); log('ajustes', JSON.stringify(body)); return send(res, 200, S.settings); }
    if (what === 'seed') { store.seed(Number(body.n) || 50, body.period || 'all'); return send(res, 200, { players: S.players.size }); }
    if (what === 'clock') { S.offset += (Number(body.days) || 0) * 864e5; return send(res, 200, { offset_days: S.offset / 864e5 }); }
    if (what === 'reset') { S.players.clear(); S.scores.length = 0; S.attempts.length = 0; S.offset = 0; Object.assign(S.settings, { ...R.LIMITS, accept: true, require_digest: true }); Object.assign(mode, { latency: 0, fail: 0, down: false, stall: false, drop: false }); return send(res, 200, { ok: true }); }
    if (what === 'ban' || what === 'hide') {
      for (const [d, p] of S.players) if (d === body.device || p.name === body.name) {
        if (what === 'ban') p.banned = true;
        for (const r of S.scores) if (r.device === d) r.hidden = true;
      }
      return send(res, 200, { ok: true });
    }
    return send(res, 404, { message: 'dev: ' + what + '?' });
  }

  function site(req, res, url) {
    let rel;
    try { rel = decodeURIComponent(url.pathname); }
    catch { res.writeHead(400); res.end(); return; }
    if (rel === '/') rel = '/index.html';
    const isGameFile = ['/index.html', '/icon.svg', '/manifest.webmanifest'].includes(rel)
      || /^\/(?:src|assets)(?:\/[\w.-][\w .-]*)+$/.test(rel) && !rel.includes('/.');
    if (!isGameFile) { res.writeHead(404); res.end(); return; }
    if (rel === '/src/ranking.config.js' && (!o.live || o.unconfigured)) {
      const apiUrl = o.unconfigured ? '' : o.apiUrl || 'http://' + (req.headers.host || 'localhost:' + o.port);
      const key = o.unconfigured ? '' : DEV_KEY;
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(`export const RANKING = { url: ${JSON.stringify(apiUrl)}, key: ${JSON.stringify(key)} };\n`);
      return;
    }
    fs.readFile(path.join(ROOT, rel), (err, data) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(data);
    });
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return; }
    if (url.pathname.startsWith('/rest/v1')) return void api(req, res, url).catch(e => send(res, 500, { message: String(e) }));
    if (url.pathname.startsWith('/__dev/')) return void dev(req, res, url).catch(e => send(res, 500, { message: String(e) }));
    if (o.site) return site(req, res, url);
    res.writeHead(404); res.end();
  });
  return new Promise(resolve => server.listen(o.port, o.host, () => resolve({ server, store, mode, port: server.address().port })));
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const o = parseArgs(process.argv.slice(2));
  const { port } = await startServer(o);
  const lan = Object.values((await import('node:os')).networkInterfaces()).flat().find(i => i && i.family === 'IPv4' && !i.internal);
  console.log(`API simulada en http://localhost:${port}/rest/v1`);
  const mode = o.unconfigured ? 'sin ranking' : o.live ? 'ranking real' : 'ranking simulado';
  if (o.site) console.log(`Juego: http://localhost:${port}/` + (lan ? `  ·  en la wifi: http://${lan.address}:${port}/` : '') + `  (${mode})`);
}
