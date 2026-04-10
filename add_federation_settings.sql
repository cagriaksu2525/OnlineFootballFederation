-- Create federation_settings table if not exists with all needed columns
CREATE TABLE IF NOT EXISTS federation_settings (
    id SERIAL PRIMARY KEY,
    promotion_count INTEGER DEFAULT 0,
    relegation_count INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    short_code TEXT,
    join_code TEXT,
    code TEXT
);

-- Ensure columns exist if table already exists
ALTER TABLE federation_settings ADD COLUMN IF NOT EXISTS short_code TEXT;
ALTER TABLE federation_settings ADD COLUMN IF NOT EXISTS join_code TEXT;
ALTER TABLE federation_settings ADD COLUMN IF NOT EXISTS code TEXT;

-- Insert default row if not exists
INSERT INTO federation_settings (id, promotion_count, relegation_count, short_code)
SELECT 1, 0, 0, '1907'
WHERE NOT EXISTS (SELECT 1 FROM federation_settings WHERE id = 1);

-- RLS Policies
ALTER TABLE federation_settings ENABLE ROW LEVEL SECURITY;

-- Allow everyone to read settings (to see join code)
DROP POLICY IF EXISTS "Anyone can view federation settings" ON federation_settings;
CREATE POLICY "Anyone can view federation settings" ON federation_settings 
    FOR SELECT USING (true);

-- Only admins can update
DROP POLICY IF EXISTS "Only admins can update federation settings" ON federation_settings;
CREATE POLICY "Only admins can update federation settings" ON federation_settings 
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() 
            AND (profiles.role = 'admin' OR profiles.role = 'assistant')
        )
    );
