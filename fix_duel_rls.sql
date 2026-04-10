-- DÜELLO RLS DÜZELTME
-- (Realtime'ın diğer kullanıcılara iletebilmesi için gereklidir)

DROP POLICY IF EXISTS "Herkes düelloları görebilir" ON duels;
CREATE POLICY "Herkes düelloları görebilir" ON duels
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Kullanıcı kendi düellosunu güncelleyebilir" ON duels;
CREATE POLICY "Kullanıcı kendi düellosunu güncelleyebilir" ON duels
    FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Kullanıcı düello açabilir" ON duels;
CREATE POLICY "Kullanıcı düello açabilir" ON duels
    FOR INSERT WITH CHECK (auth.uid() = creator_id);
