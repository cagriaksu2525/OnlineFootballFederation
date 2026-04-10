-- ==========================================
-- FINAL LEAGUE FIX: COLUMNS AND RLS
-- ==========================================

-- 1. Add missing columns safely
ALTER TABLE public.custom_leagues ADD COLUMN IF NOT EXISTS parent_league_id UUID REFERENCES public.custom_leagues(id) ON DELETE SET NULL;
ALTER TABLE public.custom_leagues ADD COLUMN IF NOT EXISTS promotion_count INTEGER DEFAULT 0;
ALTER TABLE public.custom_leagues ADD COLUMN IF NOT EXISTS relegation_count INTEGER DEFAULT 0;

-- 2. Reset RLS to be super clean and non-recursive
ALTER TABLE public.custom_leagues DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_league_participants DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_league_fixtures DISABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
    DROP POLICY IF EXISTS "Leagues_Select_All" ON public.custom_leagues;
    DROP POLICY IF EXISTS "Leagues_Insert_Auth" ON public.custom_leagues;
    DROP POLICY IF EXISTS "Leagues_Update_Owner" ON public.custom_leagues;
    DROP POLICY IF EXISTS "Participants_Select_All" ON public.custom_league_participants;
    DROP POLICY IF EXISTS "Participants_Insert_Auth" ON public.custom_league_participants;
    DROP POLICY IF EXISTS "Fixtures_Select_All" ON public.custom_league_fixtures;
    DROP POLICY IF EXISTS "Fixtures_Insert_Auth" ON public.custom_league_fixtures;
    DROP POLICY IF EXISTS "Fixtures_Update_Auth" ON public.custom_league_fixtures;
    -- Cleanup older ones too
    DROP POLICY IF EXISTS "Leagues_Select" ON public.custom_leagues;
    DROP POLICY IF EXISTS "Leagues_Insert" ON public.custom_leagues;
    DROP POLICY IF EXISTS "Leagues_Update" ON public.custom_leagues;
    DROP POLICY IF EXISTS "Participants_Select" ON public.custom_league_participants;
    DROP POLICY IF EXISTS "Participants_Insert" ON public.custom_league_participants;
    DROP POLICY IF EXISTS "Fixtures_Select" ON public.custom_league_fixtures;
    DROP POLICY IF EXISTS "Fixtures_Insert" ON public.custom_league_fixtures;
    DROP POLICY IF EXISTS "Fixtures_Update" ON public.custom_league_fixtures;
END $$;

-- Policies
CREATE POLICY "Leagues_Select_All" ON public.custom_leagues FOR SELECT USING (true);
CREATE POLICY "Leagues_Insert_Auth" ON public.custom_leagues FOR INSERT WITH CHECK (auth.uid() = created_by);
CREATE POLICY "Leagues_Update_Owner" ON public.custom_leagues FOR UPDATE USING (auth.uid() = created_by);

CREATE POLICY "Participants_Select_All" ON public.custom_league_participants FOR SELECT USING (true);
CREATE POLICY "Participants_Insert_Auth" ON public.custom_league_participants FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.custom_leagues WHERE id = league_id AND created_by = auth.uid())
);

CREATE POLICY "Fixtures_Select_All" ON public.custom_league_fixtures FOR SELECT USING (true);
CREATE POLICY "Fixtures_Insert_Auth" ON public.custom_league_fixtures FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.custom_leagues WHERE id = league_id AND created_by = auth.uid())
);
CREATE POLICY "Fixtures_Update_Auth" ON public.custom_league_fixtures FOR UPDATE USING (
  auth.uid() = home_profile_id OR auth.uid() = away_profile_id OR
  EXISTS (SELECT 1 FROM public.custom_leagues WHERE id = league_id AND created_by = auth.uid())
);

-- Re-enable RLS
ALTER TABLE public.custom_leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_league_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_league_fixtures ENABLE ROW LEVEL SECURITY;
