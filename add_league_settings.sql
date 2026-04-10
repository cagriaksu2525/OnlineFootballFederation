-- Add columns for league settings
ALTER TABLE custom_leagues ADD COLUMN IF NOT EXISTS promotion_count INTEGER DEFAULT 0;
ALTER TABLE custom_leagues ADD COLUMN IF NOT EXISTS relegation_count INTEGER DEFAULT 0;
