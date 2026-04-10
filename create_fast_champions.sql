-- ==============================================
-- FAST ŞAMPİYONLARI SISTEMİ
-- Supabase SQL Editor'da bu dosyayı çalıştırın
-- ==============================================

-- 1. TABLO OLUŞTUR
CREATE TABLE IF NOT EXISTS fast_champions (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    tournament_id uuid REFERENCES tournaments(id) ON DELETE SET NULL,
    tournament_name text NOT NULL,
    champion_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    champion_name text NOT NULL,
    champion_team_name text,
    champion_avatar_url text,
    participant_count integer DEFAULT 8,
    won_at timestamptz DEFAULT now(),
    created_at timestamptz DEFAULT now()
);

-- 2. ROW LEVEL SECURITY
ALTER TABLE fast_champions ENABLE ROW LEVEL SECURITY;

-- Herkes okuyabilir
CREATE POLICY "fast_champions_select" ON fast_champions
    FOR SELECT USING (true);

-- Sadece admin yazabilir
CREATE POLICY "fast_champions_insert_admin" ON fast_champions
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "fast_champions_delete_admin" ON fast_champions
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid() AND role = 'admin'
        )
    );

-- ==============================================
-- 3. OTOMATİK +1000 COIN TRIGGER
-- Şampiyon eklendiğinde otomatik 1000 coin ekler
-- ==============================================

CREATE OR REPLACE FUNCTION award_champion_coins()
RETURNS TRIGGER AS $$
BEGIN
    -- Şampiyonun profile_id'si varsa 1000 coin ekle
    IF NEW.champion_profile_id IS NOT NULL THEN
        UPDATE profiles
        SET virtual_balance = COALESCE(virtual_balance, 0) + 1000
        WHERE id = NEW.champion_profile_id;

        -- Coin hareketi logla (isteğe bağlı - duel geçmişinde görünsün)
        RAISE NOTICE 'Champion % received 1000 coins for winning %', NEW.champion_name, NEW.tournament_name;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger oluştur
DROP TRIGGER IF EXISTS on_fast_champion_added ON fast_champions;
CREATE TRIGGER on_fast_champion_added
    AFTER INSERT ON fast_champions
    FOR EACH ROW
    EXECUTE FUNCTION award_champion_coins();

-- ==============================================
-- KULLANIM ÖRNEĞİ:
-- Şampiyon eklemek için (tournament_id opsiyonel):
--
-- INSERT INTO fast_champions 
--   (tournament_name, champion_profile_id, champion_name, champion_team_name, participant_count)
-- VALUES 
--   ('FEDERASYON FAST', 'USER_UUID_BURAYA', 'Behlül Arslan', 'Galatasaray', 8);
--
-- champion_profile_id sayesinde 1000 coin ve liderlik tablosu otomatik güncellenir!
-- ==============================================
