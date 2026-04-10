-- Kullanıcıların kendi başlarına (Join by Code / Link) katılmasına izin veren RLS politikası
-- Bu SQL'i Supabase SQL Editor sayfasında çalıştırın.

-- 1. Eski kısıtlayıcı politikayı kaldır (Eğer varsa)
DROP POLICY IF EXISTS "Participants_Insert_Auth" ON public.custom_league_participants;
DROP POLICY IF EXISTS "League creators can add participants" ON public.custom_league_participants;
DROP POLICY IF EXISTS "Participants_Insert_Self_Join" ON public.custom_league_participants;

-- 2. Yeni politikayı ekle: Herkes sadece kendi profil id'si ile kayıt ekleyebilir
CREATE POLICY "Participants_Insert_Self_Join" ON public.custom_league_participants 
FOR INSERT WITH CHECK (auth.uid() = profile_id);

-- 3. Okuma iznini kontrol et (Zaten "Anyone can read participants" veya "Participants_Select_All" olmalı)
-- Eğer hata devam ederse SELECT için de tüm yetkiyi verelim:
-- CREATE POLICY "Participants_Select_Global" ON public.custom_league_participants FOR SELECT USING (true);
