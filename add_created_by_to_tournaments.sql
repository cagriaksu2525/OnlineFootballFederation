-- Add the created_by column to the tournaments table
-- It references profiles.id and defines who created the tournament
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES profiles(id);

-- Migrate existing creator_id data to created_by if creator_id exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tournaments' AND column_name = 'creator_id') THEN
        UPDATE tournaments SET created_by = creator_id WHERE created_by IS NULL;
    END IF;
END $$;

-- Update RLS policies to allow creators to manage their tournaments
-- Access all tournaments is usually public, but modifying is restricted
CREATE POLICY "Creators can update their own tournaments" 
ON tournaments 
FOR UPDATE 
USING (auth.uid() = created_by);

CREATE POLICY "Creators can delete their own tournaments" 
ON tournaments 
FOR DELETE 
USING (auth.uid() = created_by);

-- Refresh the schema cache
NOTIFY pgrst, 'reload schema';
