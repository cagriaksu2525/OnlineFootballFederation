-- Bypass RLS / fix policies for tournaments tables
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournament_groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tournaments_delete_admin" ON tournaments;
DROP POLICY IF EXISTS "tournament_fixtures_delete_admin" ON tournament_fixtures;
DROP POLICY IF EXISTS "tournament_participants_delete_admin" ON tournament_participants;
DROP POLICY IF EXISTS "tournament_groups_delete_admin" ON tournament_groups;

CREATE POLICY "tournaments_delete_admin" ON tournaments
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  )
);

CREATE POLICY "tournament_fixtures_delete_admin" ON tournament_fixtures
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  )
);

CREATE POLICY "tournament_participants_delete_admin" ON tournament_participants
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  )
);

CREATE POLICY "tournament_groups_delete_admin" ON tournament_groups
FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  )
);
