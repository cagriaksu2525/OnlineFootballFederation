-- 1. Add observer_code column to custom_leagues
ALTER TABLE public.custom_leagues ADD COLUMN IF NOT EXISTS observer_code TEXT;

-- 2. Add observer_code column to tournaments
ALTER TABLE public.tournaments ADD COLUMN IF NOT EXISTS observer_code TEXT;

-- 3. Initialize or reset random 4-digit codes for all records that don't have a 4-digit code
UPDATE public.custom_leagues SET observer_code = floor(random() * 8999 + 1000)::text WHERE observer_code IS NULL OR length(observer_code) != 4;
UPDATE public.tournaments SET observer_code = floor(random() * 8999 + 1000)::text WHERE observer_code IS NULL OR length(observer_code) != 4;

-- 4. Add role column to participants if not exists (already exists in apps but making sure)
ALTER TABLE public.custom_league_participants ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member';
ALTER TABLE public.tournament_participants ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member';

-- Note: No hard check constraint on role to allow flexible UI roles like 'observer', 'assistant', 'member'.
