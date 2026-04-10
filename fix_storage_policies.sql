-- "avatars" bucket'ı hem profil resimleri hem de lig kanıtları için kullanılıyor.
-- Herkesin kendi yüklediği kanıtları (proofs/ klasörü) yükleyebilmesi ve herkesin bunları görebilmesi için politikalar güncelleniyor.

-- 1. Kanıt Yükleme İzni (Kayıtlı kullanıcılar yükleyebilir)
CREATE POLICY "Allow authenticated users to upload proofs"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = 'proofs');

-- 2. Kanıt Görme İzni (Herkes görebilir)
CREATE POLICY "Allow public to view proofs"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = 'proofs');

-- 3. Kanıt Güncelleme/Silme (Sadece yükleyen veya admin yapabilir - isteğe bağlı ama şimdilik yükleme yeterli)
