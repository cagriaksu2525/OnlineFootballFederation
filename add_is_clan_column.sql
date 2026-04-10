-- tournaments tablosuna is_clan kolonunu ekle
alter table public.tournaments 
add column if not exists is_clan boolean default false;

-- Mevcut turnuvaları 'bireysel' (false) olarak işaretle
update public.tournaments set is_clan = false where is_clan is null;

-- Yetkilendirme (Garanti olsun)
grant update (is_clan) on table public.tournaments to authenticated;

comment on column public.tournaments.is_clan is 'Determines if the tournament is for clans vs individuals';
