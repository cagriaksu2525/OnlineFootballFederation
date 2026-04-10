-- Automatically create the next round of fixtures for custom cups when all matches in a round finish

CREATE OR REPLACE FUNCTION public.check_and_create_next_cup_round()
RETURNS TRIGGER AS $$
DECLARE
    v_league_type text;
    v_unfinished_count int;
    v_winners uuid[];
    v_next_week int;
    v_stage_name text;
    v_match_count int;
    i int;
BEGIN
    -- Only fire when a match is updated to 'finished'
    IF NEW.status = 'finished' AND OLD.status != 'finished' THEN
        
        -- Check if it's a custom cup
        SELECT type INTO v_league_type FROM public.custom_leagues WHERE id = NEW.league_id;
        
        IF v_league_type = 'cup' THEN
            -- Check if ALL matches for this week are finished
            SELECT count(*) INTO v_unfinished_count
            FROM public.custom_league_fixtures
            WHERE league_id = NEW.league_id 
              AND week = NEW.week
              AND status != 'finished';
              
            -- If all are finished, generate next round
            IF v_unfinished_count = 0 THEN
                v_next_week := NEW.week + 1;
                
                -- Check if next round already exists (prevent duplicate runs)
                SELECT count(*) INTO v_match_count
                FROM public.custom_league_fixtures
                WHERE league_id = NEW.league_id AND week = v_next_week;
                
                IF v_match_count = 0 THEN
                    -- Collect the winners of this week IN ORDER of their match.
                    SELECT array_agg(
                        CASE 
                            WHEN home_score > away_score THEN home_profile_id 
                            WHEN away_score > home_score THEN away_profile_id
                            -- if draw, pick home randomly? In cups there must be a winner. 
                            -- Assume home wins on draw for simplicity or admin handled it
                            ELSE home_profile_id
                        END ORDER BY id
                    )
                    INTO v_winners
                    FROM public.custom_league_fixtures
                    WHERE league_id = NEW.league_id AND week = NEW.week;
                    
                    v_match_count := array_length(v_winners, 1) / 2;
                    
                    -- Determine stage name
                    IF v_match_count >= 32 THEN v_stage_name := 'Son 64';
                    ELSIF v_match_count >= 16 THEN v_stage_name := 'Son 32';
                    ELSIF v_match_count >= 8 THEN v_stage_name := 'Son 16';
                    ELSIF v_match_count >= 4 THEN v_stage_name := 'Çeyrek Final';
                    ELSIF v_match_count >= 2 THEN v_stage_name := 'Yarı Final';
                    ELSIF v_match_count = 1 THEN v_stage_name := 'Final';
                    ELSE RETURN NEW; -- Winner found
                    END IF;
                    
                    -- Insert next round
                    FOR i IN 1..v_match_count LOOP
                        INSERT INTO public.custom_league_fixtures (
                            league_id, home_profile_id, away_profile_id, week, stage, status
                        ) VALUES (
                            NEW.league_id, 
                            v_winners[2*i - 1], 
                            v_winners[2*i], 
                            v_next_week, 
                            v_stage_name, 
                            'scheduled'
                        );
                    END LOOP;
                END IF;
            END IF;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS tr_cup_progression ON public.custom_league_fixtures;
CREATE TRIGGER tr_cup_progression
AFTER UPDATE ON public.custom_league_fixtures
FOR EACH ROW EXECUTE FUNCTION public.check_and_create_next_cup_round();
