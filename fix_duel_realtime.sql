-- DÜELLO REALTİME DÜZELTME
-- duels tablosunda gerçek zamanlı güncellemeyi aktif et

-- 1. Realtime publication'a duels tablosunu ekle
ALTER PUBLICATION supabase_realtime ADD TABLE duels;

-- 2. Duels tablosu RLS politikaları (eşleşme için gerekli)
DROP POLICY IF EXISTS "Herkes düelloları görebilir" ON duels;
CREATE POLICY "Herkes düelloları görebilir" ON duels
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Kullanıcı kendi düellosunu güncelleyebilir" ON duels;
CREATE POLICY "Kullanıcı kendi düellosunu güncelleyebilir" ON duels
    FOR UPDATE USING (
        auth.uid() = creator_id OR 
        auth.uid() = opponent_id OR
        (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'yönetici', 'fede', 'assistant', 'yardımcı')
    );

DROP POLICY IF EXISTS "Kullanıcı düello açabilir" ON duels;
CREATE POLICY "Kullanıcı düello açabilir" ON duels
    FOR INSERT WITH CHECK (auth.uid() = creator_id);
