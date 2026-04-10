-- 1. YENI ÖZEL TURNUVALAR SÜTUNLARI 
-- Özel (Şifreli) Turnuva oluşturabilmek için mevcut tournaments tablosuna 
-- private_status ve pin kodlarını kaydedecek sütunlar ekliyoruz.

ALTER TABLE tournaments
ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS pin_code TEXT;

-- Sütunlar başarıyla eklendiyse, API aracılığıyla okunmasına izin vereceğiz.
-- Tournaments tablosu için RLS ayarları zaten ayarlı olduğu için tabloyu yeniden publish etmeye
-- veya ekstra SELECT poliçesi girmeye gerek yok, default poliçeler işleyecektir.
