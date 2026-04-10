import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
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
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function AdminClans() {
    const router = useRouter();
    const [clans, setClans] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [modalVisible, setModalVisible] = useState(false);
    const [newClanName, setNewClanName] = useState('');
    const [newClanLogo, setNewClanLogo] = useState('');

    useEffect(() => {
        fetchClans();
    }, []);

    const fetchClans = async () => {
        try {
            const { data, error } = await supabase.from('clans').select('*').order('name');
            if (error) throw error;
            setClans(data || []);
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateClan = async () => {
        if (!newClanName.trim()) {
            Alert.alert('Uyarı', 'Lütfen klan ismi girin.');
            return;
        }

        setLoading(true);
        try {
            const { error } = await supabase.from('clans').insert({
                name: newClanName,
                logo_url: newClanLogo || null
            });

            if (error) throw error;

            setNewClanName('');
            setNewClanLogo('');
            setModalVisible(false);
            fetchClans();
            Alert.alert('Başarılı', 'Klan oluşturuldu.');
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleDeleteClan = (id: string, name: string) => {
        Alert.alert('Klanı Sil', `${name} klanını silmek istediğinize emin misiniz?`, [
            { text: 'Vazgeç' },
            {
                text: 'Sil',
                style: 'destructive',
                onPress: async () => {
                    try {
                        setLoading(true);
                        const { error } = await supabase.rpc('delete_clan', { target_clan_id: id });
                        if (error) throw error;
                        fetchClans();
                    } catch (error: any) {
                        Alert.alert('Hata', error.message);
                    } finally {
                        setLoading(false);
                    }
                }
            }
        ]);
    };

    const renderClanItem = ({ item }: any) => (
        <View style={styles.itemRow}>
            <View style={styles.itemInfo}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemSubtitle}>{item.total_points} Puan</Text>
            </View>
            <View style={styles.actionButtons}>
                <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => router.push(`/admin/clans/${item.id}` as any)}
                >
                    <Ionicons name="people" size={20} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.actionButton, { marginLeft: 10 }]}
                    onPress={() => handleDeleteClan(item.id, item.name)}
                >
                    <Ionicons name="trash-outline" size={20} color="#FF3B3B" />
                </TouchableOpacity>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#F8FAFC" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>KLAN YÖNETİMİ</Text>
                <TouchableOpacity onPress={() => setModalVisible(true)} style={styles.addButton}>
                    <Ionicons name="add" size={24} color="#020617" />
                </TouchableOpacity>
            </View>

            {loading && !modalVisible ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#EAB308" />
                </View>
            ) : (
                <FlatList
                    data={clans}
                    renderItem={renderClanItem}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                />
            )}

            {/* Create Clan Modal */}
            <Modal visible={modalVisible} animationType="slide" transparent>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Yeni Klan Oluştur</Text>

                        <Text style={styles.label}>Klan İsmi</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Örn: Anadolu Kartalları"
                            placeholderTextColor="#64748B"
                            value={newClanName}
                            onChangeText={setNewClanName}
                        />

                        <Text style={styles.label}>Logo URL (Opsiyonel)</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="https://..."
                            placeholderTextColor="#64748B"
                            value={newClanLogo}
                            onChangeText={setNewClanLogo}
                        />

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={() => setModalVisible(false)}
                            >
                                <Text style={styles.modalButtonText}>Vazgeç</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.saveButton]}
                                onPress={handleCreateClan}
                            >
                                <Text style={[styles.modalButtonText, { color: '#020617' }]}>Oluştur</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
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
        letterSpacing: 2,
    },
    addButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#EAB308',
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    listContent: {
        padding: 20,
    },
    itemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        borderRadius: 16,
        padding: 15,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
    },
    itemInfo: {
        flex: 1,
    },
    itemName: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: 'bold',
    },
    itemSubtitle: {
        color: '#64748B',
        fontSize: 12,
        marginTop: 2,
    },
    actionButtons: {
        flexDirection: 'row',
    },
    actionButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        justifyContent: 'center',
        padding: 20,
    },
    modalContent: {
        backgroundColor: '#1E293B',
        borderRadius: 24,
        padding: 25,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    modalTitle: {
        color: '#F8FAFC',
        fontSize: 20,
        fontWeight: '900',
        marginBottom: 20,
        textAlign: 'center',
    },
    label: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 8,
        marginTop: 15,
    },
    input: {
        backgroundColor: '#0F172A',
        borderRadius: 12,
        padding: 15,
        color: '#F8FAFC',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
    },
    modalButtons: {
        flexDirection: 'row',
        marginTop: 30,
        gap: 15,
    },
    modalButton: {
        flex: 1,
        paddingVertical: 15,
        borderRadius: 12,
        alignItems: 'center',
    },
    cancelButton: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
    },
    saveButton: {
        backgroundColor: '#EAB308',
    },
    modalButtonText: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: 'bold',
    }
});
