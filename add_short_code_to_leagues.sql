-- Add short_code column to custom_leagues
ALTER TABLE public.custom_leagues ADD COLUMN IF NOT EXISTS short_code TEXT UNIQUE;

-- Function to generate a random 5-digit alphanumeric code
CREATE OR REPLACE FUNCTION generate_league_short_code() RETURNS TEXT AS $$
DECLARE
  chars TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- Excluded I, O, 0, 1 for clarity
  result TEXT := '';
  i INTEGER;
BEGIN
  FOR i IN 1..5 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
  END LOOP;
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically assign a short_code if not provided
CREATE OR REPLACE FUNCTION set_league_short_code() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.short_code IS NULL THEN
    LOOP
      NEW.short_code := generate_league_short_code();
      EXIT WHEN NOT EXISTS (SELECT 1 FROM custom_leagues WHERE short_code = NEW.short_code);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_set_league_short_code ON custom_leagues;
CREATE TRIGGER trg_set_league_short_code
BEFORE INSERT ON custom_leagues
FOR EACH ROW
EXECUTE FUNCTION set_league_short_code();

-- Update existing leagues with a short code if they don't have one
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT id FROM custom_leagues WHERE short_code IS NULL LOOP
    UPDATE custom_leagues SET short_code = generate_league_short_code() WHERE id = r.id;
  END LOOP;
END $$;
