-- Add missing columns for match details
alter table public.clan_war_matchups 
add column if not exists home_score integer default 0,
add column if not exists away_score integer default 0,
add column if not exists proof_url text;

-- Add updated_at for cache busting if needed
alter table public.clan_war_matchups
add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;
