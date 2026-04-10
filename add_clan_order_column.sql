-- Corrected SQL for clan_order
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS clan_order INTEGER DEFAULT 0;

-- Initialize clan_order based on updated_at since created_at is missing
WITH numbered_roster AS (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY clan_id ORDER BY updated_at ASC) - 1 as new_order
    FROM public.profiles
    WHERE clan_id IS NOT NULL
)
UPDATE public.profiles p
SET clan_order = nr.new_order
FROM numbered_roster nr
WHERE p.id = nr.id;
