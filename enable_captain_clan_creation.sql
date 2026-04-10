-- Enable RLS on clans if not enabled
alter table public.clans enable row level security;

-- Policy: Anyone can view clans
create policy "Anyone can view clans"
on public.clans for select
using ( true );

-- Policy: Only 'kaptan' (or admin) can create clans
-- Note: Supabase auth.users metadata logic is complex in SQL if 'role' is in public.profiles.
-- We check if the acting user has 'kaptan' role in public.profiles table.
create policy "Captains can create clans"
on public.clans for insert
with check (
  exists (
    select 1 from public.profiles
    where id = auth.uid()
    and (role = 'kaptan' or role = 'admin')
  )
);

-- Policy: Clan members can update their own clan (optional, maybe only captain?)
-- For now let's allow updating if you are in the clan (or maybe just keep it simple)
create policy "Clan members can update own clan"
on public.clans for update
using (
  id in (
    select clan_id from public.profiles
    where id = auth.uid()
  )
);
