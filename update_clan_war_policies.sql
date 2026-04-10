-- Enable RLS
ALTER TABLE clan_wars ENABLE ROW LEVEL SECURITY;

-- 1. VIEW POLICY (SELECT)
-- Allow users to see wars if they are members of either the Home or Away clan
-- OR if they are admins.
DROP POLICY IF EXISTS "Clan members can view their wars" ON clan_wars;
CREATE POLICY "Clan members can view their wars"
ON clan_wars
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND (
      profiles.clan_id = clan_wars.home_clan_id OR 
      profiles.clan_id = clan_wars.away_clan_id OR
      profiles.role = 'admin'
    )
  )
);

-- 2. CREATE POLICY (INSERT)
-- Allow captains to create wars where their clan is the Challenger (Away) or Defender (Home - though usually challenger initiates)
-- And Admins.
DROP POLICY IF EXISTS "Captains can create wars" ON clan_wars;
CREATE POLICY "Captains can create wars"
ON clan_wars
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM clans
    WHERE clans.captain_id = auth.uid()
    AND (clans.id = clan_wars.home_clan_id OR clans.id = clan_wars.away_clan_id)
  )
  OR
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- 3. INTERACT POLICY (UPDATE)
-- Allow captains to update status (Accept/Decline) of their own wars.
-- And Admins.
DROP POLICY IF EXISTS "Captains can update wars" ON clan_wars;
CREATE POLICY "Captains can update wars"
ON clan_wars
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM clans
    WHERE clans.captain_id = auth.uid()
    AND (clans.id = clan_wars.home_clan_id OR clans.id = clan_wars.away_clan_id)
  )
  OR
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);
