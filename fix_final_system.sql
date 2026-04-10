-- 1. FIX NOTIFICATIONS TABLE (Idempotent)
-- Ensure all columns exist. If table was created with only ID, this fixes it.
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY
);

DO $$
BEGIN
    -- Add columns if they don't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='user_id') THEN
        ALTER TABLE public.notifications ADD COLUMN user_id UUID REFERENCES public.profiles(id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='title') THEN
        ALTER TABLE public.notifications ADD COLUMN title TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='message') THEN
        ALTER TABLE public.notifications ADD COLUMN message TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='type') THEN
        ALTER TABLE public.notifications ADD COLUMN type TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='is_read') THEN
        ALTER TABLE public.notifications ADD COLUMN is_read BOOLEAN DEFAULT false;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='created_at') THEN
        ALTER TABLE public.notifications ADD COLUMN created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now());
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='notifications' AND column_name='data') THEN
        ALTER TABLE public.notifications ADD COLUMN data JSONB;
    END IF;
END $$;


-- 2. ALLOW NULL TEAMS IN FIXTURES (For BYEs and Empty Slots)
ALTER TABLE public.tournament_fixtures ALTER COLUMN home_team_id DROP NOT NULL;
ALTER TABLE public.tournament_fixtures ALTER COLUMN away_team_id DROP NOT NULL;


-- 3. UPDATE START FUNCTION (Force 64-Player Bracket)
CREATE OR REPLACE FUNCTION public.start_daily_fast_tournament()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  target_tourney_id UUID;
  p_count INT;
  target_size INT := 64; -- FIXED SIZE AS REQUESTED
  stage_name TEXT := 'Son 64';
  i INT := 0;
  home_id UUID;
  away_id UUID;
  participants UUID[];
BEGIN
  -- 1. Find today's open Fast Cup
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

  p_count := coalesce(array_length(participants, 1), 0);
  
  -- NOTE: Even if p_count < 2, we proceed to generate empty bracket if that's what user wants?
  -- User said "az kişi katılsa bile ... 64 kişilik".
  -- If NO ONE joins, maybe we shouldn't? But let's assume at least 1 for logic.
  IF p_count = 0 THEN
      -- Cancel if 0 players
      UPDATE public.tournaments SET status = 'cancelled' WHERE id = target_tourney_id;
      RETURN;
  END IF;

  -- 3. Create Fixtures (Fixed 32 matches for Round of 64)
  FOR i IN 1..(target_size / 2) LOOP
    -- Safe array access: if index out of bounds, returns NULL
    home_id := participants[2*i - 1];
    away_id := participants[2*i];

    INSERT INTO public.tournament_fixtures (
      tournament_id, home_team_id, away_team_id, stage, status, week
    ) VALUES (
      target_tourney_id, home_id, away_id, stage_name, 'scheduled', i - 1
    );
  END LOOP;

  -- 4. Activate Tournament
  UPDATE public.tournaments
  SET status = 'active'
  WHERE id = target_tourney_id;
  
  RAISE NOTICE 'Started tournament % with % players (Fixed 64 bracket).', target_tourney_id, p_count;
END;
$$;


-- 4. UPDATE NOTIFICATION FUNCTION (Just to be sure it uses correct columns)
CREATE OR REPLACE FUNCTION send_broadcast_notification(p_title TEXT, p_message TEXT, p_type TEXT DEFAULT 'system')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, message, type, created_at)
  SELECT id, p_title, p_message, p_type, now()
  FROM public.profiles;
END;
$$;
