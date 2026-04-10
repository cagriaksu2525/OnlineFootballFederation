-- DÜELLO SİSTEMİ HATA DÜZELTME VE YÖNETİCİ YETKİLERİ
-- Bu script, 'cancelled_no_refund' durumunu ekler ve yöneticilerin her maçı iptal edebilmesini sağlar.

-- 1. Durum Kısıtlamasını Güncelle (cancelled_no_refund ekle)
ALTER TABLE duels 
DROP CONSTRAINT IF EXISTS duels_status_check;

ALTER TABLE duels 
ADD CONSTRAINT duels_status_check 
CHECK (status IN ('open', 'matched', 'finished', 'cancelled', 'approved', 'cancelled_no_refund'));

-- 2. RLS Politikalarını Güncelle (Admin Yetkisi Ekle)
-- Mevcut politikayı kaldır
DROP POLICY IF EXISTS "Düello sahibi veya rakip güncelleyebilir" ON duels;

-- Yeni, yönetici yetkili politikayı ekle
CREATE POLICY "Düello sahibi, rakip veya yönetici güncelleyebilir" ON duels 
FOR UPDATE 
USING (
    auth.uid() = creator_id 
    OR auth.uid() = opponent_id 
    OR (status = 'open' AND opponent_id IS NULL)
    OR (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE id = auth.uid() 
            AND (
                role ILIKE '%admin%' 
                OR role ILIKE '%yönetici%' 
                OR role ILIKE '%fede%' 
                OR role ILIKE '%assistant%' 
                OR role ILIKE '%yardımcı%'
            )
        )
    )
)
WITH CHECK (
    auth.uid() = creator_id 
    OR auth.uid() = opponent_id 
    OR (status = 'matched' AND opponent_id = auth.uid())
    OR (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE id = auth.uid() 
            AND (
                role ILIKE '%admin%' 
                OR role ILIKE '%yönetici%' 
                OR role ILIKE '%fede%' 
                OR role ILIKE '%assistant%' 
                OR role ILIKE '%yardımcı%'
            )
        )
    )
);
