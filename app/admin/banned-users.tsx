import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    SafeAreaView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function BannedUsers() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [bannedUsers, setBannedUsers] = useState<any[]>([]);

    useEffect(() => {
        fetchBannedUsers();
    }, []);

    const fetchBannedUsers = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('is_banned', true)
                .order('full_name', { ascending: true });

            if (error) throw error;
            setBannedUsers(data || []);
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleUnban = async (user: any) => {
        Alert.alert(
            'Banı Kaldır',
            `${user.email} kullanıcısının yasağını kaldırmak istediğinize emin misiniz?`,
            [
                { text: 'Vazgeç', style: 'cancel' },
                {
                    text: 'Yasağı Kaldır',
                    onPress: async () => {
                        setLoading(true);
                        try {
                            const { error } = await supabase.rpc('toggle_ban_user', {
                                target_user_id: user.id,
                                ban_status: false
                            });

                            if (error) throw error;
                            Alert.alert('Başarılı', 'Kullanıcının yasağı kaldırıldı. ✅');
                            fetchBannedUsers();
                        } catch (error: any) {
                            Alert.alert('Hata', error.message);
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const renderUserItem = ({ item }: { item: any }) => (
        <View style={styles.userCard}>
            <View style={styles.userInfo}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Ionicons name="ban" size={16} color="#EF4444" />
                    <Text style={styles.userEmail}>{item.email}</Text>
                </View>
                <Text style={styles.teamName}>{item.team_name || item.full_name || 'İsimsiz'}</Text>
            </View>
            <TouchableOpacity style={styles.unbanBtn} onPress={() => handleUnban(item)}>
                <Text style={styles.unbanText}>BANI KALDIR</Text>
            </TouchableOpacity>
        </View>
    );

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Banlanan Oyuncular</Text>
                <TouchableOpacity style={styles.refreshBtn} onPress={fetchBannedUsers} disabled={loading}>
                    <Ionicons name="refresh" size={22} color={Colors.primary} />
                </TouchableOpacity>
            </View>

            {loading && bannedUsers.length === 0 ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={Colors.primary} />
                </View>
            ) : (
                <FlatList
                    data={bannedUsers}
                    renderItem={renderUserItem}
                    keyExtractor={item => item.id}
                    contentContainerStyle={styles.listContainer}
                    ListEmptyComponent={
                        <View style={styles.center}>
                            <Ionicons name="checkmark-circle-outline" size={60} color="#4B5563" />
                            <Text style={styles.emptyText}>Banlanan oyuncu yok.</Text>
                        </View>
                    }
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#0D1117' },
    header: {
        marginTop: 15,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    backBtn: { padding: 8, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12 },
    refreshBtn: { padding: 8 },
    headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
    listContainer: { padding: 20 },
    userCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#161B22',
        padding: 15,
        borderRadius: 12,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(239, 68, 68, 0.3)', // Red border for banned
    },
    userInfo: { flex: 1 },
    userEmail: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },
    teamName: { color: '#9CA3AF', fontSize: 11, marginTop: 4, marginLeft: 24 },
    unbanBtn: {
        backgroundColor: 'rgba(16, 185, 129, 0.2)',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#10B981',
    },
    unbanText: { color: '#10B981', fontSize: 10, fontWeight: 'bold' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 50 },
    emptyText: { color: '#4B5563', fontSize: 14, marginTop: 10 }
});
