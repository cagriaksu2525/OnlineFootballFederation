-- 1. Maç Skorunu Güncelleme ve Puan Tablosunu Senkronize Etme Fonksiyonu
-- Bu fonksiyon, aynı anda yapılan onay denemelerinde "yarış durumu" (race condition) 
-- yaşanmasını engelleyerek hatayı en baştan çözer.

CREATE OR REPLACE FUNCTION public.update_match_score(
    p_fixture_id UUID,
    p_home_score INT,
    p_away_score INT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_role TEXT;
    v_home_team_id UUID;
    v_away_team_id UUID;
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
    -- 1. Satırı kilitleyerek mevcut durumu al (Concurrency protection)
    SELECT status, home_team_id, away_team_id 
    INTO v_status, v_home_team_id, v_away_team_id
    FROM public.fixtures
    WHERE id = p_fixture_id
    FOR UPDATE;

    -- 2. Eğer maç zaten onaylanmışsa (finished), işlemi durdur (İpempotentlik)
    IF v_status = 'finished' THEN
        RETURN;
    END IF;

    -- 3. Maç sonucuna göre galibiyet/puan hesapla
    IF p_home_score > p_away_score THEN
        v_h_wins := 1; v_a_lost := 1; v_h_pts := 3;
    ELSIF p_away_score > p_home_score THEN
        v_a_wins := 1; v_h_lost := 1; v_a_pts := 3;
    ELSE
        v_h_draw := 1; v_a_draw := 1; v_h_pts := 1; v_a_pts := 1;
    END IF;

    -- 4. Fikstür durumunu güncelle
    UPDATE public.fixtures
    SET home_score = p_home_score,
        away_score = p_away_score,
        status = 'finished',
        updated_at = NOW()
    WHERE id = p_fixture_id;

    -- 5. Ev sahibi takım istatistiklerini GÜNCELLE (Atomic Increment)
    UPDATE public.federation_teams
    SET played = played + 1,
        won = won + v_h_wins,
        drawn = drawn + v_h_draw,
        lost = lost + v_h_lost,
        goals_for = goals_for + p_home_score,
        goals_against = goals_against + p_away_score,
        points = points + v_h_pts
    WHERE id = v_home_team_id;

    -- 6. Deplasman takımı istatistiklerini GÜNCELLE (Atomic Increment)
    UPDATE public.federation_teams
    SET played = played + 1,
        won = won + v_a_wins,
        drawn = drawn + v_a_draw,
        lost = lost + v_a_lost,
        goals_for = goals_for + p_away_score,
        goals_against = goals_against + p_home_score,
        points = points + v_a_pts
    WHERE id = v_away_team_id;

END;
$$;
