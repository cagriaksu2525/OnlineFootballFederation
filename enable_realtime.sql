-- Realtime'ı bu tablolar için aktif et
-- Bu işlem tabloların 'supabase_realtime' yayınına eklenmesini sağlar.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public' 
        AND tablename = 'custom_league_fixtures'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE custom_league_fixtures;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' 
        AND schemaname = 'public' 
        AND tablename = 'custom_league_participants'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE custom_league_participants;
    END IF;
END $$;
