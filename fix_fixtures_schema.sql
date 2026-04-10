-- 1. tournament_fixtures tablosuna updated_at sütununu ekle (eğer yoksa)
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tournament_fixtures' AND column_name='updated_at') THEN
        ALTER TABLE tournament_fixtures ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
    END IF;
END $$;

-- 2. Mükerrer olan ve boş olan H Grubu 2. hafta fikstürünü temizle
-- Bu kayıt maç içermediği için siliniyor, diğer 11 maçlı kayıt kalacak.
DELETE FROM tournament_fixtures 
WHERE id = '05fea766-f79c-4623-a15e-63f47e66f799' 
AND NOT EXISTS (SELECT 1 FROM tournament_matchups WHERE fixture_id = '05fea766-f79c-4623-a15e-63f47e66f799');

-- 3. Klan maçları onaylandığında ana fikstür skorunu otomatik güncelleyen fonksiyon
CREATE OR REPLACE FUNCTION sync_fixture_score_on_matchup_update()
RETURNS TRIGGER AS $$
DECLARE
    h_wins INT;
    a_wins INT;
BEGIN
    -- Sadece klan turnuvaları için (fixture_id'si olanlar)
    IF (NEW.status = 'played' OR NEW.status = 'finished' OR OLD.status <> NEW.status) AND NEW.fixture_id IS NOT NULL THEN
        -- O fikstürdeki tüm oynanmış veya bitmiş maçları say (galibiyetleri hesapla)
        SELECT 
            COUNT(*) FILTER (WHERE home_score > away_score),
            COUNT(*) FILTER (WHERE away_score > home_score)
        INTO h_wins, a_wins
        FROM tournament_matchups
        WHERE fixture_id = NEW.fixture_id AND (status = 'played' OR status = 'finished');

        -- Ana fikstürü (Klan Kartını) güncelle
        UPDATE tournament_fixtures
        SET 
            home_score = COALESCE(h_wins, 0),
            away_score = COALESCE(a_wins, 0),
            updated_at = NOW()
        WHERE id = NEW.fixture_id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Tetikleyiciyi (Trigger) oluştur
DROP TRIGGER IF EXISTS tr_sync_fixture_score ON tournament_matchups;
CREATE TRIGGER tr_sync_fixture_score
AFTER UPDATE OF status, home_score, away_score ON tournament_matchups
FOR EACH ROW
EXECUTE FUNCTION sync_fixture_score_on_matchup_update();

-- 5. Mevcut tüm verileri bir kereye mahsus senkronize et (Loop)
DO $$
DECLARE
    fix_rec RECORD;
    h_w INT;
    a_w INT;
BEGIN
    FOR fix_rec IN SELECT id FROM tournament_fixtures LOOP
        SELECT 
            COUNT(*) FILTER (WHERE home_score > away_score),
            COUNT(*) FILTER (WHERE away_score > home_score)
        INTO h_w, a_w
        FROM tournament_matchups
        WHERE fixture_id = fix_rec.id AND (status = 'played' OR status = 'finished');

        -- Sadece fark varsa güncelle
        UPDATE tournament_fixtures
        SET 
            home_score = COALESCE(h_w, 0), 
            away_score = COALESCE(a_w, 0), 
            updated_at = NOW()
        WHERE id = fix_rec.id AND (home_score IS DISTINCT FROM h_w OR away_score IS DISTINCT FROM a_w);
    END LOOP;
END $$;
