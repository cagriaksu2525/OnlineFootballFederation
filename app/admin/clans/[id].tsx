import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Modal,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { supabase } from '../../../lib/supabase';

export default function ClanRosterManagement() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const [clan, setClan] = useState<any>(null);
    const [roster, setRoster] = useState<any[]>([]);
    const [allProfiles, setAllProfiles] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [modalVisible, setModalVisible] = useState(false);

    useEffect(() => {
        fetchData();
    }, [id]);

    const fetchData = async () => {
        try {
            // 1. Fetch Clan
            const { data: clanData } = await supabase.from('clans').select('*').eq('id', id).single();
            setClan(clanData);

            // 2. Fetch Roster
            const { data: rosterData } = await supabase
                .from('profiles')
                .select('*')
                .eq('clan_id', id);
            setRoster(rosterData || []);

            // 3. Fetch All Profiles for assignment (that are not in this clan)
            const { data: profiles } = await supabase
                .from('profiles')
                .select('*')
                .order('full_name');
            setAllProfiles(profiles || []);
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleAssignPlayer = async (profileId: string) => {
        if (roster.length >= 11) {
            Alert.alert('Hata', 'Klan kadrosu dolu (Max 11 oyuncu).');
            return;
        }

        try {
            const { error } = await supabase
                .from('profiles')
                .update({ clan_id: id })
                .eq('id', profileId);

            if (error) throw error;

            setSearch('');
            await fetchData();
            setModalVisible(false);
            Alert.alert('Başarılı', 'Oyuncu klana eklendi.');
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        }
    };

    const handleRemovePlayer = async (profileId: string) => {
        try {
            const { error } = await supabase
                .from('profiles')
                .update({ clan_id: null })
                .eq('id', profileId);

            if (error) throw error;
            fetchData();
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        }
    };

    const filteredProfiles = allProfiles.filter(p =>
        (p.full_name?.toLowerCase().includes(search.toLowerCase()) ||
            p.team_name?.toLowerCase().includes(search.toLowerCase())) &&
        p.clan_id !== id
    );

    if (loading) return <ActivityIndicator style={{ flex: 1 }} color="#EAB308" />;

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#F8FAFC" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{clan?.name?.toUpperCase()} KADROSU</Text>
                <TouchableOpacity
                    onPress={() => {
                        setSearch('');
                        setModalVisible(true);
                    }}
                    style={styles.addButton}
                >
                    <Ionicons name="person-add" size={20} color="#020617" />
                </TouchableOpacity>
            </View>

            <View style={styles.rosterInfo}>
                <Text style={styles.rosterCount}>{roster.length} / 11 Oyuncu</Text>
            </View>

            <FlatList
                data={roster}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                    <View style={styles.playerRow}>
                        <View style={styles.playerInfo}>
                            <Text style={styles.playerName}>{item.full_name || 'İSİMSİZ'}</Text>
                            <Text style={styles.playerTeam}>{item.team_name || 'Ligsiz'}</Text>
                        </View>
                        <TouchableOpacity onPress={() => handleRemovePlayer(item.id)}>
                            <Ionicons name="close-circle" size={24} color="#FF3B3B" />
                        </TouchableOpacity>
                    </View>
                )}
                contentContainerStyle={styles.listContent}
            />

            {/* Assign Player Modal */}
            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Oyuncu Ata</Text>
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Oyuncu ara..."
                            placeholderTextColor="#64748B"
                            value={search}
                            onChangeText={setSearch}
                        />
                        <FlatList
                            data={filteredProfiles}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={styles.profileItem}
                                    onPress={() => handleAssignPlayer(item.id)}
                                >
                                    <Text style={styles.profileName}>{item.full_name}</Text>
                                    <Text style={styles.profileTeam}>{item.team_name}</Text>
                                </TouchableOpacity>
                            )}
                            style={{ maxHeight: 400 }}
                        />
                        <TouchableOpacity
                            style={styles.closeButton}
                            onPress={() => setModalVisible(false)}
                        >
                            <Text style={styles.closeButtonText}>Kapat</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#020617' },
    header: { marginTop: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20 },
    backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255, 255, 255, 0.05)', justifyContent: 'center', alignItems: 'center' },
    headerTitle: { color: '#F8FAFC', fontSize: 14, fontWeight: '900' },
    addButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EAB308', justifyContent: 'center', alignItems: 'center' },
    rosterInfo: { padding: 20, alignItems: 'center' },
    rosterCount: { color: '#EAB308', fontSize: 18, fontWeight: '900' },
    listContent: { padding: 20 },
    playerRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(30, 41, 59, 0.4)', padding: 15, borderRadius: 16, marginBottom: 10 },
    playerInfo: { flex: 1 },
    playerName: { color: '#F8FAFC', fontSize: 16, fontWeight: 'bold' },
    playerTeam: { color: '#64748B', fontSize: 12 },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 },
    modalContent: { backgroundColor: '#1E293B', borderRadius: 24, padding: 20 },
    modalTitle: { color: '#F8FAFC', fontSize: 20, fontWeight: 'bold', marginBottom: 15, textAlign: 'center' },
    searchInput: { backgroundColor: '#0F172A', color: '#F8FAFC', padding: 15, borderRadius: 12, marginBottom: 15 },
    profileItem: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
    profileName: { color: '#F8FAFC', fontSize: 15, fontWeight: 'bold' },
    profileTeam: { color: '#64748B', fontSize: 11 },
    closeButton: { marginTop: 20, padding: 15, alignItems: 'center' },
    closeButtonText: { color: '#EAB308', fontSize: 14, fontWeight: 'bold' }
});
