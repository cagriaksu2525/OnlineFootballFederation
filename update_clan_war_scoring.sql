-- 1. Klan Puanlarını Hesaplayan Fonksiyon
create or replace function update_clan_war_score()
returns trigger
language plpgsql
security definer
as $$
declare
  war_id uuid;
  h_score integer;
  a_score integer;
begin
  -- Hangi Clan War ID'si etkilendi?
  if (TG_OP = 'DELETE') then
    war_id := OLD.clan_war_id;
  else
    war_id := NEW.clan_war_id;
  end if;

  -- Puanları hesapla (Sadece 'played' statüsündeki maçlar)
  -- Home Score: Home user kazandıysa +1
  select count(*) into h_score
  from public.clan_war_matchups
  where clan_war_id = war_id
    and status = 'played'
    and winner_id = home_player_id;

  -- Away Score: Away user kazandıysa +1
  select count(*) into a_score
  from public.clan_war_matchups
  where clan_war_id = war_id
    and status = 'played'
    and winner_id = away_player_id;

  -- Clan Wars tablosunu güncelle
  update public.clan_wars
  set 
    home_score = coalesce(h_score, 0),
    away_score = coalesce(a_score, 0)
  where id = war_id;

  return null;
end;
$$;

-- 2. Trigger'ı Oluştur (Varsa önce sil)
drop trigger if exists tr_update_clan_war_score on public.clan_war_matchups;

create trigger tr_update_clan_war_score
after insert or update or delete on public.clan_war_matchups
for each row execute function update_clan_war_score();
