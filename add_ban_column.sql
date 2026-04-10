-- 1. Profiles tablosuna yasaklı durumu (is_banned) ekle
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE;

-- 2. Banlama/Ban kaldırma fonksiyonu
CREATE OR REPLACE FUNCTION toggle_ban_user(target_user_id UUID, ban_status BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  performer_role text;
BEGIN
  -- İşlemi yapan kişinin rolünü al
  SELECT role INTO performer_role FROM public.profiles WHERE id = auth.uid();

  -- Sadece admin ve belki assistant yapabilir (Şimdilik sadece Admin diyelim, güvenlik için)
  IF performer_role NOT IN ('admin', 'assistant') THEN
    RAISE EXCEPTION 'Bu işlem için yetkiniz yok!';
  END IF;

  -- Hedef kullanıcıyı güncelle
  UPDATE public.profiles
  SET is_banned = ban_status
  WHERE id = target_user_id;
END;
$$;
