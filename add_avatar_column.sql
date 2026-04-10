-- profiles tablosuna avatar_url kolonunu ekle (eğer yoksa)
alter table public.profiles 
add column if not exists avatar_url text;

-- (İsteğe bağlı) Cache'i temizlemek için Supabase API'sini yenilemeye zorlayacak bir yorum (metadata update)
comment on column public.profiles.avatar_url is 'User profile picture URL';

-- Güvenlik için yetki kontrolü (zaten varsa hata vermez)
grant update (avatar_url) on table public.profiles to authenticated;
