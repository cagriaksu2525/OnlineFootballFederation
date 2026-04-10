import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors } from '../constants/theme';
import { supabase } from '../lib/supabase';

export const ClanWarsList = ({ refreshing }: { refreshing: boolean }) => {
    const router = useRouter();
    const [wars, setWars] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchWars();
    }, [refreshing]);

    const fetchWars = async () => {
        setLoading(true);
        const { data, error } = await supabase
            .from('clan_wars')
            .select(`
                *,
                home_clan:clans!home_clan_id(name, logo_url),
                away_clan:clans!away_clan_id(name, logo_url)
            `)
            .in('status', ['scheduled', 'ongoing']) // Show active ones primarily
            .order('created_at', { ascending: false });

        if (error) {
            console.error("Error fetching wars:", error);
        } else {
            setWars(data || []);
        }
        setLoading(false);
    };

    const renderWar = ({ item }: { item: any }) => {
        return (
            <TouchableOpacity
                style={styles.card}
                onPress={() => router.push(`/tournament/clan-war/${item.id}`)}
                activeOpacity={0.7}
            >
                <View style={styles.header}>
                    <Text style={styles.statusText}>
                        {item.status === 'scheduled' ? 'PLANLANDI' : 'CANLI MAÇ'}
                    </Text>
                    {item.status === 'ongoing' && (
                        <View style={styles.liveIndicator}>
                            <View style={styles.dot} />
                        </View>
                    )}
                </View>

                <View style={styles.matchup}>
                    {/* Home Clan */}
                    <View style={styles.clanSide}>
                        <Image
                            source={{ uri: item.home_clan?.logo_url || 'https://via.placeholder.com/50' }}
                            style={styles.logo}
                        />
                        <Text style={styles.clanName} numberOfLines={1}>
                            {item.home_clan?.name || 'Klan A'}
                        </Text>
                    </View>

                    {/* Score / VS */}
                    <View style={styles.center}>
                        {item.status === 'scheduled' ? (
                            <Text style={styles.vsText}>VS</Text>
                        ) : (
                            <View style={styles.scoreContainer}>
                                <Text style={styles.score}>{item.home_score}</Text>
                                <Text style={styles.colon}>-</Text>
                                <Text style={styles.score}>{item.away_score}</Text>
                            </View>
                        )}
                    </View>

                    {/* Away Clan */}
                    <View style={styles.clanSide}>
                        <Image
                            source={{ uri: item.away_clan?.logo_url || 'https://via.placeholder.com/50' }}
                            style={styles.logo}
                        />
                        <Text style={styles.clanName} numberOfLines={1}>
                            {item.away_clan?.name || 'Klan B'}
                        </Text>
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    if (loading) return <ActivityIndicator color={Colors.primary} />;

    return (
        <View style={styles.container}>
            {wars.length === 0 ? (
                <View style={styles.empty}>
                    <Ionicons name="shield-half-outline" size={48} color="rgba(255,255,255,0.1)" />
                    <Text style={styles.emptyText}>Şu an aktif klan maçı yok.</Text>
                </View>
            ) : (
                <FlatList
                    data={wars}
                    keyExtractor={item => item.id}
                    renderItem={renderWar}
                    contentContainerStyle={{ paddingBottom: 20 }}
                />
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, padding: 15 },
    empty: { alignItems: 'center', marginTop: 50 },
    emptyText: { color: '#64748B', marginTop: 10 },
    card: {
        backgroundColor: '#1E293B',
        borderRadius: 16,
        padding: 15,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 5,
        elevation: 5
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 12
    },
    statusText: {
        color: Colors.gold,
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1
    },
    liveIndicator: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#EF4444',
    },
    dot: {
        width: '100%',
        height: '100%',
        borderRadius: 4,
        backgroundColor: '#EF4444'
    },
    matchup: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between'
    },
    clanSide: {
        flex: 1,
        alignItems: 'center',
        gap: 8
    },
    logo: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#334155',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)'
    },
    clanName: {
        color: '#F8FAFC',
        fontSize: 12,
        fontWeight: 'bold',
        textAlign: 'center'
    },
    center: {
        width: 60,
        alignItems: 'center',
        justifyContent: 'center'
    },
    vsText: {
        color: '#4B5563',
        fontSize: 18,
        fontWeight: '900',
        fontStyle: 'italic'
    },
    scoreContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.3)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8
    },
    score: {
        color: '#F8FAFC',
        fontSize: 18,
        fontWeight: 'bold'
    },
    colon: {
        color: Colors.gold,
        fontSize: 18,
        fontWeight: 'bold',
        marginHorizontal: 4
    }
});
