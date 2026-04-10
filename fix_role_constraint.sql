-- 1. Check constraint'i kaldır (Eğer varsa)
-- Not: Constraint ismini tam bilmiyor olabiliriz, o yüzden önce constrainti bulmaya çalışmak yerine
-- genellikle 'profiles_role_check' gibi bir isimdedir.
-- Ama en garantisi: Constraint'i drop edip yenisini eklemek.

alter table public.profiles 
drop constraint if exists profiles_role_check;

-- 2. Yeni constraint ekle (kaptan dahil)
alter table public.profiles 
add constraint profiles_role_check 
check (role in ('user', 'admin', 'assistant', 'kaptan'));

-- 3. Alternatif: Eğer ENUM kullanılıyorsa (nadir ama mümkün)
-- alter type user_role add value 'kaptan';
