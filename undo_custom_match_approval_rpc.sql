-- Maç Onayını Geri Alma Fonksiyonu
-- Bu RPC, bir maçın 'finished' durumundan 'pending_approval' durumuna dönmesini sağlar
-- ve ilgili takımların puan tablosundaki istatistiklerini geri çeker.

CREATE OR REPLACE FUNCTION public.undo_custom_match_approval(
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
    -- 1. Maç verilerini al ve satırı kilitle
    SELECT league_id, home_profile_id, away_profile_id, home_score, away_score, status
    INTO v_league_id, v_home_id, v_away_id, v_h_score, v_a_score, v_status
    FROM public.custom_league_fixtures
    WHERE id = p_match_id
    FOR UPDATE;

    -- 2. Maç onaylanmamışsa veya veri yoksa hata fırlat
    IF v_status != 'finished' THEN
        RAISE EXCEPTION 'Bu maç zaten onaylı değil (Durum: %)', v_status;
    END IF;
    
    IF v_h_score IS NULL OR v_a_score IS NULL THEN
        RAISE EXCEPTION 'Maç skorları bulunamadı.';
    END IF;

    -- 3. Geri çekilecek istatistikleri hesapla
    IF v_h_score > v_a_score THEN
        v_h_wins := 1; v_a_lost := 1; v_h_pts := 3;
    ELSIF v_a_score > v_h_score THEN
        v_a_wins := 1; v_h_lost := 1; v_a_pts := 3;
    ELSE
        v_h_draw := 1; v_a_draw := 1; v_h_pts := 1; v_a_pts := 1;
    END IF;

    -- 4. Maç durumunu 'pending_approval' (veya 'scheduled') yap
    UPDATE public.custom_league_fixtures
    SET status = 'pending_approval',
        updated_at = NOW()
    WHERE id = p_match_id;

    -- 5. Ev sahibi takım istatistiklerini geri çek
    UPDATE public.custom_league_participants
    SET played = GREATEST(0, played - 1),
        wins = GREATEST(0, wins - v_h_wins),
        draws = GREATEST(0, draws - v_h_draw),
        losses = GREATEST(0, losses - v_h_lost),
        gf = GREATEST(0, gf - v_h_score),
        ga = GREATEST(0, ga - v_a_score),
        points = GREATEST(0, points - v_h_pts)
    WHERE league_id = v_league_id AND profile_id = v_home_id;

    -- 6. Deplasman takımı istatistiklerini geri çek
    UPDATE public.custom_league_participants
    SET played = GREATEST(0, played - 1),
        wins = GREATEST(0, wins - v_a_wins),
        draws = GREATEST(0, draws - v_a_draw),
        losses = GREATEST(0, losses - v_a_lost),
        gf = GREATEST(0, gf - v_a_score),
        ga = GREATEST(0, ga - v_h_score),
        points = GREATEST(0, points - v_a_pts)
    WHERE league_id = v_league_id AND profile_id = v_away_id;

END;
$$;
