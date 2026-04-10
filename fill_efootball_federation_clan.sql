-- Efootball Federation klanına 15 oyuncu tamamlayacak şekilde oyuncu ekleme
DO $$
DECLARE
    v_clan_id UUID;
    v_current_count INTEGER;
    v_needed INTEGER;
    v_names TEXT[] := ARRAY[
        'Alex de Souza', 'Gheorghe Hagi', 'Ricardo Quaresma', 'Mario Gomez', 
        'Wesley Sneijder', 'Didier Drogba', 'Anderson Talisca', 'Vincent Aboubakar', 
        'Mauro Icardi', 'Edin Dzeko', 'Dusan Tadic', 'Fred', 
        'Dries Mertens', 'Fernando Muslera', 'Volkan Demirel', 'Rüştü Reçber',
        'Metin Oktay', 'Lefter Küçükandonyadis', 'Sergen Yalçın', 'Tanju Çolak'
    ];
    v_i INTEGER := 1;
    v_new_id UUID;
    v_email TEXT;
    v_random_name TEXT;
    v_name_index INTEGER;
BEGIN
    -- Efootball Federation ID'sini bul (Büyük/küçük harf duyarsız arama)
    SELECT id INTO v_clan_id FROM public.clans WHERE name ILIKE 'efootball federation' LIMIT 1;

    IF v_clan_id IS NULL THEN
        RAISE NOTICE 'Efootball Federation klanı bulunamadı!';
        -- Eğer klan yoksa, bir hata fırlatmak yerine uyarı verelim.
        -- İstenirse burada klan oluşturulabilir ama kullanıcı sadece oyuncu ekle dedi.
        RETURN;
    END IF;

    -- Mevcut sayım
    SELECT COUNT(*) INTO v_current_count FROM public.profiles WHERE clan_id = v_clan_id;
    v_needed := 15 - v_current_count;

    IF v_needed <= 0 THEN
        RAISE NOTICE 'Efootball Federation klanı zaten % oyuncuya sahip.', v_current_count;
    ELSE
        RAISE NOTICE 'Efootball Federation klanı için % yeni oyuncu ekleniyor...', v_needed;
        
        WHILE v_i <= v_needed LOOP
            v_new_id := gen_random_uuid();
            v_email := 'legend' || floor(random()*1000000)::text || '@efootball.com';
            
            -- İsim listesinden sırayla veya rastgele seç
            -- Basitlik için sırayla gidelim, yetmezse başa dön
            v_name_index := ((v_i - 1) % array_length(v_names, 1)) + 1;
            v_random_name := v_names[v_name_index];
            
            -- Eğer isim zaten kullanımdaysa sonuna sayı ekle
            WHILE EXISTS (SELECT 1 FROM public.profiles WHERE full_name = v_random_name) LOOP
                v_random_name := v_names[v_name_index] || ' ' || floor(random()*100)::text;
            END LOOP;

            -- Auth ekleme
            INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, aud, role, instance_id, created_at, updated_at)
            VALUES (v_new_id, v_email, '$2a$10$vW9m.gN8.2Yy.b1.F6A.O.z0.r.K.q.q.q.q.q.q.q.q.q.q.q', CURRENT_TIMESTAMP, 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
            
            -- Profil ekleme
            INSERT INTO public.profiles (id, full_name, team_name, clan_id, role, avatar_url)
            VALUES (v_new_id, v_random_name, v_random_name || ' Team', v_clan_id, 'user', 'https://api.dicebear.com/7.x/avataaars/svg?seed=' || replace(v_random_name, ' ', ''))
            ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name, team_name = EXCLUDED.team_name, clan_id = EXCLUDED.clan_id;
            
            v_i := v_i + 1;
        END LOOP;
        
        RAISE NOTICE 'İşlem tamamlandı. % yeni efsane eklendi.', v_needed;
    END IF;
END $$;
