-- Function to generate 11v11 matchups for a clan war
create or replace function public.generate_clan_matchups(war_id uuid)
returns void
language plpgsql
security definer
as $$
declare
  war_record record;
  home_players uuid[];
  away_players uuid[];
  i integer;
  match_count integer;
begin
  -- 1. Get War Details
  select * into war_record from public.clan_wars where id = war_id;
  if not found then
    raise exception 'Clan war not found';
  end if;

  -- 2. Get Home Clan Players (up to 11, prioritized by some logic if needed, random for now)
  select array_agg(id) into home_players
  from (
    select id from public.profiles
    where clan_id = war_record.home_clan_id
    limit 11
  ) as h;

  -- 3. Get Away Clan Players (up to 11)
  select array_agg(id) into away_players
  from (
    select id from public.profiles
    where clan_id = war_record.away_clan_id
    limit 11
  ) as a;

  -- 4. Determine number of matches (min of available players)
  match_count := least(array_length(home_players, 1), array_length(away_players, 1));

  if match_count is null or match_count < 1 then
    raise exception 'Not enough players in one of the clans to start a war.';
  end if;

  -- 5. Create Matchups
  for i in 1..match_count loop
    insert into public.clan_war_matchups (clan_war_id, home_player_id, away_player_id, status)
    values (war_id, home_players[i], away_players[i], 'scheduled');
  end loop;

  -- 6. Update War Status
  update public.clan_wars
  set status = 'scheduled'
  where id = war_id;

end;
$$;
