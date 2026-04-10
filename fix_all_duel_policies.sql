-- TÜM DÜELLO POLİTİKALARINI SİL VE YENİDEN OLUŞTUR
-- Bu script hata vermeden çalışır.

-- 1. Önce eskileri sil (İsimler farklı olsa bile temizler)
DROP POLICY IF EXISTS "Düellolar herkes tarafından görülebilir" ON duels;
DROP POLICY IF EXISTS "Herkes düello oluşturabilir" ON duels;
DROP POLICY IF EXISTS "Düello sahibi veya rakip güncelleyebilir" ON duels;

-- 2. Yeni ve doğru politikaları oluştur
-- SELECT: Herkes görebilir
CREATE POLICY "Düellolar herkes tarafından görülebilir" ON duels 
FOR SELECT USING (true);

-- INSERT: Sadece giriş yapmış kullanıcı kendi adına düello açabilir
CREATE POLICY "Herkes düello oluşturabilir" ON duels 
FOR INSERT WITH CHECK (auth.uid() = creator_id);

-- UPDATE: Sahibi, Rakibi veya 'open' durumundaki maça katılmak isteyen Rakip güncelleyebilir
CREATE POLICY "Düello sahibi veya rakip güncelleyebilir" ON duels 
FOR UPDATE 
USING (
    auth.uid() = creator_id 
    OR auth.uid() = opponent_id 
    OR (status = 'open' AND opponent_id IS NULL)
)
WITH CHECK (
    auth.uid() = creator_id 
    OR auth.uid() = opponent_id 
    OR (status = 'matched' AND opponent_id = auth.uid())
);
