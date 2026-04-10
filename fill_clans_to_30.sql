DO $$
DECLARE
    clan_rec RECORD;
    needed_count INTEGER;
    current_count INTEGER;
    i INTEGER;
    first_names TEXT[] := ARRAY['Ahmet', 'Mehmet', 'Can', 'Arda', 'Burak', 'Emre', 'Okan', 'Serkan', 'Hakan', 'Volkan', 'Gökhan', 'Yunus', 'Emir', 'Mert', 'Yiğit', 'Batuhan', 'Alper', 'Selçuk', 'Eray', 'Tolga', 'Tuna', 'Barış', 'Deniz', 'Umut', 'Kaan', 'Oğuz', 'Sefa', 'Yasin', 'Semih', 'Tuncay'];
    last_names TEXT[] := ARRAY['Yılmaz', 'Kaya', 'Demir', 'Çelik', 'Şahin', 'Yıldız', 'Öztürk', 'Aydın', 'Özdemir', 'Aras', 'Keskin', 'Bulut', 'Yavuz', 'Kılıç', 'Polat', 'Güler', 'Aslan', 'Tekin', 'Aksoy', 'Güneş'];
    f_name TEXT;
    l_name TEXT;
    generated_full_name TEXT;
    generated_team_name TEXT;
BEGIN
    FOR clan_rec IN SELECT id, name FROM public.clans LOOP
        -- Get current player count for this clan
        SELECT count(*) INTO current_count FROM public.profiles WHERE clan_id = clan_rec.id;
        
        needed_count := 30 - current_count;
        
        IF needed_count > 0 THEN
            RAISE NOTICE 'Klan % (%) için % oyuncu ekleniyor...', clan_rec.name, clan_rec.id, needed_count;
            
            FOR i IN 1..needed_count LOOP
                -- Pick random names
                f_name := first_names[floor(random() * array_length(first_names, 1)) + 1];
                l_name := last_names[floor(random() * array_length(last_names, 1)) + 1];
                generated_full_name := f_name || ' ' || l_name;
                generated_team_name := f_name || ' ' || clan_rec.name || ' FC';
                
                -- Insert the profile
                INSERT INTO public.profiles (
                    id, 
                    full_name, 
                    team_name, 
                    clan_id, 
                    role, 
                    avatar_url,
                    phone_number
                ) VALUES (
                    gen_random_uuid(),
                    generated_full_name,
                    generated_team_name,
                    clan_rec.id,
                    'user',
                    'https://api.dicebear.com/7.x/avataaars/svg?seed=' || encode(gen_random_bytes(8), 'hex'),
                    '905' || floor(random() * 900000000 + 100000000)::text
                );
            END LOOP;
        END IF;
    END LOOP;
    
    RAISE NOTICE 'Tüm klanlar 30 kişiye tamamlandı.';
END $$;
