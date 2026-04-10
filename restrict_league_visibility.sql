-- ==========================================
-- TAM DÜZELTME: LİG GÖRÜNÜRÜLÜĞÜ VE OLUŞTURMA HATASI (RECURSION FIX)
-- ==========================================

-- 1. Görünürlük Politikalarını Sıfırla
ALTER TABLE public.custom_leagues DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_league_participants DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_league_fixtures DISABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
    -- Tüm olası politikaları temizle
    DROP POLICY IF EXISTS "Leagues_Select" ON public.custom_leagues;
    DROP POLICY IF EXISTS "Leagues_Insert" ON public.custom_leagues;
    DROP POLICY IF EXISTS "Leagues_Update" ON public.custom_leagues;
    DROP POLICY IF EXISTS "Participants_Select" ON public.custom_league_participants;
    DROP POLICY IF EXISTS "Participants_Insert" ON public.custom_league_participants;
    DROP POLICY IF EXISTS "Fixtures_Select" ON public.custom_league_fixtures;
    DROP POLICY IF EXISTS "Fixtures_Insert" ON public.custom_league_fixtures;
    DROP POLICY IF EXISTS "Fixtures_Update" ON public.custom_league_fixtures;
END $$;

-- 2. Yeni Politikalar (Basitleştirilmiş ve Döngüsüz)

-- --- CUSTOM_LEAGUES ---

-- Herkes (veya en azından giriş yapmış olanlar) ligleri görebilsin (Döngüyü kırmak için en güvenli yol)
CREATE POLICY "Leagues_Select_All" ON public.custom_leagues FOR SELECT
USING (true);

-- Sadece giriş yapanlar lig oluşturabilir
CREATE POLICY "Leagues_Insert_Auth" ON public.custom_leagues FOR INSERT
WITH CHECK (auth.uid() = created_by);

-- Sadece kurucu ligi güncelleyebilir
CREATE POLICY "Leagues_Update_Owner" ON public.custom_leagues FOR UPDATE
USING (auth.uid() = created_by);

-- --- CUSTOM_LEAGUE_PARTICIPANTS ---

-- Herkes katılımcıları görebilsin (Döngüyü kırmak için)
CREATE POLICY "Participants_Select_All" ON public.custom_league_participants FOR SELECT
USING (true);

-- Sadece ligin kurucusu katılımcı ekleyebilir
CREATE POLICY "Participants_Insert_Auth" ON public.custom_league_participants FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.custom_leagues
        WHERE id = league_id AND created_by = auth.uid()
    )
);

-- --- CUSTOM_LEAGUE_FIXTURES ---

-- Herkes fikstürleri görebilsin
CREATE POLICY "Fixtures_Select_All" ON public.custom_league_fixtures FOR SELECT
USING (true);

-- Sadece ligin kurucusu fikstür ekleyebilir
CREATE POLICY "Fixtures_Insert_Auth" ON public.custom_league_fixtures FOR INSERT
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.custom_leagues
        WHERE id = league_id AND created_by = auth.uid()
    )
);

-- Kurucu veya ilgili maçın oyuncuları güncelleyebilir
CREATE POLICY "Fixtures_Update_Auth" ON public.custom_league_fixtures FOR UPDATE
USING (
  auth.uid() = home_profile_id OR 
  auth.uid() = away_profile_id OR
  EXISTS (
    SELECT 1 FROM public.custom_leagues
    WHERE id = league_id AND created_by = auth.uid()
  )
);

-- RLS'leri yeniden etkinleştir
ALTER TABLE public.custom_leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_league_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_league_fixtures ENABLE ROW LEVEL SECURITY;
