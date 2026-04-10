-- 1. Ensure DELETE policies exist for all related tables
-- This ensures that ON DELETE CASCADE works smoothly with RLS

-- custom_leagues delete policy (already exists but re-ensuring)
DROP POLICY IF EXISTS "Creators can delete their leagues" ON public.custom_leagues;
CREATE POLICY "Creators can delete their leagues" 
ON public.custom_leagues FOR DELETE 
USING (auth.uid() = created_by);

-- custom_league_participants delete policy
-- Note: ON DELETE CASCADE usually handles this, but explicit policy helps if triggered manually
DROP POLICY IF EXISTS "League creators can delete participants" ON public.custom_league_participants;
CREATE POLICY "League creators can delete participants" 
ON public.custom_league_participants FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM public.custom_leagues
    WHERE id = league_id AND created_by = auth.uid()
  )
);

-- custom_league_fixtures delete policy
DROP POLICY IF EXISTS "League creators can delete fixtures" ON public.custom_league_fixtures;
CREATE POLICY "League creators can delete fixtures" 
ON public.custom_league_fixtures FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM public.custom_leagues
    WHERE id = league_id AND created_by = auth.uid()
  )
);

-- 2. Add admin bypass if needed (Optional but recommended)
DROP POLICY IF EXISTS "Admins can delete any league" ON public.custom_leagues;
CREATE POLICY "Admins can delete any league" 
ON public.custom_leagues FOR DELETE 
USING (
  EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND (role = 'admin' OR role = 'assistant')
  )
);
