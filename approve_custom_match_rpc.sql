-- Custom Lig Maç Onaylama ve Puan Tablosu Güncelleme Fonksiyonu
-- Bu RPC, işlemi atomik olarak gerçekleştirir ve yarış durumlarını (race condition) önler.

CREATE OR REPLACE FUNCTION public.approve_custom_match(
    p_match_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_league_id UUID;
    v_home_id UUID;
    v_away_id UUID;
    v_h_score INT;
    v_a_score INT;
    v_status TEXT;
    v_h_wins INT := 0;
    v_a_wins INT := 0;
    v_h_lost INT := 0;
    v_a_lost INT := 0;
    v_h_draw INT := 0;
    v_a_draw INT := 0;
    v_h_pts INT := 0;
    v_a_pts INT := 0;
BEGIN
    -- 1. Satırı kilitleyerek verileri al
    SELECT league_id, home_profile_id, away_profile_id, home_score, away_score, status
    INTO v_league_id, v_home_id, v_away_id, v_h_score, v_a_score, v_status
    FROM public.custom_league_fixtures
    WHERE id = p_match_id
    FOR UPDATE;

    -- 2. Maç zaten onaylanmışsa veya veri yoksa işlemi durdur
    IF v_status = 'finished' OR v_h_score IS NULL OR v_a_score IS NULL THEN
        RETURN;
    END IF;

    -- 3. Galibiyet/Puan hesapla
    IF v_h_score > v_a_score THEN
        v_h_wins := 1; v_a_lost := 1; v_h_pts := 3;
    ELSIF v_a_score > v_h_score THEN
        v_a_wins := 1; v_h_lost := 1; v_a_pts := 3;
    ELSE
        v_h_draw := 1; v_a_draw := 1; v_h_pts := 1; v_a_pts := 1;
    END IF;

    -- 4. Maç durumunu güncelle
    UPDATE public.custom_league_fixtures
    SET status = 'finished',
        updated_at = NOW()
    WHERE id = p_match_id;

    -- 5. Ev sahibi takım istatistiklerini güncelle (Atomic Increment)
    UPDATE public.custom_league_participants
    SET played = played + 1,
        wins = wins + v_h_wins,
        draws = draws + v_h_draw,
        losses = losses + v_h_lost,
        gf = gf + v_h_score,
        ga = ga + v_a_score,
        points = points + v_h_pts
    WHERE league_id = v_league_id AND profile_id = v_home_id;

    -- 6. Deplasman takımı istatistiklerini güncelle (Atomic Increment)
    UPDATE public.custom_league_participants
    SET played = played + 1,
        wins = wins + v_a_wins,
        draws = draws + v_a_draw,
        losses = losses + v_a_lost,
        gf = gf + v_a_score,
        ga = ga + v_h_score,
        points = points + v_a_pts
    WHERE league_id = v_league_id AND profile_id = v_away_id;

END;
$$;
