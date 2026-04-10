-- 1. custom_league_fixtures tablosuna updated_at sütununu ekle (eğer yoksa)
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='custom_league_fixtures' AND column_name='updated_at') THEN
        ALTER TABLE public.custom_league_fixtures ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- 2. Mevcut maçların updated_at değerini initialized et (isteğe bağlı)
UPDATE public.custom_league_fixtures 
SET updated_at = created_at 
WHERE updated_at IS NULL;
