-- 1. custom_leagues tablosuna "type" sütunu ekle (Lig mi yoksa Şampiyonlar Ligi mi olduğunu ayırmak için)
ALTER TABLE custom_leagues 
ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'league';

-- 2. custom_league_participants tablosuna "group_name" sütunu ekle (Takımın hangi grupta olduğunu tutmak için: Grup A, Grup B vb.)
ALTER TABLE custom_league_participants 
ADD COLUMN IF NOT EXISTS group_name TEXT;

-- 3. custom_league_fixtures tablosuna "group_name" ve "stage" sütunlarını ekle
ALTER TABLE custom_league_fixtures 
ADD COLUMN IF NOT EXISTS group_name TEXT,
ADD COLUMN IF NOT EXISTS stage TEXT DEFAULT 'Grup';

-- 4. Varsa kısıtlamaları güncelle (İsteğe bağlı, verilerin tutarlılığı için)
COMMENT ON COLUMN custom_leagues.type IS 'league, champions veya cup değerlerini alabilir';
COMMENT ON COLUMN custom_league_fixtures.stage IS 'Grup veya Knockout aşamasını belirtir';
