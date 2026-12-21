create table sessions (
  id uuid primary key,
  token_hash text not null unique,
  expires_at timestamptz not null
);

create table leagues (
  id uuid primary key,
  name text not null check (char_length(name) between 1 and 48),
  created_by uuid not null,
  request_id text not null,
  created_at timestamptz not null,
  last_action_at timestamptz not null,
  unique (created_by, request_id)
);
create index leagues_last_action on leagues (last_action_at);

create table places (
  league_id uuid not null references leagues on delete cascade,
  idx smallint not null check (idx between 0 and 2),
  label text not null check (char_length(label) between 1 and 40),
  -- Set only for public landmarks from the built-in list. Never a player's location.
  lat double precision,
  lon double precision,
  primary key (league_id, idx)
);
create unique index places_label on places (league_id, lower(label));

create table members (
  id uuid primary key,
  league_id uuid not null references leagues on delete cascade,
  session_id uuid references sessions on delete set null,
  nickname text not null check (char_length(nickname) between 1 and 24),
  role text not null check (role in ('captain','player')),
  seat smallint not null check (seat between 1 and 4),
  consented_at timestamptz not null,
  unique (league_id, session_id),
  unique (league_id, seat),
  unique (league_id, id)
);
create unique index members_nickname on members (league_id, lower(nickname));
create index members_session on members (session_id);

create table invites (
  league_id uuid primary key references leagues on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null
);

create table seasons (
  id uuid primary key,
  league_id uuid not null references leagues on delete cascade,
  seq int not null check (seq > 0),
  starts_at timestamptz not null,
  unique (league_id, seq),
  unique (league_id, id)
);

create table entries (
  id uuid primary key,
  league_id uuid not null references leagues on delete cascade,
  season_id uuid not null,
  week smallint not null check (week between 1 and 4),
  member_id uuid not null,
  place_idx smallint not null,
  metres int not null check (metres between 1 and 100000),
  submission_id text not null,
  original text not null,
  version int not null default 1,
  created_at timestamptz not null,
  deleted_at timestamptz,
  foreign key (league_id, season_id) references seasons (league_id, id) on delete cascade,
  foreign key (league_id, member_id) references members (league_id, id) on delete cascade,
  foreign key (league_id, place_idx) references places (league_id, idx) on delete cascade,
  unique (member_id, submission_id)
);
create index entries_board on entries (season_id, week, place_idx);

create table rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (key, window_start)
);
