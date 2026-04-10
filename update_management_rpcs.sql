-- Klan Yönetim Fonksiyonları (Ekleme ve Çıkarma)

-- 1. Üye Çıkarma (Kick) Fonksiyonu
create or replace function kick_clan_member(target_user_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  performer_profile record;
  target_profile record;
  target_clan_captain_id uuid;
begin
  select id, role, clan_id into performer_profile from public.profiles where id = auth.uid();
  select id, role, clan_id into target_profile from public.profiles where id = target_user_id;

  if target_profile is null then raise exception 'Hedef oyuncu bulunamadı.'; end if;
  if target_profile.clan_id is null then raise exception 'Bu oyuncu zaten bir klanda değil.'; end if;

  select captain_id into target_clan_captain_id from public.clans where id = target_profile.clan_id;

  -- Admin yetkisi
  if performer_profile.role = 'admin' then
    update public.profiles set clan_id = null where id = target_user_id;
    return;
  end if;

  -- Kendi klanında mı?
  if performer_profile.clan_id != target_profile.clan_id then
    raise exception 'Sadece kendi klanındaki oyuncuları çıkarabilirsin.';
  end if;

  -- Kaptan yetkisi
  if performer_profile.id = target_clan_captain_id then
    if performer_profile.id = target_user_id then
        raise exception 'Kaptan kendini kovamaz.';
    end if;
    update public.profiles set clan_id = null where id = target_user_id;
    return;
  end if;

  -- Yardımcı (Assistant) yetkisi
  if performer_profile.role = 'assistant' then
    if target_user_id = target_clan_captain_id then
        raise exception 'Kaptan yardımcıları kaptanı kovamaz!';
    end if;
    update public.profiles set clan_id = null where id = target_user_id;
    return;
  end if;

  raise exception 'Bu işlem için yetkiniz yok.';
end;
$$;

-- 2. Üye Ekleme Fonksiyonu (GÜNCELLENDİ: Yardımcılar da ekleyebilir)
create or replace function add_clan_member(target_user_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  performer_clan_id uuid;
  performer_role text;
  current_count integer;
begin
  -- İsteği yapan kişinin klanını ve rolünü al
  select clan_id, role into performer_clan_id, performer_role 
  from public.profiles 
  where id = auth.uid();
  
  -- Yetki Kontrolü: Admin, Kaptan veya Yardımcı olmalı ve klanı olmalı
  if performer_clan_id is null then
    raise exception 'Bir klanın üyesi değilsiniz.';
  end if;

  -- Eğer kaptan ise, klanın kaptanı olduğunu doğrula (opsiyonel ama güvenli)
  -- Eğer yardımcı ise, rolünün assistant olduğunu doğrula.
  if performer_role not in ('admin', 'assistant', 'kaptan') then
     -- Kaptan tablosuna bakarak da kontrol edebiliriz
     if not exists (select 1 from public.clans where id = performer_clan_id and captain_id = auth.uid()) then
        raise exception 'Üye ekleme yetkiniz yok.';
     end if;
  end if;

  -- Limit Kontrolü (30 Kişi)
  select count(*) into current_count from public.profiles where clan_id = performer_clan_id;
  if current_count >= 30 then
    raise exception 'Klan kontenjanı dolu (Maksimum 30).';
  end if;

  -- Oyuncu zaten bir klanda mı?
  if exists (select 1 from public.profiles where id = target_user_id and clan_id is not null) then
    raise exception 'Bu oyuncu zaten başka bir klanda.';
  end if;

  -- Oyuncuyu Ekle
  update public.profiles
  set clan_id = performer_clan_id
  where id = target_user_id;
end;
$$;
