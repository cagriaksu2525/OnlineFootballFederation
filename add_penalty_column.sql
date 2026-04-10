-- Add penalty_points column to custom_league_participants
ALTER TABLE custom_league_participants ADD COLUMN IF NOT EXISTS penalty_points INTEGER DEFAULT 0;
