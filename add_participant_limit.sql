-- Add participant_limit column to custom_leagues
ALTER TABLE public.custom_leagues ADD COLUMN IF NOT EXISTS participant_limit INTEGER DEFAULT 8;

-- Add comment for clarity
COMMENT ON COLUMN public.custom_leagues.participant_limit IS 'Maximum number of participants allowed in this league/cup';
