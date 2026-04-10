-- Profiles tablosuna device_id sütunu ekleme
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS device_id TEXT;

-- Daha hızlı sorgulama için index ekleme
CREATE INDEX IF NOT EXISTS idx_profiles_device_id ON profiles(device_id);

-- Mevcut veriler için boş bırakılabilir (NULL), ancak yeni kayıtlarda zorunlu olacak.
COMMENT ON COLUMN profiles.device_id IS 'Cihazın benzersiz kimliği. Çoklu hesap açılışını engellemek için kullanılır.';
