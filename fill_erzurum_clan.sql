DO $$
DECLARE
    erzurum_id uuid;
    current_members integer;
    needed_count integer;
    rows_updated integer;
BEGIN
    -- 1. Erzurum Klanını Bul
    SELECT id INTO erzurum_id FROM public.clans WHERE name ILIKE '%Erzurum%' LIMIT 1;

    IF erzurum_id IS NULL THEN
        RAISE EXCEPTION 'Erzurum isimli bir klan bulunamadı! Lütfen önce bu isimde bir klan oluşturun.';
    END IF;

    -- 2. Mevcut Üye Sayısını Kontrol Et
    SELECT count(*) INTO current_members FROM public.profiles WHERE clan_id = erzurum_id;
    
    needed_count := 11 - current_members;

    RAISE NOTICE 'Erzurum Klan ID: %', erzurum_id;
    RAISE NOTICE 'Mevcut Üye Sayısı: %', current_members;
    RAISE NOTICE 'Eklenecek Kişi Sayısı: %', needed_count;

    IF needed_count <= 0 THEN
        RAISE NOTICE 'Bu klan zaten 11 veya daha fazla üyeye sahip.';
        RETURN;
    END IF;

    -- 3. Boştaki Kullanıcıları Klana Ekle (Klanı olmayanları bul)
    WITH available_users AS (
        SELECT id FROM public.profiles
        WHERE clan_id IS NULL
        LIMIT needed_count
    )
    UPDATE public.profiles
    SET clan_id = erzurum_id
    WHERE id IN (SELECT id FROM available_users);

    GET DIAGNOSTICS rows_updated = ROW_COUNT;
    RAISE NOTICE 'Toplam % kişi Erzurum klanına eklendi.', rows_updated;

    IF rows_updated < needed_count THEN
        RAISE NOTICE 'UYARI: Yeterli boşta kullanıcı bulunamadı! Sadece % kişi eklenebildi.', rows_updated;
    END IF;

END $$;
