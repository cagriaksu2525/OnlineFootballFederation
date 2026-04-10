-- custom_leagues tablosuna hiyerarşi desteği ekle
ALTER TABLE public.custom_leagues ADD COLUMN IF NOT EXISTS parent_league_id UUID REFERENCES public.custom_leagues(id) ON DELETE SET NULL;
