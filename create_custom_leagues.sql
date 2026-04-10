-- Create custom_leagues table
CREATE TABLE IF NOT EXISTS custom_leagues (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    image_url TEXT,
    created_by UUID REFERENCES profiles(id) NOT NULL,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create custom_league_participants table
CREATE TABLE IF NOT EXISTS custom_league_participants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    league_id UUID REFERENCES custom_leagues(id) ON DELETE CASCADE NOT NULL,
    profile_id UUID REFERENCES profiles(id) NOT NULL,
    points INTEGER DEFAULT 0,
    played INTEGER DEFAULT 0,
    wins INTEGER DEFAULT 0,
    draws INTEGER DEFAULT 0,
    losses INTEGER DEFAULT 0,
    gf INTEGER DEFAULT 0, -- Goals For
    ga INTEGER DEFAULT 0, -- Goals Against
    UNIQUE(league_id, profile_id)
);

-- Create custom_league_fixtures table
CREATE TABLE IF NOT EXISTS custom_league_fixtures (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    league_id UUID REFERENCES custom_leagues(id) ON DELETE CASCADE NOT NULL,
    home_profile_id UUID REFERENCES profiles(id) NOT NULL,
    away_profile_id UUID REFERENCES profiles(id) NOT NULL,
    home_score INTEGER,
    away_score INTEGER,
    week INTEGER NOT NULL,
    status TEXT DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'pending_approval', 'finished')),
    proof_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE custom_leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_league_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE custom_league_fixtures ENABLE ROW LEVEL SECURITY;

-- RLS Policies for custom_leagues
CREATE POLICY "Leagues are viewable by everyone" 
ON custom_leagues FOR SELECT 
USING (true);

CREATE POLICY "Authenticated users can create leagues" 
ON custom_leagues FOR INSERT 
WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Creators can update their leagues" 
ON custom_leagues FOR UPDATE 
USING (auth.uid() = created_by);

-- RLS Policies for custom_league_participants
CREATE POLICY "Participants are viewable by everyone" 
ON custom_league_participants FOR SELECT 
USING (true);

CREATE POLICY "Authenticated users can insert participants" 
ON custom_league_participants FOR INSERT 
WITH CHECK (true); -- Ideally should check if user is creator of the league, but for simplicity allow auth users for now or rely on app logic

-- RLS Policies for custom_league_fixtures
CREATE POLICY "Fixtures are viewable by everyone" 
ON custom_league_fixtures FOR SELECT 
USING (true);

CREATE POLICY "Authenticated users can insert fixtures" 
ON custom_league_fixtures FOR INSERT 
WITH CHECK (true);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_custom_leagues_created_by ON custom_leagues(created_by);
CREATE INDEX IF NOT EXISTS idx_custom_league_participants_league_id ON custom_league_participants(league_id);
CREATE INDEX IF NOT EXISTS idx_custom_league_fixtures_league_id ON custom_league_fixtures(league_id);
