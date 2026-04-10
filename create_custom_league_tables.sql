-- Custom Leagues Table
CREATE TABLE IF NOT EXISTS public.custom_leagues (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  image_url TEXT,
  created_by UUID REFERENCES public.profiles(id) NOT NULL,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Custom League Participants Table
CREATE TABLE IF NOT EXISTS public.custom_league_participants (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  league_id UUID REFERENCES public.custom_leagues(id) ON DELETE CASCADE NOT NULL,
  profile_id UUID REFERENCES public.profiles(id) NOT NULL,
  points INTEGER DEFAULT 0,
  played INTEGER DEFAULT 0,
  wins INTEGER DEFAULT 0,
  draws INTEGER DEFAULT 0,
  losses INTEGER DEFAULT 0,
  gf INTEGER DEFAULT 0, -- Goals For
  ga INTEGER DEFAULT 0, -- Goals Against
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(league_id, profile_id)
);

-- Custom League Fixtures Table (Matches)
CREATE TABLE IF NOT EXISTS public.custom_league_fixtures (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  league_id UUID REFERENCES public.custom_leagues(id) ON DELETE CASCADE NOT NULL,
  home_profile_id UUID REFERENCES public.profiles(id),
  away_profile_id UUID REFERENCES public.profiles(id),
  home_score INTEGER,
  away_score INTEGER,
  week INTEGER NOT NULL,
  proof_url TEXT,
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'pending_approval', 'finished')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- RLS Policies

-- Custom Leagues: Everyone can read, authenticated users can create
ALTER TABLE public.custom_leagues ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read custom leagues"
  ON public.custom_leagues FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can create leagues"
  ON public.custom_leagues FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creators can update their leagues"
  ON public.custom_leagues FOR UPDATE
  USING (auth.uid() = created_by);

-- Custom League Participants: Everyone can read, creators can insert
ALTER TABLE public.custom_league_participants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read participants"
  ON public.custom_league_participants FOR SELECT
  USING (true);

-- Allow league creators to add participants (via transaction or improved policy)
-- Ideally, the insert happens server-side or by the creator.
-- For simplicity, let's allow authenticated users to insert if they own the league.
CREATE POLICY "League creators can add participants"
  ON public.custom_league_participants FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.custom_leagues
      WHERE id = league_id AND created_by = auth.uid()
    )
  );

-- Custom League Fixtures: Everyone can read, participants can update scores/proof
ALTER TABLE public.custom_league_fixtures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read fixtures"
  ON public.custom_league_fixtures FOR SELECT
  USING (true);

CREATE POLICY "League creators can insert fixtures"
  ON public.custom_league_fixtures FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.custom_leagues
      WHERE id = league_id AND created_by = auth.uid()
    )
  );

CREATE POLICY "Participants or creator can update fixtures"
  ON public.custom_league_fixtures FOR UPDATE
  USING (
    auth.uid() = home_profile_id OR 
    auth.uid() = away_profile_id OR
    EXISTS (
      SELECT 1 FROM public.custom_leagues
      WHERE id = league_id AND created_by = auth.uid()
    )
  );
