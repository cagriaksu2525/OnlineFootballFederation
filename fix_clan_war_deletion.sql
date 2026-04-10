DO $$
BEGIN
    -- 1. Mevcut kısıtlamayı (constraint) kaldır (varsa)
    -- Genellikle Supabase tarafından otomatik oluşturulan isim: clan_war_matchups_clan_war_id_fkey
    IF EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'clan_war_matchups_clan_war_id_fkey') THEN
        ALTER TABLE public.clan_war_matchups DROP CONSTRAINT clan_war_matchups_clan_war_id_fkey;
    END IF;

    -- 2. Eğer farklı bir isimle varsa onu da kontrol et
    IF EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'clan_war_matchups_war_id_fkey') THEN
        ALTER TABLE public.clan_war_matchups DROP CONSTRAINT clan_war_matchups_war_id_fkey;
    END IF;

    -- 3. Yeniden CASCADE özellikli olarak ekle
    -- Bu sayede bir savaş silindiğinde, ona bağlı tüm maçlar da otomatik silinir.
    ALTER TABLE public.clan_war_matchups
    ADD CONSTRAINT clan_war_matchups_clan_war_id_fkey
    FOREIGN KEY (clan_war_id)
    REFERENCES public.clan_wars(id)
    ON DELETE CASCADE;

    RAISE NOTICE 'Constraint başarıyla güncellendi: ON DELETE CASCADE eklendi.';
END $$;
