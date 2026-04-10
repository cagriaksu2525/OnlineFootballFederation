import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ImageBackground, Text, TouchableOpacity, View } from 'react-native';
import { supabase } from '../lib/supabase';

const PRIMARY_COLOR = '#00F2FF';

export default function Index() {
    const router = useRouter();
    const [session, setSession] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState('BAĞLANTI HAZIRLANIYOR...');
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        let isMounted = true;

        async function checkAuth() {
            try {
                setStatus('OTURUM KONTROLÜ...');
                const { data: { session }, error } = await supabase.auth.getSession();

                if (!isMounted) return;

                if (error) {
                    console.error('Session error:', error);
                    setStatus('GİRİŞ GEREKLİ');
                    return;
                }

                setSession(session);
                setStatus(session ? 'GİRİŞ YAPILDI' : 'GİRİŞ GEREKLİ');

            } catch (e: any) {
                console.error('Boot error:', e);
                setStatus('BOOT TAMAMLANDI');
            }
        }

        checkAuth();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            if (isMounted) setSession(session);
        });

        return () => {
            isMounted = false;
            subscription?.unsubscribe();
        };
    }, []);

    useEffect(() => {
        if (loading) {
            const intervalTime = 50; // 100 steps * 50ms = 5000ms (5 seconds)
            const timer = setInterval(() => {
                setProgress(prev => {
                    if (prev >= 100) {
                        clearInterval(timer);
                        // 100% olunca yarım saniye bekle ("yükleniyor" hissi için)
                        setTimeout(() => setLoading(false), 500);
                        return 100;
                    }
                    return prev + 1;
                });
            }, intervalTime);

            return () => clearInterval(timer);
        }
    }, [loading]);

    if (loading) {
        return (
            <View style={{ flex: 1, backgroundColor: '#000000' }}>
                <View style={{ flex: 1, backgroundColor: '#000000' }}>
                    <ImageBackground
                        source={require('../assets/images/professional_splash_hd.png')}
                        style={{ 
                            flex: 1, 
                            justifyContent: 'center', 
                            alignItems: 'center', 
                            backgroundColor: '#000000' 
                        }}
                        resizeMode="contain"
                    >
                        {/* 
                            PROFESSIONAL VIGNETTE LAYERS 
                            Bu katmanlar görseli arka planla eriterek sınırları yok eder. 
                        */}
                        
                        {/* TOP VIGNETTE: Üstteki keskin geçişi yumuşatır */}
                        <LinearGradient
                            colors={['#000000', 'rgba(0,0,0,0.8)', 'transparent']}
                            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '40%', zIndex: 1 }}
                        />

                        {/* BOTTOM VIGNETTE: Alttaki geçişi kapatır ve yükleme çubuğu için karanlık alan sağlar */}
                        <LinearGradient
                            colors={['transparent', 'rgba(0,0,0,0.7)', '#000000']}
                            style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '45%', zIndex: 1 }}
                        />

                        {/* LEFT & RIGHT VIGNETTES: Yan taraf keskinliğini giderir */}
                        <LinearGradient
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            colors={['#000000', 'transparent', '#000000']}
                            style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 1 }}
                        />

                        <View style={{ position: 'absolute', bottom: 120, alignItems: 'center', width: '85%', zIndex: 2 }}>
                            {/* Premium Loading Bar - Matching the new design system */}
                            <View style={{
                                width: '100%',
                                height: 3,
                                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                                borderRadius: 10,
                                overflow: 'hidden',
                                marginBottom: 20,
                                borderWidth: 0.5,
                                borderColor: 'rgba(255, 255, 255, 0.05)',
                            }}>
                                <LinearGradient
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    colors={[PRIMARY_COLOR, '#009DE0']}
                                    style={{
                                        width: `${progress}%`,
                                        height: '100%',
                                        shadowColor: PRIMARY_COLOR,
                                        shadowOffset: { width: 0, height: 0 },
                                        shadowOpacity: 1,
                                        shadowRadius: 10,
                                    }}
                                />
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                                <Text style={{
                                    color: '#FFFFFF',
                                    fontSize: 22,
                                    fontWeight: '900',
                                    letterSpacing: 2,
                                    textShadowColor: 'rgba(0,242,255, 0.5)',
                                    textShadowOffset: { width: 0, height: 0 },
                                    textShadowRadius: 15
                                }}>
                                    {progress}
                                </Text>
                                <Text style={{ color: PRIMARY_COLOR, fontSize: 14, fontWeight: '700', marginLeft: 4 }}>%</Text>
                            </View>

                            <Text style={{
                                color: 'rgba(255,255,255,0.5)',
                                marginTop: 10,
                                fontSize: 10,
                                fontWeight: '800',
                                letterSpacing: 5,
                                textTransform: 'uppercase',
                                textShadowColor: 'rgba(0,0,0,0.5)',
                                textShadowOffset: { width: 0, height: 2 },
                                textShadowRadius: 4
                            }}>
                                {status === 'BAĞLANTI HAZIRLANIYOR...' ? 'SİSTEM BAŞLATILIYOR' : status}
                            </Text>
                        </View>

                        <TouchableOpacity
                            onPress={() => setLoading(false)}
                            style={{ position: 'absolute', bottom: 40, padding: 10, opacity: 0.1, zIndex: 2 }}
                        >
                            <Text style={{ color: '#FFFFFF', fontSize: 8, fontWeight: '700' }}>VER. 1.0.0 PRESTIGE</Text>
                        </TouchableOpacity>
                    </ImageBackground>
                </View>
            </View>
        );
    }

    if (!session) {
        return <Redirect href="/auth/login" />;
    }

    return <Redirect href="/(tabs)" />;
}
