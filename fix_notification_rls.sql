-- 1. PROFİL TABLOLARI İÇİN SEÇME YETKİSİ (ADMİNLERE ÖZEL)
-- Bu komut, adminlerin bildirim göndermek için tüm kullanıcılardan token çekebilmesini sağlar.

DROP POLICY IF EXISTS "Adminler tüm profilleri okuyabilir" ON profiles;
CREATE POLICY "Adminler tüm profilleri okuyabilir" ON profiles 
FOR SELECT 
USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'yönetici', 'fede', 'assistant', 'yardımcı')
    OR auth.uid() = id
);

-- Ek olarak adminlerin duyuru ekleyebilmesi için gerekli izinler:
DROP POLICY IF EXISTS "Adminler duyuruları yönetebilir" ON system_announcements;
CREATE POLICY "Adminler duyuruları yönetebilir" ON system_announcements
FOR ALL
USING (
    (SELECT role FROM profiles WHERE id = auth.uid()) IN ('admin', 'yönetici', 'fede', 'assistant', 'yardımcı')
);
