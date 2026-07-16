-- Baloot Arena Milestone 3 migration
-- Safe to run after the original five-table script.

alter table public.players add column if not exists is_active boolean not null default true;
alter table public.matches add column if not exists status text not null default 'completed' check (status in ('in_progress','completed','cancelled'));
alter table public.matches add column if not exists dealer_start integer not null default 0 check (dealer_start between 0 and 3);

create table if not exists public.match_hands (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  sequence_no integer not null,
  dealer_position integer not null check (dealer_position between 0 and 3),
  game_type text not null check (game_type in ('حكم','صن')),
  multiplier integer not null default 1 check (multiplier in (1,2,3,4)),
  team_a_base integer not null default 0,
  team_b_base integer not null default 0,
  team_a_projects integer not null default 0,
  team_b_projects integer not null default 0,
  kaboot_team text check (kaboot_team in ('A','B')),
  team_a_total integer not null default 0,
  team_b_total integer not null default 0,
  created_at timestamptz not null default now(),
  unique(match_id, sequence_no)
);

alter table public.match_hands enable row level security;

-- One permanent shared league used automatically by the website.
insert into public.groups (name, invite_code)
values ('ساحة البلوت', 'BAL001')
on conflict (invite_code) do update set name = excluded.name;

-- Remove the old authenticated-members policy if it exists.
drop policy if exists "members can read players" on public.players;

-- Public browser access. This app intentionally has no login.
drop policy if exists "public can read groups" on public.groups;
create policy "public can read groups" on public.groups for select to anon using (true);

drop policy if exists "public can create groups" on public.groups;
create policy "public can create groups" on public.groups for insert to anon with check (true);

drop policy if exists "public can read players" on public.players;
create policy "public can read players" on public.players for select to anon using (true);
drop policy if exists "public can create players" on public.players;
create policy "public can create players" on public.players for insert to anon with check (true);
drop policy if exists "public can update players" on public.players;
create policy "public can update players" on public.players for update to anon using (true) with check (true);

drop policy if exists "public can read matches" on public.matches;
create policy "public can read matches" on public.matches for select to anon using (true);
drop policy if exists "public can create matches" on public.matches;
create policy "public can create matches" on public.matches for insert to anon with check (true);
drop policy if exists "public can update matches" on public.matches;
create policy "public can update matches" on public.matches for update to anon using (true) with check (true);
drop policy if exists "public can delete matches" on public.matches;
create policy "public can delete matches" on public.matches for delete to anon using (true);

drop policy if exists "public can read hands" on public.match_hands;
create policy "public can read hands" on public.match_hands for select to anon using (true);
drop policy if exists "public can create hands" on public.match_hands;
create policy "public can create hands" on public.match_hands for insert to anon with check (true);
drop policy if exists "public can update hands" on public.match_hands;
create policy "public can update hands" on public.match_hands for update to anon using (true) with check (true);
drop policy if exists "public can delete hands" on public.match_hands;
create policy "public can delete hands" on public.match_hands for delete to anon using (true);

-- Case-insensitive duplicate protection within the shared league.
create unique index if not exists players_group_lower_name_unique
on public.players (group_id, lower(btrim(name)));

-- Baloot Arena rules-engine upgrade
alter table public.players add column if not exists nickname text;
alter table public.matches add column if not exists kaboot_count_a integer not null default 0;
alter table public.matches add column if not exists kaboot_count_b integer not null default 0;

alter table public.match_hands add column if not exists bidder_position integer not null default 0 check (bidder_position between 0 and 3);
alter table public.match_hands add column if not exists original_bidder_position integer not null default 0 check (original_bidder_position between 0 and 3);
alter table public.match_hands add column if not exists exposed_card_receiver_position integer check (exposed_card_receiver_position between 0 and 3);
alter table public.match_hands add column if not exists bidding_stage text not null default 'أول' check (bidding_stage in ('أول','ثاني'));
alter table public.match_hands drop constraint if exists match_hands_game_type_check;
alter table public.match_hands add constraint match_hands_game_type_check check (game_type in ('حكم','صن','أشكل'));
alter table public.match_hands drop constraint if exists match_hands_multiplier_check;
alter table public.match_hands add constraint match_hands_multiplier_check check (multiplier in (1,2,3,4,152));
alter table public.match_hands add column if not exists multiplier_announcer_position integer check (multiplier_announcer_position between 0 and 3);
alter table public.match_hands add column if not exists entered_team text not null default 'A' check (entered_team in ('A','B'));
alter table public.match_hands add column if not exists raw_card_score integer not null default 0;
alter table public.match_hands add column if not exists team_a_baloot integer not null default 0;
alter table public.match_hands add column if not exists team_b_baloot integer not null default 0;
alter table public.match_hands add column if not exists counted_project_team text check (counted_project_team in ('A','B'));
alter table public.match_hands add column if not exists reverse_kaboot_team text check (reverse_kaboot_team in ('A','B'));
alter table public.match_hands add column if not exists bidder_failed boolean not null default false;

-- Session 2: preserve exact project cart so edited rounds can be recalculated accurately.
alter table public.match_hands add column if not exists project_items jsonb not null default '[]'::jsonb;
alter table public.match_hands add column if not exists tied_project_winner text check (tied_project_winner in ('A','B'));
