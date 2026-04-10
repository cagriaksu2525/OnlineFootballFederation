import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { ClanWarsList } from '../../components/ClanWarsList';
import { supabase } from '../../lib/supabase';

export default function ClanMatchmakingTab() {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [userProfile, setUserProfile] = useState<any>(null);
    const [clans, setClans] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState<'clans' | 'wars'>('clans');

    const [pendingWars, setPendingWars] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');

    useFocusEffect(
        useCallback(() => {
            fetchInitialData();
        }, [])
    );

    const fetchInitialData = async () => {
        setLoading(true);

        // Safety timeout to prevent infinite spinner
        const safetyTimer = setTimeout(() => {
            setLoading(false);
        }, 12000);

        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) {
                setLoading(false);
                clearTimeout(safetyTimer);
                return;
            }

            const userId = session.user.id;

            // Run these in parallel for speed
            const [profileRes, clansRes] = await Promise.allSettled([
                supabase.from('profiles').select('*').eq('id', userId).single(),
                supabase.from('clans').select('*').order('total_points', { ascending: false })
            ]);

            let fullProfile: any = null;
            if (profileRes.status === 'fulfilled' && profileRes.value.data) {
                const profile = profileRes.value.data;
                fullProfile = { ...profile };

                if (profile.clan_id) {
                    const { data: clanData } = await supabase
                        .from('clans')
                        .select('*')
                        .eq('id', profile.clan_id)
                        .single();

                    fullProfile.clans = clanData;

                    if (clanData && (clanData.captain_id === userId || profile.role === 'admin')) {
                        const { data: challenges } = await supabase
                            .from('clan_wars')
                            .select(`
                                id, 
                                status,
                                created_at, 
                                away_clan:clans!away_clan_id(name, logo_url)
                            `)
                            .eq('home_clan_id', clanData.id)
                            .eq('status', 'pending');

                        setPendingWars(challenges || []);
                    }
                }
            }

            setUserProfile(fullProfile);

            if (clansRes.status === 'fulfilled' && clansRes.value.data) {
                setClans(clansRes.value.data);
            }
        } catch (error) {
            console.error('Data fetch error in clans.tsx:', error);
        } finally {
            clearTimeout(safetyTimer);
            setLoading(false);
        }
    };

    const filteredClans = clans.filter(clan =>
        clan.name?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleAcceptChallenge = async (warId: string) => {
        try {
            const { error } = await supabase.rpc('generate_clan_matchups', { war_id: warId });
            if (error) throw error;
            Alert.alert("Savaş Başladı!", "Klan savaşı kabul edildi ve eşleşmeler oluşturuldu! ⚔️");
            fetchInitialData();
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        }
    };

    const handleRejectChallenge = async (warId: string) => {
        try {
            const { error } = await supabase.from('clan_wars').update({ status: 'declined' }).eq('id', warId);
            if (error) throw error;
            Alert.alert("Reddedildi", "Meydan okuma reddedildi.");
            fetchInitialData();
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        }
    };


    // ... handleJoinClan ...

    const handleJoinClan = async (clanId: string) => {
        // ... (existing logic)
        if (!userProfile) {
            Alert.alert("Hata", "Lütfen önce giriş yapın.");
            return;
        }

        if (userProfile.clan_id) {
            Alert.alert("Hata", "Zaten bir klana üyesisin. Önce mevcut klandan çıkmalısın.");
            return;
        }

        try {
            // Check if user already has a pending request for this clan
            const { data: existingRequest } = await supabase
                .from('clan_join_requests')
                .select('*')
                .eq('clan_id', clanId)
                .eq('player_id', userProfile.id)
                .eq('status', 'pending')
                .single();

            if (existingRequest) {
                Alert.alert("Bilgi", "Zaten bu klan için bekleyen bir katılım isteğin var.");
                return;
            }

            // Check if clan is full
            const { count, error: countError } = await supabase
                .from('profiles')
                .select('*', { count: 'exact', head: true })
                .eq('clan_id', clanId);

            if (countError) throw countError;
            if (count && count >= 30) {
                Alert.alert("Hata", "Bu klanın kadrosu dolu (Max 30).");
                return;
            }

            const { error } = await supabase
                .from('clan_join_requests')
                .insert({
                    clan_id: clanId,
                    player_id: userProfile.id,
                    status: 'pending'
                });

            if (error) throw error;
            Alert.alert("Başarılı", "Katılım isteğiniz klan kaptanına iletildi! Onay bekleniyor.");
            fetchInitialData();
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        }
    };

    if (loading) return <View style={styles.loading}><ActivityIndicator color="#EAB308" size="large" /></View>;

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <View style={{ width: 40 }} />
                <Text style={styles.headerTitle}>KLAN MERKEZİ</Text>
                <TouchableOpacity onPress={() => router.push('/clans' as any)} style={styles.headerTrophy}>
                    <Ionicons name="trophy-outline" size={22} color="#EAB308" />
                </TouchableOpacity>
            </View>

            {/* SEGMENTED CONTROL */}
            <View style={styles.segmentedControl}>
                <TouchableOpacity
                    style={[styles.segment, activeTab === 'clans' && styles.segmentActive]}
                    onPress={() => setActiveTab('clans')}
                >
                    <Text style={[styles.segmentText, activeTab === 'clans' && styles.segmentTextActive]}>KLANLAR</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.segment, activeTab === 'wars' && styles.segmentActive]}
                    onPress={() => setActiveTab('wars')}
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[styles.segmentText, activeTab === 'wars' && styles.segmentTextActive]}>KLAN SAVAŞI</Text>
                        {pendingWars.length > 0 && (
                            <View style={styles.badge}>
                                <Text style={styles.badgeText}>{pendingWars.length}</Text>
                            </View>
                        )}
                    </View>
                </TouchableOpacity>
            </View>

            {activeTab === 'wars' ? (
                <View style={{ flex: 1 }}>
                    {/* PENDING CHALLENGES SECTION - MOVED HERE */}
                    {pendingWars.length > 0 && (
                        <View style={styles.pendingSection}>
                            <Text style={styles.pendingTitle}>GELEN DAVETLER ({pendingWars.length})</Text>
                            {pendingWars.map(war => (
                                <View key={war.id} style={styles.pendingCard}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                        <Image source={{ uri: war.away_clan?.logo_url }} style={styles.pendingLogo} />
                                        <View>
                                            <Text style={styles.pendingName}>{war.away_clan?.name}</Text>
                                            <Text style={styles.pendingLabel}>Meydan Okuyor!</Text>
                                        </View>
                                    </View>
                                    <View style={{ flexDirection: 'row', gap: 10 }}>
                                        <TouchableOpacity style={styles.acceptBtn} onPress={() => handleAcceptChallenge(war.id)}>
                                            <Text style={styles.btnText}>KABUL</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.rejectBtn} onPress={() => handleRejectChallenge(war.id)}>
                                            <Text style={styles.btnText}>RED</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ))}
                        </View>
                    )}

                    {/* Active Wars List */}
                    <ClanWarsList refreshing={loading} />
                </View>
            ) : (
                <>
                    <View style={styles.userClanSection}>
                        {userProfile?.clan_id ? (
                            <TouchableOpacity
                                style={styles.myClanCard}
                                onPress={() => router.push(`/clans/${userProfile.clan_id}` as any)}
                            >
                                <Image source={{ uri: userProfile.clans.logo_url || 'https://via.placeholder.com/100' }} style={styles.myClanLogo} />
                                <View style={styles.myClanInfo}>
                                    <Text style={styles.myClanLabel}>Klanın</Text>
                                    <Text style={styles.myClanName}>{userProfile.clans.name}</Text>
                                </View>
                                <Ionicons name="chevron-forward" size={24} color="#EAB308" style={{ opacity: 0.5 }} />
                            </TouchableOpacity>
                        ) : (
                            <View style={styles.noClanCard}>
                                <Ionicons name="shield-outline" size={24} color="#64748B" />
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.noClanText}>Henüz bir klanda değilsin.</Text>
                                    <Text style={styles.noClanSubtext}>Aşağıdaki klanlardan birine katılabilirsin.</Text>
                                </View>
                            </View>
                        )}
                    </View>

                    {/* Create Klan Button - Visible only if not in a klan */}
                    {!userProfile?.clan_id && (
                        <View style={styles.createClanSection}>
                            <TouchableOpacity
                                style={styles.createClanBtn}
                                onPress={() => router.push('/clans/create' as any)}
                            >
                                <LinearGradient
                                    colors={['#EAB308', '#B8860B', '#000000']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={styles.premiumThinGradient}
                                >
                                    <Ionicons name="shield-checkmark" size={20} color="#FFF" />
                                    <Text style={styles.createClanText}>YENİ KLAN KUR</Text>
                                    <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.6)" />
                                </LinearGradient>
                            </TouchableOpacity>
                            <Text style={styles.createClanHint}>Klan kurarak 30 kişiye kadar takım oluşturabilir ve turnuvalara katılabilirsiniz.</Text>
                        </View>
                    )}

                    <Text style={styles.sectionTitle}>TÜM KLANLAR</Text>

                    <View style={styles.searchSection}>
                        <View style={styles.searchBar}>
                            <Ionicons name="search" size={20} color="#64748B" />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Klan ara..."
                                placeholderTextColor="#64748B"
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                autoCapitalize="none"
                            />
                            {searchQuery.length > 0 && (
                                <TouchableOpacity onPress={() => setSearchQuery('')}>
                                    <Ionicons name="close-circle" size={20} color="#64748B" />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    <FlatList
                        data={filteredClans}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                            <View style={styles.clanItem}>
                                <Image source={{ uri: item.logo_url || 'https://via.placeholder.com/100' }} style={styles.clanLogoSmall} />
                                <View style={styles.clanDetails}>
                                    <Text style={styles.clanNameText}>{item.name}</Text>
                                    <Text style={styles.clanPointsText}>{item.total_points} Puan</Text>
                                </View>
                                {userProfile?.clan_id === item.id ? (
                                    <View style={styles.joinedBadge}>
                                        <Text style={styles.joinedText}>ÜYESİN</Text>
                                    </View>
                                ) : (
                                    <TouchableOpacity style={styles.joinButton} onPress={() => handleJoinClan(item.id)}>
                                        <Text style={styles.joinButtonText}>KATIL</Text>
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity
                                    style={{ marginLeft: 10, padding: 5 }}
                                    onPress={() => router.push(`/clans/${item.id}` as any)}
                                >
                                    <Ionicons name="chevron-forward" size={20} color="#64748B" />
                                </TouchableOpacity>
                            </View>
                        )}
                        contentContainerStyle={styles.listContainer}
                    />
                </>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#020617' },
    loading: { flex: 1, backgroundColor: '#020617', justifyContent: 'center', alignItems: 'center' },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20 },
    headerTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '900', letterSpacing: 2 },
    headerTrophy: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(234, 179, 8, 0.1)', justifyContent: 'center', alignItems: 'center' },
    userClanSection: { paddingHorizontal: 20, paddingTop: 10, marginBottom: 10 },
    myClanCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(234, 179, 8, 0.1)', borderRadius: 24, padding: 20, borderWidth: 1, borderColor: 'rgba(234, 179, 8, 0.3)' },
    myClanLogo: { width: 60, height: 60, borderRadius: 15 },
    myClanInfo: { flex: 1, marginLeft: 15 },
    myClanLabel: { color: '#EAB308', fontSize: 10, fontWeight: 'bold' },
    myClanName: { color: '#F8FAFC', fontSize: 18, fontWeight: '900' },
    noClanCard: { flexDirection: 'row', alignItems: 'center', padding: 15, backgroundColor: 'rgba(30, 41, 59, 0.4)', borderRadius: 16, width: '90%', alignSelf: 'center', gap: 15 },
    noClanText: { color: '#F8FAFC', fontSize: 14, fontWeight: 'bold' },
    noClanSubtext: { color: '#64748B', fontSize: 11, marginTop: 2 },
    sectionTitle: { color: '#F8FAFC', fontSize: 14, fontWeight: '900', letterSpacing: 2, marginHorizontal: 25, marginTop: 10, marginBottom: 10 },
    searchSection: {
        paddingHorizontal: 20,
        marginBottom: 15,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        borderRadius: 12,
        paddingHorizontal: 15,
        height: 50,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    searchInput: {
        flex: 1,
        color: '#F8FAFC',
        fontSize: 14,
        marginLeft: 10,
        fontWeight: '500',
    },
    listContainer: { paddingHorizontal: 20 },
    clanItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(30, 41, 59, 0.3)', marginBottom: 10, padding: 15, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.03)' },
    clanLogoSmall: { width: 40, height: 40, borderRadius: 10 },
    clanDetails: { flex: 1, marginLeft: 12 },
    clanNameText: { color: '#F8FAFC', fontSize: 15, fontWeight: 'bold' },
    clanPointsText: { color: '#64748B', fontSize: 11, marginTop: 2 },
    joinButton: { backgroundColor: 'rgba(255, 255, 255, 0.05)', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 10 },
    joinButtonText: { color: '#F8FAFC', fontSize: 12, fontWeight: 'bold' },
    joinedBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: 'rgba(234, 179, 8, 0.1)' },
    joinedText: { color: '#EAB308', fontSize: 10, fontWeight: 'bold' },
    createClanSection: { paddingHorizontal: 20, marginBottom: 10 },
    createClanBtn: {
        height: 54,
        borderRadius: 27,
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: 'rgba(234, 179, 8, 0.4)',
        elevation: 10,
        shadowColor: '#EAB308',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
    },
    premiumThinGradient: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 15,
        paddingHorizontal: 25,
    },
    createClanText: {
        color: '#FFF',
        fontWeight: '900',
        fontSize: 18,
        letterSpacing: 3,
        textShadowColor: 'rgba(0,0,0,0.5)',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 3,
    },
    createClanHint: {
        color: '#EAB308',
        fontSize: 11,
        textAlign: 'center',
        marginTop: 10,
        fontWeight: '600',
        letterSpacing: 0.5,
        opacity: 0.8
    },
    pendingSection: { paddingHorizontal: 20, marginBottom: 20 },
    pendingTitle: { color: '#EAB308', fontSize: 14, fontWeight: '900', marginBottom: 10, letterSpacing: 1 },
    pendingCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(234, 179, 8, 0.1)', padding: 10, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(234, 179, 8, 0.3)' },
    pendingLogo: { width: 32, height: 32, borderRadius: 16 },
    pendingName: { color: '#FFF', fontWeight: 'bold', fontSize: 12 },
    pendingLabel: { color: '#EAB308', fontSize: 10 },
    acceptBtn: { backgroundColor: '#22C55E', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
    rejectBtn: { backgroundColor: '#EF4444', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
    btnText: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },
    segmentedControl: {
        flexDirection: 'row',
        backgroundColor: '#0F172A',
        borderRadius: 25,
        padding: 4,
        marginHorizontal: 20,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: '#EAB308',
    },
    segment: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        borderRadius: 20,
    },
    segmentActive: {
        backgroundColor: '#EAB308',
        shadowColor: '#EAB308',
        shadowOpacity: 0.5,
        shadowRadius: 10,
    },
    segmentText: {
        color: '#64748B',
        fontWeight: 'bold',
        fontSize: 12,
        letterSpacing: 1
    },
    segmentTextActive: {
        color: '#000000',
        fontWeight: '900',
    },
    badge: {
        backgroundColor: '#EF4444',
        borderRadius: 10,
        minWidth: 20,
        height: 20,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 6
    },
    badgeText: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: 'bold'
    },

});

