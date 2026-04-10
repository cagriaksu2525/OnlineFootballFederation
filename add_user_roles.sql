-- Profiles tablosuna rol sütunu ekleme
-- Varsayılan rol 'user' olarak atanır.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS user_role TEXT DEFAULT 'user' CHECK (user_role IN ('admin', 'assistant', 'user'));

-- Not: Mevcut bir kullanıcıyı admin yapmak için aşağıdaki komutu Supabase'de kullanabilirsin:
-- UPDATE profiles SET user_role = 'admin' WHERE id = 'KULLANICI_ID_BURAYA';
