import { Ionicons } from '@expo/vector-icons';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function UserManagement() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [users, setUsers] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [editingTeam, setEditingTeam] = useState<{ id: string, name: string } | null>(null);
    const [editingPhone, setEditingPhone] = useState<{ id: string, phone: string } | null>(null);

    useEffect(() => {
        fetchUsers();
    }, []);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .order('team_name', { ascending: true });

            if (error) throw error;
            setUsers(data || []);
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateTeam = async (userId: string) => {
        if (!editingTeam || editingTeam.id !== userId) return;

        setLoading(true);
        try {
            const { error } = await supabase
                .from('profiles')
                .update({ team_name: editingTeam.name })
                .eq('id', userId);

            if (error) throw error;
            Alert.alert('Başarılı', 'Takım ismi güncellendi! ⚽');
            setEditingTeam(null);
            fetchUsers();
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdatePhone = async (userId: string) => {
        if (!editingPhone || editingPhone.id !== userId) return;

        setLoading(true);
        try {
            const { error } = await supabase
                .from('profiles')
                .update({ phone_number: editingPhone.phone })
                .eq('id', userId);

            if (error) throw error;
            Alert.alert('Başarılı', 'Telefon numarası güncellendi! 📱');
            setEditingPhone(null);
            fetchUsers();
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleToggleRole = async (user: any) => {
        let newRole;
        let roleName;

        const currentRole = user.role || 'user';

        if (currentRole === 'user') {
            newRole = 'kaptan';
            roleName = 'Kaptan';
        } else if (currentRole === 'kaptan') {
            newRole = 'assistant';
            roleName = 'Yardımcı Admin';
        } else if (currentRole === 'assistant') {
            newRole = 'admin';
            roleName = 'Tam Yetkili Admin';
        } else {
            newRole = 'user';
            roleName = 'Oyuncu';
        }
        Alert.alert(
            'Yetki Değiştir',
            `${user.email} kullanıcısını ${roleName} yapmak istediğinize emin misiniz?`,
            [
                { text: 'Vazgeç' },
                {
                    text: 'Evet',
                    onPress: async () => {
                        setLoading(true);
                        try {
                            // Use RPC function to bypass RLS recursion issues
                            const { error } = await supabase.rpc('update_user_role', {
                                target_user_id: user.id,
                                new_role: newRole
                            });

                            if (error) throw error;

                            Alert.alert('Başarılı', `Kullanıcı yetkisi ${roleName} olarak güncellendi! ✨`);
                            fetchUsers();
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

    // Delete user permanently
    const handleDeleteUser = async (user: any) => {
        Alert.alert(
            'Kullanıcıyı Sil',
            `${user.email} kullanıcısını kalıcı olarak silmek istediğinize emin misiniz?`,
            [
                { text: 'Vazgeç', style: 'cancel' },
                {
                    text: 'SİL',
                    style: 'destructive',
                    onPress: async () => {
                        setLoading(true);
                        try {
                            const { error } = await supabase.from('profiles').delete().eq('id', user.id);
                            if (error) throw error;
                            Alert.alert('Başarılı', 'Kullanıcı silindi! 🗑️');
                            fetchUsers();
                        } catch (error: any) {
                            Alert.alert('Hata', error.message);
                        } finally {
                            setLoading(false);
                        }
                    },
                },
            ]
        );
    };

    const handleToggleBan = async (user: any) => {
        // existing code unchanged
        Alert.alert(
            'Kullanıcıyı Banla',
            `${user.email} kullanıcısının uygulamaya erişimini engellemek istediğinize emin misiniz?`,
            [
                { text: 'Vazgeç', style: 'cancel' },
                {
                    text: 'BANLA',
                    style: 'destructive',
                    onPress: async () => {
                        setLoading(true);
                        try {
                            const { error } = await supabase.rpc('toggle_ban_user', {
                                target_user_id: user.id,
                                ban_status: true
                            });

                            if (error) throw error;
                            Alert.alert('Başarılı', 'Kullanıcı banlandı! 🚫');
                            fetchUsers();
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

    // New function to contact user via WhatsApp or Email
    const handleContactUser = (user: any) => {
        if (user.phone_number) {
            // Open WhatsApp with prefilled message (optional)
            const url = `https://wa.me/${user.phone_number.replace(/[^0-9]/g, '')}`;
            Linking.canOpenURL(url)
                .then(supported => {
                    if (supported) Linking.openURL(url);
                    else Alert.alert('WhatsApp desteklenmiyor', 'Bu cihazda WhatsApp açılamıyor.');
                })
                .catch(err => Alert.alert('Hata', err.message));
        } else if (user.email) {
            const subject = encodeURIComponent('E-Football Bilgilendirme');
            const body = encodeURIComponent('Merhaba, size bir mesaj göndermek istiyorum.');
            const mailUrl = `mailto:${user.email}?subject=${subject}&body=${body}`;
            Linking.canOpenURL(mailUrl)
                .then(supported => {
                    if (supported) Linking.openURL(mailUrl);
                    else Alert.alert('E-posta açılamıyor', 'Bu cihazda e-posta istemcisi bulunamadı.');
                })
                .catch(err => Alert.alert('Hata', err.message));
        } else {
            Alert.alert('İletişim yok', 'Kullanıcının telefon numarası veya e-posta adresi yok.');
        }
    };

    const filteredUsers = users.filter(u =>
        (u.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (u.team_name || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    const renderUserItem = ({ item }: { item: any }) => (
        <View style={styles.userCard}>
            <View style={styles.userInfo}>
                <View style={styles.userHeader}>
                    <Text style={styles.userEmail}>{item.email}</Text>
                    <View style={[
                        styles.roleBadge,
                        {
                            backgroundColor: item.role === 'admin' ? Colors.primary + '20' :
                                (item.role === 'assistant' ? Colors.gold + '20' :
                                    (item.role === 'kaptan' ? '#3B82F620' : '#1f2937'))
                        }
                    ]}>
                        <Text style={[
                            styles.roleText,
                            {
                                color: item.role === 'admin' ? Colors.primary :
                                    (item.role === 'assistant' ? Colors.gold :
                                        (item.role === 'kaptan' ? '#3B82F6' : '#8b949e'))
                            }
                        ]}>
                            {item.role === 'assistant' ? 'YARDIMCI' : (item.role || 'user').toUpperCase()}
                        </Text>
                    </View>
                </View>

                <View style={styles.teamEditRow}>
                    {editingTeam?.id === item.id ? (
                        <View style={styles.editContainer}>
                            <TextInput
                                style={styles.teamInput}
                                value={editingTeam.name}
                                onChangeText={(text) => setEditingTeam({ ...editingTeam, name: text })}
                                autoFocus
                            />
                            <TouchableOpacity style={styles.saveBtn} onPress={() => handleUpdateTeam(item.id)}>
                                <Ionicons name="checkmark" size={20} color="#00FF94" />
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditingTeam(null)}>
                                <Ionicons name="close" size={20} color="#FF3B3B" />
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <View style={styles.displayContainer}>
                            <Text style={styles.teamName}>{item.team_name || 'TAKIM BELİRTİLMEMİŞ'}</Text>
                            <TouchableOpacity onPress={() => {
                                setEditingPhone(null);
                                setEditingTeam({ id: item.id, name: item.team_name || '' });
                            }}>
                                <Ionicons name="create-outline" size={18} color={Colors.primary} style={{ marginLeft: 10 }} />
                            </TouchableOpacity>
                        </View>
                    )}
                </View>

                {/* Phone Edit Row */}
                <View style={[styles.teamEditRow, { marginTop: 10 }]}>
                    {editingPhone?.id === item.id ? (
                        <View style={styles.editContainer}>
                            <TextInput
                                style={[styles.teamInput, { color: '#25D366', borderColor: '#25D36640' }]}
                                value={editingPhone.phone}
                                onChangeText={(text) => setEditingPhone({ ...editingPhone, phone: text })}
                                keyboardType="phone-pad"
                                autoFocus
                            />
                            <TouchableOpacity style={styles.saveBtn} onPress={() => handleUpdatePhone(item.id)}>
                                <Ionicons name="checkmark" size={20} color="#00FF94" />
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditingPhone(null)}>
                                <Ionicons name="close" size={20} color="#FF3B3B" />
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <View style={styles.displayContainer}>
                            <Ionicons name="logo-whatsapp" size={16} color="#25D366" style={{ marginRight: 8 }} />
                            <Text style={[styles.teamName, { color: item.phone_number ? '#94A3B8' : '#4B5563' }]}>
                                {item.phone_number || 'TELEFON YOK'}
                            </Text>
                            <TouchableOpacity onPress={() => {
                                setEditingTeam(null);
                                setEditingPhone({ id: item.id, phone: item.phone_number || '' });
                            }}>
                                <Ionicons name="create-outline" size={18} color="#25D366" style={{ marginLeft: 10 }} />
                            </TouchableOpacity>
                            
                            {/* Contact & Action buttons */}
                            <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' }}>
                                <TouchableOpacity style={styles.contactBtn} onPress={() => handleContactUser(item)}>
                                    {item.phone_number ? (
                                        <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
                                    ) : (
                                        <Ionicons name="mail-outline" size={20} color={Colors.gold} />
                                    )}
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.contactBtn} onPress={() => handleDeleteUser(item)}>
                                    <Ionicons name="trash-outline" size={20} color="#EF4444" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                </View>
            </View>

            <View style={{ flexDirection: 'row' }}>
                <TouchableOpacity style={styles.actionBtn} onPress={() => handleToggleRole(item)}>
                    <Ionicons
                        name={item.role === 'admin' ? "shield-checkmark" : (item.role === 'assistant' ? "star" : (item.role === 'kaptan' ? "flag" : "person-outline"))}
                        size={22}
                        color={item.role === 'admin' ? Colors.primary : (item.role === 'assistant' ? Colors.gold : (item.role === 'kaptan' ? '#3B82F6' : "#4B5563"))}
                    />
                </TouchableOpacity>
                <TouchableOpacity style={[styles.actionBtn, { marginLeft: 0 }]} onPress={() => handleToggleBan(item)}>
                    <Ionicons name="ban-outline" size={22} color="#EF4444" />
                </TouchableOpacity>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={styles.safeArea}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ flex: 1 }}
            >
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                        <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Kullanıcı Yönetimi</Text>
                    <TouchableOpacity style={styles.refreshBtn} onPress={fetchUsers} disabled={loading}>
                        <Ionicons name="refresh" size={22} color={Colors.primary} />
                    </TouchableOpacity>
                </View>

                <View style={styles.searchContainer}>
                    <Ionicons name="search" size={20} color="#4B5563" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="E-posta veya Takım Ara..."
                        placeholderTextColor="#4B5563"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                    />
                </View>

                {loading && users.length === 0 ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color={Colors.primary} />
                    </View>
                ) : (
                    <FlatList
                        data={filteredUsers}
                        renderItem={renderUserItem}
                        keyExtractor={item => item.id}
                        contentContainerStyle={styles.listContainer}
                        ListEmptyComponent={
                            <View style={styles.center}>
                                <Text style={styles.emptyText}>Kullanıcı bulunamadı.</Text>
                            </View>
                        }
                    />
                )}
            </KeyboardAvoidingView>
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
    backBtn: {
        padding: 8,
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 12,
    },
    refreshBtn: {
        padding: 8,
    },
    headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#161B22',
        margin: 20,
        paddingHorizontal: 15,
        height: 50,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    searchInput: {
        flex: 1,
        color: '#FFFFFF',
        marginLeft: 10,
        fontSize: 14,
    },
    listContainer: { paddingHorizontal: 20, paddingBottom: 40 },
    userCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#161B22',
        padding: 18,
        borderRadius: 20,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    userInfo: { flex: 1 },
    userHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
    userEmail: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', marginRight: 10 },
    roleBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    roleText: { fontSize: 10, fontWeight: 'bold' },
    teamEditRow: { marginTop: 5 },
    editContainer: { flexDirection: 'row', alignItems: 'center' },
    teamInput: {
        flex: 1,
        backgroundColor: '#0D1117',
        color: Colors.primary,
        fontSize: 14,
        fontWeight: 'bold',
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: Colors.primary + '40',
    },
    saveBtn: { marginLeft: 10, padding: 5 },
    cancelBtn: { marginLeft: 5, padding: 5 },
    displayContainer: { flexDirection: 'row', alignItems: 'center' },
    teamName: { color: '#4B5563', fontSize: 14, fontWeight: 'bold' },
    actionBtn: { padding: 10, marginLeft: 10 },
    deleteBtn: { padding: 10, marginLeft: 0 },
    contactBtn: { padding: 8, marginLeft: 8 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 50 },
    emptyText: { color: '#4B5563', fontSize: 14 }
});
