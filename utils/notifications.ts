import { supabase } from '../lib/supabase';

export interface PushNotificationMessage {
  to: string | string[];
  sound?: 'default' | null;
  title: string;
  body: string;
  data?: any;
}

/**
 * Sends push notifications via Expo's Push API
 */
export async function sendPushNotification(message: PushNotificationMessage) {
  try {
    const tokens = Array.isArray(message.to) ? message.to : [message.to];
    const validTokens = tokens.filter(token => token && token.startsWith('ExponentPushToken'));

    if (validTokens.length === 0) {
      console.log('No valid push tokens found.');
      return;
    }

    const messages = validTokens.map(token => ({
      to: token,
      sound: message.sound || 'goal_notification.mp3',
      title: message.title,
      body: message.body,
      data: message.data,
      priority: 'high',
      channelId: 'default',
    }));

    const CHUNK_SIZE = 100;
    for (let i = 0; i < messages.length; i += CHUNK_SIZE) {
      const chunk = messages.slice(i, i + CHUNK_SIZE);
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(chunk),
      });
      
      const result = await response.json();
      if (!response.ok) {
        console.error(`[Expo Push] HTTP Error ${response.status}:`, result);
      } else if (result.errors) {
        console.error(`[Expo Push] API Error:`, result.errors);
      } else {
        console.log(`[Expo Push] Chunk ${i/CHUNK_SIZE + 1} sent successfully. Tickets:`, result.data?.length);
      }
    }
    console.log(`Sent ${messages.length} push notifications in total.`);
  } catch (error) {
    console.error("Error sending push notifications:", error);
  }
}

/**
 * Sends a notification to a specific user by their ID
 */
export async function sendPushToUser(userId: string, title: string, body: string, data?: any) {
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('id', userId)
      .single();

    if (error) {
      console.error(`Error fetching push token for user ${userId}:`, error);
      return;
    }

    if (profile?.push_token) {
      await sendPushNotification({
        to: profile.push_token,
        title,
        body,
        data
      });
    } else {
        console.log(`User ${userId} has no push token.`);
    }
  } catch (error) {
    console.error(`Unexpected error sending push to user ${userId}:`, error);
  }
}

/**
 * Sends a notification to ALL users who have a push token
 */
export async function sendBroadcastNotification(title: string, body: string, data?: any) {
  try {
    console.log(`[Notification] Fetching all push tokens for broadcast: ${title}`);
    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('push_token')
      .not('push_token', 'is', null);

    if (error) {
      console.error("Error fetching all push tokens:", error);
      return;
    }

    if (profiles && profiles.length > 0) {
      const tokens = profiles.map(p => p.push_token).filter(token => token && token.startsWith('ExponentPushToken'));
      console.log(`[Notification] Found ${tokens.length} valid tokens out of ${profiles.length} total profiles with tokens.`);
      
      if (tokens.length > 0) {
        await sendPushNotification({
          to: tokens,
          title,
          body,
          data
        });
      }
    } else {
      console.log('[Notification] No profiles with push tokens found.');
    }
  } catch (error) {
    console.error("Unexpected error in broadcast notification:", error);
  }
}

/**
 * Sends both Push and In-App notifications to ALL users
 */
export async function broadcastToAll(title: string, message: string, data?: any) {
    try {
        console.log(`[Broadcast] 🚀 Starting Global Broadcast: "${title}"`);
        
        // 1. Send Push Notifications (Non-blocking)
        try {
            console.log(`[Broadcast] 📱 Sending push notifications...`);
            await sendBroadcastNotification(title, message, data);
        } catch (pushErr) {
            console.error("[Broadcast] ❌ Push Notification Error:", pushErr);
        }

        // 2. Handle Global Announcement Record (Single insert)
        if (data?.type === 'system_announcement') {
            console.log(`[Broadcast] 📝 Creating global announcement record...`);
            
            // We'll be more flexible with columns to avoid schema mismatches
            const announcementData: any = {
                title: title,
                message: message,
                image_url: data.image_url,
                created_at: new Date().toISOString()
            };

            // Only add 'active' if it's explicitly needed/supported (we saw it in index.tsx)
            announcementData.active = true;

            const { error: annoErr } = await supabase
                .from('system_announcements')
                .insert([announcementData]);
            
            if (annoErr) {
                console.error("[Broadcast] ❌ System Announcements Insert Error:", {
                    message: annoErr.message,
                    details: annoErr.details,
                    hint: annoErr.hint,
                    code: annoErr.code
                });
            } else {
                console.log(`[Broadcast] ✅ Global announcement record created successfully.`);
            }
            return; 
        }

        // 3. For other types (like Tournament Invitation), fallback to individual records
        console.log(`[Broadcast] 👥 Fetching user IDs for individual notifications...`);
        const { data: profiles, error } = await supabase.from('profiles').select('id');
        
        if (error) {
            console.error("[Broadcast] ❌ Error fetching profiles for individual notifications:", error);
            throw error;
        }

        if (profiles && profiles.length > 0) {
            console.log(`[Broadcast] 📤 Sending individual notifications to ${profiles.length} users...`);
            const CHUNK_SIZE = 400;
            for (let i = 0; i < profiles.length; i += CHUNK_SIZE) {
                const chunk = profiles.slice(i, i + CHUNK_SIZE);
                const notifs = chunk.map(p => ({
                    user_id: p.id,
                    title: title,
                    message: message,
                    type: data?.type || 'system',
                    data: data || {},
                    is_read: false,
                    created_at: new Date().toISOString()
                }));
                
                const { error: insErr } = await supabase.from('notifications').insert(notifs);
                if (insErr) console.error(`[Broadcast] ❌ In-app insert error (Chunk ${i}):`, insErr);
                
                if (i + CHUNK_SIZE < profiles.length) {
                    await new Promise(resolve => setTimeout(resolve, 50));
                }
            }
            console.log(`[Broadcast] ✨ All individual messages processed.`);
        }
    } catch (error: any) {
        console.error("[Broadcast] 💥 FATAL ERROR in broadcastToAll:", error.message || error);
    }
}
