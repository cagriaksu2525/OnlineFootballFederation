-- ==========================================
-- SÜPER LİG (FEDERASYON) KATILIM DÜZELTMESİ
-- ==========================================
-- Bu SQL kodunu Supabase Dashboard SQL Editor kısmında çalıştırın.

-- 1. federation_settings tablosundaki eksik sütunları ekle
ALTER TABLE public.federation_settings ADD COLUMN IF NOT EXISTS short_code TEXT;
ALTER TABLE public.federation_settings ADD COLUMN IF NOT EXISTS join_code TEXT;
ALTER TABLE public.federation_settings ADD COLUMN IF NOT EXISTS code TEXT;

-- 2. federation_participants (Katılımcılar) tablosu için güvenlik kurallarını (RLS) ayarla
-- Böylece üyeler kodu girince kendilerini bu listeye ekleyebilirler.
ALTER TABLE public.federation_participants ENABLE ROW LEVEL SECURITY;

-- Herkesin katılımcı listesini görmesine izin ver (Admin panelinde canlı güncelleme için)
DROP POLICY IF EXISTS "Anyone can view federation participants" ON public.federation_participants;
CREATE POLICY "Anyone can view federation participants" ON public.federation_participants
    FOR SELECT USING (true);

-- Üyelerin kendilerini listeye eklemesine izin ver (Kod girince çalışacak kısım)
DROP POLICY IF EXISTS "Users can join federation league" ON public.federation_participants;
CREATE POLICY "Users can join federation league" ON public.federation_participants
    FOR INSERT WITH CHECK (auth.uid() = profile_id);

-- 3. federation_settings (Ayarlar) tablosu için okuma iznini garantile
ALTER TABLE public.federation_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can view federation settings" ON public.federation_settings;
CREATE POLICY "Anyone can view federation settings" ON public.federation_settings
    FOR SELECT USING (true);

-- Bilgi: Eğer tabloda veri yoksa ilk ayar satırını oluşturur
INSERT INTO public.federation_settings (id, short_code, join_code)
SELECT 1, '1907', '1907'
WHERE NOT EXISTS (SELECT 1 FROM public.federation_settings WHERE id = 1);
