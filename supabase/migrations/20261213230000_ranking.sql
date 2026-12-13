-- Insanity · ranking global (docs/RANKING.md).
--
-- Diseño:
--   · Los datos viven en el esquema privado `ranking`, que la API REST no expone. Además tienen RLS
--     activada sin ninguna política y ningún permiso para anon/authenticated: nadie escribe ni lee
--     tablas con la clave pública.
--   · La única puerta son tres funciones `security definer` del esquema public:
--       submit_score(run jsonb)                         envía una partida (valida todo y la guarda si mejora)
--       get_ranking(p_period, p_device, p_limit)        lee la tabla (hoy / semana / siempre) y «mi puesto»
--       set_name(p_device, p_name)                      cambia la firma de un aparato
--   · Una fila por aparato y periodo (día, semana de lunes a domingo, siempre), en hora de Madrid. Sólo
--     se reescribe si la partida nueva la mejora.
--   · Todos los límites en un solo sitio: la fila única de ranking.settings.
--
-- Lo que esto NO impide: un juego estático no se puede blindar. Quien lea el código del juego puede
-- fabricar una partida verosímil y enviarla. Las comprobaciones (resumen, verosimilitud, frecuencia)
-- frenan la trampa casual y el abuso masivo; lo demás se modera a mano (ranking.players.banned,
-- ranking.scores.hidden). Ver docs/RANKING.md.

create schema if not exists ranking;
comment on schema ranking is 'Ranking global de Insanity. Privado: la API sólo llega por las funciones public.submit_score, public.get_ranking y public.set_name.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- 1. Ajustes: todos los límites en una fila. Cambiar con: update ranking.settings set kill_rate = 15;
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
create table ranking.settings (
  id             boolean primary key default true check (id),
  accept         boolean not null default true,          -- interruptor general de envíos
  tz             text    not null default 'Europe/Madrid', -- frontera de «hoy» y «semana» (lunes)
  -- nombre
  name_min       int     not null default 3,
  name_max       int     not null default 12,
  -- partida: cotas holgadas sacadas de DESIGN.md. Puntos por baja: civil hasta 300 (C, Trono; margen ×2
  -- para los civiles de las salas), agente hasta 1500 (soldado); multiplicador de cadena ×5 por botín ×2.
  -- Huida superada: 500 × nivel de busca, como mucho una por ciclo rojo+huida (≥ 9,7 + 10 s de reloj).
  -- Busca: +1 por civil, +2 por agente → nivel ≤ el de (bajas + agentes). Bajas por segundo de media muy
  -- por encima de lo que permiten las altas (horda incluida).
  score_min      bigint  not null default 1,
  time_max_ms    int     not null default 10800000,      -- 3 h de reloj rojo
  kills_base     int     not null default 60,
  kill_rate      numeric not null default 12,            -- bajas ≤ kills_base + kill_rate × segundos
  civil_pts_max  int     not null default 600,
  agent_pts_max  int     not null default 1500,
  mult_max       numeric not null default 10,
  flight_bonus   int     not null default 500,
  flight_cycle_s numeric not null default 15,
  heat_levels    int[]   not null default '{10,35,75,130,200}',
  heat_slack     numeric not null default 1.25,
  rooms_max      int     not null default 64,            -- salas: ≤ 1 + bajas / room_kills
  room_kills     numeric not null default 20,
  bestial_base   int     not null default 2,             -- ataques bestiales: ≤ base + bajas / bestial_kills
  bestial_kills  numeric not null default 4,
  powers_max     int     not null default 12,            -- poderes: ≤ bajas / power_kills
  power_kills    numeric not null default 5,
  -- resumen de partida (la sal es pública: está en el juego, src/ranking-rules.js)
  digest_salt    text    not null default 'insanity·ranking·v1',
  require_digest boolean not null default true,
  -- frecuencia
  device_burst   int     not null default 8,             -- envíos por aparato en device_burst_s
  device_burst_s int     not null default 300,
  device_day     int     not null default 150,
  ip_burst       int     not null default 40,            -- por IP (en resumen cifrado) en ip_burst_s
  ip_burst_s     int     not null default 300,
  ip_day         int     not null default 1500,
  ip_devices_day int     not null default 40,            -- aparatos distintos por IP y día
  global_minute  int     not null default 600,           -- válvula de seguridad para todo el ranking
  rename_day     int     not null default 12,
  -- lectura y limpieza
  top_max        int     not null default 50,
  keep_attempts_days  int not null default 30,
  keep_day_rows_days  int not null default 14,
  keep_week_rows_days int not null default 70,
  ip_salt        text    not null default replace(gen_random_uuid()::text, '-', '')
);
comment on table ranking.settings is 'Fila única con todos los límites del ranking. Espejo para el juego y el servidor de pruebas: src/ranking-rules.js (LIMITS).';
insert into ranking.settings default values;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- 2. Datos
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- Un aparato = un identificador aleatorio que el juego guarda en localStorage. Nada personal.
create table ranking.players (
  device_id  uuid primary key,
  name       text not null,
  banned     boolean not null default false,   -- veto en la sombra: sus filas quedan ocultas para los demás
  note       text,                             -- nota de moderación
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Mejor partida de cada aparato en cada periodo. period_start: el día, el lunes de la semana o 2000-01-01.
create table ranking.scores (
  id           bigint generated always as identity primary key,
  device_id    uuid not null references ranking.players (device_id) on delete cascade,
  period       text not null check (period in ('day', 'week', 'all')),
  period_start date not null,
  score        bigint not null check (score >= 0),
  kills        int not null check (kills >= 0),
  agents       int not null check (agents >= 0),
  time_ms      int not null check (time_ms >= 0),
  heat         smallint not null check (heat between 0 and 5),
  rooms        smallint,
  bestial      int,
  powers       smallint,
  achieved_at  timestamptz not null default now(),   -- hora del servidor, nunca la del aparato
  hidden       boolean not null default false,       -- moderación: fuera de la tabla para los demás
  unique (device_id, period, period_start)
);
create index scores_board on ranking.scores (period, period_start, score desc, achieved_at, id);

-- Registro de envíos (aceptados y rechazados): sirve para la frecuencia y para moderar. Se purga solo.
create table ranking.attempts (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  kind      text not null check (kind in ('submit', 'name')),
  device_id uuid,
  ip_hash   text,          -- sha256(IP | sal | día UTC): no se guarda la IP y cambia cada día
  ip_src    text,          -- cabecera de la que salió la IP (cf, xff, xri, none)
  ok        boolean not null,
  reason    text,          -- null si se aceptó; si no, name:<código> | digest | implausible:<código>
  run       jsonb          -- lo enviado (sin IP)
);
create index attempts_device on ranking.attempts (device_id, at);
create index attempts_ip on ranking.attempts (ip_hash, at);
create index attempts_at on ranking.attempts (at);

-- Filtro de nombres (español e inglés). Modos: a subcadena literal, b subcadena sin letras repetidas,
-- w palabra o nombre entero, d cifras. Las palabras inocentes de allowed_terms se retiran antes.
-- Añadir un término: insert into ranking.banned_terms values ('xxx', 'b', 'motivo');
create table ranking.banned_terms (
  term text primary key check (term <> ''),
  mode text not null check (mode in ('a', 'b', 'w', 'd')),
  note text
);
create table ranking.allowed_terms (term text primary key check (term <> ''));

insert into ranking.banned_terms (term, mode) values
  ('puta', 'b'), ('puto', 'b'), ('putit', 'b'), ('mierd', 'b'), ('joder', 'b'), ('cabron', 'b'), ('cojon', 'b'),
  ('gilipo', 'b'), ('maricon', 'b'), ('marica', 'b'), ('bollera', 'a'), ('tortillera', 'a'), ('zorra', 'a'),
  ('perra', 'a'), ('polla', 'a'), ('coño', 'b'), ('subnormal', 'b'), ('retrasad', 'b'), ('mongolo', 'b'),
  ('mongolic', 'b'), ('sudaca', 'b'), ('negrata', 'b'), ('follar', 'a'), ('follad', 'a'), ('violad', 'b'),
  ('violacion', 'b'), ('violar', 'b'), ('pederast', 'b'), ('pedofil', 'b'), ('chingad', 'b'), ('pendej', 'b'),
  ('malparid', 'b'), ('culiao', 'b'), ('mamaguev', 'b'), ('mamahuev', 'b'), ('hdp', 'w'), ('verga', 'b'),
  ('nazi', 'b'), ('hitler', 'b'), ('fuck', 'b'), ('fck', 'w'), ('shit', 'b'), ('cunt', 'b'), ('bitch', 'b'),
  ('whore', 'b'), ('slut', 'b'), ('nigg', 'a'), ('fagg', 'a'), ('fag', 'w'), ('retard', 'b'), ('rapist', 'b'),
  ('rape', 'w'), ('pussy', 'b'), ('asshole', 'b'), ('cocksuck', 'b'), ('wank', 'b'), ('twat', 'b'),
  ('chink', 'w'), ('gook', 'w'), ('wetback', 'b'), ('tranny', 'b'), ('dyke', 'w'), ('kkk', 'a'), ('porn', 'b'),
  ('pedophil', 'b'), ('1488', 'd');
insert into ranking.allowed_terms (term) values
  ('comput'), ('diput'), ('disput'), ('reput'), ('imput'), ('maricarmen'), ('vergara'), ('shiitake'), ('shitake'),
  ('matsushita'), ('scunthorpe'), ('therapist'), ('swank'), ('ignazi'), ('naziona'), ('nazim'), ('nazir'), ('nazif');

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- 3. Reglas (espejo exacto de src/ranking-rules.js; tools/ranking-sql-test.mjs compara ambos)
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- NFC; apóstrofos, guiones y espacios tipográficos a su forma simple; espacios seguidos a uno; sin bordes.
create function ranking.clean_name(raw text) returns text
language sql stable set search_path = '' as $$
  select btrim(regexp_replace(
    translate(normalize(coalesce(raw, ''), NFC),
      E'‘’ʼ´`‐‑‒–—―   ',
      '''''''''''------   '),
    E'[ \t\n\r\f\u000B]+', ' ', 'g'), ' ')
$$;

-- Palabras del nombre plegadas: minúsculas, sin tildes (la ñ se queda), cifras leídas como letras.
-- `one` es la lectura del 1 («i» o «l»): se prueban las dos.
create function ranking.name_tokens(c text, one text) returns text[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(t order by o), '{}')
  from unnest(regexp_split_to_array(
    translate(replace(lower(c), '1', one),
      'àáâãäåÀÁÂÃÄÅª4èéêëÈÉÊË3ìíîïÌÍÎÏòóôõöøÒÓÔÕÖØº0ùúûüÙÚÛÜýÿÝçÇß5ðÐÑ789',
      'aaaaaaaaaaaaaaeeeeeeeeeiiiiiiiioooooooooooooouuuuuuuuyyyccssddñtbg'),
    '[^a-zñ]+')) with ordinality as x (t, o)
  where t <> ''
$$;

create function ranking.name_banned(c text) returns boolean
language plpgsql stable set search_path = '' as $$
declare
  one text; toks text[]; k0 text; ka text; kb text; a text;
  digits text := regexp_replace(c, '[^0-9]', '', 'g');
begin
  if exists (select 1 from ranking.banned_terms b where b.mode = 'd' and strpos(digits, b.term) > 0) then
    return true;
  end if;
  foreach one in array array['i', 'l'] loop
    toks := ranking.name_tokens(c, one);
    k0 := array_to_string(toks, '');
    ka := k0;
    for a in select term from ranking.allowed_terms order by char_length(term) desc, term collate "C" loop
      ka := replace(ka, a, '');
    end loop;
    kb := regexp_replace(ka, '(.)\1+', '\1', 'g');
    if exists (select 1 from ranking.banned_terms b where
         (b.mode = 'a' and strpos(ka, b.term) > 0)
      or (b.mode = 'b' and strpos(kb, regexp_replace(b.term, '(.)\1+', '\1', 'g')) > 0)
      or (b.mode = 'w' and (k0 = b.term or b.term = any (toks)))) then
      return true;
    end if;
  end loop;
  return false;
end $$;

-- null si vale; si no: short | long | chars | letter | banned.
create function ranking.name_problem(raw text) returns text
language plpgsql stable set search_path = '' as $$
declare
  s ranking.settings;
  c text := ranking.clean_name(raw);
  n int := char_length(c);
begin
  select * into s from ranking.settings;
  if n < s.name_min then return 'short'; end if;
  if n > s.name_max then return 'long'; end if;
  if c !~ '^[A-Za-z0-9ªºÀ-ÖØ-öø-ÿ .''_-]+$' then return 'chars'; end if;
  if c !~ '[A-Za-zªºÀ-ÖØ-öø-ÿ]' then return 'letter'; end if;
  if ranking.name_banned(c) then return 'banned'; end if;
  return null;
end $$;

-- Entero de un valor JSON (null si falta, es null o no es un número entero).
create function ranking.jint(j jsonb) returns bigint
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(j) = 'number' and j::text ~ '^-?[0-9]{1,15}$' then j::text::bigint end
$$;

-- Resumen de la partida: sha256 de los campos en orden fijo y la sal. Igual que runDigest() del juego.
create function ranking.run_digest(r jsonb, salt text) returns text
language sql stable set search_path = '' as $$
  select encode(sha256(convert_to(concat_ws('|',
    coalesce(r->>'v', ''), coalesce(r->>'rid', ''), coalesce(r->>'device', ''), coalesce(r->>'name', ''),
    coalesce(r->>'score', ''), coalesce(r->>'kills', ''), coalesce(r->>'agents', ''), coalesce(r->>'time_ms', ''),
    coalesce(r->>'heat', ''), coalesce(r->>'rooms', ''), coalesce(r->>'bestial', ''), coalesce(r->>'powers', ''),
    salt), 'UTF8')), 'hex')
$$;

-- Verosimilitud: null si la partida cabe en las cotas; si no, el código de la primera que falla.
create function ranking.run_problem(
  score bigint, kills bigint, agents bigint, time_ms bigint, heat bigint, rooms bigint, bestial bigint, powers bigint
) returns text
language plpgsql stable set search_path = '' as $$
declare
  s ranking.settings; t numeric := time_ms / 1000.0; lv int := 0; pts numeric; flights numeric; cap numeric;
begin
  select * into s from ranking.settings;
  if score < 0 or kills < 0 or agents < 0 or time_ms < 0 or heat < 0
     or rooms < 0 or bestial < 0 or powers < 0 then return 'negative'; end if;
  if score < s.score_min then return 'low'; end if;
  if time_ms > s.time_max_ms then return 'time'; end if;
  if agents > kills then return 'agents'; end if;
  if kills > s.kills_base + s.kill_rate * t then return 'kill_rate'; end if;
  pts := (kills + agents) * s.heat_slack;
  for i in 1 .. coalesce(array_length(s.heat_levels, 1), 0) loop
    if pts >= s.heat_levels[i] then lv := i; end if;
  end loop;
  if heat > lv then return 'heat'; end if;
  flights := floor(t / s.flight_cycle_s);
  cap := ((kills - agents) * s.civil_pts_max + agents * s.agent_pts_max) * s.mult_max + flights * s.flight_bonus * heat;
  if score > cap then return 'score'; end if;
  if rooms is not null and (rooms > s.rooms_max or rooms > 1 + kills / s.room_kills) then return 'rooms'; end if;
  if bestial is not null and bestial > s.bestial_base + kills / s.bestial_kills then return 'bestial'; end if;
  if powers is not null and (powers > s.powers_max or powers > kills / s.power_kills) then return 'powers'; end if;
  return null;
end $$;

create function ranking.period_start(per text, ts timestamptz, tz text) returns date
language sql stable set search_path = '' as $$
  select case per
    when 'day' then (ts at time zone tz)::date
    when 'week' then date_trunc('week', ts at time zone tz)::date
    else date '2000-01-01'
  end
$$;

-- IP del jugador según las cabeceras que PostgREST deja en request.headers. cf-connecting-ip la pone
-- Cloudflare (delante de Supabase) y el cliente no la puede falsear; si falta, el último salto de
-- x-forwarded-for (el que añadió el proxy; el primero lo puede escribir el cliente).
create function ranking.client_ip(out ip text, out src text)
language plpgsql stable set search_path = '' as $$
declare
  h jsonb; xff text[];
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then
    h := null;
  end;
  src := 'none';
  if h is null then return; end if;
  if coalesce(btrim(h->>'cf-connecting-ip'), '') <> '' then
    ip := btrim(h->>'cf-connecting-ip'); src := 'cf';
  elsif coalesce(btrim(h->>'x-forwarded-for'), '') <> '' then
    xff := string_to_array(h->>'x-forwarded-for', ',');
    ip := btrim(xff[array_length(xff, 1)]); src := 'xff';
  elsif coalesce(btrim(h->>'x-real-ip'), '') <> '' then
    ip := btrim(h->>'x-real-ip'); src := 'xri';
  end if;
end $$;

-- Resumen cifrado de la IP con sal secreta y el día UTC: no se puede revertir sin la base y no enlaza días.
create function ranking.ip_hash(ip text, salt text) returns text
language sql stable set search_path = '' as $$
  select case when coalesce(ip, '') = '' then null else
    left(encode(sha256(convert_to(ip || '|' || salt || '|' || to_char(now() at time zone 'utc', 'YYYY-MM-DD'), 'UTF8')), 'hex'), 32)
  end
$$;

-- Frecuencia: null si se puede seguir; si no, {ok:false, reason:'rate', retry: segundos}.
create function ranking.rate_check(p_kind text, dev uuid, iph text) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  s ranking.settings; n bigint; nb bigint; nd bigint; ndev bigint; seen boolean;
begin
  select * into s from ranking.settings;
  select count(*) into n from ranking.attempts where at > now() - interval '1 minute';
  if n >= s.global_minute then return jsonb_build_object('ok', false, 'reason', 'rate', 'retry', 60); end if;
  if p_kind = 'name' then
    select count(*) into nd from ranking.attempts
     where device_id = dev and kind = 'name' and at > now() - interval '1 day';
    if nd >= s.rename_day then return jsonb_build_object('ok', false, 'reason', 'rate', 'retry', 3600); end if;
  else
    select count(*) filter (where at > now() - make_interval(secs => s.device_burst_s)), count(*)
      into nb, nd
      from ranking.attempts where device_id = dev and kind = 'submit' and at > now() - interval '1 day';
    if nb >= s.device_burst then return jsonb_build_object('ok', false, 'reason', 'rate', 'retry', s.device_burst_s); end if;
    if nd >= s.device_day then return jsonb_build_object('ok', false, 'reason', 'rate', 'retry', 3600); end if;
  end if;
  if iph is not null then
    select count(*) filter (where at > now() - make_interval(secs => s.ip_burst_s)), count(*),
           count(distinct device_id), coalesce(bool_or(device_id = dev), false)
      into nb, nd, ndev, seen
      from ranking.attempts where ip_hash = iph and at > now() - interval '1 day';
    if nb >= s.ip_burst then return jsonb_build_object('ok', false, 'reason', 'rate', 'retry', s.ip_burst_s); end if;
    if nd >= s.ip_day or (not seen and ndev >= s.ip_devices_day) then
      return jsonb_build_object('ok', false, 'reason', 'rate', 'retry', 3600);
    end if;
  end if;
  return null;
end $$;

-- Puesto de un aparato en un periodo (null si no tiene fila). Sus filas ocultas cuentan sólo para él:
-- quien está vetado se sigue viendo en su sitio (veto en la sombra).
create function ranking.standing(dev uuid, per text, st date) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'rank', 1 + (select count(*) from ranking.scores o
                  where o.period = per and o.period_start = st and not o.hidden and o.device_id <> dev
                    and (o.score > m.score or (o.score = m.score and (o.achieved_at, o.id) < (m.achieved_at, m.id)))),
    'total', (select count(*) from ranking.scores o
               where o.period = per and o.period_start = st and (not o.hidden or o.device_id = dev)),
    'name', p.name, 'score', m.score, 'kills', m.kills, 'agents', m.agents, 'time_ms', m.time_ms, 'heat', m.heat,
    'rooms', m.rooms, 'bestial', m.bestial, 'powers', m.powers, 'start', st)
  from ranking.scores m join ranking.players p on p.device_id = m.device_id
  where m.device_id = dev and m.period = per and m.period_start = st
$$;

create function ranking.cleanup() returns void
language plpgsql volatile set search_path = '' as $$
declare
  s ranking.settings;
begin
  select * into s from ranking.settings;
  delete from ranking.attempts where at < now() - make_interval(days => s.keep_attempts_days);
  delete from ranking.scores where period = 'day' and period_start < (now() at time zone s.tz)::date - s.keep_day_rows_days;
  delete from ranking.scores where period = 'week' and period_start < (now() at time zone s.tz)::date - s.keep_week_rows_days;
end $$;

-- Vetar un aparato oculta también lo que ya tenía.
create function ranking.on_ban() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.banned and not old.banned then
    update ranking.scores set hidden = true where device_id = new.device_id;
  end if;
  return new;
end $$;
create trigger players_ban after update of banned on ranking.players
  for each row execute function ranking.on_ban();

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- 4. API (lo único que ve la clave pública)
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- Envía una partida. Cuerpo: {"run": {v, rid, device, name, score, kills, agents, time_ms, heat,
-- rooms?, bestial?, powers?, digest}}. Responde {ok:true, dup, name, improved:{day,week,all},
-- ranks:{day,week,all}} o {ok:false, reason: bad|closed|rate|name|digest|implausible, detail?, retry?}.
-- Los rechazos se devuelven (no se lanzan) para que quede constancia en ranking.attempts.
create function public.submit_score(run jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  s ranking.settings;
  dev uuid; v_name text; c_name text; rid text;
  v_score bigint; v_kills bigint; v_agents bigint; v_time bigint; v_heat bigint;
  v_rooms bigint; v_bestial bigint; v_powers bigint;
  prob text; ipr record; iph text; rate jsonb; banned boolean;
  per text; st date; n int; improved jsonb := '{}'::jsonb; ranks jsonb := '{}'::jsonb;
begin
  select * into s from ranking.settings;
  if not s.accept then return jsonb_build_object('ok', false, 'reason', 'closed'); end if;

  -- forma
  if run is null or jsonb_typeof(run) <> 'object'
     or coalesce(run->>'device', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or jsonb_typeof(run->'name') is distinct from 'string'
     or ranking.jint(run->'v') is distinct from 1 then
    return jsonb_build_object('ok', false, 'reason', 'bad');
  end if;
  dev := (run->>'device')::uuid;
  v_name := run->>'name';
  rid := left(run->>'rid', 40);
  v_score := ranking.jint(run->'score'); v_kills := ranking.jint(run->'kills'); v_agents := ranking.jint(run->'agents');
  v_time := ranking.jint(run->'time_ms'); v_heat := ranking.jint(run->'heat');
  v_rooms := ranking.jint(run->'rooms'); v_bestial := ranking.jint(run->'bestial'); v_powers := ranking.jint(run->'powers');
  if v_score is null or v_kills is null or v_agents is null or v_time is null or v_heat is null
     or (v_rooms is null and coalesce(jsonb_typeof(run->'rooms'), 'null') <> 'null')
     or (v_bestial is null and coalesce(jsonb_typeof(run->'bestial'), 'null') <> 'null')
     or (v_powers is null and coalesce(jsonb_typeof(run->'powers'), 'null') <> 'null') then
    return jsonb_build_object('ok', false, 'reason', 'bad');
  end if;

  -- un envío por aparato a la vez
  perform pg_advisory_xact_lock(hashtextextended(dev::text, 17));

  -- reintento de una partida ya aceptada (respuesta perdida por la red): mismo resultado, sin contar
  if rid is not null and exists (
    select 1 from ranking.attempts a
     where a.device_id = dev and a.kind = 'submit' and a.ok and a.at > now() - interval '2 days' and a.run->>'rid' = rid) then
    foreach per in array array['day', 'week', 'all'] loop
      ranks := ranks || jsonb_build_object(per, ranking.standing(dev, per, ranking.period_start(per, now(), s.tz)));
    end loop;
    return jsonb_build_object('ok', true, 'dup', true, 'name', (select p.name from ranking.players p where p.device_id = dev),
      'improved', jsonb_build_object('day', false, 'week', false, 'all', false), 'ranks', ranks);
  end if;

  select * into ipr from ranking.client_ip();
  iph := ranking.ip_hash(ipr.ip, s.ip_salt);
  rate := ranking.rate_check('submit', dev, iph);
  if rate is not null then return rate; end if;   -- sin registrar: un aluvión no llena la tabla

  c_name := ranking.clean_name(v_name);
  prob := ranking.name_problem(c_name);
  if prob is not null then
    insert into ranking.attempts (kind, device_id, ip_hash, ip_src, ok, reason, run)
    values ('submit', dev, iph, ipr.src, false, 'name:' || prob, run);
    return jsonb_build_object('ok', false, 'reason', 'name', 'detail', prob);
  end if;
  if s.require_digest and (run->>'digest') is distinct from ranking.run_digest(run, s.digest_salt) then
    insert into ranking.attempts (kind, device_id, ip_hash, ip_src, ok, reason, run)
    values ('submit', dev, iph, ipr.src, false, 'digest', run);
    return jsonb_build_object('ok', false, 'reason', 'digest');
  end if;
  prob := ranking.run_problem(v_score, v_kills, v_agents, v_time, v_heat, v_rooms, v_bestial, v_powers);
  if prob is not null then
    insert into ranking.attempts (kind, device_id, ip_hash, ip_src, ok, reason, run)
    values ('submit', dev, iph, ipr.src, false, 'implausible:' || prob, run);
    return jsonb_build_object('ok', false, 'reason', 'implausible');
  end if;

  -- aceptada: firma del aparato y mejor marca de hoy, de la semana y de siempre
  insert into ranking.players as p (device_id, name) values (dev, c_name)
  on conflict (device_id) do update set name = excluded.name, updated_at = now()
  returning p.banned into banned;
  foreach per in array array['day', 'week', 'all'] loop
    st := ranking.period_start(per, now(), s.tz);
    insert into ranking.scores as sc (device_id, period, period_start, score, kills, agents, time_ms, heat, rooms, bestial, powers, hidden)
    values (dev, per, st, v_score, v_kills, v_agents, v_time, v_heat, v_rooms, v_bestial, v_powers, banned)
    on conflict (device_id, period, period_start) do update
      set score = excluded.score, kills = excluded.kills, agents = excluded.agents, time_ms = excluded.time_ms,
          heat = excluded.heat, rooms = excluded.rooms, bestial = excluded.bestial, powers = excluded.powers,
          achieved_at = now(), hidden = excluded.hidden
      where excluded.score > sc.score;
    get diagnostics n = row_count;
    improved := improved || jsonb_build_object(per, n > 0);
    ranks := ranks || jsonb_build_object(per, ranking.standing(dev, per, st));
  end loop;
  insert into ranking.attempts (kind, device_id, ip_hash, ip_src, ok, reason, run)
  values ('submit', dev, iph, ipr.src, true, null, run);
  if random() < 0.02 then perform ranking.cleanup(); end if;
  return jsonb_build_object('ok', true, 'dup', false, 'name', c_name, 'improved', improved, 'ranks', ranks);
end $$;

-- Tabla de un periodo: los p_limit primeros y, con p_device, el puesto de ese aparato aunque esté lejos.
-- GET /rest/v1/rpc/get_ranking?p_period=day|week|all&p_device=<uuid>&p_limit=20
create function public.get_ranking(p_period text default 'day', p_device uuid default null, p_limit int default 20)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  s ranking.settings; per text; st date; lim int; top jsonb;
begin
  select * into s from ranking.settings;
  per := case when p_period in ('day', 'week', 'all') then p_period else 'day' end;
  st := ranking.period_start(per, now(), s.tz);
  lim := least(greatest(coalesce(p_limit, 20), 1), s.top_max);
  select coalesce(jsonb_agg(jsonb_build_object(
           'rank', t.rk, 'name', t.name, 'score', t.score, 'kills', t.kills, 'agents', t.agents,
           'time_ms', t.time_ms, 'heat', t.heat, 'rooms', t.rooms, 'me', t.me) order by t.rk), '[]'::jsonb)
    into top
    from (
      select row_number() over (order by sc.score desc, sc.achieved_at, sc.id) as rk,
             p.name, sc.score, sc.kills, sc.agents, sc.time_ms, sc.heat, sc.rooms,
             coalesce(sc.device_id = p_device, false) as me
        from ranking.scores sc join ranking.players p on p.device_id = sc.device_id
       where sc.period = per and sc.period_start = st and (not sc.hidden or sc.device_id = p_device)
       order by sc.score desc, sc.achieved_at, sc.id
       limit lim
    ) t;
  return jsonb_build_object(
    'period', per, 'start', st, 'now', now(), 'top', top,
    'total', (select count(*) from ranking.scores o
               where o.period = per and o.period_start = st and (not o.hidden or o.device_id = p_device)),
    'me', case when p_device is null then null else ranking.standing(p_device, per, st) end);
end $$;

-- Cambia la firma del aparato (si ya tiene partidas; si no, la próxima partida la lleva).
create function public.set_name(p_device uuid, p_name text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  s ranking.settings; c text; prob text; ipr record; iph text; rate jsonb; n int;
begin
  select * into s from ranking.settings;
  if not s.accept then return jsonb_build_object('ok', false, 'reason', 'closed'); end if;
  if p_device is null then return jsonb_build_object('ok', false, 'reason', 'bad'); end if;
  perform pg_advisory_xact_lock(hashtextextended(p_device::text, 17));
  select * into ipr from ranking.client_ip();
  iph := ranking.ip_hash(ipr.ip, s.ip_salt);
  rate := ranking.rate_check('name', p_device, iph);
  if rate is not null then return rate; end if;
  c := ranking.clean_name(p_name);
  prob := ranking.name_problem(c);
  insert into ranking.attempts (kind, device_id, ip_hash, ip_src, ok, reason, run)
  values ('name', p_device, iph, ipr.src, prob is null, case when prob is null then null else 'name:' || prob end,
          jsonb_build_object('name', p_name));
  if prob is not null then return jsonb_build_object('ok', false, 'reason', 'name', 'detail', prob); end if;
  update ranking.players set name = c, updated_at = now() where device_id = p_device;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'name', c, 'stored', n > 0);
end $$;

comment on function public.submit_score(jsonb) is 'Insanity: envía una partida al ranking (valida nombre, resumen, verosimilitud y frecuencia).';
comment on function public.get_ranking(text, uuid, int) is 'Insanity: tabla del ranking (day|week|all) y puesto del aparato.';
comment on function public.set_name(uuid, text) is 'Insanity: cambia la firma de un aparato.';

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- 5. Vista de moderación (sólo desde el editor SQL; el esquema no está expuesto)
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
create view ranking.board with (security_invoker = true) as
select sc.period, sc.period_start,
       case when sc.hidden then null
            else row_number() over (partition by sc.period, sc.period_start, sc.hidden
                                    order by sc.score desc, sc.achieved_at, sc.id) end as pos,
       p.name, sc.score, sc.kills, sc.agents, round(sc.time_ms / 1000.0) as secs, sc.heat, sc.rooms,
       sc.hidden, p.banned, sc.achieved_at, sc.id, sc.device_id
  from ranking.scores sc join ranking.players p on p.device_id = sc.device_id;

-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
-- 6. Permisos: ninguna tabla ni función interna al alcance de la clave pública
-- ─────────────────────────────────────────────────────────────────────────────────────────────────────
alter table ranking.settings      enable row level security;
alter table ranking.players       enable row level security;
alter table ranking.scores        enable row level security;
alter table ranking.attempts      enable row level security;
alter table ranking.banned_terms  enable row level security;
alter table ranking.allowed_terms enable row level security;

revoke all on schema ranking from public, anon, authenticated;
revoke all on all tables in schema ranking from public, anon, authenticated;
revoke all on all sequences in schema ranking from public, anon, authenticated;
revoke all on all functions in schema ranking from public, anon, authenticated;

revoke all on function public.submit_score(jsonb) from public, anon, authenticated;
revoke all on function public.get_ranking(text, uuid, int) from public, anon, authenticated;
revoke all on function public.set_name(uuid, text) from public, anon, authenticated;
grant execute on function public.submit_score(jsonb) to anon, authenticated;
grant execute on function public.get_ranking(text, uuid, int) to anon, authenticated;
grant execute on function public.set_name(uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';
