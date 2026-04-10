-- Erzurum klanına 15 oyuncu tamamlayacak şekilde oyuncu ekleme scripti
DO $$
DECLARE
    v_clan_id UUID;
    v_current_count INTEGER;
    v_needed INTEGER;
    v_names TEXT[] := ARRAY[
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
    -- 1. Erzurum klanının ID'sini bul
    SELECT id INTO v_clan_id FROM public.clans WHERE name = 'Erzurum' LIMIT 1;

    IF v_clan_id IS NULL THEN
        RAISE NOTICE 'Erzurum klanı bulunamadı!';
        RETURN;
    END IF;

    -- 2. Mevcut oyuncu sayısını bul
    SELECT COUNT(*) INTO v_current_count FROM public.profiles WHERE clan_id = v_clan_id;
    
    v_needed := 15 - v_current_count;

    IF v_needed <= 0 THEN
        RAISE NOTICE 'Klan zaten % oyuncuya sahip (Hedef 15). İşlem yapılmadı.', v_current_count;
        RETURN;
    END IF;

    RAISE NOTICE 'Mevcut oyuncu sayısı: %. % yeni oyuncu ekleniyor...', v_current_count, v_needed;

    -- 3. Eksik oyuncuları ekle
    WHILE v_i <= v_needed AND v_i <= array_length(v_names, 1) LOOP
        v_new_id := gen_random_uuid();
        v_email := 'dadas' || floor(random()*1000000)::text || '@erzurum.com';
        
        -- auth.users ekle
        INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, aud, role, instance_id)
        VALUES (
            v_new_id, 
            v_email, 
            '$2a$10$vW9m.gN8.2Yy.b1.F6A.O.z0.r.K.q.q.q.q.q.q.q.q.q.q.q',
            now(),
            'authenticated',
            'authenticated',
            '00000000-0000-0000-0000-000000000000'
        );
        
        -- public.profiles UPSERT (Trigger otomatik oluşturmuş olabilir, bu yüzden ON CONFLICT kullanıyoruz)
        INSERT INTO public.profiles (id, full_name, team_name, clan_id, role, avatar_url)
        VALUES (
            v_new_id, 
            v_names[v_i], 
            v_names[v_i] || ' FC', 
            v_clan_id, 
            'user',
            'https://api.dicebear.com/7.x/avataaars/svg?seed=' || v_names[v_i]
        )
        ON CONFLICT (id) DO UPDATE 
        SET 
            full_name = EXCLUDED.full_name,
            team_name = EXCLUDED.team_name,
            clan_id = EXCLUDED.clan_id,
            role = EXCLUDED.role,
            avatar_url = EXCLUDED.avatar_url;
        
        v_i := v_i + 1;
    END LOOP;

    RAISE NOTICE 'İşlem tamamlandı. Klan artık 15 oyuncuya sahip.';
END $$;
