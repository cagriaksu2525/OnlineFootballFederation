-- PROFİL TABLOSU ERİŞİMİNİ TÜM KULLANICILAR İÇİN GERİ AÇ
-- Bu komut, oyuncuların turnuva listelerinde birbirlerinin takım isimlerini görebilmesini sağlar.

DROP POLICY IF EXISTS "Herkes profilleri görebilir" ON profiles;
CREATE POLICY "Herkes profilleri görebilir" ON profiles 
FOR SELECT 
USING (true); -- Tüm giriş yapmış kullanıcılar profil bilgilerini okuyabilir.

-- Admin yetkilerini de (UPDATE/DELETE vb.) korumaya devam ediyoruz (diğer politikalarda tanımlı).
