-- custom_leagues tablosuna cup/league ayrımı eklendi
ALTER TABLE public.custom_leagues ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'league' CHECK (type IN ('league', 'cup'));
