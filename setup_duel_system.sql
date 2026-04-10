-- 1. Profiles tablosuna sanal bakiye ekleme
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS virtual_balance NUMERIC DEFAULT 1000;

-- 2. Düellolar tablosu oluşturma
CREATE TABLE IF NOT EXISTS duels (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    creator_id UUID REFERENCES profiles(id) NOT NULL,
    opponent_id UUID REFERENCES profiles(id),
    amount NUMERIC NOT NULL CHECK (amount >= 100 AND amount <= 1000),
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'matched', 'finished', 'cancelled')),
    winner_id UUID REFERENCES profiles(id),
    creator_score INTEGER,
    opponent_score INTEGER,
    proof_url TEXT,
    matched_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- RLS (Row Level Security) Ayarları
ALTER TABLE duels ENABLE ROW LEVEL SECURITY;

-- Politikalar
CREATE POLICY "Düellolar herkes tarafından görülebilir" ON duels FOR SELECT USING (true);
CREATE POLICY "Herkes düello oluşturabilir" ON duels FOR INSERT WITH CHECK (auth.uid() = creator_id);
CREATE POLICY "Düello sahibi veya rakip güncelleyebilir" ON duels 
FOR UPDATE 
USING (
    auth.uid() = creator_id 
    OR auth.uid() = opponent_id 
    OR (status = 'open' AND opponent_id IS NULL)
)
WITH CHECK (
    auth.uid() = creator_id 
    OR auth.uid() = opponent_id 
    OR (status = 'matched' AND opponent_id = auth.uid())
);

-- 3. Üye sayısını ve sıralamayı getiren view
CREATE OR REPLACE VIEW duel_leaderboard AS
SELECT 
    id, 
    full_name, 
    team_name, 
    avatar_url, 
    virtual_balance
FROM profiles
ORDER BY virtual_balance DESC;

-- Indexing
CREATE INDEX IF NOT EXISTS idx_duels_status ON duels(status);
CREATE INDEX IF NOT EXISTS idx_duels_creator ON duels(creator_id);
CREATE INDEX IF NOT EXISTS idx_duels_opponent ON duels(opponent_id);
