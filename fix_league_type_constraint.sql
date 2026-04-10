-- Fix custom_leagues type constraint to allow 'champions' and 'mastercup'
-- First, drop the existing constraint if it exists. 
-- Note: The name might vary, so we try the most common auto-generated names or use a safe approach.

DO $$ 
BEGIN 
    -- Try to drop by names that might have been assigned
    ALTER TABLE public.custom_leagues DROP CONSTRAINT IF EXISTS custom_leagues_type_check;
END $$;

-- Re-add the constraint with all required types
ALTER TABLE public.custom_leagues 
ADD CONSTRAINT custom_leagues_type_check 
CHECK (type IN ('league', 'cup', 'champions', 'mastercup'));

-- Ensure participant_limit allows up to 36 (no constraint seen, but just in case)
-- If there was a constraint, we would update it here too.
