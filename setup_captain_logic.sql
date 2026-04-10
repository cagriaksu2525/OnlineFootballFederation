-- 1. CLANS Tablosunu Güncelle (Kaptan Sütunu Ekle)
alter table public.clans add column if not exists captain_id uuid references public.profiles(id);

-- 2. KLAN KURMA FONKSİYONU (RPC)
-- Bu fonksiyon RLS hatalarını bypass ederek klanı kurar ve kişiyi kaptan olarak atar.
create or replace function create_new_clan(clan_name text, logo_url text default null)
returns uuid
language plpgsql
security definer
as $$
declare
  new_clan_id uuid;
  user_role text;
begin
  -- 1. Rol Kontrolü (Zaten admin ise dokunma, değilse klan kurabilsin)
  select role into user_role from public.profiles where id = auth.uid();

  -- 2. Zaten klanı var mı?
  if exists (select 1 from public.profiles where id = auth.uid() and clan_id is not null) then
    raise exception 'Zaten bir klanın üyesisin. Önce çıkmalısın.';
  end if;

  -- 3. Klanı Ekle
  insert into public.clans (name, logo_url, captain_id, total_points)
  values (clan_name, logo_url, auth.uid(), 0)
  returning id into new_clan_id;

  -- 4. Kurucuyu klana üye yap ve rolünü Kaptan olarak güncelle (Admin/Yardımcı rollerini koru)
  update public.profiles
  set clan_id = new_clan_id,
      role = case 
        when role in ('admin', 'assistant', 'yardımcı', 'yönetici') then role 
        else 'kaptan' 
      end
  where id = auth.uid();

  return new_clan_id;
end;
$$;

-- 3. KLAN ÜYESİ EKLEME FONKSİYONU (RPC)
-- Kaptanların boşta olan oyuncuları klana eklemesini sağlar.
create or replace function add_clan_member(target_user_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  my_clan_id uuid;
  is_captain boolean;
  current_count integer;
begin
  -- 1. İsteği yapan kişi bu klanın kaptanı mı?
  select id into my_clan_id from public.clans where captain_id = auth.uid();
  
  if my_clan_id is null then
    raise exception 'Kendi klanının kaptanı değilsin veya klanın yok.';
  end if;

  -- 2. Limit Kontrolü (15 Kişi)
  select count(*) into current_count from public.profiles where clan_id = my_clan_id;
  
  if current_count >= 30 then
    raise exception 'Klan kontenjanı dolu (Maksimum 30).';
  end if;

  -- 3. Oyuncu zaten bir klanda mı?
  if exists (select 1 from public.profiles where id = target_user_id and clan_id is not null) then
    raise exception 'Bu oyuncu zaten başka bir klanda.';
  end if;

  -- 4. Oyuncuyu Ekle
  update public.profiles
  set clan_id = my_clan_id
  where id = target_user_id;
end;
$$;

-- 4. BOŞTAKİ OYUNCULARI LİSTELEME FONKSİYONU
-- Klandaki kaptanın ekleyebileceği oyuncuları getirir.
create or replace function get_available_players()
returns table (
  id uuid,
  email text,
  full_name text,
  team_name text,
  avatar_url text
) 
language sql
security definer
as $$
  select id, email, full_name, team_name, avatar_url
  from public.profiles
  where clan_id is null
  order by team_name asc;
$$;

-- 5. KLAN ÜYESİNİ KOVMA FONKSİYONU (RPC)
create or replace function kick_clan_member(target_user_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  my_clan_id uuid;
  target_clan_id uuid;
begin
  -- 1. İsteği yapan kişi bu klanın kaptanı mı yoksa admin mi?
  if exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
      select clan_id into target_clan_id from public.profiles where id = target_user_id;
  else
      select id into my_clan_id from public.clans where captain_id = auth.uid();
      if my_clan_id is null then
          raise exception 'Bunu yapmak için yetkiniz yok.';
      end if;
      
      select clan_id into target_clan_id from public.profiles where id = target_user_id;
      if target_clan_id != my_clan_id then
          raise exception 'Bu oyuncu sizin klanınızda değil.';
      end if;
  end if;

  if exists (select 1 from public.clans where captain_id = target_user_id) then
      raise exception 'Klan başkanı klandan kovulamaz.';
  end if;

  update public.profiles set clan_id = null where id = target_user_id;
end;
$$;

-- 6. KLAN SİLME FONKSİYONU (RPC)
create or replace function delete_clan(target_clan_id uuid)
returns void
language plpgsql
security definer
as $$
begin
  -- 1. Yetki Kontrolü
  if not (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') OR
    exists (select 1 from public.clans where id = target_clan_id and captain_id = auth.uid())
  ) then
    raise exception 'Bu klanı silme yetkiniz yok.';
  end if;

  -- 2. Üyeleri Boşa Çıkar
  update public.profiles set clan_id = null where clan_id = target_clan_id;

  -- 3. Klanı Sil
  delete from public.clans where id = target_clan_id;
end;
$$;

-- 5. KLAN ÜYESİNİ KOVMA FONKSİYONU (RPC)
create or replace function kick_clan_member(target_user_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  my_clan_id uuid;
  target_clan_id uuid;
begin
  -- 1. İsteği yapan kişi bu klanın kaptanı mı yoksa admin mi?
  if exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then
      -- Admin kovabiliyor
      select clan_id into target_clan_id from public.profiles where id = target_user_id;
  else
      select id into my_clan_id from public.clans where captain_id = auth.uid();
      if my_clan_id is null then
          raise exception 'Bunu yapmak için yetkiniz yok.';
      end if;
      
      select clan_id into target_clan_id from public.profiles where id = target_user_id;
      if target_clan_id != my_clan_id then
          raise exception 'Bu oyuncu sizin klanınızda değil.';
      end if;
  end if;

  -- 2. Eğer hedef kişinin kendisi kaptansa, klandan çıkarılamaz (önce devretmeli)
  if exists (select 1 from public.clans where captain_id = target_user_id) then
      raise exception 'Klan başkanı klandan kovulamaz. Önce başkanlığı devretmeli.';
  end if;

  -- 3. Oyuncuyu çıkar
  update public.profiles
  set clan_id = null
  where id = target_user_id;
end;
$$;
