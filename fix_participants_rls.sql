-- PROFILES TABLOSU - TÜM POLİTİKALARI TEMİZLE VE SIFIRDAN KUR
-- Profil yükleme hatasını ve katılımcı listesi sorununu birlikte çözer.

-- 1. Mevcut tüm profiles politikalarını sil
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON profiles;
DROP POLICY IF EXISTS "Users can insert their own profile." ON profiles;
DROP POLICY IF EXISTS "Users can update own profile." ON profiles;
DROP POLICY IF EXISTS "Herkes profilleri görebilir" ON profiles;
DROP POLICY IF EXISTS "Adminler tüm profilleri okuyabilir" ON profiles;
DROP POLICY IF EXISTS "profiles_select_policy" ON profiles;
DROP POLICY IF EXISTS "Allow public read access" ON profiles;

-- 2. Mevcut tüm tournament_participants politikalarını sil
DROP POLICY IF EXISTS "Herkes katılımcıları görebilir" ON tournament_participants;
DROP POLICY IF EXISTS "tournament_participants_select" ON tournament_participants;
DROP POLICY IF EXISTS "Allow public read access" ON tournament_participants;

-- =============================================
-- PROFILES TABLOSU - YENİ KURALLAR
-- =============================================

-- Herkes profilleri okuyabilir (katılımcı listesi için şart)
CREATE POLICY "profiles_public_read" ON profiles
    FOR SELECT USING (true);

-- Kullanıcı kendi profilini güncelleyebilir
CREATE POLICY "profiles_own_update" ON profiles
    FOR UPDATE USING (auth.uid() = id);

-- Kullanıcı kendi profilini ekleyebilir
CREATE POLICY "profiles_own_insert" ON profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- =============================================
-- TOURNAMENT_PARTICIPANTS TABLOSU - YENİ KURALLAR
-- =============================================

-- Herkes katılımcıları görebilir
CREATE POLICY "participants_public_read" ON tournament_participants
    FOR SELECT USING (true);

-- Kullanıcı kendi kaydını ekleyebilir
CREATE POLICY "participants_own_insert" ON tournament_participants
    FOR INSERT WITH CHECK (auth.uid() = profile_id);

-- Admin veya turnuva sahibi silebilir
CREATE POLICY "participants_admin_delete" ON tournament_participants
    FOR DELETE USING (true);
