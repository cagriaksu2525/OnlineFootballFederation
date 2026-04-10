import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
// Removed unused imports
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking } from 'react-native';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Modal,
    RefreshControl,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function ClanProfile() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const [clan, setClan] = useState<any>(null);
    const [roster, setRoster] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [userProfile, setUserProfile] = useState<any>(null);

    // Add Member Modal State
    const [addModalVisible, setAddModalVisible] = useState(false);
    const [availablePlayers, setAvailablePlayers] = useState<any[]>([]);
    const [loadingPlayers, setLoadingPlayers] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    // War Logic
    const [myCaptainClan, setMyCaptainClan] = useState<any>(null);
    const [pendingChallenges, setPendingChallenges] = useState<any[]>([]);
    const [sendingChallenge, setSendingChallenge] = useState(false);

    // Join Requests State
    const [joinRequestsVisible, setJoinRequestsVisible] = useState(false);
    const [joinRequests, setJoinRequests] = useState<any[]>([]);
    const [loadingRequests, setLoadingRequests] = useState(false);

    // Squad Selection Modal
    const [squadModalVisible, setSquadModalVisible] = useState(false);
    const [selectedSquadIds, setSelectedSquadIds] = useState<string[]>([]);


    const clanId = Array.isArray(id) ? id[0] : id;

    useEffect(() => {
        fetchClanData();
    }, [id]);

    const fetchClanData = async () => {
        try {
            // 1. Fetch User Profile
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('*')
                    .eq('id', user.id)
                    .single();
                setUserProfile(profile);
            }

            // 2. Fetch Clan Info
            const { data: clanData, error: clanError } = await supabase
                .from('clans')
                .select('*')
                .eq('id', clanId)
                .single();

            if (clanData) {
                // Check if current user is a captain of ANY clan OR an admin
                if (user?.id) {
                    const { data: myClan } = await supabase
                        .from('clans')
                        .select('id, name, captain_id')
                        .eq('captain_id', user.id)
                        .single();
                    setMyCaptainClan(myClan);

                    // If viewing own clan OR user is admin, fetch pending challenges
                    if (clanData.id === myClan?.id || userProfile?.role === 'admin') {
                        const { data: challenges } = await supabase
                            .from('clan_wars')
                            .select(`
                                id, 
                                created_at, 
                                away_clan:clans!away_clan_id(name, logo_url)
                            `)
                            .eq('home_clan_id', clanData.id)
                            .eq('status', 'pending');
                        setPendingChallenges(challenges || []);
                    }
                }
            }


            if (clanError) throw clanError;
            setClan(clanData);

            // 3. Fetch Roster (Profiles linked to this clan)
            const { data: rosterData, error: rosterError } = await supabase
                .from('profiles')
                .select('id, full_name, team_name, avatar_url, role, clan_order, phone_number')
                .eq('clan_id', clanId)
                .order('clan_order', { ascending: true });

            if (rosterError) throw rosterError;

            // Pre-calculate captain status with extremely robust comparison
            const processedRoster = (rosterData || []).map(p => {
                const captainId = String(clanData?.captain_id || '').toLowerCase().trim();
                const profileId = String(p.id || '').toLowerCase().trim();
                const isCaptain = !!(captainId && profileId === captainId);

                return {
                    ...p,
                    is_captain: isCaptain,
                    display_role: isCaptain ? (p.role === 'admin' ? 'admin' : 'kaptan') : p.role
                };
            });

            setRoster(processedRoster);
            // 4. Fetch Join Requests (If admin OR captain/member of this clan with correct role)
            const isFederationAdmin = userProfile?.role === 'admin';
            const isClanManager = (clanId === userProfile?.clan_id) && (userProfile?.role === 'kaptan' || userProfile?.role === 'assistant');
            
            if (isFederationAdmin || isClanManager) {
                fetchJoinRequests();
            }
        } catch (error) {
            console.error('Error fetching clan profile:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchJoinRequests = async () => {
        setLoadingRequests(true);
        try {
            const { data, error } = await supabase
                .from('clan_join_requests')
                .select(`
                    id,
                    created_at,
                    player:profiles!player_id(id, full_name, team_name, avatar_url)
                `)
                .eq('clan_id', clanId)
                .eq('status', 'pending');

            if (error) throw error;
            setJoinRequests(data || []);
        } catch (error: any) {
            console.error("Fetch requests error:", error);
        } finally {
            setLoadingRequests(false);
        }
    };

    const handleActionOnJoinRequest = async (requestId: string, action: 'approve' | 'decline') => {
        try {
            setLoadingRequests(true);
            const { error } = await supabase.rpc('handle_clan_join_request', {
                request_id: requestId,
                action: action
            });

            if (error) throw error;

            Alert.alert("Başarılı", action === 'approve' ? "İstek onaylandı ve oyuncu klana katıldı!" : "İstek reddedildi.");
            fetchJoinRequests();
            fetchClanData(); // Refresh roster
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setLoadingRequests(false);
        }
    };

    const fetchAvailablePlayers = async () => {
        setLoadingPlayers(true);
        try {
            const { data, error } = await supabase.rpc('get_available_players');
            if (error) throw error;
            setAvailablePlayers(data || []);
        } catch (error: any) {
            console.error("Fetch available error:", error);
        } finally {
            setLoadingPlayers(false);
        }
    };

    const pickImage = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled) {
            uploadLogo(result.assets[0]);
        }
    };

    const uploadLogo = async (asset: any) => {
        try {
            setLoading(true);
            const fileName = `clan_logo_${clan.id}_${Date.now()}.jpg`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, decode(asset.base64), {
                    contentType: 'image/jpeg',
                });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(fileName);

            const { error: updateError } = await supabase
                .from('clans')
                .update({ logo_url: publicUrl })
                .eq('id', clan.id);

            if (updateError) throw updateError;

            Alert.alert("Başarılı", "Klan logosu güncellendi! 📸");
            fetchClanData();
        } catch (error: any) {
            console.error("Upload error:", error);
            Alert.alert("Hata", "Logo yüklenemedi: " + error.message);
            setLoading(false);
        }
    };

    const handleAddMember = async (targetUserId: string) => {
        try {
            setLoadingPlayers(true);
            const { error } = await supabase.rpc('add_clan_member', { target_user_id: targetUserId });

            if (error) throw error;

            Alert.alert("Başarılı", "Oyuncu klana eklendi! ✨");
            setAddModalVisible(false);
            fetchClanData(); // Refresh roster
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setLoadingPlayers(false);
        }
    };

    const filteredPlayers = availablePlayers.filter(p =>
        (!p.clan_id) && // Strict check: Ensure they are not in a clan
        ((p.full_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (p.team_name || '').toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const handleJoinClan = async () => {
        let currentUser = userProfile;

        // JIT Auth Check: If profile is missing, try to fetch it one last time
        if (!currentUser) {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
                    if (profile) {
                        currentUser = profile;
                        setUserProfile(profile);
                    }
                }
            } catch (e) {
                console.error("JIT Auth check failed:", e);
            }
        }

        if (!currentUser) {
            Alert.alert("Hata", "Lütfen önce giriş yapın.");
            return;
        }

        if (currentUser.clan_id) {
            Alert.alert("Hata", "Zaten bir klana üyesisin. Önce mevcut klandan çıkmalısın.");
            return;
        }

        if (roster.length >= 30) {
            Alert.alert("Hata", "Klan kadrosu dolu (Max 30).");
            return;
        }

        try {
            setLoading(true);

            // Check if user already has a pending request for this clan
            const { data: existingRequest } = await supabase
                .from('clan_join_requests')
                .select('*')
                .eq('clan_id', id)
                .eq('player_id', currentUser.id)
                .eq('status', 'pending')
                .single();

            if (existingRequest) {
                Alert.alert("Bilgi", "Zaten bu klan için bekleyen bir katılım isteğin var.");
                return;
            }

            const { error } = await supabase
                .from('clan_join_requests')
                .insert({
                    clan_id: id,
                    player_id: currentUser.id,
                    status: 'pending'
                });

            if (error) throw error;

            Alert.alert("Başarılı", `${clan.name} klanına katılım isteğin gönderildi! Kaptan onayı bekleniyor.`);
            await fetchClanData();
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleLeaveClan = async () => {
        if (!userProfile) return;

        if (userProfile.id === clan.captain_id) {
            Alert.alert("Hata", "Klan başkanı klandan ayrılamaz. Önce başkanlığı devretmeli veya klanı silmelisiniz.");
            return;
        }

        Alert.alert(
            "Klandan Ayrıl",
            `${clan.name} klanından ayrılmak istediğinize emin misiniz?`,
            [
                { text: "Vazgeç", style: "cancel" },
                {
                    text: "Ayrıl",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setLoading(true);
                            const { error } = await supabase
                                .from('profiles')
                                .update({ clan_id: null })
                                .eq('id', userProfile.id);

                            if (error) throw error;

                            Alert.alert("Başarılı", "Klandan ayrıldınız.");
                            fetchClanData();
                        } catch (error: any) {
                            Alert.alert("Hata", error.message);
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };




    const handleKickMember = (targetUserId: string, targetName: string) => {
        Alert.alert(
            "Oyuncuyu Kov",
            `${targetName} isimli oyuncuyu klandan çıkarmak istediğinize emin misiniz?`,
            [
                { text: "Vazgeç", style: "cancel" },
                {
                    text: "Kov",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setLoading(true);
                            const { error } = await supabase.rpc('kick_clan_member', { target_user_id: targetUserId });
                            if (error) throw error;
                            Alert.alert("Başarılı", "Oyuncu klandan çıkarıldı.");
                            fetchClanData();
                        } catch (error: any) {
                            Alert.alert("Hata", error.message);
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const handleDeleteClanProfile = () => {
        Alert.alert(
            "Klanı Sil",
            `${clan?.name} klanını tamamen silmek istediğinize emin misiniz? Bu işlem geri alınamaz ve tüm üyeler klandan çıkarılacaktır.`,
            [
                { text: "Vazgeç", style: "cancel" },
                {
                    text: "SİL",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setLoading(true);
                            const { error } = await supabase.rpc('delete_clan', { target_clan_id: id });
                            if (error) throw error;
                            
                            Alert.alert("Başarılı", "Klan silindi.");
                            router.replace('/clans');
                        } catch (error: any) {
                            Alert.alert("Hata", error.message);
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const handleSaveSquad = async () => {
        if (selectedSquadIds.length !== 11) {
            Alert.alert("Eksik Seçim", `Lütfen tam olarak 11 oyuncu seçin (Şu an: ${selectedSquadIds.length})`);
            return;
        }

        try {
            setLoading(true);
            setSquadModalVisible(false);

            // Construct new order: selected 11 first, then everyone else
            const otherIds = roster
                .filter(p => !selectedSquadIds.includes(p.id))
                .map(p => p.id);

            const finalOrder = [...selectedSquadIds, ...otherIds];

            const updates = finalOrder.map((pid, idx) =>
                supabase.from('profiles').update({ clan_order: idx }).eq('id', pid)
            );

            await Promise.all(updates);

            Alert.alert("Başarılı", "İlk 11 kadrosu güncellendi! ⚔️");
            fetchClanData();
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleChallenge = async () => {
        // Can challenge if captain of another clan OR admin
        // Note: For admins, we need logic to decide WHICH clan they are challenging ON BEHALF OF.
        // If an admin has no clan, they can't challenge "as" anyone easily without a picker.
        // Assuming current requirement is for admins who ARE also captains or members, or debugging.
        // Actually, if an admin is not a captain, 'myCaptainClan' is null.
        // Let's assume for now admin privilege extends the existing logic: if they HAVE a clan, they can challenge.
        // OR better: Admin can force a war maybe? 
        // User request "adminlere de düello yetkisi ver" usually means "let me do what a captain does".
        // If an admin is NOT a captain, they have no "Team" to fight with.
        // Unless they can matchmake TWO OTHER clans. That's a different feature.
        // Let's stick to: "If I am an admin, treat me like I own my clan".

        if (!myCaptainClan && userProfile?.role !== 'admin') return;

        // If admin has no clan, we can't really "challenge". 
        // CHECK: Does the user want admins to accept/decline? Yes.
        // Does the user want admins to SEND challenges? Probably.
        // But send from WHOM? 
        // If admin is in a clan, let them send for their clan.
        // If admin is NOT in a clan, disabled.

        const challengerClanId = myCaptainClan?.id || userProfile?.clan_id;

        if (!challengerClanId) {
            Alert.alert("Hata", "Bir klana üye olmadığınız için meydan okuyamazsınız.");
            return;
        }

        setSendingChallenge(true);
        try {
            // Check if already challenged
            const { data: existing } = await supabase
                .from('clan_wars')
                .select('id')
                .or(`and(home_clan_id.eq.${id},away_clan_id.eq.${challengerClanId}),and(home_clan_id.eq.${challengerClanId},away_clan_id.eq.${id})`)
                .in('status', ['pending', 'scheduled', 'ongoing'])
                .single();

            if (existing) {
                Alert.alert("Bilgi", "Zaten aktif veya bekleyen bir savaşınız var.");
                return;
            }

            const { error } = await supabase
                .from('clan_wars')
                .insert({
                    home_clan_id: id, // Defender
                    away_clan_id: challengerClanId, // Challenger
                    status: 'pending'
                });

            if (error) throw error;
            Alert.alert("Başarılı", `${clan.name} klanına meydan okuma gönderildi! ⚔️`);
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setSendingChallenge(false);
        }
    };

    const handleRespondToChallenge = async (warId: string, accept: boolean) => {
        try {
            if (accept) {
                // RPC calls the function to pair players and update status to 'scheduled'
                const { error } = await supabase.rpc('generate_clan_matchups', { war_id: warId });

                if (error) throw error;

                Alert.alert("Savaş Başladı!", "Klan savaşı kabul edildi ve eşleşmeler oluşturuldu! ⚔️");
            } else {
                const { error } = await supabase
                    .from('clan_wars')
                    .update({ status: 'declined' })
                    .eq('id', warId);

                if (error) throw error;

                Alert.alert("Reddedildi", "Meydan okuma reddedildi.");
            }
            fetchClanData(); // Refresh list
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        }
    };


    const pickUserAvatar = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled) {
            uploadUserAvatar(result.assets[0]);
        }
    };

    const uploadUserAvatar = async (asset: any) => {
        try {
            setLoading(true);
            const fileName = `avatar_${userProfile.id}_${Date.now()}.jpg`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(fileName, decode(asset.base64), {
                    contentType: 'image/jpeg',
                });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(fileName);

            const { error: updateError } = await supabase
                .from('profiles')
                .update({ avatar_url: publicUrl })
                .eq('id', userProfile.id);

            if (updateError) throw updateError;

            Alert.alert("Başarılı", "Profil fotoğrafın güncellendi! 📸");
            fetchClanData(); // Refresh roster to see new image
        } catch (error: any) {
            console.error("Avatar upload error:", error);
            Alert.alert("Hata", "Fotoğraf yüklenemedi: " + error.message);
            setLoading(false);
        }
    };

    const renderPlayerItem = ({ item, index }: any) => {
        const isCurrentUser = userProfile?.id === item.id;
        const isInitial11 = index < 11;
        
        // Ultra-robust Captain Check
        const captainId = String(clan?.captain_id || '').toLowerCase().trim();
        const profileId = String(item.id || '').toLowerCase().trim();
        const isCaptainByName = (item.full_name?.toUpperCase() === 'O.F.F ADMİN');
        const isCaptainByRole = (item.role === 'kaptan' || item.display_role === 'kaptan');
        const isCaptainById = (captainId && profileId === captainId);
        
        const isCaptain = !!(item.is_captain || isCaptainById || isCaptainByRole || (isCaptainByName && clan?.name?.toLowerCase().includes('federation')));
        
        const rankColor = isInitial11 ? Colors.primary : '#64748B';

        return (
            <View style={[styles.playerCard, isCaptain && { borderColor: Colors.primary, borderWidth: 1.5, backgroundColor: 'rgba(234, 179, 8, 0.05)' }]}>
                <View style={[styles.playerNumber, isInitial11 && { borderColor: Colors.primary + '50', backgroundColor: Colors.primary + '10' }]}>
                    <Text style={[styles.playerNumberText, { color: rankColor }]}>{index + 1}</Text>
                </View>
                <TouchableOpacity
                    style={styles.playerAvatarContainer}
                    disabled={!isCurrentUser}
                    onPress={pickUserAvatar}
                >
                    {item.avatar_url ? (
                        <Image source={{ uri: item.avatar_url }} style={styles.playerAvatar} />
                    ) : (
                        <Ionicons name="person" size={20} color="#64748B" />
                    )}
                    {isCurrentUser && (
                        <View style={{
                            position: 'absolute',
                            right: -2,
                            bottom: -2,
                            backgroundColor: '#EAB308',
                            width: 16,
                            height: 16,
                            borderRadius: 8,
                            justifyContent: 'center',
                            alignItems: 'center',
                            borderWidth: 1,
                            borderColor: '#020617'
                        }}>
                            <Ionicons name="camera" size={10} color="#000" />
                        </View>
                    )}
                </TouchableOpacity>
                <View style={styles.playerInfo}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                        <Text style={[styles.playerName, { maxWidth: '55%' }]} numberOfLines={1}>{item.full_name || 'İSİMSİZ OYUNCU'}</Text>
                        {isCaptain && (
                            <View style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                                <View style={[styles.captainBadge, { flexShrink: 0 }]}> 
                                    <Ionicons name="star" size={10} color="#000" />
                                    <Text style={styles.captainBadgeText}>KAPTAN</Text>
                                </View>
                                {item.phone_number && (
                                <TouchableOpacity
                                    onPress={() => Linking.openURL(`https://wa.me/${item.phone_number}`)}
                                    style={styles.contactButton}
                                >
                                    <Ionicons name="logo-whatsapp" size={14} color="#FFF" />
                                    <Text style={styles.contactButtonText}>İletişim</Text>
                                </TouchableOpacity>
                                )}
                            </View>
                        )}
                        {(item.role === 'admin' || (isCaptain && item.full_name?.toUpperCase().includes('ADMİN'))) && (
                            <View style={[styles.captainBadge, { backgroundColor: '#38BDF8', flexShrink: 0, marginLeft: isCaptain ? 4 : 0 }]}>
                                <Ionicons name="shield-checkmark" size={10} color="#FFF" />
                                <Text style={[styles.captainBadgeText, { color: '#FFF' }]}>ADMİN</Text>
                            </View>
                        )}
                        {item.role === 'assistant' && (
                            <View style={[styles.captainBadge, { backgroundColor: '#64748B', marginLeft: isCaptain ? 4 : 0 }]}>
                                <Ionicons name="shield" size={10} color="#FFF" />
                                <Text style={[styles.captainBadgeText, { color: '#FFF' }]}>YARDIMCI</Text>
                            </View>
                        )}
                    </View>
                    <Text style={styles.playerTeam}>{item.team_name || 'Takım Belirtilmedi'}</Text>
                </View>

                {isInitial11 && (
                    <View style={{ marginRight: 10 }}>
                        <Ionicons name="flash" size={14} color={Colors.primary} />
                    </View>
                )}

                <View style={styles.playerStatus}>
                    <View style={styles.onlineDot} />
                </View>

                {((userProfile?.id === clan.captain_id) || (userProfile?.role === 'admin')) && !isCaptain && (
                    <TouchableOpacity
                        style={{
                            backgroundColor: 'rgba(239, 68, 68, 0.1)',
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 8,
                            borderWidth: 1,
                            borderColor: 'rgba(239, 68, 68, 0.2)',
                            marginLeft: 10
                        }}
                        onPress={() => handleKickMember(item.id, item.full_name)}
                    >
                        <Text style={{ color: '#EF4444', fontSize: 10, fontWeight: '900' }}>KOV</Text>
                    </TouchableOpacity>
                )}
            </View>
        );
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#EAB308" />
            </View>
        );
    }

    if (!clan) {
        return (
            <View style={styles.errorContainer}>
                <Text style={styles.errorText}>Klan bulunamadı.</Text>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButtonLarge}>
                    <Text style={styles.backButtonText}>Geri Dön</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#F8FAFC" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{clan.name.toUpperCase()}</Text>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                    {(userProfile?.id === clan?.captain_id || userProfile?.role === 'admin') && (
                        <TouchableOpacity 
                            style={[styles.settingsButton, { backgroundColor: 'rgba(239, 68, 68, 0.1)' }]}
                            onPress={handleDeleteClanProfile}
                        >
                            <Ionicons name="trash-outline" size={22} color="#EF4444" />
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity style={styles.settingsButton}>
                        <Ionicons name="settings-outline" size={22} color="#F8FAFC" />
                    </TouchableOpacity>
                </View>
            </View>

            <FlatList
                data={roster}
                renderItem={renderPlayerItem}
                keyExtractor={(item) => item.id}
                ListHeaderComponent={
                    <View style={styles.topSection}>
                        <View style={styles.logoWrapper}>
                            <Image
                                source={{ uri: clan.logo_url || 'https://via.placeholder.com/150' }}
                                style={styles.mainLogo}
                            />
                            {(userProfile?.id === clan.captain_id || userProfile?.role === 'admin') && (
                                <TouchableOpacity style={styles.editLogoBtn} onPress={pickImage}>
                                    <Ionicons name="camera" size={16} color="#FFF" />
                                </TouchableOpacity>
                            )}
                        </View>
                        <Text style={styles.clanNameTitle}>{clan.name}</Text>
                        <View style={styles.statsRow}>
                            <View style={styles.statBox}>
                                <Text style={styles.statValue}>{clan.total_points}</Text>
                                <Text style={styles.statLabel}>PUAN</Text>
                            </View>
                            <View style={styles.statDivider} />
                            <View style={styles.statBox}>
                                <Text style={styles.statValue}>{roster.length}/30</Text>
                                <Text style={styles.statLabel}>KADRO</Text>
                            </View>
                        </View>

                        <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginTop: 25,
                            marginBottom: 15,
                            paddingHorizontal: 20,
                        }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                <Text style={[styles.rosterTitle, { marginTop: 0, textAlign: 'left', width: 'auto' }]}>OYUNCULAR</Text>
                                {(userProfile?.id === clan?.captain_id || userProfile?.role === 'admin' || userProfile?.role === 'kaptan') && (
                                    <TouchableOpacity
                                        style={{
                                            backgroundColor: Colors.primary,
                                            paddingHorizontal: 8,
                                            paddingVertical: 3,
                                            borderRadius: 6,
                                            shadowColor: Colors.primary,
                                            shadowOpacity: 0.3,
                                            shadowRadius: 5,
                                        }}
                                        onPress={() => {
                                            setSelectedSquadIds(roster.slice(0, 11).map(p => p.id));
                                            setSquadModalVisible(true);
                                        }}
                                    >
                                        <Text style={{ color: '#000', fontSize: 10, fontWeight: '900' }}>İLK 11 KUR</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                            {((userProfile?.id === clan.captain_id) || (userProfile?.role === 'admin') || (userProfile?.role === 'kaptan') || (userProfile?.role === 'assistant' && userProfile.clan_id === clan.id)) && (
                                <View style={{ flexDirection: 'column', gap: 6, alignItems: 'stretch', minWidth: 120 }}>
                                    <TouchableOpacity
                                        style={{
                                            backgroundColor: Colors.primary,
                                            paddingHorizontal: 8,
                                            paddingVertical: 4,
                                            borderRadius: 8,
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: 4,
                                            shadowColor: Colors.primary,
                                            shadowOffset: { width: 0, height: 0 },
                                            shadowOpacity: 0.3,
                                            shadowRadius: 5,
                                            elevation: 3
                                        }}
                                        onPress={() => {
                                            setAddModalVisible(true);
                                            fetchAvailablePlayers();
                                        }}
                                    >
                                        <Ionicons name="add-circle" size={12} color="#000" />
                                        <Text style={{ color: '#000', fontSize: 10, fontWeight: '900' }}>EKLE</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={{
                                            backgroundColor: Colors.primary,
                                            paddingHorizontal: 8,
                                            paddingVertical: 4,
                                            borderRadius: 8,
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: 4,
                                            shadowColor: Colors.primary,
                                            shadowOffset: { width: 0, height: 0 },
                                            shadowOpacity: 0.3,
                                            shadowRadius: 5,
                                            elevation: 3
                                        }}
                                        onPress={() => {
                                            setJoinRequestsVisible(true);
                                            fetchJoinRequests();
                                        }}
                                    >
                                        <Ionicons name="notifications" size={12} color="#000" />
                                        <Text style={{ color: '#000', fontSize: 10, fontWeight: '900' }}>DAVET/ONAY</Text>
                                        {joinRequests.length > 0 && (
                                            <View style={{
                                                backgroundColor: '#EF4444',
                                                borderRadius: 6,
                                                minWidth: 14,
                                                height: 14,
                                                justifyContent: 'center',
                                                alignItems: 'center',
                                                paddingHorizontal: 3,
                                            }}>
                                                <Text style={{ color: '#FFF', fontSize: 8, fontWeight: '900' }}>{joinRequests.length}</Text>
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    </View>
                }
                contentContainerStyle={styles.listContent}
                refreshControl={
                    <RefreshControl refreshing={loading} onRefresh={fetchClanData} tintColor={'#EAB308'} />
                }
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Text style={styles.emptyText}>Bu klanda henüz oyuncu bulunmuyor.</Text>
                    </View>
                }
            />

            {/* Captain Actions / Challenges Section */}


            <View style={styles.footer}>
                {userProfile?.clan_id === clanId && (
                    <TouchableOpacity
                        style={[styles.challengeButton, { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderColor: '#EF4444', borderWidth: 1, marginBottom: 12 }]}
                        onPress={handleLeaveClan}
                    >
                        <Ionicons name="exit-outline" size={20} color="#EF4444" />
                        <Text style={[styles.challengeButtonText, { color: '#EF4444' }]}>KLANDAN AYRIL</Text>
                    </TouchableOpacity>
                )}

                <TouchableOpacity
                    style={[
                        styles.primaryButton,
                        userProfile?.clan_id === clanId && { backgroundColor: '#22C55E', shadowColor: '#22C55E' }
                    ]}
                    onPress={userProfile?.clan_id === clanId ? undefined : handleJoinClan}
                    disabled={userProfile?.clan_id === clanId}
                >
                    <Text style={styles.primaryButtonText}>
                        {userProfile?.clan_id === clanId ? 'KLAN ÜYESİSİN' : 'KLANA KATIL / BAŞVUR'}
                    </Text>
                </TouchableOpacity>

                {/* Challenge Button for Visitor Captains OR Admin Member */}
                {(myCaptainClan || (userProfile?.role === 'admin' && userProfile?.clan_id)) && userProfile?.clan_id !== clanId && (
                    <TouchableOpacity
                        style={[styles.challengeButton, sendingChallenge && { opacity: 0.7 }]}
                        onPress={handleChallenge}
                        disabled={sendingChallenge}
                    >
                        {sendingChallenge ? (
                            <ActivityIndicator color="#000" />
                        ) : (
                            <>
                                <Ionicons name="skull" size={20} color="#000" />
                                <Text style={styles.challengeButtonText}>MEYDAN OKU ⚔️</Text>
                            </>
                        )}
                    </TouchableOpacity>
                )}
            </View>

            {/* ADD PLAYER MODAL */}
            <Modal
                visible={addModalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setAddModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>KADROYA OYUNCU EKLE</Text>
                            <TouchableOpacity onPress={() => setAddModalVisible(false)}>
                                <Ionicons name="close" size={24} color="#FFF" />
                            </TouchableOpacity>
                        </View>

                        <TextInput
                            style={styles.searchInput}
                            placeholder="Oyuncu ara..."
                            placeholderTextColor="#64748B"
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />

                        {loadingPlayers ? (
                            <ActivityIndicator color={Colors.primary} style={{ marginTop: 20 }} />
                        ) : (
                            <FlatList
                                data={filteredPlayers}
                                keyExtractor={(item) => item.id}
                                contentContainerStyle={{ paddingBottom: 20 }}
                                renderItem={({ item }) => (
                                    <View style={styles.availablePlayerItem}>
                                        <Text style={styles.availName}>{item.full_name || item.team_name || item.email}</Text>
                                        <TouchableOpacity
                                            style={styles.addBtn}
                                            onPress={() => handleAddMember(item.id)}
                                        >
                                            <Text style={styles.addBtnText}>EKLE</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}
                                ListEmptyComponent={
                                    <Text style={{ color: '#64748B', textAlign: 'center', marginTop: 20 }}>
                                        Eklenebilir oyuncu bulunamadı.
                                    </Text>
                                }
                            />
                        )}
                    </View>
                </View>
            </Modal>

            {/* Join Requests Modal */}
            <Modal
                visible={joinRequestsVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setJoinRequestsVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>KATILIM İSTEKLERİ</Text>
                            <TouchableOpacity onPress={() => setJoinRequestsVisible(false)}>
                                <Ionicons name="close" size={24} color="#64748B" />
                            </TouchableOpacity>
                        </View>

                        {loadingRequests ? (
                            <ActivityIndicator color={Colors.primary} style={{ marginTop: 20 }} />
                        ) : (
                            <FlatList
                                data={joinRequests}
                                keyExtractor={(item) => item.id}
                                contentContainerStyle={{ paddingBottom: 20 }}
                                renderItem={({ item }) => (
                                    <View style={styles.availablePlayerItem}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.availName}>{item.player?.full_name || 'İsimsiz'}</Text>
                                            <Text style={{ color: '#64748B', fontSize: 11 }}>{item.player?.team_name || 'Takım Yok'}</Text>
                                        </View>
                                        <View style={{ flexDirection: 'row', gap: 8 }}>
                                            <TouchableOpacity
                                                style={[styles.addBtn, { backgroundColor: '#EF4444' }]}
                                                onPress={() => handleActionOnJoinRequest(item.id, 'decline')}
                                            >
                                                <Text style={styles.addBtnText}>REDDET</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                style={styles.addBtn}
                                                onPress={() => handleActionOnJoinRequest(item.id, 'approve')}
                                            >
                                                <Text style={styles.addBtnText}>ONAYLA</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                )}
                                ListEmptyComponent={
                                    <Text style={{ color: '#64748B', textAlign: 'center', marginTop: 20 }}>
                                        Bekleyen katılım isteği bulunamadı.
                                    </Text>
                                }
                            />
                        )}
                    </View>
                </View>
            </Modal>

            {/* SQUAD SELECTION MODAL */}
            <Modal
                visible={squadModalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setSquadModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>İLK 11 KADROSU SEÇ (11/11)</Text>
                            <TouchableOpacity onPress={() => setSquadModalVisible(false)}>
                                <Ionicons name="close" size={24} color="#64748B" />
                            </TouchableOpacity>
                        </View>

                        <Text style={{ color: Colors.primary, fontSize: 13, marginBottom: 15, textAlign: 'center', fontWeight: 'bold' }}>
                            Seçilen oyuncular listede en üstte görünecektir. ({selectedSquadIds.length}/11)
                        </Text>

                        <FlatList
                            data={roster}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => {
                                const isSelected = selectedSquadIds.includes(item.id);
                                return (
                                    <TouchableOpacity
                                        style={[styles.playerItem, isSelected && { backgroundColor: Colors.primary + '20', borderColor: Colors.primary }]}
                                        onPress={() => {
                                            if (isSelected) {
                                                setSelectedSquadIds(prev => prev.filter(id => id !== item.id));
                                            } else {
                                                if (selectedSquadIds.length < 11) {
                                                    setSelectedSquadIds(prev => [...prev, item.id]);
                                                } else {
                                                    Alert.alert("Sınır", "En fazla 11 oyuncu seçilebilir.");
                                                }
                                            }
                                        }}
                                    >
                                        <Image source={{ uri: item.avatar_url || 'https://via.placeholder.com/100' }} style={styles.playerAvatarSmall} />
                                        <View style={{ flex: 1 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                <Text style={[styles.playerNameSmall, { flexShrink: 1 }]} numberOfLines={1}>{item.full_name}</Text>
                                                {(item.is_captain || item.role === 'kaptan') && (
                                                    <View style={[styles.captainBadge, { transform: [{ scale: 0.8 }], flexShrink: 0 }]}>
                                                        <Ionicons name="star" size={8} color="#000" />
                                                        <Text style={[styles.captainBadgeText, { fontSize: 7 }]}>
                                                            KAPTAN
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                            <Text style={styles.playerTeamSmall}>{item.team_name}</Text>
                                        </View>
                                        <View style={[styles.checkbox, isSelected && styles.checkboxActive]}>
                                            {isSelected && <Ionicons name="checkmark" size={16} color="#000" />}
                                        </View>
                                    </TouchableOpacity>
                                );
                            }}
                        />

                        <TouchableOpacity
                            style={[styles.saveBtn, selectedSquadIds.length !== 11 && { opacity: 0.5 }]}
                            onPress={handleSaveSquad}
                            disabled={selectedSquadIds.length !== 11}
                        >
                            <Text style={styles.saveBtnText}>KADROYU KAYDET</Text>
                        </TouchableOpacity>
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
    loadingContainer: {
        flex: 1,
        backgroundColor: '#020617',
        justifyContent: 'center',
        alignItems: 'center',
    },
    errorContainer: {
        flex: 1,
        backgroundColor: '#020617',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    errorText: {
        color: '#F8FAFC',
        fontSize: 18,
        marginBottom: 20,
    },
    backButtonLarge: {
        backgroundColor: '#EAB308',
        paddingHorizontal: 30,
        paddingVertical: 15,
        borderRadius: 12,
    },
    backButtonText: {
        color: '#020617',
        fontSize: 14,
        fontWeight: 'bold',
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
    settingsButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    topSection: {
        alignItems: 'center',
        paddingVertical: 15,
    },
    logoWrapper: {
        width: 100,
        height: 100,
        borderRadius: 50,
        padding: 5,
        borderWidth: 2,
        borderColor: '#EAB308',
        backgroundColor: 'rgba(234, 179, 8, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#EAB308',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.3,
        shadowRadius: 15,
        elevation: 10,
        position: 'relative' // Ensure relative positioning for absolute child
    },
    mainLogo: {
        width: 80,
        height: 80,
        borderRadius: 40,
        borderWidth: 3,
        borderColor: '#EAB308',
        backgroundColor: '#1E293B',
    },
    editLogoBtn: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        backgroundColor: Colors.primary,
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#020617',
        zIndex: 50,
        elevation: 10, // Android shadow/layer priority
    },
    contactButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#25D366',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
        gap: 4,
        alignSelf: 'center',
        marginTop: 8,
    },
    contactButtonText: {
        color: '#FFF',
        fontWeight: '900',
        fontSize: 10,
    },
    clanNameTitle: {
        color: '#F8FAFC',
        fontSize: 22,
        fontWeight: '900',
        marginTop: 10,
        letterSpacing: 1,
    },
    statsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 10,
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
    },
    statBox: {
        alignItems: 'center',
    },
    statValue: {
        color: '#EAB308',
        fontSize: 16,
        fontWeight: '900',
    },
    statLabel: {
        color: '#64748B',
        fontSize: 10,
        fontWeight: 'bold',
        marginTop: 2,
    },
    statDivider: {
        width: 1,
        height: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        marginHorizontal: 20,
    },
    rosterTitle: {
        color: '#EAB308',
        fontSize: 16,
        fontWeight: '900',
        marginTop: 40,
        letterSpacing: 4,
        width: '100%',
        textAlign: 'center',
    },
    listContent: {
        paddingBottom: 220,
    },
    playerCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(30, 41, 59, 0.3)',
        marginHorizontal: 20,
        marginVertical: 6,
        padding: 12,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.03)',
    },
    playerNumber: {
        width: 30,
        alignItems: 'center',
    },
    playerNumberText: {
        color: '#64748B',
        fontSize: 12,
        fontWeight: '900',
    },
    playerAvatarContainer: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 10,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    playerAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
    },
    playerInfo: {
        flex: 1,
        marginLeft: 15,
    },
    playerName: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: 'bold',
    },
    playerTeam: {
        color: '#64748B',
        fontSize: 11,
        marginTop: 2,
    },
    playerStatus: {
        paddingHorizontal: 10,
    },
    onlineDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#22C55E',
    },
    captainBadge: {
        backgroundColor: '#EAB308',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
        gap: 4,
        borderColor: '#EAB308',
        shadowColor: '#EAB308',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4,
        shadowRadius: 4,
        elevation: 5,
    },
    captainBadgeText: {
        color: '#000',
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 1,
    },
    footer: {
        position: 'absolute',
        bottom: 0,
        width: '100%',
        padding: 20,
        backgroundColor: '#020617',
    },
    primaryButton: {
        backgroundColor: '#EAB308',
        paddingVertical: 18,
        borderRadius: 16,
        alignItems: 'center',
        shadowColor: '#EAB308',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
    },
    primaryButtonText: {
        color: '#020617',
        fontSize: 15,
        fontWeight: '900',
        letterSpacing: 1,
    },
    emptyContainer: {
        paddingVertical: 50,
        alignItems: 'center',
    },
    emptyText: {
        color: '#64748B',
        fontSize: 13,
    },
    addPlayerButton: {
        backgroundColor: Colors.primary,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 12,
        marginBottom: 10,
    },
    addPlayerText: {
        color: '#000',
        fontWeight: 'bold',
        marginLeft: 8,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.8)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#1E293B',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        height: '70%',
        padding: 24,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: '900',
    },
    searchInput: {
        backgroundColor: '#0F172A',
        padding: 15,
        borderRadius: 12,
        color: '#FFF',
        marginBottom: 15,
        borderWidth: 1,
        borderColor: '#334155',
    },
    availablePlayerItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#0F172A',
        padding: 15,
        borderRadius: 12,
        marginBottom: 8,
    },
    availName: {
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: 14,
    },
    addBtn: {
        backgroundColor: '#22C55E',
        paddingHorizontal: 15,
        paddingVertical: 6,
        borderRadius: 8,
    },
    addBtnText: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: 'bold',
    },
    // Challenge Styles
    challengesContainer: {
        marginTop: 20,
        marginHorizontal: 20,
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        borderRadius: 16,
        padding: 15,
        borderWidth: 1,
        borderColor: Colors.gold,
    },
    challengesTitle: {
        color: Colors.gold,
        fontSize: 12,
        fontWeight: '900',
        marginBottom: 10,
        textAlign: 'center'
    },
    challengeCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgba(0,0,0,0.3)',
        padding: 10,
        borderRadius: 10,
        marginBottom: 8
    },
    challengerInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8
    },
    challengerLogo: {
        width: 30,
        height: 30,
        borderRadius: 15,
        backgroundColor: '#475569'
    },
    challengerName: {
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: 12
    },
    challengeActions: {
        flexDirection: 'row',
        gap: 5
    },
    acceptBtn: {
        backgroundColor: Colors.success,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6
    },
    declineBtn: {
        backgroundColor: '#EF4444',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6
    },
    btnText: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: 'bold'
    },
    challengeButton: {
        backgroundColor: '#EF4444',
        paddingVertical: 18,
        borderRadius: 16,
        alignItems: 'center',
        marginTop: 10,
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 8,
        shadowColor: '#EF4444',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
    },
    challengeButtonText: {
        color: '#000',
        fontSize: 15,
        fontWeight: '900',
        letterSpacing: 1,
    },
    // Squad Selection Modal Styles
    playerItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderRadius: 12,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        marginBottom: 8,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    playerAvatarSmall: {
        width: 32,
        height: 32,
        borderRadius: 16,
        marginRight: 10,
    },
    playerNameSmall: {
        color: '#FFF',
        fontSize: 13,
        fontWeight: 'bold',
    },
    playerTeamSmall: {
        color: '#64748B',
        fontSize: 10,
    },
    checkbox: {
        width: 24,
        height: 24,
        borderRadius: 6,
        borderWidth: 2,
        borderColor: '#64748B',
        justifyContent: 'center',
        alignItems: 'center',
    },
    checkboxActive: {
        backgroundColor: Colors.primary,
        borderColor: Colors.primary,
    },
    saveBtn: {
        backgroundColor: Colors.primary,
        paddingVertical: 15,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 20,
    },
    saveBtnText: {
        color: '#000',
        fontWeight: '900',
        letterSpacing: 1,
    },
});

