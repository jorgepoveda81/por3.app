-- Por3: esquema Postgres (idempotente)
create extension if not exists pgcrypto;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  password_hash text not null,
  role text not null default 'player' check (role in ('player', 'organizer')),
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create index if not exists sessions_user_idx on sessions(user_id);

-- Un jugador puede existir sin cuenta (lo crea el organizador).
-- Cuando alguien se registra con el mismo correo, se vincula.
create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique,
  user_id uuid unique references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  played_on date not null default current_date,
  -- 'americano' hoy; 'groups_knockout' en el futuro.
  format text not null default 'americano',
  -- Suma total de puntos por partido (24 = p.ej. 15-9). Null = libre.
  points_per_match int default 24 check (points_per_match is null or points_per_match > 0),
  courts int not null check (courts > 0),
  num_rounds int not null check (num_rounds > 0),
  status text not null default 'in_progress' check (status in ('in_progress', 'finished')),
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists tournament_players (
  tournament_id uuid not null references tournaments(id) on delete cascade,
  player_id uuid not null references players(id) on delete restrict,
  primary key (tournament_id, player_id)
);

create table if not exists matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references tournaments(id) on delete cascade,
  round int not null,
  court int not null,
  -- 'round' en americano; reservado para fases (grupos, cuartos, etc.)
  stage text not null default 'round',
  team_a_p1 uuid not null references players(id),
  team_a_p2 uuid not null references players(id),
  team_b_p1 uuid not null references players(id),
  team_b_p2 uuid not null references players(id),
  score_a int check (score_a >= 0),
  score_b int check (score_b >= 0),
  updated_at timestamptz not null default now(),
  unique (tournament_id, stage, round, court)
);
create index if not exists matches_tournament_idx on matches(tournament_id);

-- Perfil de jugador (todo opcional). La foto se guarda en la BD, redimensionada a 256px (~20 KB).
alter table players add column if not exists nickname text;
alter table players add column if not exists birth_date date;
alter table players add column if not exists side text;
alter table players add column if not exists avatar bytea;
alter table players add column if not exists avatar_type text;
alter table players add column if not exists avatar_updated_at timestamptz;
do $$ begin
  alter table players add constraint players_side_check check (side is null or side in ('drive', 'reves', 'ambos'));
exception when duplicate_object then null; end $$;

-- Inscripciones: un torneo puede crearse "abierto" con cupos y armarse al empezar.
alter table tournaments add column if not exists max_players int;
alter table tournaments alter column num_rounds drop not null;
alter table tournaments drop constraint if exists tournaments_status_check;
alter table tournaments add constraint tournaments_status_check check (status in ('open', 'in_progress', 'finished'));
alter table tournament_players add column if not exists joined_at timestamptz not null default now();

-- Roles: player (juega), premium (puede crear torneos), organizer (administra todo).
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('player', 'premium', 'organizer'));

-- Configuración interna (p. ej. llaves VAPID para notificaciones, generadas una vez).
create table if not exists app_settings (
  key text primary key,
  value text not null
);

-- Suscripciones de notificaciones push (una por dispositivo/navegador).
create table if not exists push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on push_subscriptions(user_id);

-- Control para no repetir avisos push.
alter table tournaments add column if not exists notified_round int not null default 0;
alter table tournaments add column if not exists notified_finished boolean not null default false;

-- Lista de espera: inscritos por encima del cupo (orden por joined_at).
alter table tournament_players add column if not exists waitlist boolean not null default false;

-- Reemplazos con el torneo empezado: rondas en que cada jugador está activo.
alter table tournament_players add column if not exists active_from int;   -- reemplazo: entra desde esta ronda
alter table tournament_players add column if not exists active_until int;  -- reemplazado: sale desde esta ronda

-- Categoría de juego (1 = primera ... 8 = octava). Opcional.
alter table players add column if not exists category smallint;
alter table players drop constraint if exists players_category_check;
alter table players add constraint players_category_check check (category between 1 and 8);

-- Hora de inicio (hora de Colombia, "HH:MM") y lugar del torneo.
alter table tournaments add column if not exists start_time text;
alter table tournaments add column if not exists location text;
