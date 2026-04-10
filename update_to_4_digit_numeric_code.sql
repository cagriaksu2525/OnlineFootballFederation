-- Update short_code logic to be 4-digit numeric
-- Function to generate a random 4-digit numeric code
CREATE OR REPLACE FUNCTION generate_league_short_code() RETURNS TEXT AS $$
DECLARE
  chars TEXT := '0123456789';
  result TEXT := '';
  i INTEGER;
BEGIN
  FOR i IN 1..4 LOOP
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

-- Re-generate codes for existing leagues to match 4-digit numeric format
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN SELECT id FROM custom_leagues LOOP
    UPDATE custom_leagues SET short_code = generate_league_short_code() WHERE id = r.id;
  END LOOP;
END $$;
