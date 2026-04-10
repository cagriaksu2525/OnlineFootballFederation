import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function FastChampionsScreen() {
    const [loading, setLoading] = useState(true);
    const [champions, setChampions] = useState<any[]>([]);

    useEffect(() => {
        fetchChampions();
    }, []);

    const fetchChampions = async () => {
        setLoading(true);
        try {
            // 1. Gerçek verileri çek
            const { data: tournaments, error } = await supabase
                .from('tournaments')
                .select('id, name, created_at')
                .eq('status', 'finished')
                .eq('is_clan', false)
                .order('created_at', { ascending: false });

            if (error) throw error;

            let realChampions: any[] = [];
            if (tournaments) {
                for (const t of tournaments) {
                    const { data: finalMatch } = await supabase
                        .from('tournament_fixtures')
                        .select('*, home:profiles!home_team_id(team_name, avatar_url, clan_id), away:profiles!away_team_id(team_name, avatar_url, clan_id)')
                        .eq('tournament_id', t.id)
                        .eq('stage', 'Final')
                        .single();

                    if (finalMatch && finalMatch.status === 'finished') {
                        const homeWon = (finalMatch.home_score || 0) > (finalMatch.away_score || 0);
                        const winner = homeWon ? finalMatch.home : finalMatch.away;

                        let winnerClan = '';
                        if (winner?.clan_id) {
                            const { data: clanData } = await supabase.from('clans').select('name').eq('id', winner.clan_id).single();
                            if (clanData) winnerClan = clanData.name;
                        }

                        realChampions.push({
                            id: t.id,
                            tournamentName: t.name,
                            date: new Date(t.created_at).toLocaleDateString('tr-TR'),
                            winnerName: winner?.team_name || 'Bilinmiyor',
                            winnerAvatar: winner?.avatar_url,
                            winnerClan: winnerClan,
                            type: 'real'
                        });
                    }
                }
            }

            // 2. 50 kişilik listeyi hazırla (Boş slotlar dahil)
            const fullList = [];
            for (let i = 0; i < 50; i++) {
                if (realChampions[i]) {
                    fullList.push(realChampions[i]);
                } else {
                    fullList.push({
                        id: `empty-${i}`,
                        tournamentName: 'YENİ TURNUVA BEKLENİYOR',
                        date: '---',
                        winnerName: 'Şampiyon Bekleniyor...',
                        winnerAvatar: null,
                        winnerClan: '',
                        type: 'empty'
                    });
                }
            }

            setChampions(fullList);

        } catch (error) {
            console.error("fetchChampions error:", error);
            setChampions([]);
        } finally {
            setLoading(false);
        }
    };

    const getRankStyles = (index: number, type: string) => {
        if (type === 'empty') {
            return { color: '#475569', bg: ['#0F172A', '#0F172A'], border: 'rgba(255,255,255,0.08)', scale: 1 };
        }
        switch (index) {
            case 0: return { color: Colors.gold, bg: ['#422006', '#1e1b4b'], border: Colors.gold, scale: 1.03 };
            case 1: return { color: '#94A3B8', bg: ['#1e293b', '#0f172a'], border: '#64748b', scale: 1 };
            case 2: return { color: '#B45309', bg: ['#451a03', '#1e1b4b'], border: '#78350f', scale: 0.98 };
            default: return { color: '#64748b', bg: ['#0f172a', '#020617'], border: 'rgba(234, 179, 8, 0.15)', scale: 1 };
        }
    };

    const renderChampionCard = ({ item, index }: { item: any, index: number }) => {
        const isReal = item.type === 'real';
        const styles_rank = getRankStyles(index, item.type);

        return (
            <LinearGradient
                colors={styles_rank.bg as any}
                style={[
                    styles.championCard,
                    {
                        borderColor: styles_rank.border,
                        borderWidth: 1,
                    }
                ]}
            >
                {/* Ranking Number */}
                <View style={styles.rankContainer}>
                    <Text style={[styles.rankNumber, { color: styles_rank.color }]}>{index + 1}</Text>
                    {isReal && index < 3 && <Ionicons name="medal" size={14} color={styles_rank.color} style={{ marginTop: -4 }} />}
                </View>

                {/* Winner Image */}
                <View style={styles.avatarContainer}>
                    <View style={[styles.avatarGlow, { borderColor: isReal ? styles_rank.color : 'rgba(255,255,255,0.1)' }]}>
                        {item.winnerAvatar ? (
                            <Image source={{ uri: item.winnerAvatar }} style={styles.avatar} />
                        ) : (
                            <View style={[styles.avatar, { backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center' }]}>
                                <Ionicons name={isReal ? "person" : "lock-closed-outline"} size={22} color={isReal ? styles_rank.color : '#334155'} />
                            </View>
                        )}
                    </View>
                    {isReal && (
                        <View style={[styles.trophyIcon, { backgroundColor: index === 0 ? Colors.gold : '#1e1b4b' }]}>
                            <Ionicons name="trophy" size={12} color={index === 0 ? '#000' : Colors.gold} />
                        </View>
                    )}
                </View>

                {/* Info */}
                <View style={styles.infoContainer}>
                    <View style={styles.titleRow}>
                        <Text style={[styles.winnerName, !isReal && { color: '#64748B' }]} numberOfLines={1}>{item.winnerName}</Text>
                        {isReal && <Ionicons name="checkmark-circle" size={16} color="#34D399" />}
                    </View>
                    {isReal && item.winnerClan ? (
                        <Text style={{ color: Colors.primary, fontSize: 10, fontWeight: 'bold', marginBottom: 2 }}>{item.winnerClan}</Text>
                    ) : null}
                    <Text style={[styles.tournamentName, !isReal && { color: '#334155' }]}>{item.tournamentName}</Text>
                    {isReal && <Text style={styles.dateText}>{item.date}</Text>}
                </View>

                {/* Side Sparkle for real top 1 */}
                {isReal && index === 0 && (
                    <View style={styles.crownContainer}>
                        <Ionicons name="ribbon" size={24} color={Colors.gold} />
                    </View>
                )}
            </LinearGradient>
        );
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <LinearGradient
                colors={['#0F172A', '#020617']}
                style={{ flex: 1 }}
            >
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="arrow-back" size={24} color="#FFF" />
                    </TouchableOpacity>
                    <View style={styles.titleContainer}>
                        <Text style={styles.headerTitle}>FAST ŞAMPİYONLARI</Text>
                        <View style={styles.headerUnderline} />
                    </View>
                    <TouchableOpacity onPress={fetchChampions} style={styles.refreshButton}>
                        <Ionicons name="refresh" size={22} color={Colors.gold} />
                    </TouchableOpacity>
                </View>

                <FlatList
                    data={champions}
                    keyExtractor={(item) => item.id}
                    renderItem={renderChampionCard}
                    contentContainerStyle={styles.list}
                    showsVerticalScrollIndicator={false}
                    ListHeaderComponent={() => (
                        <View style={styles.topBanner}>
                            <Ionicons name="star" size={14} color={Colors.gold} />
                            <Text style={styles.bannerText}>TOP 50 ONUR LİSTESİ</Text>
                            <Ionicons name="star" size={14} color={Colors.gold} />
                        </View>
                    )}
                    ListEmptyComponent={
                        loading ? (
                            <View style={styles.center}>
                                <ActivityIndicator size="large" color={Colors.gold} />
                            </View>
                        ) : null
                    }
                />
            </LinearGradient>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#0F172A' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    backButton: { width: 40, height: 40, justifyContent: 'center' },
    refreshButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-end' },
    titleContainer: { alignItems: 'center', marginTop: 40 },
    headerTitle: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: '900',
        letterSpacing: 2,
    },
    headerUnderline: {
        height: 2,
        width: 40,
        backgroundColor: Colors.gold,
        marginTop: 4,
        borderRadius: 1,
    },
    topBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginVertical: 15,
        backgroundColor: 'rgba(255, 255, 255, 0.03)',
        paddingVertical: 6,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
        marginHorizontal: 50,
    },
    bannerText: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: 'bold',
        letterSpacing: 1,
    },
    list: { padding: 15, paddingBottom: 40 },
    championCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        borderRadius: 20,
        marginBottom: 10,
    },
    rankContainer: {
        width: 35,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rankNumber: {
        fontSize: 22,
        fontWeight: '900',
        fontStyle: 'italic',
    },
    avatarContainer: {
        position: 'relative',
        marginHorizontal: 15,
    },
    avatarGlow: {
        width: 50,
        height: 50,
        borderRadius: 25,
        borderWidth: 1,
        padding: 2,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatar: {
        width: '100%',
        height: '100%',
        borderRadius: 22,
    },
    trophyIcon: {
        position: 'absolute',
        bottom: -2,
        right: -2,
        width: 18,
        height: 18,
        borderRadius: 9,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: '#020617',
    },
    infoContainer: {
        flex: 1,
        gap: 2,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    winnerName: {
        color: '#FFF',
        fontSize: 15,
        fontWeight: 'bold',
    },
    tournamentName: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '600',
    },
    dateText: {
        color: '#475569',
        fontSize: 10,
        fontWeight: '500',
    },
    crownContainer: {
        paddingLeft: 10,
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: 100,
    },
    emptyText: {
        color: '#475569',
        marginTop: 20,
        fontSize: 14,
    },
});
