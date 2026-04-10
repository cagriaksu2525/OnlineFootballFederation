-- EKSİK SÜTUNU EKLE: matched_at
-- Bu sütun düello eşleşme zamanını tutar ve geri sayım için gereklidir.

ALTER TABLE duels 
ADD COLUMN IF NOT EXISTS matched_at TIMESTAMP WITH TIME ZONE;

-- Eğer RLS politikaları çalışmıyorsa (opsiyonel ama garanti olması için)
-- Daha önce gönderdiğim politikaları da içeren tam düzeltme:
DROP POLICY IF EXISTS "Düello sahibi veya rakip güncelleyebilir" ON duels;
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
