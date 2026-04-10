-- Allow users to join leagues themselves
CREATE POLICY "Users can join leagues via link"
  ON public.custom_league_participants FOR INSERT
  WITH CHECK (auth.uid() = profile_id);
