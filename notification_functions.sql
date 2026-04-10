-- Function to send a notification to ALL users
CREATE OR REPLACE FUNCTION send_broadcast_notification(p_title TEXT, p_message TEXT, p_type TEXT DEFAULT 'system')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, message, type, created_at)
  SELECT id, p_title, p_message, p_type, now()
  FROM public.profiles;
END;
$$;

-- Function specifically for Fast Cup Warning
CREATE OR REPLACE FUNCTION notify_fast_cup_starting()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  PERFORM send_broadcast_notification(
    'Turnuva Başlıyor! ⏳',
    'Günlük Fast Cup 30 saniye içinde başlıyor! Hazır olun.',
    'tournament_alert'
  );
END;
$$;
