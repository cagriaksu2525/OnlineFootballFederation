-- 1. İSİMSİZ oyunculara farklı isimler verme
DO $$
DECLARE
    v_rec RECORD;
    v_i INTEGER := 1;
    v_names TEXT[] := ARRAY[
        'Altay Bayındır', 'Mert Günok', 'Uğurcan Çakır', 'Zeki Çelik', 'Merih Demiral', 
        'Çağlar Söyüncü', 'Abdülkerim Bardakcı', 'Ferdi Kadıoğlu', 'Hakan Çalhanoğlu', 
        'Salih Özcan', 'Orkun Kökçü', 'İrfan Can Kahveci', 'Arda Güler', 'Kenan Yıldız', 
        'Kerem Aktürkoğlu', 'Barış Alper Yılmaz', 'Cenk Tosun', 'Semih Kılıçsoy', 
        'Okay Yokuşlu', 'Samet Akaydin', 'Mert Müldür', 'Yusuf Yazıcı', 'Ozan Tufan'
    ];
BEGIN
    FOR v_rec IN (SELECT id FROM public.profiles WHERE full_name = 'İSİMSİZ' OR full_name = 'isimsiz' OR full_name IS NULL) LOOP
        IF v_i <= array_length(v_names, 1) THEN
            UPDATE public.profiles 
            SET full_name = v_names[v_i], 
                team_name = v_names[v_i] || ' FC'
            WHERE id = v_rec.id;
            v_i := v_i + 1;
        END IF;
    END LOOP;
    RAISE NOTICE 'İsimsiz oyuncular güncellendi.';
END $$;

-- 2. Erzurum klanına 15 oyuncu tamamlayacak şekilde oyuncu ekleme
DO $$
DECLARE
    v_clan_id UUID;
    v_current_count INTEGER;
    v_needed INTEGER;
    v_erz_names TEXT[] := ARRAY[
        'Ahmet Erzurumlu', 'Mehmet Dadaş', 'Ali Palandöken', 'Mustafa Yakutiye', 
        'İbrahim Aziziye', 'Ömer Tortum', 'Hasan Oltu', 'Hüseyin Narman', 
        'Murat Pasinler', 'Salih İspir', 'Emre Tekman', 'Yusuf Karayazı', 
        'Burak Çat', 'Selçuk Hınıs', 'Arda Horasan', 'Kerem Uzundere',
        'Caner Olur', 'Mert Şenkaya', 'Okan Köprüköy', 'Deniz Karaçoban'
    ];
    v_i INTEGER := 1;
    v_new_id UUID;
    v_email TEXT;
BEGIN
    -- Erzurum ID
    SELECT id INTO v_clan_id FROM public.clans WHERE name = 'Erzurum' LIMIT 1;

    IF v_clan_id IS NULL THEN
        RAISE NOTICE 'Erzurum klanı bulunamadı!';
        RETURN;
    END IF;

    -- Mevcut sayım
    SELECT COUNT(*) INTO v_current_count FROM public.profiles WHERE clan_id = v_clan_id;
    v_needed := 15 - v_current_count;

    IF v_needed <= 0 THEN
        RAISE NOTICE 'Erzurum klanı zaten % oyuncuya sahip.', v_current_count;
    ELSE
        RAISE NOTICE 'Erzurum klanı için % yeni oyuncu ekleniyor...', v_needed;
        
        WHILE v_i <= v_needed AND v_i <= array_length(v_erz_names, 1) LOOP
            v_new_id := gen_random_uuid();
            v_email := 'dadasteam' || floor(random()*1000000)::text || '@erzurum.com';
            
            -- Auth ekleme (syntax hatasını önlemek için CURRENT_TIMESTAMP ve tek satır formatı)
            INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, aud, role, instance_id, created_at, updated_at)
            VALUES (v_new_id, v_email, '$2a$10$vW9m.gN8.2Yy.b1.F6A.O.z0.r.K.q.q.q.q.q.q.q.q.q.q.q', CURRENT_TIMESTAMP, 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
            
            -- Profil ekleme (UPSERT)
            INSERT INTO public.profiles (id, full_name, team_name, clan_id, role, avatar_url)
            VALUES (v_new_id, v_erz_names[v_i], v_erz_names[v_i] || ' FC', v_clan_id, 'user', 'https://api.dicebear.com/7.x/avataaars/svg?seed=' || v_erz_names[v_i])
            ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name, team_name = EXCLUDED.team_name, clan_id = EXCLUDED.clan_id;
            
            v_i := v_i + 1;
        END LOOP;
    END IF;
END $$;
