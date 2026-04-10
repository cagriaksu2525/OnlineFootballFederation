-- Allow creators to delete their own leagues
DROP POLICY IF EXISTS "Leagues_Delete_Owner" ON public.custom_leagues;
CREATE POLICY "Leagues_Delete_Owner" ON public.custom_leagues FOR DELETE USING (auth.uid() = created_by);
