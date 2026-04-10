import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { Colors } from '../../constants/theme';
import { Persistence } from '../../lib/persistence';
import { supabase } from '../../lib/supabase';

export default function CreateLeagueScreen() {
    const router = useRouter();
    const [name, setName] = useState('');
    const [image, setImage] = useState<string | null>(null);
    const [imageBase64, setImageBase64] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [users, setUsers] = useState<any[]>([]);
    const [selectedUsers, setSelectedUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        fetchUsers();
        loadDraft();
    }, []);

    const loadDraft = async () => {
        const draft = await Persistence.loadDraft<any>(Persistence.Keys.LEAGUE_CREATE);
        if (draft) {
            if (draft.name) setName(draft.name);
            // Selected users might need to be re-synced with full user objects if draft only contains IDs
            if (draft.selectedUserIds && users.length > 0) {
                const selected = users.filter(u => draft.selectedUserIds.includes(u.id));
                setSelectedUsers(selected);
            }
        }
    };

    // Save draft on changes
    useEffect(() => {
        if (name || selectedUsers.length > 0) {
            Persistence.saveDraft(Persistence.Keys.LEAGUE_CREATE, {
                name,
                selectedUserIds: selectedUsers.map(u => u.id)
            });
        }
    }, [name, selectedUsers]);

    // Re-check draft once users are loaded
    useEffect(() => {
        if (users.length > 0) {
            loadDraft();
        }
    }, [users]);


    const fetchUsers = async () => {
        setLoading(true);
        const { data, error } = await supabase
            .from('profiles')
            .select('id, full_name, team_name, avatar_url')
            .order('team_name', { ascending: true })
            .limit(100);

        if (data) setUsers(data);
        setLoading(false);
    };

    const pickImage = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled) {
            setImage(result.assets[0].uri);
            setImageBase64(result.assets[0].base64 || null);
        }
    };

    const toggleUser = (user: any) => {
        if (selectedUsers.find(u => u.id === user.id)) {
            setSelectedUsers(selectedUsers.filter(u => u.id !== user.id));
        } else {
            setSelectedUsers([...selectedUsers, user]);
        }
    };

    const filteredUsers = users.filter(u =>
        (u.team_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (u.full_name || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleCreate = async () => {
        if (!name.trim()) {
            Alert.alert("Hata", "Lütfen bir lig ismi girin.");
            return;
        }
        if (selectedUsers.length < 2) {
            Alert.alert("Hata", "Lig oluşturmak için en az 2 oyuncu seçmelisiniz.");
            return;
        }

        setCreating(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Giriş yapılmamış.");

            // 1. Upload Image if exists
            let imageUrl = null;
            if (imageBase64) {
                const fileName = `league_${Date.now()}.jpg`;

                const { data: uploadData, error: uploadError } = await supabase.storage
                    .from('avatars')
                    .upload(fileName, decode(imageBase64), {
                        contentType: 'image/jpeg',
                        upsert: false
                    });

                if (uploadError) {
                    console.error("Upload error:", uploadError);
                } else {
                    const { data: { publicUrl } } = supabase.storage
                        .from('avatars')
                        .getPublicUrl(fileName);
                    imageUrl = publicUrl;
                }
            }

            // 2. Create League
            const leagueData: any = {
                name: name.trim(),
                created_by: user.id,
                image_url: imageUrl,
                status: 'active'
            };

            const { data: league, error: leagueError } = await supabase
                .from('custom_leagues')
                .insert([leagueData])
                .select()
                .single();

            if (leagueError) {
                console.error("Step 2: League insert error:", leagueError);
                throw leagueError;
            }
            console.log("Step 2: League created:", league.id);

            // 3. Add Participants
            const participantsData = selectedUsers.map(u => ({
                league_id: league.id,
                profile_id: u.id
            }));

            const { error: partError } = await supabase
                .from('custom_league_participants')
                .insert(participantsData);

            if (partError) {
                console.error("Step 3: Participants insert error:", partError);
                throw partError;
            }
            console.log("Step 3: Participants added");

            // 4. Generate Fixtures (Round Robin)
            const ids = selectedUsers.map(u => u.id);
            if (ids.length % 2 !== 0) {
                ids.push(null); // Ghost for "Bye"
            }

            const numRounds = ids.length - 1;
            const halfSize = ids.length / 2;
            const fixtures = [];
            const teamList = [...ids]; // Copy

            for (let round = 0; round < numRounds; round++) {
                for (let i = 0; i < halfSize; i++) {
                    const home = teamList[i];
                    const away = teamList[teamList.length - 1 - i];

                    if (home !== null && away !== null) {
                        fixtures.push({
                            league_id: league.id,
                            home_profile_id: home,
                            away_profile_id: away,
                            week: round + 1,
                            status: 'scheduled'
                        });
                    }
                }
                // Rotate array: keep first fixed, move last to second
                teamList.splice(1, 0, teamList.pop());
            }

            // Insert Fixtures
            const { error: fixError } = await supabase
                .from('custom_league_fixtures')
                .insert(fixtures);

            if (fixError) {
                console.error("Step 4: Fixtures insert error:", fixError);
                throw fixError;
            }
            console.log("Step 4: Fixtures generated");

            setSelectedUsers([]); // Clear on success
            await Persistence.clearDraft(Persistence.Keys.LEAGUE_CREATE);

            Alert.alert("Başarılı", "Lig başarıyla oluşturuldu! 🎉");
            router.replace(`/leagues/${league.id}`);

        } catch (error: any) {
            console.error("League creation fatal error:", error);
            let detailedError = error.message;
            if (error.code) detailedError += ` (Kod: ${error.code})`;

            Alert.alert("Hata", "Lig oluşturulamadı: " + detailedError);

            // Clear selection on fatal error to avoid sticky state
            setSelectedUsers([]);
        } finally {
            setCreating(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                        <Ionicons name="arrow-back" size={24} color="#FFF" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Yeni Lig Oluştur</Text>
                </View>

                <ScrollView contentContainerStyle={{ padding: 20 }}>
                    {/* League Info */}
                    <View style={styles.section}>
                        <Text style={styles.label}>LİG İSMİ</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Örn: Efsaneler Ligi"
                            placeholderTextColor="#64748B"
                            value={name}
                            onChangeText={setName}
                        />
                    </View>

                    <View style={styles.section}>
                        <Text style={styles.label}>LİG LOGOSU / KAPAK FOTOĞRAFI</Text>
                        <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
                            {image ? (
                                <Image source={{ uri: image }} style={styles.previewImage} />
                            ) : (
                                <View style={styles.imagePlaceholder}>
                                    <Ionicons name="camera" size={32} color="#64748B" />
                                    <Text style={styles.imagePlaceholderText}>Görsel Seç</Text>
                                </View>
                            )}
                        </TouchableOpacity>
                    </View>

                    {/* Create Button (Moved Up) */}
                    <View style={styles.footer}>
                        <TouchableOpacity
                            style={[
                                styles.createBtn,
                                creating && { opacity: 0.5 }
                            ]}
                            onPress={handleCreate}
                            disabled={creating}
                        >
                            {creating ? (
                                <ActivityIndicator color="#000" />
                            ) : (
                                <Text style={styles.createBtnText}>
                                    LİGİ OLUŞTUR 🚀
                                </Text>
                            )}
                        </TouchableOpacity>
                    </View>

                    {/* Participants */}
                    <View style={styles.section}>
                        <Text style={styles.label}>OYUNCU SEÇİMİ ({selectedUsers.length})</Text>
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Oyuncu Ara..."
                            placeholderTextColor="#64748B"
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                        <ScrollView style={styles.playerList} nestedScrollEnabled={true}>
                            {loading ? (
                                <ActivityIndicator color={Colors.primary} />
                            ) : (
                                filteredUsers.map(user => {
                                    const isSelected = selectedUsers.some(u => u.id === user.id);
                                    return (
                                        <TouchableOpacity
                                            key={user.id}
                                            style={[styles.playerRow, isSelected && styles.playerRowSelected]}
                                            onPress={() => toggleUser(user)}
                                        >
                                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                                {user.avatar_url ? (
                                                    <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
                                                ) : (
                                                    <View style={styles.avatarPlaceholder}>
                                                        <Text style={styles.avatarText}>{user.team_name?.[0] || '?'}</Text>
                                                    </View>
                                                )}
                                                <Text style={[styles.playerName, isSelected && { color: '#000' }]}>
                                                    {user.team_name || user.full_name}
                                                </Text>
                                            </View>
                                            {isSelected && <Ionicons name="checkmark-circle" size={20} color={Colors.primary} />}
                                        </TouchableOpacity>
                                    );
                                })
                            )}
                        </ScrollView>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0F172A',
    },
    header: {
        marginTop: 15,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#1E293B',
    },
    backBtn: {
        padding: 5,
        marginRight: 10,
    },
    headerTitle: {
        color: '#FFF',
        fontSize: 20,
        fontWeight: 'bold',
    },
    section: {
        marginBottom: 25,
    },
    label: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 10,
        letterSpacing: 1,
    },
    input: {
        backgroundColor: '#1E293B',
        borderRadius: 12,
        padding: 15,
        color: '#FFF',
        fontSize: 16,
    },
    choiceChip: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: '#1E293B',
        borderWidth: 1,
        borderColor: '#334155',
    },
    choiceChipSelected: {
        backgroundColor: Colors.primary,
        borderColor: Colors.primary,
    },
    choiceChipText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: 'bold',
    },
    searchInput: {
        backgroundColor: '#1E293B',
        borderRadius: 12,
        padding: 12,
        color: '#FFF',
        fontSize: 14,
        marginBottom: 10,
    },
    imagePicker: {
        height: 150,
        backgroundColor: '#1E293B',
        borderRadius: 12,
        overflow: 'hidden',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#334155',
        borderStyle: 'dashed',
    },
    previewImage: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    imagePlaceholder: {
        alignItems: 'center',
    },
    imagePlaceholderText: {
        color: '#64748B',
        marginTop: 5,
    },
    playerList: {
        // maxHeight removed to allow full scroll
    },
    playerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#1E293B',
        padding: 10,
        borderRadius: 8,
        marginBottom: 5,
    },
    playerRowSelected: {
        backgroundColor: Colors.primary,
    },
    avatar: {
        width: 30,
        height: 30,
        borderRadius: 15,
        marginRight: 10,
    },
    avatarPlaceholder: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: '#334155',
        marginRight: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        color: '#FFF',
        fontSize: 12,
        fontWeight: 'bold',
    },
    playerName: {
        color: '#FFF',
        fontWeight: 'bold',
    },
    footer: {
        marginTop: 20,
        marginBottom: 20,
    },
    createBtn: {
        backgroundColor: Colors.primary,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    createBtnText: {
        color: '#000',
        fontWeight: 'bold',
        fontSize: 16,
    },
});
