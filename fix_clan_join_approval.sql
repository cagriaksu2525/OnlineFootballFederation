-- 1. Remove the restrictive unique constraint
-- This constraint causes conflicts when a player joins, leaves, and joins again
ALTER TABLE public.clan_join_requests 
DROP CONSTRAINT IF EXISTS clan_join_requests_clan_id_player_id_status_key;

-- 2. Add a partial unique index to only prevent multiple PENDING requests
-- This allows one player to have history (approved/declined) but only one active request
CREATE UNIQUE INDEX IF NOT EXISTS clan_join_requests_pending_idx 
ON public.clan_join_requests (clan_id, player_id) 
WHERE (status = 'pending');

-- 3. Robustified Approval RPC
-- This handles cleaning up old requests and ensures proper access control
CREATE OR REPLACE FUNCTION handle_clan_join_request(request_id uuid, action text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  target_clan_id uuid;
  target_player_id uuid;
BEGIN
  -- 1. Get request info
  SELECT clan_id, player_id INTO target_clan_id, target_player_id 
  FROM public.clan_join_requests 
  WHERE id = request_id AND status = 'pending';

  IF target_clan_id IS NULL THEN
    RAISE EXCEPTION 'İstek bulunamadı veya zaten işlendi.';
  END IF;

  -- 2. Captain/Assistant/Admin check
  IF NOT EXISTS (
    SELECT 1 FROM public.clans WHERE id = target_clan_id AND (captain_id = auth.uid())
  ) AND NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin')
  ) AND NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND clan_id = target_clan_id AND role = 'assistant'
  ) THEN
    RAISE EXCEPTION 'Bu işlemi yapmak için yetkin yok.';
  END IF;

  IF action = 'approve' THEN
    -- Check clan capacity (30)
    IF (SELECT count(*) FROM public.profiles WHERE clan_id = target_clan_id) >= 30 THEN
      RAISE EXCEPTION 'Klan kontenjanı dolu (Max 30).';
    END IF;

    -- Update player profile
    UPDATE public.profiles SET clan_id = target_clan_id WHERE id = target_player_id;

    -- Update request status
    -- To avoid unique index conflicts with OLD 'approved' statuses (if any exist before migration)
    -- and to keep things clean, we can either delete or just update.
    -- Since we dropped the combined unique constraint, this update will now succeed.
    UPDATE public.clan_join_requests SET status = 'approved' WHERE id = request_id;

    -- Optional: Clear other pending requests for this player once they join a clan
    -- UPDATE public.clan_join_requests SET status = 'declined' 
    -- WHERE player_id = target_player_id AND status = 'pending' AND id != request_id;

  ELSIF action = 'decline' THEN
    UPDATE public.clan_join_requests SET status = 'declined' WHERE id = request_id;
  ELSE
    RAISE EXCEPTION 'Geçersiz işlem.';
  END IF;
END;
$$;
