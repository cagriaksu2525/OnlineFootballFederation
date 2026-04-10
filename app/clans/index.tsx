import { Ionicons } from '@expo/vector-icons';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Image,
    SafeAreaView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { supabase } from '../../lib/supabase';

export default function ClanLeaderboard() {
    const router = useRouter();
    const [clans, setClans] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [userProfile, setUserProfile] = useState<any>(null);

    useEffect(() => {
        fetchClans();
        fetchUserProfile();
    }, []);

    const fetchUserProfile = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            const { data } = await supabase.from('profiles').select('id, clan_id, role').eq('id', user.id).single();
            setUserProfile(data);
        }
    };

    const fetchClans = async () => {
        try {
            const { data, error } = await supabase
                .from('clans')
                .select('*, captain:profiles!captain_id(phone_number)')
                .order('total_points', { ascending: false });

            if (error) throw error;
            setClans(data || []);
        } catch (error) {
            console.error('Error fetching clans:', error);
        } finally {
            setLoading(false);
        }
    };

    const renderClanItem = ({ item, index }: any) => {
        const isTop3 = index < 3;
        const rankColors = ['#EAB308', '#94A3B8', '#B45309']; // Gold, Silver, Bronze

        return (
            <TouchableOpacity
                style={styles.clanCard}
                onPress={() => router.push(`/clans/${item.id}` as any)}
            >
                <View style={styles.rankContainer}>
                    <Text style={[styles.rankText, isTop3 && { color: rankColors[index] }]}>
                        #{index + 1}
                    </Text>
                </View>
                <Image
                    source={{ uri: item.logo_url || 'https://via.placeholder.com/100' }}
                    style={styles.clanLogo}
                />
                <View style={styles.clanInfo}>
                    <Text style={styles.clanName}>{item.name}</Text>
                    <Text style={styles.memberCount}>30 Oyuncu</Text>
                </View>
                <View style={styles.pointsContainer}>
                    <Text style={styles.pointsValue}>{item.total_points}</Text>
                    <Text style={styles.pointsLabel}>PTS</Text>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#F8FAFC" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>KLAN TURNUVASI</Text>
                {!userProfile?.clan_id && !loading ? (
                    <TouchableOpacity 
                        style={styles.createBtnHeader} 
                        onPress={() => router.push('/clans/create' as any)}
                    >
                        <Ionicons name="add" size={24} color="#000" />
                        <Text style={styles.createBtnTextHeader}>KLAN KUR</Text>
                    </TouchableOpacity>
                ) : (
                    <View style={{ width: 40 }} />
                )}
            </View>

            <View style={styles.leaderboardHeader}>
                <Ionicons name="trophy" size={20} color="#EAB308" />
                <Text style={styles.leaderboardTitle}>LİDERLİK TABLOSU</Text>
            </View>

            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#EAB308" />
                </View>
            ) : (
                <FlatList
                    data={clans}
                    renderItem={renderClanItem}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Text style={styles.emptyText}>Henüz klan bulunmuyor.</Text>
                        </View>
                    }
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#020617',
    },
    header: {
        marginTop: 15,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 15,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '900',
        letterSpacing: 1.5,
    },
    createBtnHeader: {
        backgroundColor: '#EAB308',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    createBtnTextHeader: {
        color: '#000',
        fontSize: 10,
        fontWeight: '900',
    },
    leaderboardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 20,
        gap: 10,
    },
    leaderboardTitle: {
        color: '#EAB308',
        fontSize: 20,
        fontWeight: '900',
        letterSpacing: 4,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContent: {
        paddingHorizontal: 20,
        paddingBottom: 20,
    },
    clanCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        borderRadius: 20,
        padding: 15,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
    },
    whatsappButton: {
        marginLeft: 10,
        padding: 5,
    },
    rankContainer: {
        width: 40,
        alignItems: 'center',
    },
    rankText: {
        color: '#64748B',
        fontSize: 18,
        fontWeight: '900',
    },
    clanLogo: {
        width: 50,
        height: 50,
        borderRadius: 12,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
    },
    clanInfo: {
        flex: 1,
        marginLeft: 15,
    },
    clanName: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: 'bold',
    },
    memberCount: {
        color: '#64748B',
        fontSize: 12,
        marginTop: 2,
    },
    pointsContainer: {
        alignItems: 'center',
        backgroundColor: 'rgba(234, 179, 8, 0.1)',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.2)',
    },
    pointsValue: {
        color: '#EAB308',
        fontSize: 16,
        fontWeight: '900',
    },
    pointsLabel: {
        color: '#EAB308',
        fontSize: 8,
        fontWeight: 'bold',
    },
    emptyContainer: {
        marginTop: 100,
        alignItems: 'center',
    },
    emptyText: {
        color: '#64748B',
        fontSize: 14,
    }
});
