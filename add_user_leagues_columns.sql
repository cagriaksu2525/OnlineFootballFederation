
-- Add columns for user-created leagues
ALTER TABLE tournaments 
ADD COLUMN IF NOT EXISTS owner_id UUID REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS is_official BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS config JSONB DEFAULT '{}'::jsonb;

-- Update existing tournaments to be official
UPDATE tournaments SET is_official = TRUE WHERE is_official IS NULL;

-- Policy for viewing tournaments (everyone can see)
DROP POLICY IF EXISTS "Tournaments are viewable by everyone" ON tournaments;
CREATE POLICY "Tournaments are viewable by everyone" ON tournaments FOR SELECT USING (true);

-- Policy for inserting tournaments (authenticated users can create)
DROP POLICY IF EXISTS "Users can create their own tournaments" ON tournaments;
CREATE POLICY "Users can create their own tournaments" ON tournaments FOR INSERT WITH CHECK (auth.uid() = owner_id);

-- Policy for updating tournaments (only owner can update)
DROP POLICY IF EXISTS "Owners can update their own tournaments" ON tournaments;
CREATE POLICY "Owners can update their own tournaments" ON tournaments FOR UPDATE USING (auth.uid() = owner_id);

-- Policy for deleting tournaments (only owner can delete)
DROP POLICY IF EXISTS "Owners can delete their own tournaments" ON tournaments;
CREATE POLICY "Owners can delete their own tournaments" ON tournaments FOR DELETE USING (auth.uid() = owner_id);
