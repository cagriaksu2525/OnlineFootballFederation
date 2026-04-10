import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState<number | null>(null);

  useEffect(() => {
    fetchUnreadCount();
    const unsubscribe = setupRealtimeListener();
    return () => {
      unsubscribe.then(fn => fn && fn());
    };
  }, []);

  const fetchUnreadCount = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { count, error } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false);

    if (!error) {
      setUnreadCount(count && count > 0 ? count : null);
    }
  };

  const setupRealtimeListener = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return () => { };

    const channel = supabase
      .channel('public:notifications_badge')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
        },
        (payload: any) => {
          // Refresh count whenever ANY change happens to notifications for safety
          // Since user_id is in payload.new for INSERT/UPDATE and payload.old for DELETE (if replica identity is full)
          // We just refresh to be sure.
          fetchUnreadCount();
        }
      )
      .subscribe();

    import('expo-navigation-bar').then(NB => {
      NB.setBackgroundColorAsync('#000000').catch(() => { });
      NB.setButtonStyleAsync('light').catch(() => { });
    });
    return () => {
      supabase.removeChannel(channel);
    };
  };

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#000000',
          borderTopColor: '#000000',
          borderTopWidth: 0,
          elevation: 0, // for Android
          shadowOpacity: 0, // for iOS
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom > 0 ? insets.bottom : 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: '#8b949e',
        tabBarHideOnKeyboard: true, // Good UX improvement
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Federasyon',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="trophy-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="tournament"
        options={{
          title: 'Turnuvalar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="grid-outline" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="organization"
        options={{
          title: 'Lig Kur',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="add-circle-outline" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="duel"
        options={{
          title: 'DUELLO',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="flash-outline" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="clans"
        options={{
          title: 'Klanlar',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="shield-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
          tabBarBadge: unreadCount || undefined,
          tabBarBadgeStyle: {
            backgroundColor: '#FF3B3B',
            color: 'white',
            fontSize: 10,
            fontWeight: 'bold',
          }
        }}
        listeners={{
          tabPress: () => {
            fetchUnreadCount();
          },
        }}
      />
    </Tabs>
  );
}
