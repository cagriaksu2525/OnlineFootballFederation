import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator, Alert, FlatList, Image,
    Linking,
    Modal,
    RefreshControl,
    SafeAreaView, StyleSheet, Text, TextInput, TouchableOpacity, View
} from 'react-native';
import { Colors } from '../../../constants/theme';
import { supabase } from '../../../lib/supabase';

// --- Utility Functions ---
const handleOpenWhatsApp = (phone: string, name: string, tournamentName?: string) => {
    let cleanPhone = phone.replace(/\D/g, '');
    if (!cleanPhone.startsWith('90')) cleanPhone = '90' + cleanPhone;
    const message = `Merhaba ${name}, ${tournamentName || 'Fast'} turnuvası maçımız için yazıyorum.`;
    const url = `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;

    Linking.canOpenURL(url).then(supported => {
        if (supported) {
            Linking.openURL(url);
        } else {
            Alert.alert("Hata", "WhatsApp yüklü değil.");
        }
    });
};

export default function ClanWarDetailScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const [war, setWar] = useState<any>(null);
    const [matchups, setMatchups] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);
    const [userRole, setUserRole] = useState<string>('user');

    // Interaction State
    const [selectedMatch, setSelectedMatch] = useState<any>(null);
    const [modalVisible, setModalVisible] = useState(false);
    const [homeScoreInput, setHomeScoreInput] = useState('');
    const [awayScoreInput, setAwayScoreInput] = useState('');
    const [proofImage, setProofImage] = useState<any>(null);
    const [submitting, setSubmitting] = useState(false);
    const [isPendingExpanded, setIsPendingExpanded] = useState(false);
    const [selectedProof, setSelectedProof] = useState<string | null>(null);

    useEffect(() => {
        getCurrentUser();
    }, []);

    useEffect(() => {
        if (id) fetchDetails();
    }, [id]);

    const [userClanId, setUserClanId] = useState<string | null>(null);

    const getCurrentUser = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            setUserId(user.id);
            const { data: profile } = await supabase.from('profiles').select('role, clan_id').eq('id', user.id).single();
            if (profile) {
                setUserRole(profile.role || 'user');
                setUserClanId(profile.clan_id);
            }
        }
    };

    const fetchDetails = async () => {
        setLoading(true);
        // 1. Fetch War Details
        const { data: warData, error: warError } = await supabase
            .from('clan_wars')
            .select(`
                *,
                home_clan:clans!home_clan_id(name, logo_url, captain_id),
                away_clan:clans!away_clan_id(name, logo_url, captain_id)
            `)
            .eq('id', id)
            .single();

        if (warError) {
            console.error("War fetch error:", warError);
        } else {
            setWar(warData);

            // 2. Fetch Matchups (11v11)
            const { data: matchData, error: matchError } = await supabase
                .from('clan_war_matchups')
                .select(`
                    *,
                    home_player:profiles!home_player_id(full_name, team_name, avatar_url, phone_number),
                    away_player:profiles!away_player_id(full_name, team_name, avatar_url, phone_number)
                `)
                .eq('clan_war_id', id)
                .order('created_at', { ascending: true }); // Simple order

            if (matchError) console.error("Matchups error:", matchError);
            else setMatchups(matchData || []);
        }
        setLoading(false);
    };

    const isCaptain = () => {
        if (!userId || !war) return false;
        const homeCap = war.home_clan?.captain_id;
        const awayCap = war.away_clan?.captain_id;
        // console.log(`DEBUG: isCaptain Check - User: ${userId} Home: ${homeCap} Away: ${awayCap}`);
        return userId === homeCap || userId === awayCap;
    };

    const isAdmin = () => {
        return userRole === 'admin' || userRole === 'assistant'; // Global system admins
    };

    const isClanLeader = () => {
        if (!userId || !war) return false;

        // 1. Official Captains (from clans table)
        const homeCap = war.home_clan?.captain_id;
        const awayCap = war.away_clan?.captain_id;
        if (userId === homeCap || userId === awayCap) return true;

        // 2. Clan Assistants / Vice-Captains (Members with role 'kaptan' or 'assistant')
        // We need to know which clan the user belongs to.
        // We can check if user is in home_clan or away_clan roster (implicit via profiles table check done elsewhere, 
        // but here we just rely on the 'role' field from their profile).

        /* 
           Logic: If my role is 'kaptan' or 'assistant', AND I am a member of Home or Away clan.
           We assume the 'userRole' state comes from 'profiles' table.
           But we need to know the USER'S clan_id to match with war.home_clan_id/away_clan_id.
           We'll fetch user's clan_id in getCurrentUser first.
        */
        return false; // Placeholder until we fetch clan_id
    };

    const canManageMatch = () => {
        // 1. Global Admin
        if (isAdmin()) return true;

        // 2. Official Captain check
        if (!userId || !war) return false;
        const homeCap = war.home_clan?.captain_id;
        const awayCap = war.away_clan?.captain_id;
        if (userId === homeCap || userId === awayCap) return true;

        // 3. Role-based Clan Leadership (Assistant Captains)
        // If user has role 'kaptan' or 'assistant', AND belongs to one of the warring clans
        if ((userRole === 'kaptan' || userRole === 'assistant') && userClanId) {
            if (userClanId === war.home_clan_id || userClanId === war.away_clan_id) {
                return true;
            }
        }

        return false;
    };

    const openMatchModal = (match: any) => {
        setSelectedMatch(match);
        setHomeScoreInput(match.home_score?.toString() || '0');
        setAwayScoreInput(match.away_score?.toString() || '0');
        setProofImage(null);
        setModalVisible(true);
    };

    const updateWarScore = async () => {
        if (!id) return;

        // Fetch the latest matchup data
        const { data: latestMatchups, error: matchError } = await supabase
            .from('clan_war_matchups')
            .select('status, home_score, away_score')
            .eq('clan_war_id', id);

        if (matchError) {
            console.error("Error fetching latest matchups for war score update:", matchError);
            return;
        }

        if (latestMatchups) {
            const homeWins = latestMatchups.filter(m => (m.status === 'played' || m.status === 'finished') && (Number(m.home_score) > Number(m.away_score))).length;
            const awayWins = latestMatchups.filter(m => (m.status === 'played' || m.status === 'finished') && (Number(m.away_score) > Number(m.home_score))).length;

            setWar((prev: any) => prev ? { ...prev, home_score: homeWins, away_score: awayWins } : prev);

            await supabase
                .from('clan_wars')
                .update({
                    home_score: homeWins,
                    away_score: awayWins,
                    updated_at: new Date().toISOString()
                })
                .eq('id', id);
        }
    };

    const handleApprove = async (matchId: string) => {
        Alert.alert("Onayla", "Bu skoru onaylıyor musunuz?", [
            { text: "İptal" },
            {
                text: "Onayla", onPress: async () => {
                    setLoading(true);
                    const { error } = await supabase
                        .from('clan_war_matchups')
                        .update({ status: 'played' }) // Trigger will handle scoring
                        .eq('id', matchId);

                    if (error) Alert.alert("Hata", error.message);
                    else {
                        await updateWarScore();
                        Alert.alert("Başarılı", "Skor onaylandı ve puanlar güncellendi! ✅");
                        setModalVisible(false);
                        setSelectedMatch(null);
                        fetchDetails();
                    }
                }
            }
        ]);
    };

    const handleDeleteWar = async () => {
        Alert.alert(
            "Savaşı Sil / İptal Et",
            "Bu savaş kaydını ve tüm eşleşmeleri kalıcı olarak silmek istediğine emin misin? Bu işlem geri alınamaz.",
            [
                { text: "Vazgeç", style: "cancel" },
                {
                    text: "Evet, Sil",
                    style: "destructive",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            const { error } = await supabase
                                .from('clan_wars')
                                .delete()
                                .eq('id', id);

                            if (error) throw error;

                            Alert.alert("Silindi", "Savaş başarıyla silindi.");
                            router.replace('/(tabs)/clans');
                        } catch (error: any) {
                            Alert.alert("Hata", "Silme işlemi başarısız: " + error.message);
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const handleRespond = async (accept: boolean) => {
        try {
            if (accept) {
                setLoading(true);
                // RPC calls the function to pair players and update status to 'scheduled'
                const { error } = await supabase.rpc('generate_clan_matchups', { war_id: id });

                if (error) throw error;

                Alert.alert("Savaş Başladı!", "Klan savaşı kabul edildi ve eşleşmeler oluşturuldu! ⚔️");
                fetchDetails();
            } else {
                const { error } = await supabase
                    .from('clan_wars')
                    .update({ status: 'declined' })
                    .eq('id', id);

                if (error) throw error;

                Alert.alert("Reddedildi", "Meydan okuma reddedildi.");
                router.back();
            }
        } catch (error: any) {
            console.error("Respond error:", error);
            Alert.alert("Hata", "İşlem başarısız: " + error.message);
        } finally {
            setLoading(false);
        }
    };


    const pickProof = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled) {
            setProofImage(result.assets[0]);
        }
    };

    const submitResult = async () => {
        if (!selectedMatch) return;
        setSubmitting(true);
        try {
            let proofUrl = selectedMatch.proof_url;

            // 1. Upload Proof if selected
            if (proofImage) {
                const fileName = `war_proof_${selectedMatch.id}_${Date.now()}.jpg`;
                const { error: uploadError } = await supabase.storage
                    .from('proofs') // Using 'proofs' bucket
                    .upload(fileName, decode(proofImage.base64), { contentType: 'image/jpeg' });

                if (uploadError) throw uploadError;

                const { data } = supabase.storage.from('proofs').getPublicUrl(fileName);
                proofUrl = data.publicUrl;
            }

            // 2. Determine Winner based on Input Scores
            const hScore = parseInt(homeScoreInput) || 0;
            const aScore = parseInt(awayScoreInput) || 0;
            let winnerId = null;
            let isDraw = false;

            if (hScore > aScore) winnerId = selectedMatch.home_player_id;
            else if (aScore > hScore) winnerId = selectedMatch.away_player_id;
            else isDraw = true;

            // 3. Update Matchup
            /*
             Logic:
             - ALWAYS 'pending_approval' initially, even if Captain creates it.
             - Captain must then explicitly 'Approve' it from the panel to verify proof.
            */
            const status = 'pending_approval';

            const { error: updateError } = await supabase
                .from('clan_war_matchups')
                .update({
                    home_score: hScore,
                    away_score: aScore,
                    proof_url: proofUrl,
                    winner_id: winnerId,
                    is_draw: isDraw,
                    status: status,
                    updated_at: new Date().toISOString()
                })
                .eq('id', selectedMatch.id);

            if (updateError) throw updateError;

            await updateWarScore();
            Alert.alert("Başarılı", "Skor gönderildi! Onay panelinden kontrol edip onaylayabilirsiniz. ⏳");

            setModalVisible(false);
            fetchDetails(); // Refresh UI

        } catch (error: any) {
            console.error("Submit error:", error);
            Alert.alert("Hata", "Kaydedilemedi: " + error.message);
        } finally {
            setSubmitting(false);
        }
    };

    const renderMatchup = ({ item }: { item: any }) => {
        let statusColor = '#4B5563';
        let statusText = 'VS';
        const isPlayed = item.status === 'played' || item.status === 'finished'; // Handle both statuses
        const isPending = item.status === 'pending_approval';

        if (isPlayed || isPending) {
            statusText = `${item.home_score} - ${item.away_score}`;
            if (isPending) {
                statusColor = Colors.warning; // Orange for pending
            } else {
                statusColor = Colors.primary; // ALWAYS Primary (Home Color) for finished matches
            }
        }

        const homeName = item.home_player?.team_name || item.home_player?.full_name || '???';
        const awayName = item.away_player?.team_name || item.away_player?.full_name || '???';


        // Check if user is participant
        const isMyMatch = userId && (userId === item.home_player_id || userId === item.away_player_id);

        // Prevent editing if match is finished/played, UNLESS user is a captain/admin
        const isFinished = item.status === 'played' || item.status === 'finished';
        const allowEdit = (isMyMatch && !isFinished) || canManageMatch();

        return (
            <TouchableOpacity
                activeOpacity={allowEdit ? 0.7 : 1}
                onPress={() => allowEdit ? openMatchModal(item) : null}
                style={[styles.matchRow, isMyMatch && styles.myMatchRow, isPending && styles.pendingRow]}
            >
                {/* Home Player */}
                <View style={styles.playerSide}>
                    <Text style={styles.playerName} numberOfLines={1}>{homeName}</Text>
                    <Image source={{ uri: item.home_player?.avatar_url || 'https://via.placeholder.com/30' }} style={styles.avatar} />
                </View>

                {/* VS / Score / Actions */}
                <View style={styles.centerBadge}>
                    {(isPlayed || isPending) ? (
                        <>
                            <View style={[styles.scoreBadge, { borderColor: statusColor, backgroundColor: statusColor + '20' }]}>
                                <Text style={[styles.scoreText, { color: statusColor }]}>{statusText}</Text>
                            </View>
                            {isPending && (
                                <View style={{ marginTop: 2 }}>
                                    <Text style={{ fontSize: 7, color: Colors.warning, fontWeight: 'bold', textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit>ONAY BEKLİYOR</Text>
                                </View>
                            )}
                        </>
                    ) : (
                        <View style={{ gap: 4, alignItems: 'center' }}>
                            {allowEdit && (
                                <TouchableOpacity
                                    onPress={() => openMatchModal(item)}
                                    style={{ overflow: 'hidden', borderRadius: 6 }}
                                >
                                    <LinearGradient colors={[Colors.success, '#10B981']} style={{ paddingHorizontal: 10, paddingVertical: 4, alignItems: 'center', minWidth: 50 }}>
                                        <Text style={{ color: '#000', fontSize: 8, fontWeight: '900' }}>SKOR</Text>
                                    </LinearGradient>
                                </TouchableOpacity>
                            )}

                            {(() => {
                                const hPhone = item.home_player?.phone_number;
                                const aPhone = item.away_player?.phone_number;
                                if (!hPhone && !aPhone) return <Text style={{ color: '#64748B', fontSize: 12, fontWeight: '900' }}>VS</Text>;

                                const handlePress = () => {
                                    if (userId === item.home_player_id) {
                                        if (aPhone) handleOpenWhatsApp(aPhone, awayName, 'Klan Savaşı');
                                        else Alert.alert("Hata", "Rakibin telefon numarası kayıtlı değil.");
                                    } else if (userId === item.away_player_id) {
                                        if (hPhone) handleOpenWhatsApp(hPhone, homeName, 'Klan Savaşı');
                                        else Alert.alert("Hata", "Rakibin telefon numarası kayıtlı değil.");
                                    } else if (canManageMatch()) {
                                        if (hPhone && aPhone) {
                                            Alert.alert(
                                                "Kime Yazılsın?",
                                                "Hangi tarafla iletişime geçmek istiyorsunuz?",
                                                [
                                                    { text: "EV SAHİBİ", onPress: () => handleOpenWhatsApp(hPhone, homeName, 'Klan Savaşı') },
                                                    { text: "DEPLASMAN", onPress: () => handleOpenWhatsApp(aPhone, awayName, 'Klan Savaşı') },
                                                    { text: "İPTAL", style: "cancel" }
                                                ]
                                            );
                                        } else {
                                            const p = hPhone || aPhone;
                                            const n = hPhone ? homeName : awayName;
                                            if (p) handleOpenWhatsApp(p, n, 'Klan Savaşı');
                                        }
                                    }
                                };

                                return (
                                    <TouchableOpacity onPress={handlePress} style={{ overflow: 'hidden', borderRadius: 6 }}>
                                        <LinearGradient colors={['#25D366', '#059669']} style={{ paddingHorizontal: 10, paddingVertical: 4, alignItems: 'center', flexDirection: 'row', gap: 4, minWidth: 50, justifyContent: 'center' }}>
                                            <Ionicons name="logo-whatsapp" size={10} color="#FFF" />
                                            <Text style={{ color: '#FFF', fontSize: 8, fontWeight: '900' }}>YAZ</Text>
                                        </LinearGradient>
                                    </TouchableOpacity>
                                );
                            })()}
                        </View>
                    )}
                </View>

                {/* Away Player */}
                <View style={[styles.playerSide, { justifyContent: 'flex-start' }]}>
                    <Image source={{ uri: item.away_player?.avatar_url || 'https://via.placeholder.com/30' }} style={styles.avatar} />
                    <Text style={[styles.playerName, { textAlign: 'left' }]} numberOfLines={1}>{awayName}</Text>
                </View>
            </TouchableOpacity>
        );
    };

    if (loading && !war) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={Colors.primary} />
            </View>
        );
    }

    if (!war) {
        return (
            <View style={styles.loadingContainer}>
                <Text style={{ color: '#FFF' }}>Savaş bulunamadı.</Text>
            </View>
        );
    }

    if (war.status === 'pending') {
        const isMyClanCaptain = userId === war.home_clan?.captain_id; // Home is Defender
        const canRespond = isMyClanCaptain || isAdmin();

        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                        <Ionicons name="arrow-back" size={24} color="#FFF" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>MEYDAN OKUMA</Text>
                    <View style={{ width: 40 }} />
                </View>

                <View style={styles.pendingContainer}>
                    <Ionicons name="hourglass-outline" size={64} color={Colors.gold} />
                    <Text style={styles.pendingTitle}>Onay Bekliyor</Text>
                    <Text style={styles.pendingDesc}>
                        {war.away_clan?.name} klanı, {war.home_clan?.name} klanına meydan okudu!
                    </Text>

                    <View style={styles.versusContainer}>
                        <Image source={{ uri: war.away_clan?.logo_url }} style={styles.clanLogoLarge} />
                        <Text style={styles.vsTextLarge}>VS</Text>
                        <Image source={{ uri: war.home_clan?.logo_url }} style={styles.clanLogoLarge} />
                    </View>

                    {canRespond ? (
                        <View style={styles.actionButtons}>
                            <TouchableOpacity style={styles.acceptBigBtn} onPress={() => handleRespond(true)}>
                                <Text style={styles.btnTextLarge}>MEYDAN OKUMAYI KABUL ET</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.declineBigBtn} onPress={() => handleRespond(false)}>
                                <Text style={styles.btnTextLarge}>REDDET</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <Text style={styles.waitingText}>
                            {isCaptain() ? "Karşı klanın kabul etmesi bekleniyor..." : "Kaptan onayı bekleniyor..."}
                        </Text>
                    )}

                    {/* Delete / Cancel Button for ANY Captain involved */}
                    {(isCaptain() || isAdmin()) && (
                        <TouchableOpacity
                            style={{
                                marginTop: 30,
                                backgroundColor: '#EF4444',
                                paddingVertical: 12,
                                paddingHorizontal: 24,
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: 'rgba(255,255,255,0.2)',
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 8
                            }}
                            onPress={handleDeleteWar}
                        >
                            <Ionicons name="trash-outline" size={20} color="#FFF" />
                            <Text style={{ color: '#FFF', fontWeight: 'bold' }}>SAVAŞI SİL / İPTAL ET</Text>
                        </TouchableOpacity>
                    )}

                </View >
            </SafeAreaView >
        );
    }


    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>KLAN SAVAŞI</Text>
                <View style={{ width: 40 }} />
            </View>

            {/* Scoreboard */}
            <View style={styles.scoreboard}>
                {(() => {
                    const homeWins = matchups.filter(m => (m.status === 'played' || m.status === 'finished') && (Number(m.home_score) > Number(m.away_score))).length;
                    const awayWins = matchups.filter(m => (m.status === 'played' || m.status === 'finished') && (Number(m.away_score) > Number(m.home_score))).length;

                    return (
                        <>
                            <View style={styles.clanInfo}>
                                <Image source={{ uri: war.home_clan?.logo_url || 'https://via.placeholder.com/60' }} style={styles.clanLogo} />
                                <Text style={styles.clanTitle} numberOfLines={1}>{war.home_clan?.name}</Text>
                            </View>

                            <View style={styles.scoreDisplay}>
                                <Text style={styles.bigScore}>{homeWins}</Text>
                                <Text style={styles.dash}>-</Text>
                                <Text style={styles.bigScore}>{awayWins}</Text>
                            </View>

                            <View style={styles.clanInfo}>
                                <Image source={{ uri: war.away_clan?.logo_url || 'https://via.placeholder.com/60' }} style={styles.clanLogo} />
                                <Text style={styles.clanTitle} numberOfLines={1}>{war.away_clan?.name}</Text>
                            </View>
                        </>
                    );
                })()}
            </View>

            {/* PENDING APPROVALS SECTION (Visible to Captains/Admins if there are pending matches) */}
            {canManageMatch() && matchups.some(m => m.status === 'pending_approval') && (
                <View style={styles.pendingSection}>
                    <TouchableOpacity
                        style={styles.pendingHeader}
                        onPress={() => setIsPendingExpanded(!isPendingExpanded)}
                        activeOpacity={0.7}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Ionicons name="notifications-circle" size={24} color="#FFD700" />
                            <Text style={styles.pendingHeaderText}>ONAY BEKLEYEN MAÇLAR ({matchups.filter(m => m.status === 'pending_approval').length})</Text>
                        </View>
                        <Ionicons name={isPendingExpanded ? "chevron-up" : "chevron-down"} size={20} color="#FFD700" />
                    </TouchableOpacity>

                    {isPendingExpanded && matchups.filter(m => m.status === 'pending_approval').map((match) => (
                        <TouchableOpacity
                            key={match.id}
                            style={styles.pendingCard}
                            onPress={() => openMatchModal(match)}
                        >
                            <View style={{ flex: 1, gap: 2 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 }}>
                                    <Text style={styles.pendingPlayerText}>{match.home_player?.full_name}</Text>
                                    <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: 'bold' }}>vs</Text>
                                    <Text style={styles.pendingPlayerText}>{match.away_player?.full_name}</Text>
                                </View>
                                <Text style={styles.pendingScoreText}>
                                    Skor: {match.home_score} - {match.away_score}
                                </Text>
                            </View>
                            <View style={styles.reviewBadge}>
                                <Text style={styles.reviewText}>İNCELE</Text>
                                <Ionicons name="chevron-forward" size={12} color="#000" />
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>
            )}



            {/* Matchups List */}
            <FlatList
                data={matchups}
                keyExtractor={item => item.id}
                renderItem={renderMatchup}
                contentContainerStyle={styles.list}
                refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchDetails} tintColor={Colors.primary} />}
                ListFooterComponent={
                    (canManageMatch() || isAdmin()) ? (
                        <TouchableOpacity
                            style={{
                                margin: 20,
                                backgroundColor: '#EF4444',
                                paddingVertical: 15,
                                paddingHorizontal: 24,
                                borderRadius: 16,
                                borderWidth: 1,
                                borderColor: 'rgba(255,255,255,0.2)',
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 8,
                                marginBottom: 40
                            }}
                            onPress={handleDeleteWar}
                        >
                            <Ionicons name="trash-outline" size={20} color="#FFF" />
                            <Text style={{ color: '#FFF', fontWeight: 'bold', letterSpacing: 1 }}>SAVAŞI SİL / İPTAL ET</Text>
                        </TouchableOpacity>
                    ) : null
                }
            />

            {/* Score Entry / Review Modal */}
            <Modal
                visible={modalVisible}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>
                            {canManageMatch() ? (selectedMatch?.status === 'pending_approval' ? 'Skor Onayı' : 'Maç Sonucu Düzenle') : 'Maç Sonucu Gir'}
                        </Text>

                        <View style={styles.scoreInputs}>
                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel} numberOfLines={2}>
                                    {selectedMatch?.home_player?.full_name || selectedMatch?.home_player?.team_name || 'Ev Sahibi'}
                                </Text>
                                <TextInput
                                    style={styles.scoreInput}
                                    keyboardType="number-pad"
                                    value={homeScoreInput}
                                    onChangeText={setHomeScoreInput}
                                    editable={canManageMatch() || (!selectedMatch?.status || selectedMatch?.status === 'pending')}
                                />
                            </View>
                            <Text style={styles.vsText}>-</Text>
                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel} numberOfLines={2}>
                                    {selectedMatch?.away_player?.full_name || selectedMatch?.away_player?.team_name || 'Deplasman'}
                                </Text>
                                <TextInput
                                    style={styles.scoreInput}
                                    keyboardType="number-pad"
                                    value={awayScoreInput}
                                    onChangeText={setAwayScoreInput}
                                    editable={canManageMatch() || (!selectedMatch?.status || selectedMatch?.status === 'pending')}
                                />
                            </View>
                        </View>

                        {/* PROOF SECTION */}
                        <View style={{ marginBottom: 20 }}>
                            {proofImage ? (
                                <View style={{ alignItems: 'center' }}>
                                    <Image source={{ uri: proofImage.uri }} style={{ width: '100%', height: 200, borderRadius: 12, marginBottom: 10 }} resizeMode="cover" />
                                    <TouchableOpacity onPress={pickProof} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                        <Ionicons name="refresh" size={16} color={Colors.primary} />
                                        <Text style={{ color: Colors.primary, fontSize: 13, fontWeight: 'bold' }}>Resmi Değiştir</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : selectedMatch?.proof_url ? (
                                <View style={{ alignItems: 'center' }}>
                                    <TouchableOpacity 
                                        activeOpacity={0.9} 
                                        onPress={() => setSelectedProof(selectedMatch.proof_url)}
                                        style={{ width: '100%' }}
                                    >
                                        <Image source={{ uri: selectedMatch.proof_url }} style={{ width: '100%', height: 200, borderRadius: 12, marginBottom: 10 }} resizeMode="cover" />
                                        <View style={{ position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.6)', padding: 5, borderRadius: 8 }}>
                                            <Ionicons name="expand" size={18} color="#FFF" />
                                        </View>
                                    </TouchableOpacity>
                                    {!(selectedMatch?.status === 'played' || selectedMatch?.status === 'finished') && (
                                        <TouchableOpacity onPress={pickProof} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                            <Ionicons name="cloud-upload" size={16} color={Colors.primary} />
                                            <Text style={{ color: Colors.primary, fontSize: 13, fontWeight: 'bold' }}>Yeni Kanıt Yükle</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            ) : (
                                <TouchableOpacity
                                    onPress={pickProof}
                                    style={{
                                        backgroundColor: 'rgba(255,255,255,0.03)',
                                        borderStyle: 'dashed',
                                        borderWidth: 1.5,
                                        borderColor: 'rgba(255,255,255,0.1)',
                                        borderRadius: 15,
                                        paddingVertical: 30,
                                        alignItems: 'center',
                                    }}
                                >
                                    <View style={{ alignItems: 'center', gap: 5 }}>
                                        <Ionicons name="camera-outline" size={30} color="#64748B" />
                                        <Text style={{ color: '#64748B', fontSize: 12, fontWeight: 'bold' }}>EKRAN GÖRÜNTÜSÜ YÜKLE</Text>
                                    </View>
                                </TouchableOpacity>
                            )}
                        </View>

                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                                <Text style={styles.cancelText}>Kapat</Text>
                            </TouchableOpacity>

                            {/* APPROVE BUTTON (Only for Captains/Admins on Pending Matches) */}
                            {canManageMatch() && selectedMatch?.status === 'pending_approval' ? (
                                <TouchableOpacity style={styles.saveBtn} onPress={() => handleApprove(selectedMatch.id)} disabled={submitting}>
                                    {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveText}>ONAYLA ✅</Text>}
                                </TouchableOpacity>
                            ) : (
                                /* SAVE BUTTON (For submitting scores or editing) */
                                <TouchableOpacity style={styles.saveBtn} onPress={submitResult} disabled={submitting}>
                                    {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveText}>Kaydet</Text>}
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Full Screen Image Modal */}
            <Modal visible={!!selectedProof} transparent={true} animationType="fade" onRequestClose={() => setSelectedProof(null)}>
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={styles.closeModalTarget} onPress={() => setSelectedProof(null)} />
                    <View style={styles.fullImageContent}>
                        <Image
                            source={{ uri: selectedProof || undefined }}
                            style={styles.fullImage}
                            resizeMode="contain"
                        />
                        <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedProof(null)}>
                            <Text style={styles.closeText}>Kapat</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#020617' },
    loadingContainer: { flex: 1, backgroundColor: '#020617', justifyContent: 'center', alignItems: 'center' },
    header: { marginTop: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15 },
    headerTitle: { color: Colors.gold, fontSize: 18, fontWeight: '900', letterSpacing: 2 },
    backBtn: { padding: 5 },

    scoreboard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#1E293B',
        margin: 15,
        padding: 20,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.3)',
    },
    clanInfo: { flex: 1, alignItems: 'center', gap: 5 },
    clanLogo: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#334155' },
    clanTitle: { color: '#F8FAFC', fontSize: 12, fontWeight: 'bold', textAlign: 'center' },
    scoreDisplay: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    bigScore: { color: Colors.primary, fontSize: 32, fontWeight: '900' },
    dash: { color: '#64748B', fontSize: 32, fontWeight: '300' },

    list: { paddingHorizontal: 15, paddingBottom: 30 },
    matchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        padding: 10,
        borderRadius: 12,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)'
    },
    pendingRow: {
        borderColor: Colors.warning,
        backgroundColor: 'rgba(234, 179, 8, 0.05)',
    },
    playerSide: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        justifyContent: 'flex-end'
    },
    playerName: { color: '#F8FAFC', fontSize: 11, fontWeight: '600', maxWidth: 80 },
    avatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#475569' },
    centerBadge: { width: 70, alignItems: 'center', justifyContent: 'center' },
    scoreBadge: {
        borderWidth: 1,
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 4,
        minWidth: 40,
        alignItems: 'center'
    },
    scoreText: { fontSize: 12, fontWeight: '900' },
    myMatchRow: {
        borderColor: Colors.gold,
        backgroundColor: 'rgba(234, 179, 8, 0.15)',
    },
    actionBadge: { marginTop: 4, backgroundColor: Colors.primary, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    actionText: { fontSize: 9, fontWeight: 'bold', color: '#000' },
    approveBtn: { marginTop: 5 },

    // Modal Styles
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { backgroundColor: '#1E293B', borderRadius: 20, padding: 20, width: '100%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    modalTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
    scoreInputs: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 20, gap: 15 },
    inputGroup: { alignItems: 'center', width: 80 },
    inputLabel: { color: '#94A3B8', fontSize: 10, marginBottom: 5, textAlign: 'center', height: 28 }, // Fixed height for 2 lines
    scoreInput: { backgroundColor: '#334155', color: '#FFF', fontSize: 24, fontWeight: 'bold', width: 60, height: 60, borderRadius: 12, textAlign: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    vsText: { color: '#64748B', fontSize: 24, fontWeight: 'bold' },

    proofBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary, padding: 12, borderRadius: 12, gap: 8, marginBottom: 15 },
    proofBtnText: { color: '#000', fontWeight: 'bold' },
    proofPreview: { width: '100%', height: 150, borderRadius: 10, marginBottom: 15, resizeMode: 'cover' },

    modalActions: { flexDirection: 'row', gap: 10 },
    cancelBtn: { flex: 1, padding: 15, backgroundColor: '#334155', borderRadius: 12, alignItems: 'center' },
    cancelText: { color: '#F8FAFC', fontWeight: 'bold' },
    saveBtn: { flex: 1, padding: 15, backgroundColor: Colors.success, borderRadius: 12, alignItems: 'center' },
    saveText: { color: '#FFF', fontWeight: 'bold' },

    // Pending Styles
    pendingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
    pendingTitle: { color: Colors.gold, fontSize: 24, fontWeight: '900', marginTop: 20, letterSpacing: 1 },
    pendingDesc: { color: '#94A3B8', textAlign: 'center', marginTop: 10, fontSize: 16 },
    versusContainer: { flexDirection: 'row', alignItems: 'center', gap: 20, marginVertical: 40 },
    clanLogoLarge: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#334155' },
    vsTextLarge: { color: '#FFF', fontSize: 32, fontWeight: '900', fontStyle: 'italic' },
    actionButtons: { width: '100%', gap: 15 },
    acceptBigBtn: { backgroundColor: Colors.success, padding: 20, borderRadius: 16, alignItems: 'center' },
    declineBigBtn: { backgroundColor: '#EF4444', padding: 20, borderRadius: 16, alignItems: 'center' },
    btnTextLarge: { color: '#FFF', fontSize: 16, fontWeight: '900', letterSpacing: 1 },
    waitingText: { color: '#64748B', marginTop: 20, fontStyle: 'italic' },

    // Pending Panel Styles
    pendingPanel: {
        marginHorizontal: 15,
        marginBottom: 15,
        backgroundColor: 'rgba(234, 179, 8, 0.1)',
        borderRadius: 16,
        padding: 15,
        borderWidth: 1,
        borderColor: Colors.warning
    },
    pendingItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgba(0,0,0,0.2)',
        padding: 10,
        borderRadius: 8,
        marginBottom: 8
    },
    approveBtnSmall: {
        backgroundColor: Colors.success,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 6
    },
    approveBtnText: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: 'bold'
    },
    reviewBtn: {
        backgroundColor: '#EAB308',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        marginLeft: 10
    },
    reviewBtnText: {
        color: '#000',
        fontWeight: 'bold',
        fontSize: 11
    },

    // New Pending Section Styles
    pendingSection: {
        margin: 15,
        backgroundColor: 'rgba(234, 179, 8, 0.1)',
        borderRadius: 16,
        padding: 15,
        borderWidth: 1,
        borderColor: Colors.warning
    },
    pendingHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 10,
        marginBottom: 5,
        // No background or border as requested
    },
    pendingHeaderText: { color: '#FFD700', fontWeight: 'bold', fontSize: 13, letterSpacing: 1 },
    pendingList: {
        backgroundColor: 'transparent', // The cards themselves will have background
        padding: 5,
    },
    pendingCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: 'rgba(234, 179, 8, 0.05)',
        padding: 12,
        borderRadius: 12,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.2)',
        minHeight: 55
    },
    pendingInfo: { flex: 1, justifyContent: 'center' },
    pendingPlayerText: { color: '#FFF', fontSize: 13, fontWeight: 'bold', marginBottom: 2 },
    pendingScoreText: { color: Colors.gold, fontSize: 14, fontWeight: '900', letterSpacing: 1 },
    reviewBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(234, 179, 8, 0.2)',
        borderWidth: 1,
        borderColor: Colors.gold,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        gap: 4
    },
    reviewText: { color: Colors.gold, fontSize: 10, fontWeight: 'bold' },

    // Image Modal
    closeModalTarget: { position: 'absolute', width: '100%', height: '100%' },
    fullImageContent: { width: '90%', height: '80%', backgroundColor: '#000', borderRadius: 12, overflow: 'hidden', alignItems: 'center' },
    fullImage: { width: '100%', height: '90%' },
    closeBtn: { padding: 15, width: '100%', alignItems: 'center', backgroundColor: '#333' },
    closeText: { color: '#FFF', fontWeight: 'bold' }
});
