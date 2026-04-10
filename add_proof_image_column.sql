-- Add proof_image_url column to custom_league_fixtures table
ALTER TABLE custom_league_fixtures 
ADD COLUMN IF NOT EXISTS proof_image_url TEXT;

-- Comment on column
COMMENT ON COLUMN custom_league_fixtures.proof_image_url IS 'URL of the proof image uploaded by the league creator';
