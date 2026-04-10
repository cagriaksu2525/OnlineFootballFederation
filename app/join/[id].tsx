import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function JoinLeagueScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState<'joining' | 'success' | 'error'>('joining');
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (id) {
            handleJoin();
        }
    }, [id]);

    const handleJoin = async () => {
        try {
            // 1. Check Auth
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                Alert.alert(
                    "Giriş Gerekli",
                    "Bir organizasyona katılmak için önce giriş yapmalısınız.",
                    [{ text: "Tamam", onPress: () => router.replace('/(tabs)/profile') }]
                );
                return;
            }

            // 3. Join League (Find by ID or Short Code)
            let leagueId = (id as string || '').trim();

            if (!leagueId) throw new Error("ID bulunamadı");

            // Hem Federation hem de Custom League için kodu kontrol et
            const upperCode = leagueId.toUpperCase();
            console.log('JOIN ATTEMPT WITH CODE:', upperCode);

            // A. Check Federation League first
            // Note: Federation settings table must have public read access for this to work
            // Use '*' to avoid errors if some columns are missing
            const { data: allFedSettings, error: fedErrorFetch } = await supabase
                .from('federation_settings')
                .select('*');

            if (fedErrorFetch) {
                console.error('Fed settings fetch error:', fedErrorFetch.message);
            }

            if (allFedSettings && allFedSettings.length > 0) {
                console.log(`Checking ${allFedSettings.length} federation setting rows...`);
                const foundMatch = allFedSettings.find(row => {
                    const c1 = (row.short_code || '').toString().trim().toUpperCase();
                    const c2 = (row.join_code || '').toString().trim().toUpperCase();
                    const c3 = (row.code || '').toString().trim().toUpperCase();
                    return (c1 === upperCode || c2 === upperCode || c3 === upperCode);
                });

                if (foundMatch) {
                    console.log('FEDERATION MATCH FOUND! Registering participant...');
                    const { error: fedError } = await supabase
                        .from('federation_participants')
                        .insert({ profile_id: user.id });

                    if (fedError) {
                        // Handle duplicate entry (already joined)
                        if (fedError.code === '23505') {
                            setStatus('success');
                            setTimeout(() => router.replace('/(tabs)/tournament'), 1000);
                            return;
                        }
                        throw new Error(`Kayıt hatası: ${fedError.message}`);
                    }

                    setStatus('success');
                    setTimeout(() => router.replace('/(tabs)/tournament'), 1500);
                    return;
                }
            } else {
                console.log('No federation settings found or accessible.');
            }

            // B. Check Custom Leagues
            const { data: foundLeague } = await supabase
                .from('custom_leagues')
                .select('id, observer_code, short_code, type, participant_limit')
                .or(`short_code.eq.${upperCode},observer_code.eq.${upperCode}`)
                .maybeSingle();
            
            // C. Check Tournaments if no league found
            let foundTournament = null;
            if (!foundLeague) {
                const { data: tourney } = await supabase
                    .from('tournaments')
                    .select('id, observer_code, short_code, type, participant_limit')
                    .or(`short_code.eq.${upperCode},observer_code.eq.${upperCode}`)
                    .maybeSingle();
                foundTournament = tourney;
            }

            if (!foundLeague && !foundTournament) {
                // Eğer kod 4 haneli değilse belki direkt ID'dir
                if (leagueId.length < 10) {
                    throw new Error("Geçersiz katılım kodu. Lütfen kodu kontrol edin.");
                }
            }

            // --- JOIN LOGIC FOR LEAGUE ---
            if (foundLeague) {
                const lid = foundLeague.id;
                const isObserver = foundLeague.observer_code === upperCode;

                // Check if already joined
                const { data: existing } = await supabase
                    .from('custom_league_participants')
                    .select('id')
                    .eq('league_id', lid)
                    .eq('profile_id', user.id)
                    .maybeSingle();

                if (existing) {
                    setStatus('success');
                    setTimeout(() => router.replace(`/leagues/${lid}`), 1000);
                    return;
                }

                if (isObserver) {
                    // Observer Join (Limit 2)
                    const { count } = await supabase
                        .from('custom_league_participants')
                        .select('*', { count: 'exact', head: true })
                        .eq('league_id', lid)
                        .eq('role', 'observer');

                    if (count !== null && count >= 2) throw new Error("Gözcü kontenjanı dolu.");

                    await supabase.from('custom_league_participants').insert({
                        league_id: lid,
                        profile_id: user.id,
                        role: 'observer'
                    });
                } else {
                    // Player Join
                    const { count } = await supabase
                        .from('custom_league_participants')
                        .select('*', { count: 'exact', head: true })
                        .eq('league_id', lid)
                        .neq('role', 'observer');

                    const limit = foundLeague.participant_limit || (foundLeague.type === 'champions' ? 32 : 8);
                    if (count !== null && count >= limit) throw new Error("Kontenjan dolu.");

                    await supabase.from('custom_league_participants').insert({
                        league_id: lid,
                        profile_id: user.id,
                        role: 'member'
                    });
                }

                setStatus('success');
                setTimeout(() => router.replace(`/leagues/${lid}`), 1000);
                return;
            }

            // --- JOIN LOGIC FOR TOURNAMENT ---
            if (foundTournament) {
                const tid = foundTournament.id;
                const isObserver = foundTournament.observer_code === upperCode;

                // Check if already joined
                const { data: existing } = await supabase
                    .from('tournament_participants')
                    .select('id')
                    .eq('tournament_id', tid)
                    .eq('profile_id', user.id)
                    .maybeSingle();

                if (existing) {
                    setStatus('success');
                    setTimeout(() => router.replace(`/tournament/${tid}`), 1000);
                    return;
                }

                if (isObserver) {
                    // Observer Join (Limit 2)
                    const { count } = await supabase
                        .from('tournament_participants')
                        .select('*', { count: 'exact', head: true })
                        .eq('tournament_id', tid)
                        .eq('role', 'observer');

                    if (count !== null && count >= 2) throw new Error("Gözcü kontenjanı dolu.");

                    await supabase.from('tournament_participants').insert({
                        tournament_id: tid,
                        profile_id: user.id,
                        role: 'observer'
                    });
                } else {
                    // Player Join
                    const { count } = await supabase
                        .from('tournament_participants')
                        .select('*', { count: 'exact', head: true })
                        .eq('tournament_id', tid)
                        .neq('role', 'observer');

                    const limit = foundTournament.participant_limit || 32;
                    if (count !== null && count >= limit) throw new Error("Kontenjan dolu.");

                    await supabase.from('tournament_participants').insert({
                        tournament_id: tid,
                        profile_id: user.id,
                        role: 'player'
                    });
                }

                setStatus('success');
                setTimeout(() => router.replace(`/tournament/${tid}`), 1000);
                return;
            }

        } catch (error: any) {
            console.error('JOIN ERROR:', error);
            setStatus('error');
            setErrorMsg(error.message || "Bilinmeyen bir hata oluştu.");
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <View style={styles.container}>
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={styles.text}>Organizasyona katılım sağlanıyor...</Text>
            </View>
        );
    }

    if (status === 'success') {
        return (
            <View style={styles.container}>
                <Ionicons name="checkmark-circle" size={80} color={Colors.success} />
                <Text style={styles.title}>Başarılı!</Text>
                <Text style={styles.text}>Organizasyona başarıyla katıldınız.</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <Ionicons name="alert-circle" size={80} color={Colors.error} />
            <Text style={styles.title}>Hata Oluştu</Text>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <TouchableOpacity 
                style={styles.button}
                onPress={() => router.back()}
            >
                <Text style={styles.buttonText}>Geri Dön</Text>
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#FFFFFF',
        marginTop: 20,
        marginBottom: 10,
    },
    text: {
        fontSize: 16,
        color: 'rgba(255,255,255,0.7)',
        textAlign: 'center',
        marginTop: 10,
    },
    errorText: {
        fontSize: 16,
        color: Colors.error,
        textAlign: 'center',
        marginTop: 10,
        marginBottom: 20,
    },
    button: {
        backgroundColor: 'rgba(255,255,255,0.1)',
        paddingHorizontal: 30,
        paddingVertical: 12,
        borderRadius: 8,
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: 'bold',
    },
});
