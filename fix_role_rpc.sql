-- 1. Önce Constraint'i (Kısıtlamayı) Garantiye Alalım
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles 
add constraint profiles_role_check 
check (role in ('user', 'admin', 'assistant', 'kaptan'));

-- 2. Güvenli Role Güncelleme Fonksiyonu (RPC)
-- Bu fonksiyon RLS'i bypass eder (security definer) ama içinde yetki kontrolü yapar.
create or replace function update_user_role(target_user_id uuid, new_role text)
returns void
language plpgsql
security definer -- KRİTİK: Tablo politikalarını yoksay, fonksiyon sahibinin yetkisiyle çalış
as $$
declare
  performer_role text;
begin
  -- İşlemi yapan kişinin rolünü kontrol et
  select role into performer_role
  from public.profiles
  where id = auth.uid();
  
  if performer_role not in ('admin', 'assistant') or performer_role is null then
    raise exception 'Yetkisiz işlem: Sadece Admin veya Yardımcılar rol değiştirebilir.';
  end if;

  -- Hedef kullanıcının rolünü güncelle
  update public.profiles
  set role = new_role
  where id = target_user_id;
end;
$$;
