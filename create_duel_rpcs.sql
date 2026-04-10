-- 1. APPROVE DUEL RPC
CREATE OR REPLACE FUNCTION public.approve_duel(p_duel_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_winner_id UUID;
  v_loser_id UUID;
  v_prize NUMERIC;
  v_creator_id UUID;
  v_opponent_id UUID;
  v_amount NUMERIC;
  v_creator_score INT;
  v_opponent_score INT;
  v_status TEXT;
  v_admin_role TEXT;
BEGIN
  -- 1. Check admin/assistant role of caller
  SELECT role INTO v_admin_role FROM public.profiles WHERE id = auth.uid();
  IF v_admin_role IS NULL OR NOT (
      v_admin_role ILIKE '%admin%' 
      OR v_admin_role ILIKE '%yönetici%' 
      OR v_admin_role ILIKE '%fede%' 
      OR v_admin_role ILIKE '%assistant%' 
      OR v_admin_role ILIKE '%yardımcı%'
  ) THEN
    RAISE EXCEPTION 'Yetkisiz işlem: Sadece yöneticiler onay verebilir.';
  END IF;

  -- 2. Lock the duel row for update and check status
  SELECT status, creator_id, opponent_id, amount, creator_score, opponent_score 
  INTO v_status, v_creator_id, v_opponent_id, v_amount, v_creator_score, v_opponent_score
  FROM public.duels
  WHERE id = p_duel_id
  FOR UPDATE;

  -- Ensure the duel hasn't been processed already
  IF v_status != 'finished' THEN
    RAISE EXCEPTION 'Geçersiz düello durumu: %. Sadece onay bekleyen (finished) maçlar onaylanabilir.', v_status;
  END IF;

  -- 3. Determine winner (No draws allowed, penalty result should be entered)
  IF v_creator_score > v_opponent_score THEN
    v_winner_id := v_creator_id;
    v_loser_id := v_opponent_id;
  ELSIF v_opponent_score > v_creator_score THEN
    v_winner_id := v_opponent_id;
    v_loser_id := v_creator_id;
  ELSE
    RAISE EXCEPTION 'Beraberlik durumunda onay verilemez. Lütfen penaltı sonucuna göre skoru güncelleyin.';
  END IF;

  v_prize := v_amount * 2;

  -- 4. Update winner balance
  UPDATE public.profiles 
  SET virtual_balance = virtual_balance + v_prize 
  WHERE id = v_winner_id;

  -- 5. Update duel status and set logical winner_id
  UPDATE public.duels 
  SET status = 'approved', 
      winner_id = v_winner_id,
      updated_at = NOW() 
  WHERE id = p_duel_id;

  -- 6. Database Notifications
  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES 
    (v_winner_id, 'Düello Galibiyeti! 🏆', v_amount || ' COIN bedelli düelloyu kazandınız. ' || v_prize || ' COIN bakiyenize eklendi.', 'duel'),
    (v_loser_id, 'Düello Sonucu ⚽', v_amount || ' COIN bedelli düelloyu kaybettiniz. Bir sonraki maçta başarılar!', 'duel');

END;
$$;


-- 2. REFUND/CANCEL DUEL RPC
CREATE OR REPLACE FUNCTION public.refund_duel(p_duel_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_creator_id UUID;
  v_opponent_id UUID;
  v_amount NUMERIC;
  v_status TEXT;
  v_admin_role TEXT;
BEGIN
  -- 1. Check admin/assistant role of caller
  SELECT role INTO v_admin_role FROM public.profiles WHERE id = auth.uid();
  IF v_admin_role IS NULL OR NOT (
      v_admin_role ILIKE '%admin%' 
      OR v_admin_role ILIKE '%yönetici%' 
      OR v_admin_role ILIKE '%fede%' 
      OR v_admin_role ILIKE '%assistant%' 
      OR v_admin_role ILIKE '%yardımcı%'
  ) THEN
    RAISE EXCEPTION 'Yetkisiz işlem: Sadece yöneticiler iade yapabilir.';
  END IF;

  -- 2. Lock the duel row
  SELECT status, creator_id, opponent_id, amount
  INTO v_status, v_creator_id, v_opponent_id, v_amount
  FROM public.duels
  WHERE id = p_duel_id
  FOR UPDATE;

  -- Idempotency check: only matched or finished duels can be refunded
  IF v_status NOT IN ('matched', 'finished') THEN
    RAISE EXCEPTION 'İade edilemez durum: %. Sadece eşleşmiş veya tamamlanmış maçlar iade edilebilir.', v_status;
  END IF;

  -- 3. Refund creator
  UPDATE public.profiles SET virtual_balance = virtual_balance + v_amount WHERE id = v_creator_id;

  -- 4. Refund opponent if exists
  IF v_opponent_id IS NOT NULL THEN
    UPDATE public.profiles SET virtual_balance = virtual_balance + v_amount WHERE id = v_opponent_id;
  END IF;

  -- 5. Update status
  UPDATE public.duels SET status = 'cancelled', updated_at = NOW() WHERE id = p_duel_id;

  -- 6. Database Notifications
  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES 
    (v_creator_id, 'Düello İptali ↩️', 'Düello yetkili tarafından iptal edildi ve ' || v_amount || ' COIN iade edildi.', 'duel');
  
  IF v_opponent_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (v_opponent_id, 'Düello İptali ↩️', 'Düello yetkili tarafından iptal edildi ve ' || v_amount || ' COIN iade edildi.', 'duel');
  END IF;

END;
$$;
