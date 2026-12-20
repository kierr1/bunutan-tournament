-- =====================================================================
-- Bunutan + Tournament Bracket  |  Supabase schema, RLS and RPCs
-- Run this whole file once in the Supabase SQL Editor (or `supabase db push`).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

-- Allowlist of Super Admin accounts. Rows are added privately via SQL only.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  has_drawn boolean not null default false,   -- public: has this team drawn yet? (NOT which number)
  created_at timestamptz not null default now()
);
-- No two teams with the same name.
create unique index if not exists teams_name_unique on public.teams (lower(btrim(name)));

-- The drawn numbers live in their own table so they can stay SECRET.
-- Row Level Security below hides them from the public until the bunutan is locked
-- (this also keeps them out of Realtime broadcasts, which respect RLS).
create table if not exists public.draws (
  team_id uuid primary key references public.teams (id) on delete cascade,
  draw_number smallint not null unique check (draw_number between 1 and 7),
  drawn_at timestamptz not null default now()
);

-- Single-row table holding global tournament flags.
create table if not exists public.tournament (
  id smallint primary key default 1 check (id = 1),
  bunutan_locked boolean not null default false,
  results_locked boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.tournament (id) values (1) on conflict (id) do nothing;

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,                 -- 'R1-1','R1-2','R1-3','SF-1','SF-2'
  round text not null check (round in ('R1', 'SF')),
  label text not null,
  team_a uuid references public.teams (id),
  team_b uuid references public.teams (id),
  winner_id uuid references public.teams (id),
  next_code text,                            -- match the winner advances to
  next_slot text check (next_slot in ('a', 'b')),
  updated_at timestamptz not null default now(),
  check (winner_id is null or winner_id = team_a or winner_id = team_b)
);

-- ---------------------------------------------------------------------
-- Helper: is the caller a Super Admin?
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- Guard: max 7 teams, no add/remove once the bunutan is locked
-- ---------------------------------------------------------------------
create or replace function public.teams_guard()
returns trigger
language plpgsql
as $$
declare locked boolean;
begin
  select bunutan_locked into locked from public.tournament where id = 1;
  if tg_op = 'INSERT' then
    if locked then raise exception 'The bunutan is locked; teams can no longer be added.'; end if;
    if (select count(*) from public.teams) >= 7 then
      raise exception 'Only seven teams can be registered.';
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    if locked then raise exception 'The bunutan is locked; teams can no longer be removed.'; end if;
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists teams_guard_trg on public.teams;
create trigger teams_guard_trg
  before insert or delete on public.teams
  for each row execute function public.teams_guard();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.admins     enable row level security;
alter table public.draws      enable row level security;
alter table public.teams      enable row level security;
alter table public.tournament enable row level security;
alter table public.matches    enable row level security;

-- admins: a signed-in user may only see their own row (used by is_admin checks in the UI).
drop policy if exists admins_select_self on public.admins;
create policy admins_select_self on public.admins
  for select to authenticated using (user_id = auth.uid());

-- teams: everyone can read; only admins can add / rename / remove.
drop policy if exists teams_select_public on public.teams;
create policy teams_select_public on public.teams
  for select to anon, authenticated using (true);

drop policy if exists teams_insert_admin on public.teams;
create policy teams_insert_admin on public.teams
  for insert to authenticated with check (public.is_admin());

drop policy if exists teams_update_admin on public.teams;
create policy teams_update_admin on public.teams
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists teams_delete_admin on public.teams;
create policy teams_delete_admin on public.teams
  for delete to authenticated using (public.is_admin());

-- draws (the secret numbers): only the Super Admin can read them while the bunutan is
-- open. Once it is locked, everyone can read them. No write policies: only the
-- security-definer functions below can change draws.
drop policy if exists draws_select on public.draws;
create policy draws_select on public.draws
  for select to anon, authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.tournament where id = 1 and bunutan_locked)
  );

-- tournament + matches: everyone can read. There are NO write policies, so every
-- write is denied for direct table access; changes only happen through the
-- security-definer functions below, which re-check is_admin() on the server.
drop policy if exists tournament_select_public on public.tournament;
create policy tournament_select_public on public.tournament
  for select to anon, authenticated using (true);

drop policy if exists matches_select_public on public.matches;
create policy matches_select_public on public.matches
  for select to anon, authenticated using (true);

-- Table privileges (defense in depth on top of RLS).
revoke all on public.admins, public.teams, public.tournament, public.matches, public.draws from anon, authenticated;
grant select on public.teams, public.tournament, public.matches, public.draws to anon, authenticated;
grant select on public.admins to authenticated;
-- Admins may only set the NAME of a team directly; numbers change only via functions.
grant insert (name) on public.teams to authenticated;
grant update (name) on public.teams to authenticated;
grant delete on public.teams to authenticated;

-- ---------------------------------------------------------------------
-- PUBLIC: blind draw (no account needed)
-- The team never chooses a number. The SERVER picks one at random from the
-- numbers still left and returns it to that team only. A row lock on the
-- tournament row serialises every draw, and the unique constraints on draws
-- are a second line of defence against duplicates.
-- ---------------------------------------------------------------------
create or replace function public.draw_number(p_team_id uuid)
returns smallint
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.tournament;
  tm public.teams;
  picked smallint;
begin
  select * into t from public.tournament where id = 1 for update;

  if t.bunutan_locked then
    raise exception 'The bunutan is locked.';
  end if;
  if (select count(*) from public.teams) < 7 then
    raise exception 'The bunutan opens once all seven teams are registered.';
  end if;

  select * into tm from public.teams where id = p_team_id for update;
  if not found then
    raise exception 'Team not found.';
  end if;
  if tm.has_drawn then
    raise exception 'This team has already drawn. Ask the admin if there is a problem.';
  end if;

  select n::smallint into picked
    from generate_series(1, 7) as n
   where n not in (select draw_number from public.draws)
   order by random()
   limit 1;
  if picked is null then
    raise exception 'No numbers are left.';
  end if;

  insert into public.draws (team_id, draw_number) values (p_team_id, picked);
  update public.teams set has_drawn = true where id = p_team_id;

  return picked;
end;
$$;

-- ---------------------------------------------------------------------
-- ADMIN: clear a team's draw (only while the bunutan is open)
-- ---------------------------------------------------------------------
create or replace function public.admin_clear_draw(p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare t public.tournament;
begin
  if not public.is_admin() then raise exception 'Not authorized.' using errcode = '42501'; end if;
  select * into t from public.tournament where id = 1 for update;
  if t.bunutan_locked then raise exception 'The bunutan is locked.'; end if;
  delete from public.draws where team_id = p_team_id;
  update public.teams set has_drawn = false where id = p_team_id;
end;
$$;

-- ---------------------------------------------------------------------
-- ADMIN: lock the bunutan and generate the bracket
--   Round 1: #1 vs #2, #3 vs #4, #5 vs #6   (#7 gets a bye into semifinal 2)
--   Semis:   W(R1-1) vs W(R1-2)  |  W(R1-3) vs #7
--   The two semifinal winners are the official event winners.
-- ---------------------------------------------------------------------
create or replace function public.lock_bunutan()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.tournament;
  n uuid[];
begin
  if not public.is_admin() then raise exception 'Not authorized.' using errcode = '42501'; end if;
  select * into t from public.tournament where id = 1 for update;
  if t.bunutan_locked then raise exception 'The bunutan is already locked.'; end if;
  if (select count(*) from public.teams) <> 7
     or (select count(*) from public.draws) <> 7 then
    raise exception 'All seven teams must be registered and have drawn a number first.';
  end if;

  select array_agg(team_id order by draw_number) into n from public.draws;

  delete from public.matches;
  insert into public.matches (code, round, label, team_a, team_b, next_code, next_slot) values
    ('R1-1', 'R1', 'Match 1',     n[1], n[2], 'SF-1', 'a'),
    ('R1-2', 'R1', 'Match 2',     n[3], n[4], 'SF-1', 'b'),
    ('R1-3', 'R1', 'Match 3',     n[5], n[6], 'SF-2', 'a'),
    ('SF-1', 'SF', 'Semifinal 1', null, null, null, null),
    ('SF-2', 'SF', 'Semifinal 2', null, n[7], null, null);

  update public.tournament set bunutan_locked = true, updated_at = now() where id = 1;
end;
$$;

-- ---------------------------------------------------------------------
-- ADMIN: record / change / clear a match winner and advance them
-- Changing an existing result requires p_confirm = true. If the advanced
-- team changes, the downstream match result is reset so it can be replayed.
-- ---------------------------------------------------------------------
create or replace function public.set_match_winner(p_code text, p_winner uuid, p_confirm boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.tournament;
  m public.matches;
begin
  if not public.is_admin() then raise exception 'Not authorized.' using errcode = '42501'; end if;

  select * into t from public.tournament where id = 1 for update;
  if not t.bunutan_locked then raise exception 'Generate the bracket first (lock the bunutan).'; end if;
  if t.results_locked then raise exception 'Results are locked and can no longer be edited.'; end if;

  select * into m from public.matches where code = p_code for update;
  if not found then raise exception 'Match not found.'; end if;
  if m.team_a is null or m.team_b is null then
    raise exception 'Both teams for this match are not known yet.';
  end if;
  if p_winner is not null and p_winner not in (m.team_a, m.team_b) then
    raise exception 'The winner must be one of the two teams in this match.';
  end if;
  if m.winner_id is not distinct from p_winner then
    return;  -- nothing to change
  end if;
  if m.winner_id is not null and not p_confirm then
    raise exception 'CONFIRM_REQUIRED: this match already has a result. Confirm to change it.';
  end if;

  update public.matches set winner_id = p_winner, updated_at = now() where id = m.id;

  -- Advance (or retract) the team in the next match; reset that match's result.
  if m.next_code is not null then
    if m.next_slot = 'a' then
      update public.matches set team_a = p_winner, winner_id = null, updated_at = now() where code = m.next_code;
    else
      update public.matches set team_b = p_winner, winner_id = null, updated_at = now() where code = m.next_code;
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- ADMIN: finalize - lock the results once both semifinal winners are in
-- ---------------------------------------------------------------------
create or replace function public.finalize_results()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare t public.tournament;
begin
  if not public.is_admin() then raise exception 'Not authorized.' using errcode = '42501'; end if;
  select * into t from public.tournament where id = 1 for update;
  if not t.bunutan_locked then raise exception 'The bracket has not been generated.'; end if;
  if t.results_locked then raise exception 'Results are already locked.'; end if;
  if (select count(*) from public.matches where round = 'SF' and winner_id is not null) <> 2 then
    raise exception 'Both semifinal winners must be recorded before locking the results.';
  end if;
  update public.tournament set results_locked = true, updated_at = now() where id = 1;
end;
$$;

-- Function privileges: public can only draw; admin functions need a signed-in user
-- (and every admin function additionally checks is_admin() inside).
revoke all on function public.draw_number(uuid) from public;
revoke all on function public.admin_clear_draw(uuid) from public;
revoke all on function public.lock_bunutan() from public;
revoke all on function public.set_match_winner(text, uuid, boolean) from public;
revoke all on function public.finalize_results() from public;
revoke all on function public.is_admin() from public;

grant execute on function public.draw_number(uuid) to anon, authenticated;
-- anon needs this too: the draws read policy calls is_admin() (it just returns false for the public).
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.admin_clear_draw(uuid) to authenticated;
grant execute on function public.lock_bunutan() to authenticated;
grant execute on function public.set_match_winner(text, uuid, boolean) to authenticated;
grant execute on function public.finalize_results() to authenticated;

-- ---------------------------------------------------------------------
-- Realtime: broadcast changes so every visitor's page updates live
-- ---------------------------------------------------------------------
do $$
begin
  begin alter publication supabase_realtime add table public.teams;      exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.draws;      exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.matches;    exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.tournament; exception when duplicate_object then null; end;
end $$;

-- ---------------------------------------------------------------------
-- Make a Super Admin (run privately, AFTER creating the user in
-- Supabase Dashboard > Authentication > Users). Replace the email:
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'you@example.com';
-- ---------------------------------------------------------------------
