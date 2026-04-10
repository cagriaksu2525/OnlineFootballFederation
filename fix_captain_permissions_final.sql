-- 1. CONSTRAINTLARI TEMIZLE VE GÜNCELLE
-- Rol sütununu garantiye al (Text tipinde olmalı)
-- Eğer enum ise text'e çevirmek biraz daha karışıktır ama genelde text kullanılır.
-- Önce mevcut constrainti bulup silelim (ismini tahmin ederek)
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles drop constraint if exists profiles_role_check1;

-- Yeni ve geniş bir constraint ekle
alter table public.profiles 
add constraint profiles_role_check 
check (role in ('user', 'admin', 'assistant', 'kaptan'));

-- 2. RLS (GÜVENLİK) POLİTİKALARINI GÜNCELLE
-- Önce update politikasını silelim ki çakışma olmasın
drop policy if exists "Admins can update p" on public.profiles;
drop policy if exists "Admins can update profiles" on public.profiles;
drop policy if exists "Enable update for users based on email" on public.profiles;

-- YENİ POLİTİKA: Adminler ve Yardımcılar HERKESİ güncelleyebilir
create policy "Admins can update all profiles"
on public.profiles
for update
to authenticated
using (
  exists (
    select 1 from public.profiles
    where id = auth.uid()
    and (role = 'admin' or role = 'assistant')
  )
);

-- KENDİNİ GÜNCELLEME (Opsiyonel ama gerekli olabilir)
create policy "Users can update own profile"
on public.profiles
for update
to authenticated
using ( id = auth.uid() );

-- 3. GARANTİ UPDATE İZNİ
grant update (role) on table public.profiles to authenticated;
