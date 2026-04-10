-- storage/buckets tablosunda 'avatars' bucket'ını oluştur (eğer yoksa)
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- RLS'i etkinleştir (zaten açık olabilir ama garanti olsun)
-- RLS zaten etkindir, bu satırı kaldırdık (Hata önleme)
-- alter table storage.objects enable row level security;

-- ÖNCEKİ HATALI POLİTİKALARI TEMİZLE (Çakışmayı önlemek için)
drop policy if exists "Avatar images are publicly accessible" on storage.objects;
drop policy if exists "Anyone can upload an avatar" on storage.objects;
drop policy if exists "Users can update their own avatar" on storage.objects;

-- 1. OKUMA İZNİ: Herkes avatarları görebilir (Public Access)
create policy "Avatar images are publicly accessible"
on storage.objects for select
using ( bucket_id = 'avatars' );

-- 2. YÜKLEME İZNİ: Sadece giriş yapmış kullanıcılar avatar yükleyebilir
create policy "Authenticated users can upload avatars"
on storage.objects for insert
to authenticated
with check ( bucket_id = 'avatars' );

-- 3. GÜNCELLEME/SİLME İZNİ: Kullanıcılar sadece kendi yükledikleri dosyaları silebilir/güncelleyebilir
-- Not: owner alanı storage.objects tablosunda auth.uid() ile eşleşmelidir.
create policy "Users can update own avatars"
on storage.objects for update
to authenticated
using ( bucket_id = 'avatars' and owner = auth.uid() );

create policy "Users can delete own avatars"
on storage.objects for delete
to authenticated
using ( bucket_id = 'avatars' and owner = auth.uid() );
