-- Trigger function to update standings automatically
CREATE OR REPLACE FUNCTION public.update_custom_league_stats()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'DELETE') THEN
        PERFORM public.update_participant_stats(OLD.league_id, OLD.home_profile_id);
        PERFORM public.update_participant_stats(OLD.league_id, OLD.away_profile_id);
    ELSE
        -- Update for NEW record's participants
        PERFORM public.update_participant_stats(NEW.league_id, NEW.home_profile_id);
        PERFORM public.update_participant_stats(NEW.league_id, NEW.away_profile_id);
        
        -- If it was a profile swap or league move, handle OLD record too
        IF (TG_OP = 'UPDATE') AND (OLD.league_id != NEW.league_id OR OLD.home_profile_id != NEW.home_profile_id OR OLD.away_profile_id != NEW.away_profile_id) THEN
            PERFORM public.update_participant_stats(OLD.league_id, OLD.home_profile_id);
            PERFORM public.update_participant_stats(OLD.league_id, OLD.away_profile_id);
        END IF;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper to calculate and store stats for a specific participant
CREATE OR REPLACE FUNCTION public.update_participant_stats(p_league_id UUID, p_profile_id UUID)
RETURNS VOID AS $$
BEGIN
    IF p_profile_id IS NULL THEN RETURN; END IF;

    UPDATE public.custom_league_participants
    SET 
        played = (SELECT count(*) FROM public.custom_league_fixtures WHERE league_id = p_league_id AND (home_profile_id = p_profile_id OR away_profile_id = p_profile_id) AND status = 'finished'),
        wins = (SELECT count(*) FROM public.custom_league_fixtures WHERE league_id = p_league_id AND ((home_profile_id = p_profile_id AND home_score > away_score) OR (away_profile_id = p_profile_id AND away_score > home_score)) AND status = 'finished'),
        draws = (SELECT count(*) FROM public.custom_league_fixtures WHERE league_id = p_league_id AND (home_profile_id = p_profile_id OR away_profile_id = p_profile_id) AND home_score = away_score AND status = 'finished'),
        losses = (SELECT count(*) FROM public.custom_league_fixtures WHERE league_id = p_league_id AND ((home_profile_id = p_profile_id AND home_score < away_score) OR (away_profile_id = p_profile_id AND away_score < home_score)) AND status = 'finished'),
        gf = (SELECT coalesce(sum(CASE WHEN home_profile_id = p_profile_id THEN home_score ELSE away_score END), 0) FROM public.custom_league_fixtures WHERE league_id = p_league_id AND (home_profile_id = p_profile_id OR away_profile_id = p_profile_id) AND status = 'finished'),
        ga = (SELECT coalesce(sum(CASE WHEN home_profile_id = p_profile_id THEN away_score ELSE home_score END), 0) FROM public.custom_league_fixtures WHERE league_id = p_league_id AND (home_profile_id = p_profile_id OR away_profile_id = p_profile_id) AND status = 'finished'),
        points = (SELECT coalesce(sum(CASE 
                    WHEN (home_profile_id = p_profile_id AND home_score > away_score) OR (away_profile_id = p_profile_id AND away_score > home_score) THEN 3
                    WHEN home_score = away_score THEN 1
                    ELSE 0 END), 0) 
                  FROM public.custom_league_fixtures 
                  WHERE league_id = p_league_id AND (home_profile_id = p_profile_id OR away_profile_id = p_profile_id) AND status = 'finished')
    WHERE league_id = p_league_id AND profile_id = p_profile_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create the trigger
DROP TRIGGER IF EXISTS tr_update_custom_league_stats ON public.custom_league_fixtures;
CREATE TRIGGER tr_update_custom_league_stats
AFTER INSERT OR UPDATE OR DELETE ON public.custom_league_fixtures
FOR EACH ROW EXECUTE FUNCTION public.update_custom_league_stats();
