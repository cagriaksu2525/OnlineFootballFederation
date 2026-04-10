-- Supabase Schema Cache'ini yenileme komutu
NOTIFY pgrst, 'reload schema';

-- Özel Turnuva Kapak/Logo Fotoğrafı için sütun ekleme
ALTER TABLE tournaments
ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- Tekrar güvence amaçlı yenileme
NOTIFY pgrst, 'reload schema';
