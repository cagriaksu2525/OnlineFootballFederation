-- DÜELLO DURUM KISITLAMASINI GÜNCELLE
-- 'approved' (Onaylandı) durumunun eklenmesi maç onaylama hatasını giderir.

-- 1. Mevcut kısıtlamayı kaldır
-- Not: Kısıtlama adını bulmak için tablo ismine göre işlem yapılır. 
-- Eğer kısıtlama adı farklıysa manuel müdahale gerekebilir ama genellikle status kısıtlamasıdır.
ALTER TABLE duels 
DROP CONSTRAINT IF EXISTS duels_status_check;

-- 2. Yeni kısıtlamayı ekle (approved dahil)
ALTER TABLE duels 
ADD CONSTRAINT duels_status_check 
CHECK (status IN ('open', 'matched', 'finished', 'cancelled', 'approved'));

-- 3. Geçmişte yanlış yazılmış tablo varsa (duells gibi) onun için de önlem alalım
DO $$ 
BEGIN 
    IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'duells') THEN
        ALTER TABLE duells DROP CONSTRAINT IF EXISTS duells_status_check;
        ALTER TABLE duells ADD CONSTRAINT duells_status_check CHECK (status IN ('open', 'matched', 'finished', 'cancelled', 'approved'));
    END IF;
END $$;
