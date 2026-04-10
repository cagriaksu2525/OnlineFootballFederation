-- Düellolar tablosuna eşleşme zamanı sütunu ekleme
ALTER TABLE duels ADD COLUMN IF NOT EXISTS matched_at TIMESTAMP WITH TIME ZONE;
