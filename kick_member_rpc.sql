-- Klan Üyesi Çıkarma (Kick) Fonksiyonu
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
  -- 1. İsteği yapan kişinin bilgilerini al
  select id, role, clan_id into performer_profile 
  from public.profiles 
  where id = auth.uid();

  -- 2. Hedef kişinin bilgilerini al
  select id, role, clan_id into target_profile 
  from public.profiles 
  where id = target_user_id;

  if target_profile is null then
    raise exception 'Hedef oyuncu bulunamadı.';
  end if;

  if target_profile.clan_id is null then
    raise exception 'Bu oyuncu zaten bir klanda değil.';
  end if;

  -- 3. Klanın kaptanını bul
  select captain_id into target_clan_captain_id 
  from public.clans 
  where id = target_profile.clan_id;

  -- 4. Yetki Kontrolü
  -- Admin her şeyi yapabilir
  if performer_profile.role = 'admin' then
    update public.profiles set clan_id = null where id = target_user_id;
    return;
  end if;

  -- Aynı klanda olmalılar
  if performer_profile.clan_id != target_profile.clan_id then
    raise exception 'Sadece kendi klanındaki oyuncuları çıkarabilirsin.';
  end if;

  -- Kaptan ise herkesi çıkarabilir (kendisi hariç)
  if performer_profile.id = target_clan_captain_id then
    if performer_profile.id = target_user_id then
        raise exception 'Kaptan kendini kovamaz. Klandan ayrıl butonunu kullanın.';
    end if;
    update public.profiles set clan_id = null where id = target_user_id;
    return;
  end if;

  -- Yardımcı (Assistant) ise ve klandaysa, kaptan haricindekileri çıkarabilir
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
