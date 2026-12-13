#!/usr/bin/env node
// Requiere psql y una base con la migración aplicada. Usa PGHOST, PGPORT y PGDATABASE.
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { LIMITS, BANNED, ALLOWED, cleanName, nameProblem, runDigest, runProblem } from '../src/ranking-rules.js';

const str = value => value == null ? 'null' : "'" + String(value).replaceAll("'", "''") + "'";
const json = value => str(JSON.stringify(value)) + '::jsonb';
const fixture = { v: 1, rid: randomUUID(), device: randomUUID(), name: 'Álvaro', score: 2300,
  kills: 12, agents: 2, time_ms: 22000, heat: 1, rooms: 1 };
const sign = run => ({ ...run, digest: runDigest(run) });
const first = sign(fixture);
const lower = sign({ ...fixture, rid: randomUUID(), score: 1200 });
const higher = sign({ ...fixture, rid: randomUUID(), score: 3500 });
const invalid = sign({ ...fixture, rid: randomUUID(), agents: 20 });
const named = sign({ ...fixture, rid: randomUUID(), name: 'Añadir 🗞' });
const names = ["  O’Neil  ", 'Ana María', "Luz‑del—Sur", 'A\u0301lvaro', 'Mª José', "Al\v Río",
  'ÁÑÜ 4', 'Noël', '12345', 'Ana 😊', 'A', 'Espacio Largo', 'P.u.t.a', 'pUUúta', 'Luz 14 88',
  'P0rn', 'Computadora', 'Shiítake', 'Vergara', 'Maricarmen', 'Marta/81'];
const runs = [fixture, { ...fixture, kills: 1 }, { ...fixture, score: 0 },
  { ...fixture, rooms: 3 }, { ...fixture, time_ms: 11000000 }, { ...fixture, score: 10000000 },
  { ...fixture, heat: 2 }, { ...fixture, time_ms: 999, kills: 100 }];
const assert = (expression, label) => `if (${expression}) is not true then raise exception ${str(label)}; end if;`;
const sql = `
begin;
do $rules$
begin
  ${Object.entries(LIMITS).map(([field, value]) => assert(
    `(select to_jsonb(${field}) from ranking.settings) = ${json(value)}`, 'límite ' + field)).join('\n')}
  ${assert('not has_schema_privilege(\'anon\', \'ranking\', \'usage\')', 'ranking inaccesible por anon')}
  ${assert("not has_table_privilege('authenticated', 'ranking.scores', 'select')", 'marcas privadas')}
  ${assert("not has_table_privilege('anon', 'ranking.attempts', 'select')", 'intentos privados')}
  ${assert(`(select jsonb_agg(jsonb_build_array(term, mode) order by term collate "C") from ranking.banned_terms) =
    ${json([...BANNED].sort(([a], [b]) => Number(a > b) - Number(a < b)))}`, 'términos vetados')}
  ${assert(`(select jsonb_agg(term order by term collate "C") from ranking.allowed_terms) =
    ${json([...ALLOWED].sort())}`, 'excepciones de alias')}
  ${names.map(name => assert(
    `ranking.clean_name(${str(name)}) = ${str(cleanName(name))}
      and ranking.name_problem(${str(name)}) is not distinct from ${str(nameProblem(name))}`,
    'normalización o validación: ' + JSON.stringify(name))).join('\n')}
  ${runs.map((run, i) => assert(
    `ranking.run_problem(${['score', 'kills', 'agents', 'time_ms', 'heat', 'rooms', 'bestial', 'powers'].map(k => run[k] ?? 'null')})
      is not distinct from ${str(runProblem(run))}`, 'verosimilitud ' + i)).join('\n')}
  ${assert(`ranking.run_digest(${json(first)}, (select digest_salt from ranking.settings)) = ${str(first.digest)}`, 'digest compatible')}
  ${assert(`ranking.period_start('day', '2026-07-12T22:15:00Z'::timestamptz, 'Europe/Madrid') = date '2026-07-13'
    and ranking.period_start('week', '2026-07-12T22:15:00Z'::timestamptz, 'Europe/Madrid') = date '2026-07-13'`, 'frontera en Madrid')}
end
$rules$;
set local role anon;
do $rpc$
declare
  result jsonb;
  device uuid := ${str(fixture.device)};
  period text;
begin
  result := public.submit_score(${json(invalid)});
  ${assert("result->>'reason' = 'implausible'", 'rechazo por verosimilitud')}
  result := public.submit_score(${json(named)});
  ${assert("result->>'reason' = 'name'", 'rechazo de alias')}
  result := public.submit_score(${json({ ...first, digest: 'bad' })});
  ${assert("result->>'reason' = 'digest'", 'rechazo por digest')}
  result := public.submit_score(${json(first)});
  ${assert("result->>'ok' = 'true' and result#>>'{ranks,day,score}' = '2300'", 'primera marca')}
  result := public.submit_score(${json(first)});
  ${assert("result->>'dup' = 'true'", 'reintento idempotente')}
  result := public.submit_score(${json(lower)});
  ${assert("result#>>'{improved,day}' = 'false' and result#>>'{ranks,day,score}' = '2300'", 'conserva mejor marca')}
  result := public.submit_score(${json(higher)});
  ${assert("result#>>'{improved,all}' = 'true' and result#>>'{ranks,all,score}' = '3500'", 'actualiza mejor marca')}
  result := public.set_name(device, ' O’Neil ');
  ${assert("result->>'stored' = 'true' and result->>'name' = 'O''Neil'", 'renombrar')}
  foreach period in array array['day', 'week', 'all'] loop
    result := public.get_ranking(period, device, 20);
    ${assert("result->>'period' = period and result#>>'{me,name}' = 'O''Neil' and result#>>'{me,score}' = '3500'", 'consulta personal')}
    ${assert("result#>'{me,device_id}' is null and not (result#>'{top,0}' ? 'device_id')", 'UUID fuera de la respuesta')}
  end loop;
end
$rpc$;
rollback;
`;

if (process.argv.includes('--print-sql')) process.stdout.write(sql);
else {
  const result = spawnSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.stderr.write(result.stderr);
    process.exit(result.status ?? 1);
  }
  console.log('Reglas, permisos y RPC de PostgreSQL verificados.');
}
