-- storage.buckets tablosuna 'duel-proofs' bucket'ını ekle
INSERT INTO storage.buckets (id, name, public)
VALUES ('duel-proofs', 'duel-proofs', true)
ON CONFLICT (id) DO NOTHING;

-- Bucket için RLS politikaları (Herkes okuyabilsin, authenticated kullanıcılar yükleyebilsin)
CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'duel-proofs');
CREATE POLICY "Authenticated Upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'duel-proofs' AND auth.role() = 'authenticated');
