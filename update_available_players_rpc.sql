-- Kaptanların boşta olan oyuncuları listelemesi için güvenli fonksiyon
create or replace function get_available_players()
returns table (
  id uuid,
  email text,
  full_name text,
  team_name text,
  avatar_url text,
  clan_id uuid
) 
language sql
security definer
as $$
  select id, email, full_name, team_name, avatar_url, clan_id
  from public.profiles
  where clan_id is null
  order by team_name asc;
$$;
