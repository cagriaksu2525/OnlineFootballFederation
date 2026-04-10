-- Drop the existing constraint to ensure we can recreate it
ALTER TABLE clan_wars DROP CONSTRAINT IF EXISTS clan_wars_status_check;

-- Re-add the constraint with 'pending' and 'declined' included
ALTER TABLE clan_wars 
ADD CONSTRAINT clan_wars_status_check 
CHECK (status IN ('scheduled', 'ongoing', 'completed', 'cancelled', 'pending', 'declined'));
