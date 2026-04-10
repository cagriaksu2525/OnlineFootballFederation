-- Clan Wars Table
create table if not exists public.clan_wars (
  id uuid default gen_random_uuid() primary key,
  home_clan_id uuid references public.clans(id),
  away_clan_id uuid references public.clans(id),
  status text check (status in ('scheduled', 'ongoing', 'completed')) default 'scheduled',
  winner_clan_id uuid references public.clans(id),
  home_score integer default 0,
  away_score integer default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Clan War Matchups Table (11v11 pairings)
create table if not exists public.clan_war_matchups (
  id uuid default gen_random_uuid() primary key,
  clan_war_id uuid references public.clan_wars(id) on delete cascade,
  home_player_id uuid references public.profiles(id),
  away_player_id uuid references public.profiles(id),
  winner_id uuid references public.profiles(id), -- Null if draw or not played
  is_draw boolean default false,
  status text default 'scheduled', -- scheduled, played
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS (simplified for now, strictly speaking we should add policies)
alter table public.clan_wars enable row level security;
alter table public.clan_war_matchups enable row level security;

-- Public read access
create policy "Public read clan_wars" on public.clan_wars for select using (true);
create policy "Public read clan_war_matchups" on public.clan_war_matchups for select using (true);

-- Admin write access (simplified for anon/authenticated for now mostly to avoid blockage during dev, secure later)
create policy "Authenticated insert clan_wars" on public.clan_wars for insert to authenticated with check (true);
create policy "Authenticated update clan_wars" on public.clan_wars for update to authenticated using (true);

create policy "Authenticated insert matchups" on public.clan_war_matchups for insert to authenticated with check (true);
create policy "Authenticated update matchups" on public.clan_war_matchups for update to authenticated using (true);
