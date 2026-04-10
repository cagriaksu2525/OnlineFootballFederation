import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { useFonts } from 'expo-font';
import * as Linking from 'expo-linking';
import * as NavigationBar from 'expo-navigation-bar';
import * as Notifications from 'expo-notifications';
import { Stack, useGlobalSearchParams, usePathname, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking as RNLinking, Modal, Platform, Pressable, Text, View, AppState } from 'react-native';
import { Audio } from 'expo-av';
import { ErrorBoundary } from '../components/ErrorBoundary';
import "../global.css";

// Set system background to black as early as possible
if (Platform.OS !== 'web') {
  SystemUI.setBackgroundColorAsync('#000000').catch(() => { });
}
import { supabase } from '../lib/supabase';

// High-reliability notification config for SDK 52
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Global configurations moved inside RootLayout for stability


async function registerForPushNotificationsAsync(userId: string) {
  if (!Device.isDevice) {
    return;
  }
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') return;

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    console.log("Token:", token);

    if (Platform.OS === 'android') {
      Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
        sound: 'goal_notification.mp3',
      });
    }

    // Save token to profile
    if (userId) {
      const { error } = await supabase
        .from('profiles')
        .update({ push_token: token })
        .eq('id', userId);

      if (error) console.error("Error saving push token:", error);
    }

    return token;
  } catch (e) {
    console.warn("Notification Error:", e);
  }
}

// Prevent auto hide
SplashScreen.preventAutoHideAsync().catch(() => { });

export default function RootLayout() {
  console.log('🚀 [Boot] RootLayout Mounting...');
  const [isReady, setIsReady] = useState(false);
  const [updateRequired, setUpdateRequired] = useState(false);
  const [loaded, fontError] = useFonts({ ...Ionicons.font });
  
  const segments = useSegments();
  const fastSoundRef = useRef<Audio.Sound | null>(null);
  const championSoundRef = useRef<Audio.Sound | null>(null);
  const cupSoundRef = useRef<Audio.Sound | null>(null);

  // 1. Splash Screen ve Font Kontrolü
  useEffect(() => {
    const prepare = async () => {
      try {
        if (loaded || fontError) {
          console.log('✅ [Boot] Fonts ready, hiding splash...');
          await SplashScreen.hideAsync().catch(() => {});
          setIsReady(true);
        }
      } catch (e) {
        console.warn('Splash hide error:', e);
        setIsReady(true);
      }
    };
    prepare();

    // Emniyet Zamanlayıcısı: 1.5 saniye sonra her durumda aç
    const timer = setTimeout(() => {
      console.log('⏲️ [Boot] Safety timer - forcing app show');
      SplashScreen.hideAsync().catch(() => {});
      setIsReady(true);
    }, 1500);

    return () => clearTimeout(timer);
  }, [loaded, fontError]);

  // 2. Diğer Başlangıç Ayarları (Açılıştan Sonra)
  useEffect(() => {
    if (!isReady) return;

    const initExtras = async () => {
      // Android Kanalı
      if (Platform.OS === 'android') {
        try {
          await Notifications.setNotificationChannelAsync('default', {
            name: 'Varsayılan',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#e94560',
            sound: 'goal_notification.mp3',
          });
        } catch (e) {}
      }

      // Versiyon Kontrolü
      try {
        const { data } = await supabase.from('app_config').select('value').eq('key', 'min_version').single();
        if (data) {
          const currentV = Constants.expoConfig?.version ?? '0.0.0';
          const toNum = (v: string) => v.split('.').map(Number).reduce((a, b) => a * 1000 + b, 0);
          if (toNum(currentV) < toNum(data.value)) setUpdateRequired(true);
        }
      } catch (e) {}
    };

    initExtras();
  }, [isReady]);

  useEffect(() => {
    // Silent background check
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) registerForPushNotificationsAsync(user.id);
    }).catch(() => { });
  }, []);


  // Müzik Parametresi ve Rota Tespiti
  const { music } = useGlobalSearchParams();
  const isTournamentDetail = segments && segments.includes('tournament') && (segments.includes('[id]') || segments.length >= 2);
  const isLeagueDetail = segments && segments.includes('leagues') && (segments.includes('[id]') || segments.length >= 2);

  useEffect(() => {
    async function manageFastAudio() {
        return; // GEÇİCİ OLARAK DURDURULDU (DEBUG)
      // 1. Şampiyonluk Müziği Kontrolü
      if (isTournamentDetail && music === 'winner') {
        if (fastSoundRef.current) {
          try {
            console.log('Fading out Fast War music for winner...');
            let vol = 0.6;
            const fOut = setInterval(async () => {
              vol -= 0.05;
              if (vol <= 0) {
                clearInterval(fOut);
                await fastSoundRef.current?.stopAsync();
                await fastSoundRef.current?.unloadAsync();
                fastSoundRef.current = null;
              } else {
                await fastSoundRef.current?.setVolumeAsync(Math.max(0, vol));
              }
            }, 100);
          } catch (e) { console.warn(e); }
        }

        if (!championSoundRef.current) {
          try {
            console.log('Starting Champion music...');
            const { sound } = await Audio.Sound.createAsync(
              require('../assets/audio/champion_fast.mp3'),
              { shouldPlay: true, isLooping: true, volume: 0.7 }
            );
            championSoundRef.current = sound;
          } catch (error) {
            console.error('Error starting champion music:', error);
          }
        }
        return;
      } else if (championSoundRef.current) {
        try {
          await championSoundRef.current.stopAsync();
          await championSoundRef.current.unloadAsync();
          championSoundRef.current = null;
        } catch (e) { console.warn(e); }
      }

      // 2. Kupa Müziği Kontrolü (Organizasyon Merkezi)
      if (isLeagueDetail && music === 'cup') {
        if (!cupSoundRef.current) {
          try {
            console.log('[Audio] Attempting to start Cup music...');
            const { sound } = await Audio.Sound.createAsync(
              require('../assets/audio/cup_war.mp3'),
              { shouldPlay: true, isLooping: true, volume: 0.6 }
            );
            cupSoundRef.current = sound;
            console.log('[Audio] Cup music started successfully');
          } catch (error: any) {
            console.error('[Audio] CRITICAL: Error starting cup music:', error);
            // Hata mesajını daha detaylı görmek için alert ekleyelim (geçici debug)
            // Alert.alert("Müzik Hatası", "Cup müziği başlatılamadı. Dosya bulunamıyor olabilir veya sunucuyu (Metro) npx expo start -c ile başlatmanız gerekebilir.");
          }
        }
      } else if (cupSoundRef.current) {
        try {
          console.log('Fading out Cup music (2s)...');
          let currentVol = 0.6;
          const fadeOutCup = setInterval(async () => {
            currentVol -= 0.03;
            if (currentVol <= 0) {
              clearInterval(fadeOutCup);
              if (cupSoundRef.current) {
                await cupSoundRef.current.stopAsync();
                await cupSoundRef.current.unloadAsync();
                cupSoundRef.current = null;
              }
            } else if (cupSoundRef.current) {
              await cupSoundRef.current.setVolumeAsync(Math.max(0, currentVol));
            }
          }, 100);
        } catch (e) { console.warn(e); }
      }

      // 3. Normal Savaş Müziği Kontrolü
      if (isTournamentDetail && music === 'fast') {
        if (!fastSoundRef.current) {
          try {
            console.log('Starting Fast War music...');
            const { sound } = await Audio.Sound.createAsync(
              require('../assets/audio/fast_war.mp3'),
              { shouldPlay: true, isLooping: true, volume: 0.6 }
            );
            fastSoundRef.current = sound;
          } catch (error) {
            console.error('Error starting fast music:', error);
          }
        }
      } else {
        if (fastSoundRef.current) {
          try {
            console.log('Stopping Fast War music...');
            await fastSoundRef.current.stopAsync();
            await fastSoundRef.current.unloadAsync();
            fastSoundRef.current = null;
          } catch (e) {
            console.warn("Fast music stop error:", e);
          }
        }
      }
    }

    manageFastAudio();
  }, [isTournamentDetail, isLeagueDetail, music]);

  // Handle actual unmount cleanup
  useEffect(() => {
    return () => {
      if (fastSoundRef.current) {
        fastSoundRef.current.unloadAsync().catch(() => { });
        fastSoundRef.current = null;
      }
      if (championSoundRef.current) {
        championSoundRef.current.unloadAsync().catch(() => { });
        championSoundRef.current = null;
      }
      if (cupSoundRef.current) {
        cupSoundRef.current.unloadAsync().catch(() => { });
        cupSoundRef.current = null;
      }
    };
  }, []);


  if (!isReady) return null;

  const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.efootballfederation.mobile';

  return (
    <ErrorBoundary>
      <View style={{ flex: 1, backgroundColor: '#000000' }}>
        <StatusBar style="light" backgroundColor="#000000" translucent={true} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#000000' } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="auth/login" options={{ title: 'Giriş' }} />
          <Stack.Screen name="auth/register" />
        </Stack>

        {/* Zorunlu Güncelleme Modalı */}
        <Modal
          visible={updateRequired}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => {}} // Android geri tuşuyla kapatılmasını engelle
        >
          <View style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.85)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
          }}>
            <View style={{
              backgroundColor: '#1a1a2e',
              borderRadius: 20,
              padding: 28,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: '#e94560',
              width: '100%',
              maxWidth: 340,
            }}>
              <Text style={{ fontSize: 40, marginBottom: 12 }}>🔄</Text>
              <Text style={{
                color: '#ffffff',
                fontSize: 20,
                fontWeight: 'bold',
                textAlign: 'center',
                marginBottom: 10,
              }}>
                Güncelleme Gerekli
              </Text>
              <Text style={{
                color: '#aaaaaa',
                fontSize: 14,
                textAlign: 'center',
                marginBottom: 24,
                lineHeight: 20,
              }}>
                Uygulamanın yeni bir sürümü mevcut. Devam edebilmek için lütfen güncelleyin.
              </Text>
              <Pressable
                onPress={() => RNLinking.openURL(PLAY_STORE_URL)}
                style={({ pressed }) => ({
                  backgroundColor: pressed ? '#c73652' : '#e94560',
                  paddingVertical: 14,
                  paddingHorizontal: 32,
                  borderRadius: 12,
                  width: '100%',
                  alignItems: 'center',
                })}
              >
                <Text style={{ color: '#fff', fontWeight: 'bold', fontSize: 16 }}>
                  Google Play'den Güncelle
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </View>
    </ErrorBoundary>
  );
}
