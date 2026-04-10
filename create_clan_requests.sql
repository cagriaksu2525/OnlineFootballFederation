-- Clan Join Requests Table
create table if not exists public.clan_join_requests (
  id uuid default gen_random_uuid() primary key,
  clan_id uuid references public.clans(id) on delete cascade,
  player_id uuid references public.profiles(id) on delete cascade,
  status text check (status in ('pending', 'approved', 'declined')) default 'pending',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(clan_id, player_id, status) -- Prevent duplicate pending/active requests
);

-- RLS
alter table public.clan_join_requests enable row level security;

create policy "Users can see their own requests"
  on public.clan_join_requests for select
  using (auth.uid() = player_id);

create policy "Captains and assistants can see requests for their clan"
  on public.clan_join_requests for select
  using (
    exists (
      select 1 from public.clans
      where clans.id = clan_join_requests.clan_id
      and clans.captain_id = auth.uid()
    )
    or
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
      and profiles.clan_id = clan_join_requests.clan_id
      and (profiles.role = 'assistant' or profiles.role = 'admin')
    )
  );

create policy "Users can create join requests"
  on public.clan_join_requests for insert
  to authenticated
  with check (auth.uid() = player_id);

-- RPC to handle (approve/decline)
create or replace function handle_clan_join_request(request_id uuid, action text)
returns void
language plpgsql
security definer
as $$
declare
  target_clan_id uuid;
  target_player_id uuid;
  is_captain boolean;
begin
  -- 1. Get request info
  select clan_id, player_id into target_clan_id, target_player_id 
  from public.clan_join_requests 
  where id = request_id and status = 'pending';

  if target_clan_id is null then
    raise exception 'İstek bulunamadı veya zaten işlendi.';
  end if;

  -- 2. Captain/Assistant/Admin check
  if not exists (
    select 1 from public.clans where id = target_clan_id and (captain_id = auth.uid())
  ) and not exists (
    select 1 from public.profiles where id = auth.uid() and role in ('admin')
  ) and not exists (
    select 1 from public.profiles where id = auth.uid() and clan_id = target_clan_id and role = 'assistant'
  ) then
    raise exception 'Bu işlemi yapmak için yetkin yok.';
  end if;

  if action = 'approve' then
    -- Check clan capacity (30)
    if (select count(*) from public.profiles where clan_id = target_clan_id) >= 30 then
      raise exception 'Klan kontenjanı dolu (Max 30).';
    end if;

    -- Update player profile
    update public.profiles set clan_id = target_clan_id where id = target_player_id;
    -- Update request status
    update public.clan_join_requests set status = 'approved' where id = request_id;
  elsif action = 'decline' then
    update public.clan_join_requests set status = 'declined' where id = request_id;
  else
    raise exception 'Geçersiz işlem.';
  end if;
end;
$$;
