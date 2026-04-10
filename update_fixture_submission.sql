CREATE OR REPLACE FUNCTION submit_fixture_result(
    p_fixture_id uuid,
    p_home_score int,
    p_away_score int,
    p_proof_url text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    UPDATE fixtures
    SET 
        home_score = p_home_score,
        away_score = p_away_score,
        proof_url = p_proof_url,
        status = 'pending'
    WHERE id = p_fixture_id
    AND EXISTS (
        SELECT 1 FROM federation_teams ft
        WHERE (ft.id = fixtures.home_team_id OR ft.id = fixtures.away_team_id)
        AND ft.profile_id = auth.uid()
    );

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Not authorized or match not found';
    END IF;
END;
$$;
