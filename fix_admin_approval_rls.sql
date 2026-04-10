-- DÜELLO VE PROFİL TABLOLARI İÇİN ADMİN YETKİLERİNİ AKTİFLEŞTİR
-- Bu yama, Yönetim sekmesindeki onay hatalarını (RLS kısıtlamaları) çözer.

-- 1. DÜELLO TABLOSU GÜNCELLEME YETKİSİ
DROP POLICY IF EXISTS "Düello sahibi veya rakip güncelleyebilir" ON duels;
CREATE POLICY "Düello sahibi, rakip veya admin güncelleyebilir" ON duels 
FOR UPDATE 
USING (
    auth.uid() = creator_id 
    OR auth.uid() = opponent_id 
    OR (status = 'open' AND opponent_id IS NULL)
    OR (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'yönetici', 'fede', 'assistant', 'yardımcı')
)
WITH CHECK (true); -- Tüm statü geçişlerine (onay dahil) yetkililer için izin ver

-- 2. PROFİL TABLOSU BAKİYE GÜNCELLEME YETKİSİ
-- Adminlerin kazananın COIN miktarını artırabilmesi için gereklidir.
DROP POLICY IF EXISTS "Sadece adminler tüm profilleri güncelleyebilir" ON profiles;
CREATE POLICY "Adminler profilleri güncelleyebilir" ON profiles 
FOR UPDATE 
USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'yönetici', 'fede', 'assistant', 'yardımcı')
    OR auth.uid() = id
)
WITH CHECK (true);
