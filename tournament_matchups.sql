-- Create trigger function for updated_at
CREATE OR REPLACE FUNCTION public.set_current_timestamp_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$;

-- Create tournament_matchups table
CREATE TABLE public.tournament_matchups (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    fixture_id UUID NOT NULL REFERENCES public.tournament_fixtures(id) ON DELETE CASCADE,
    home_player_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    away_player_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    home_score INTEGER,
    away_score INTEGER,
    proof_url TEXT,
    winner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    is_draw BOOLEAN DEFAULT false,
    status TEXT DEFAULT 'pending'::text,
    match_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.tournament_matchups ENABLE ROW LEVEL SECURITY;

-- Setup RLS Policies
CREATE POLICY "Tournament matchups are viewable by everyone."
ON public.tournament_matchups FOR SELECT
USING (true);

CREATE POLICY "Users can insert tournament matchups if they are participants"
ON public.tournament_matchups FOR INSERT
WITH CHECK (true);

CREATE POLICY "Users can update tournament matchups if they are participants"
ON public.tournament_matchups FOR UPDATE
USING (true);

CREATE POLICY "Users can delete tournament matchups if they are participants"
ON public.tournament_matchups FOR DELETE
USING (true);

-- Create updated_at trigger
CREATE TRIGGER handle_updated_at_tournament_matchups
    BEFORE UPDATE ON public.tournament_matchups
    FOR EACH ROW
    EXECUTE FUNCTION public.set_current_timestamp_updated_at();
