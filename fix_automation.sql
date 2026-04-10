-- 1. DROP old functions to ensure clean slate
DROP FUNCTION IF EXISTS public.create_daily_fast_tournament();
DROP FUNCTION IF EXISTS public.start_daily_fast_tournament();

-- 2. RECREATE Create Function (Idempotent - Safe against duplicates)
CREATE OR REPLACE FUNCTION public.create_daily_fast_tournament()
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_tournament_id UUID;
  tourney_name TEXT;
BEGIN
  -- Generate name like "Fast Cup 11/02" (DD/MM)
  tourney_name := 'Fast Cup ' || to_char(now() AT TIME ZONE 'UTC', 'DD/MM');

  -- Check if ALREADY exists today
  SELECT id INTO new_tournament_id FROM public.tournaments WHERE name = tourney_name LIMIT 1;

  IF new_tournament_id IS NOT NULL THEN
    -- If exists, check status. If 'finished' or 'cancelled', maybe create a v2?
    -- For now, just return the existing ID to be safe and avoid errors.
    RETURN new_tournament_id;
  END IF;

  -- Insert new tournament
  INSERT INTO public.tournaments (name, status, max_participants, is_clan)
  VALUES (tourney_name, 'entry', 64, false)
  RETURNING id INTO new_tournament_id;

  -- Log success (optional via RAISE NOTICE)
  RAISE NOTICE 'Created tournament: %', tourney_name;

  RETURN new_tournament_id;
END;
$$;


-- 3. RECREATE Start Function (More robust search)
CREATE OR REPLACE FUNCTION public.start_daily_fast_tournament()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  target_tourney_id UUID;
  p_count INT;
  target_size INT;
  stage_name TEXT;
  r RECORD;
  i INT := 0;
  home_id UUID;
  away_id UUID;
  participants UUID[];
BEGIN
  -- 1. Find today's open Fast Cup
  -- Look for ANY tournament created in last 24h with 'Fast Cup' name and 'entry' status
  SELECT id INTO target_tourney_id
  FROM public.tournaments
  WHERE name LIKE 'Fast Cup%' 
    AND status = 'entry'
    AND created_at > (now() - interval '24 hours')
  ORDER BY created_at DESC
  LIMIT 1;

  IF target_tourney_id IS NULL THEN
    RAISE NOTICE 'No eligible Fast Cup found to start.';
    RETURN;
  END IF;

  -- 2. Get confirmed participants
  SELECT array_agg(profile_id ORDER BY random()) INTO participants
  FROM public.tournament_participants
  WHERE tournament_id = target_tourney_id AND status = 'confirmed';

  p_count := array_length(participants, 1);

  IF p_count IS NULL OR p_count < 2 THEN
    -- Not enough players. 
    -- OPTIONAL: You could auto-cancel it here if you want.
    -- UPDATE public.tournaments SET status = 'cancelled' WHERE id = target_tourney_id;
    RAISE NOTICE 'Not enough participants (%) to start.', p_count;
    RETURN;
  END IF;

  -- 3. Determine Bracket Size
  IF p_count >= 64 THEN target_size := 64; stage_name := 'Son 64';
  ELSIF p_count >= 32 THEN target_size := 32; stage_name := 'Son 32';
  ELSIF p_count >= 16 THEN target_size := 16; stage_name := 'Son 16';
  ELSIF p_count >= 8 THEN target_size := 8; stage_name := 'Çeyrek Final';
  ELSIF p_count >= 4 THEN target_size := 4; stage_name := 'Yarı Final';
  ELSE target_size := 2; stage_name := 'Final';
  END IF;

  -- 4. Create Fixtures
  FOR i IN 1..(target_size / 2) LOOP
    home_id := participants[2*i - 1];
    away_id := participants[2*i];

    INSERT INTO public.tournament_fixtures (
      tournament_id, home_team_id, away_team_id, stage, status, week
    ) VALUES (
      target_tourney_id, home_id, away_id, stage_name, 'scheduled', i - 1
    );
  END LOOP;

  -- 5. Activate Tournament
  UPDATE public.tournaments
  SET status = 'active'
  WHERE id = target_tourney_id;
  
  RAISE NOTICE 'Started tournament % with % players.', target_tourney_id, p_count;
END;
$$;

-- 4. MANUAL TRIGGER FOR TODAY (If needed)
-- Attempt to create it right now. If it exists, it returns ID (safe).
SELECT public.create_daily_fast_tournament();
