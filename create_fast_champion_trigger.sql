-- ==============================================
-- 4. OTOMATİK FİNAL KAZANANINI ŞAMPİYON YAPMA
-- ==============================================

CREATE OR REPLACE FUNCTION handle_fast_champion_win()
RETURNS TRIGGER AS $$
DECLARE
    v_tour_name text;
    v_tour_is_clan boolean;
    v_tour_type text;
    v_tour_max_p integer;
    v_winner_profile_id uuid;
    v_winner_name text;
    v_winner_team text;
    v_winner_avatar text;
    v_home_score integer;
    v_away_score integer;
BEGIN
    -- Sadece 'status' 'finished' olduğunda ve sahne 'Final' olduğunda tetikle
    IF NEW.status = 'finished' AND OLD.status != 'finished' AND NEW.stage = 'Final' THEN
        
        -- Turnuva bilgilerini al
        SELECT name, is_clan, type, max_participants
        INTO v_tour_name, v_tour_is_clan, v_tour_type, v_tour_max_p
        FROM tournaments
        WHERE id = NEW.tournament_id;
        
        -- Bu bir FAST turnuvası mı? (Klan değil, Lig değil, Clan Champions değil)
        IF NOT COALESCE(v_tour_is_clan, false) AND 
           v_tour_type IS DISTINCT FROM 'league' AND 
           v_tour_type IS DISTINCT FROM 'clan_champions' THEN
            
            -- Kazananı belirle
            v_home_score := COALESCE(NEW.home_score, 0);
            v_away_score := COALESCE(NEW.away_score, 0);
            
            IF v_home_score > v_away_score THEN
                v_winner_profile_id := NEW.home_team_id;
            ELSIF v_away_score > v_home_score THEN
                v_winner_profile_id := NEW.away_team_id;
            END IF;
            
            IF v_winner_profile_id IS NOT NULL THEN
                -- Kazanan oyuncu profilini al
                SELECT full_name, team_name, avatar_url
                INTO v_winner_name, v_winner_team, v_winner_avatar
                FROM profiles
                WHERE id = v_winner_profile_id;
                
                -- Şampiyonlar tablosuna ekle
                -- (Aynı turnuvanın zaten bir şampiyonu varsa tekrar ekleme)
                IF NOT EXISTS (
                    SELECT 1 FROM fast_champions 
                    WHERE tournament_id = NEW.tournament_id
                ) THEN
                    INSERT INTO fast_champions (
                        tournament_id,
                        tournament_name,
                        champion_profile_id,
                        champion_name,
                        champion_team_name,
                        champion_avatar_url,
                        participant_count
                    ) VALUES (
                        NEW.tournament_id,
                        v_tour_name,
                        v_winner_profile_id,
                        v_winner_name,
                        v_winner_team,
                        v_winner_avatar,
                        v_tour_max_p
                    );
                    -- Not: Bu INSERT, daha önce yazdığımız "on_fast_champion_added"
                    -- trigger'ını tetikleyecek ve otomatik +1000 Coin verecektir!
                END IF;
            END IF;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger'ı turnuva fikstür tablosuna bağla
DROP TRIGGER IF EXISTS on_tournament_final_finished ON tournament_fixtures;
CREATE TRIGGER on_tournament_final_finished
    AFTER UPDATE ON tournament_fixtures
    FOR EACH ROW
    EXECUTE FUNCTION handle_fast_champion_win();
