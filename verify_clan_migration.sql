-- Add 'declined' to the status check constraint as well if not already there, and ensure 'pending' exists.
-- Since we cannot easily "alter type" in check constraints without dropping, we proceed with the drop/add strategy.

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'clan_wars_status_check') THEN
        ALTER TABLE public.clan_wars DROP CONSTRAINT clan_wars_status_check;
    END IF;
END $$;

ALTER TABLE public.clan_wars
ADD CONSTRAINT clan_wars_status_check
CHECK (status IN ('pending', 'scheduled', 'ongoing', 'completed', 'declined'));
