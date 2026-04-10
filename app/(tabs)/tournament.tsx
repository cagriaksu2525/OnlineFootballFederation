import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Modal, Platform, RefreshControl, SafeAreaView, ScrollView, Share, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
// Removed unused imports
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { handleOpenWhatsApp } from '../../utils/whatsapp';

const MyActiveMatch = ({ refreshing }: { refreshing: boolean }) => {
    const [myMatch, setMyMatch] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [currentUserId, setCurrentUserId] = useState<string | null>(null);

    useEffect(() => {
        fetchMyMatch();
    }, [refreshing]);

    const fetchMyMatch = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        setCurrentUserId(user.id);

        const { data: profile } = await supabase.from('profiles').select('clan_id').eq('id', user.id).single();
        const userClanId = profile?.clan_id;

        const orCondition = userClanId
            ? `home_team_id.eq.${user.id},away_team_id.eq.${user.id},home_clan_id.eq.${userClanId},away_clan_id.eq.${userClanId}`
            : `home_team_id.eq.${user.id},away_team_id.eq.${user.id}`;

        const { data } = await supabase
            .from('tournament_fixtures')
            .select(`
                *,
                home: profiles!home_team_id(team_name, full_name, avatar_url, phone_number),
                away: profiles!away_team_id(team_name, full_name, avatar_url, phone_number),
                home_clan:clans!home_clan_id(name, logo_url, captain:profiles!captain_id(phone_number, full_name, team_name)),
                away_clan:clans!away_clan_id(name, logo_url, captain:profiles!captain_id(phone_number, full_name, team_name)),
                tournament: tournaments(name)
            `)
            .or(orCondition)
            .eq('status', 'scheduled')
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

        setMyMatch(data);
    };

    const pickImage = async () => {
        Alert.alert("Bakım", "Resim yükleme özelliği geçici olarak devre dışı.");
    };

    if (!myMatch) return null;

    const isHome = myMatch.home_team_id === currentUserId || (myMatch.home_clan_id && myMatch.home_clan_id !== null); // We will rely on the fact that if it fetched, it matched one side
    let opponentPhone = null;
    let opponentName = 'Rakip';
    let homeName = 'Ev Sahibi';
    let awayName = 'Deplasman';
    let homeLogo = null;
    let awayLogo = null;
    let isHomeMatch = false;

    if (myMatch.home_clan_id || myMatch.away_clan_id) {
        // Clan Match
        const isHomeClan = myMatch.home_clan_id && myMatch.away_clan_id /* Check later if user is in home or away clan. We can fetch user's clan again but let's assume home for now if home_clan_id matches userClanId from state if we had it. */
        /* To accurately know if home or away, we check if opponent clan is home or away. */

        // Let's just determine who's opponent by checking if we have currentUserId in home_team_id (which we don't for clans).
        // Since we didn't save userClanId in state, let's just use home/away variables.
        homeName = myMatch.home_clan?.name;
        awayName = myMatch.away_clan?.name;
        homeLogo = myMatch.home_clan?.logo_url;
        awayLogo = myMatch.away_clan?.logo_url;

        // Opponent phone logic: if current user is captain, this might be tricky without clan_id state.
        // Actually we can just find which captain is NOT current user.
        if (myMatch.home_clan?.captain?.phone_number && myMatch.home_clan?.captain?.phone_number !== currentUserId) {
            opponentPhone = myMatch.home_clan?.captain?.phone_number;
            opponentName = myMatch.home_clan?.captain?.team_name || myMatch.home_clan?.captain?.full_name || myMatch.home_clan?.name;
        } else if (myMatch.away_clan?.captain?.phone_number) {
            opponentPhone = myMatch.away_clan?.captain?.phone_number;
            opponentName = myMatch.away_clan?.captain?.team_name || myMatch.away_clan?.captain?.full_name || myMatch.away_clan?.name;
        }

        /* Simplified: 
           Just check if current user is home captain. If so opponent is away.
        */
    } else {
        // Individual Match
        isHomeMatch = myMatch.home_team_id === currentUserId;
        const opponent = isHomeMatch ? myMatch.away : myMatch.home;
        opponentPhone = opponent?.phone_number;
        opponentName = opponent?.team_name || opponent?.full_name || 'Rakip';
        homeName = myMatch.home?.team_name || myMatch.home?.full_name;
        awayName = myMatch.away?.team_name || myMatch.away?.full_name;
        homeLogo = myMatch.home?.avatar_url;
        awayLogo = myMatch.away?.avatar_url;
    }

    return (
        <View style={styles.premiumMatchCard}>
            <View style={{ flex: 1 }}>
                <View style={styles.myMatchHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444' }} />
                        <Text style={styles.myMatchTitle}>SIRADAKİ MAÇIN</Text>
                    </View>
                    <View style={styles.liveBadge}>
                        <Text style={styles.liveText}>{myMatch.tournament?.name?.toUpperCase()}</Text>
                    </View>
                </View>

                <View style={[styles.mmContent, { marginVertical: 15 }]}>
                    <View style={styles.mmTeam}>
                        <View style={styles.matchAvatarContainer}>
                            {homeLogo ? (
                                <Image source={{ uri: homeLogo }} style={styles.matchAvatar} />
                            ) : (
                                <Ionicons name="shield-outline" size={16} color="#475569" />
                            )}
                        </View>
                        <Text style={[styles.mmTeamName]} numberOfLines={1}>
                            {homeName}
                        </Text>
                    </View>

                    <View style={styles.mmVersus}>
                        <Text style={styles.mmVsText}>VS</Text>
                    </View>

                    <View style={styles.mmTeam}>
                        <View style={styles.matchAvatarContainer}>
                            {awayLogo ? (
                                <Image source={{ uri: awayLogo }} style={styles.matchAvatar} />
                            ) : (
                                <Ionicons name="shield-outline" size={16} color="#475569" />
                            )}
                        </View>
                        <Text style={[styles.mmTeamName]} numberOfLines={1}>
                            {awayName}
                        </Text>
                    </View>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                    {myMatch.proof_url ? (
                        <View style={[styles.proofSent, { flex: 1, backgroundColor: 'rgba(16, 185, 129, 0.1)', borderColor: '#10B981' }]}>
                            <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                            <Text style={{ color: '#10B981', fontWeight: 'bold', fontSize: 11 }}>Kanıt Gönderildi</Text>
                        </View>
                    ) : (
                        <TouchableOpacity style={[styles.uploadBtn, { flex: 1 }]} onPress={pickImage} disabled={uploading}>
                            {uploading ? (
                                <ActivityIndicator color="#000" />
                            ) : (
                                <>
                                    <Ionicons name="camera" size={18} color="#000" />
                                    <Text style={styles.uploadBtnText}>SKOR BİLDİR</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    )}

                    {opponentPhone && (
                        <TouchableOpacity
                            style={styles.whatsappActionBtn}
                            onPress={() => handleOpenWhatsApp(opponentPhone, opponentName, myMatch.tournament?.name)}
                        >
                            <Ionicons name="logo-whatsapp" size={20} color="#FFF" />
                            <Text style={styles.whatsappActionText}>RAKİBE YAZ</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>
        </View>
    );
};



const ClanSelectionModal = ({ visible, onClose, onConfirm, actionLoading }: any) => {
    const [clans, setClans] = useState<any[]>([]);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        if (visible) {
            fetchClans();
            setSelectedIds([]);
        }
    }, [visible]);

    const fetchClans = async () => {
        setLoading(true);
        const { data } = await supabase.from('clans').select('id, name, logo_url').order('name');
        if (data) setClans(data);
        setLoading(false);
    };

    const toggleSelection = (id: string) => {
        if (selectedIds.includes(id)) {
            setSelectedIds(selectedIds.filter(i => i !== id));
        } else {
            if (selectedIds.length >= 32) {
                Alert.alert("Uyarı", "En fazla 32 klan seçebilirsiniz.");
                return;
            }
            setSelectedIds([...selectedIds, id]);
        }
    };

    const filteredClans = clans.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()));

    return (
        <Modal visible={visible} animationType="slide" transparent>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', paddingTop: 50 }}>
                <SafeAreaView style={{ flex: 1 }}>
                    <View style={{ padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)' }}>
                        <View>
                            <Text style={{ color: '#FFF', fontSize: 20, fontWeight: 'bold' }}>KLAN SEÇİMİ</Text>
                            <Text style={{ color: selectedIds.length === 32 ? Colors.success : Colors.gold, fontSize: 12, fontWeight: 'bold' }}>
                                Seçilen: {selectedIds.length} / 32
                            </Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={{ padding: 10 }}>
                            <Ionicons name="close" size={28} color="#FFF" />
                        </TouchableOpacity>
                    </View>

                    <View style={{ padding: 15 }}>
                        <View style={{ backgroundColor: '#1E293B', borderRadius: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15 }}>
                            <Ionicons name="search" size={20} color="#64748B" />
                            <TextInput
                                style={{ flex: 1, color: '#FFF', paddingVertical: 12, paddingHorizontal: 10 }}
                                placeholder="Klan ara..."
                                placeholderTextColor="#64748B"
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                            />
                        </View>
                    </View>

                    {loading ? (
                        <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 50 }} />
                    ) : (
                        <FlatList
                            data={filteredClans}
                            keyExtractor={(item) => item.id}
                            style={{ flex: 1 }}
                            contentContainerStyle={{ padding: 15 }}
                            renderItem={({ item }) => {
                                const isSelected = selectedIds.includes(item.id);
                                return (
                                    <TouchableOpacity
                                        onPress={() => toggleSelection(item.id)}
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            backgroundColor: isSelected ? 'rgba(0, 242, 255, 0.1)' : '#1E293B',
                                            padding: 12,
                                            borderRadius: 12,
                                            marginBottom: 8,
                                            borderWidth: 1,
                                            borderColor: isSelected ? Colors.primary : 'transparent'
                                        }}
                                    >
                                        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#334155', justifyContent: 'center', alignItems: 'center', marginRight: 15 }}>
                                            {item.logo_url ? (
                                                <Image source={{ uri: item.logo_url }} style={{ width: 40, height: 40, borderRadius: 20 }} />
                                            ) : (
                                                <Ionicons name="shield-outline" size={20} color="#64748B" />
                                            )}
                                        </View>
                                        <Text style={{ flex: 1, color: '#FFF', fontWeight: 'bold' }}>{item.name}</Text>
                                        <Ionicons
                                            name={isSelected ? "checkbox" : "square-outline"}
                                            size={24}
                                            color={isSelected ? Colors.primary : "#64748B"}
                                        />
                                    </TouchableOpacity>
                                );
                            }}
                        />
                    )}

                    <View style={{ padding: 20, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' }}>
                        <TouchableOpacity
                            onPress={() => onConfirm(selectedIds)}
                            disabled={selectedIds.length !== 32 || actionLoading}
                            style={{
                                backgroundColor: selectedIds.length === 32 ? Colors.primary : '#334155',
                                padding: 18,
                                borderRadius: 15,
                                alignItems: 'center',
                                opacity: (selectedIds.length !== 32 || actionLoading) ? 0.5 : 1
                            }}
                        >
                            {actionLoading ? (
                                <ActivityIndicator color="#000" />
                            ) : (
                                <Text style={{ color: '#000', fontWeight: '900', letterSpacing: 1 }}>TURNUVAYI OLUŞTUR VE KURA ÇEK</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                </SafeAreaView>
            </View>
        </Modal>
    );
};

const StandingsTable = ({ tournamentId, groupName }: { tournamentId: string, groupName?: string }) => {
    const [standings, setStandings] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStandings();
    }, [tournamentId, groupName]);

    const fetchStandings = async () => {
        try {
            let query = supabase
                .from('tournament_groups')
                .select('*, team:profiles(team_name, full_name, avatar_url), clan:clans(name, logo_url)')
                .eq('tournament_id', tournamentId);

            if (groupName) {
                query = query.eq('group_name', groupName);
            }

            const { data, error } = await query
                .order('points', { ascending: false })
                .order('gf', { ascending: false });

            if (data) setStandings(data);
        } catch (error) {
            console.error("Fetch standings error:", error);
        } finally {
            setLoading(false);
        }
    };

    const winner = standings.length > 0 ? standings[0] : null;

    if (loading) return <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: 10 }} />;
    if (standings.length === 0) return (
        <View style={{ padding: 10 }}>
            <Text style={{ color: '#4B5563', fontSize: 11, textAlign: 'center' }}>Turnuva henüz başlamadı veya lig verisi yok.</Text>
        </View>
    );

    return (
        <View>
            {winner && winner.played > 0 && (
                <View style={styles.premiumChampionCard}>
                    <Ionicons name="trophy" size={50} color={Colors.gold} />
                    <View style={{ marginLeft: 15 }}>
                        <Text style={styles.premiumChampionLabel}>LİG ŞAMPİYONU</Text>
                        <Text style={styles.premiumChampionName}>
                            {winner.clan ? (winner.clan.name) : (winner.team?.team_name || winner.team?.full_name)}
                        </Text>
                    </View>
                </View>
            )}
            <View style={styles.premiumTableContainer}>
                <LinearGradient
                    colors={['rgba(30, 41, 59, 1)', 'rgba(15, 23, 42, 1)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.premiumTableHeader}
                >
                    <Text style={[styles.premiumTh, { flex: 0.12 }]}>#</Text>
                    <Text style={[styles.premiumTh, { flex: 0.45, textAlign: 'left', paddingLeft: 10 }]}>TAKIM</Text>
                    <Text style={[styles.premiumThSmall, { flex: 0.09 }]}>O</Text>
                    <Text style={[styles.premiumThSmall, { flex: 0.09 }]}>G</Text>
                    <Text style={[styles.premiumThSmall, { flex: 0.09 }]}>B</Text>
                    <Text style={[styles.premiumThSmall, { flex: 0.09 }]}>M</Text>
                    <Text style={[styles.premiumThSmall, { flex: 0.09 }]}>A</Text>
                    <Text style={[styles.premiumThSmall, { flex: 0.09 }]}>Y</Text>
                    <Text style={[styles.premiumThSmall, { flex: 0.11 }]}>AV</Text>
                    <Text style={[styles.premiumThSmall, { flex: 0.13, color: Colors.gold }]}>P</Text>
                </LinearGradient>
                {standings.map((item, index) => {
                    const isTop3 = index < 3;
                    const getTop3Colors = (): readonly [string, string] => {
                        if (index === 0) return ['rgba(234, 179, 8, 0.15)', 'rgba(234, 179, 8, 0.02)']; // Gold
                        if (index === 1) return ['rgba(148, 163, 184, 0.15)', 'rgba(148, 163, 184, 0.02)']; // Silver
                        if (index === 2) return ['rgba(180, 83, 9, 0.15)', 'rgba(180, 83, 9, 0.02)']; // Bronze
                        return ['transparent', 'transparent'];
                    };

                    const RowContent = (
                        <>
                            <View style={[styles.rankContainer, { flex: 0.12 }]}>
                                <Text style={[styles.rankNumber, isTop3 && { color: '#F8FAFC', fontWeight: '900' }]}>{index + 1}.</Text>
                                {index === 0 ? <Text style={[styles.medalIcon, { fontSize: 10, marginTop: -2 }]}>🥇</Text> :
                                    index === 1 ? <Text style={[styles.medalIcon, { fontSize: 10, marginTop: -2 }]}>🥈</Text> :
                                        index === 2 ? <Text style={[styles.medalIcon, { fontSize: 10, marginTop: -2 }]}>🥉</Text> : null}
                            </View>
                            <View style={[styles.teamInfoContainer, { flex: 0.45 }]}>
                                {item.clan ? (
                                    <>
                                        {item.clan.logo_url && (
                                            <View style={[styles.premiumAvatarContainer, { width: 18, height: 18, marginRight: 5 }]}>
                                                <Image source={{ uri: item.clan.logo_url }} style={styles.premiumAvatar} />
                                            </View>
                                        )}
                                        <Text style={[styles.premiumTeamName, { fontSize: 10.5 }]} numberOfLines={1}>
                                            {item.clan.name}
                                        </Text>
                                    </>
                                ) : (
                                    <>
                                        {item.team?.avatar_url && (
                                            <View style={[styles.premiumAvatarContainer, { width: 18, height: 18, marginRight: 5 }]}>
                                                <Image source={{ uri: item.team.avatar_url }} style={styles.premiumAvatar} />
                                            </View>
                                        )}
                                        <Text style={[styles.premiumTeamName, { fontSize: 10.5 }]} numberOfLines={1}>
                                            {item.team?.team_name || item.team?.full_name || 'İsimsiz'}
                                        </Text>
                                    </>
                                )}
                            </View>
                            <Text style={[styles.premiumTdSmall, { flex: 0.09 }]}>{item.played}</Text>
                            <Text style={[styles.premiumTdSmall, { flex: 0.09 }]}>{item.won || 0}</Text>
                            <Text style={[styles.premiumTdSmall, { flex: 0.09 }]}>{item.drawn || 0}</Text>
                            <Text style={[styles.premiumTdSmall, { flex: 0.09 }]}>{item.lost || 0}</Text>
                            <Text style={[styles.premiumTdSmall, { flex: 0.09 }]}>{item.gf}</Text>
                            <Text style={[styles.premiumTdSmall, { flex: 0.09 }]}>{item.ga}</Text>
                            <Text style={[styles.premiumTdSmall, { flex: 0.11 }]}>{item.gf - item.ga}</Text>
                            <Text style={[styles.premiumTdSmall, { flex: 0.13, fontWeight: '900', color: Colors.gold }]}>{item.points}</Text>
                        </>
                    );

                    return (
                        <View key={item.id} style={{ overflow: 'hidden' }}>
                            {isTop3 ? (
                                <LinearGradient
                                    colors={getTop3Colors()}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={[
                                        styles.premiumTableRow,
                                        index === standings.length - 1 && { borderBottomWidth: 0 }
                                    ]}
                                >
                                    {RowContent}
                                </LinearGradient>
                            ) : (
                                <View
                                    style={[
                                        styles.premiumTableRow,
                                        index === standings.length - 1 && { borderBottomWidth: 0 }
                                    ]}
                                >
                                    {RowContent}
                                </View>
                            )}
                        </View>
                    );
                })}
            </View>
        </View>
    );
};

const ScoreEntryModal = ({ visible, onClose, match, onSuccess }: any) => {
    const [homeScore, setHomeScore] = useState('');
    const [awayScore, setAwayScore] = useState('');
    const [uploading, setUploading] = useState(false);
    const [proofUrl, setProofUrl] = useState<string | null>(null);

    useEffect(() => {
        if (visible) {
            setHomeScore('');
            setAwayScore('');
            setProofUrl(null);
        }
    }, [visible]);

    const pickImage = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled) {
            uploadProof(result.assets[0]);
        }
    };

    const uploadProof = async (asset: any) => {
        setUploading(true);
        try {
            const fileName = `proof_${match.id}_${Date.now()}.jpg`;
            const { error: uploadError } = await supabase.storage
                .from('proofs')
                .upload(fileName, decode(asset.base64), {
                    contentType: 'image/jpeg',
                    upsert: true
                });

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('proofs')
                .getPublicUrl(fileName);

            setProofUrl(publicUrl);
            Alert.alert("Başarılı", "Kanıt fotoğrafı yüklendi.");
        } catch (error: any) {
            Alert.alert("Hata", "Yükleme başarısız: " + error.message);
        } finally {
            setUploading(false);
        }
    };

    const handleSubmit = async () => {
        if (!homeScore || !awayScore) {
            Alert.alert("Eksik", "Lütfen skorları girin.");
            return;
        }
        if (!proofUrl) {
            Alert.alert("Eksik", "Lütfen kanıt fotoğrafı yükleyin.");
            return;
        }

        setUploading(true);
        try {
            const { error } = await supabase
                .from('tournament_fixtures')
                .update({
                    home_score: parseInt(homeScore),
                    away_score: parseInt(awayScore),
                    proof_url: proofUrl,
                    status: 'review'
                })
                .eq('id', match.id);

            if (error) throw error;
            Alert.alert("Başarılı", "Maç sonucu bildirildi! İncelenmek üzere gönderildi. 🚀");
            onSuccess();
            onClose();
        } catch (error: any) {
            Alert.alert("Hata", "Güncelleme başarısız: " + error.message);
        } finally {
            setUploading(false);
        }
    };

    if (!match) return null;

    const homeName = (match.home_clan?.name || match.home?.team_name || match.home?.full_name || 'Ev Sahibi').toUpperCase();
    const awayName = (match.away_clan?.name || match.away?.team_name || match.away?.full_name || 'Deplasman').toUpperCase();

    return (
        <Modal visible={visible} transparent animationType="fade">
            <View style={{ flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.95)', justifyContent: 'center', padding: 20 }}>
                <View style={{ backgroundColor: '#0F172A', borderRadius: 24, padding: 25, borderWidth: 1, borderColor: 'rgba(0, 255, 148, 0.2)', shadowColor: Colors.success, shadowOpacity: 0.2, shadowRadius: 20 }}>
                    <Text style={{ color: Colors.success, fontSize: 18, fontWeight: '900', textAlign: 'center', marginBottom: 25, letterSpacing: 1 }}>MAÇ SONUCU BİLDİR</Text>

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 25 }}>
                        <View style={{ flex: 1, alignItems: 'center' }}>
                            <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' }} numberOfLines={1}>{homeName}</Text>
                            <TextInput
                                style={{ backgroundColor: 'rgba(255,255,255,0.05)', color: '#FFF', width: 60, height: 60, borderRadius: 15, textAlign: 'center', fontSize: 24, fontWeight: 'bold', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}
                                keyboardType="numeric"
                                value={homeScore}
                                onChangeText={setHomeScore}
                                placeholder="0"
                                placeholderTextColor="#475569"
                            />
                        </View>

                        <Text style={{ color: '#475569', fontSize: 24, fontWeight: 'bold', marginHorizontal: 20 }}>-</Text>

                        <View style={{ flex: 1, alignItems: 'center' }}>
                            <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' }} numberOfLines={1}>{awayName}</Text>
                            <TextInput
                                style={{ backgroundColor: 'rgba(255,255,255,0.05)', color: '#FFF', width: 60, height: 60, borderRadius: 15, textAlign: 'center', fontSize: 24, fontWeight: 'bold', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}
                                keyboardType="numeric"
                                value={awayScore}
                                onChangeText={setAwayScore}
                                placeholder="0"
                                placeholderTextColor="#475569"
                            />
                        </View>
                    </View>

                    <TouchableOpacity
                        onPress={pickImage}
                        style={{ backgroundColor: 'rgba(255,255,255,0.03)', borderStyle: 'dashed', borderWidth: 1.5, borderColor: proofUrl ? Colors.success : 'rgba(255,255,255,0.1)', borderRadius: 15, paddingVertical: 20, alignItems: 'center', marginBottom: 25 }}
                    >
                        {proofUrl ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                <Ionicons name="image" size={20} color={Colors.success} />
                                <Text style={{ color: Colors.success, fontWeight: 'bold' }}>KANIT YÜKLENDİ ✅</Text>
                            </View>
                        ) : (
                            <View style={{ alignItems: 'center', gap: 5 }}>
                                <Ionicons name="camera-outline" size={30} color="#64748B" />
                                <Text style={{ color: '#64748B', fontSize: 12, fontWeight: 'bold' }}>EKRAN GÖRÜNTÜSÜ YÜKLE</Text>
                            </View>
                        )}
                    </TouchableOpacity>

                    <View style={{ flexDirection: 'row', gap: 10 }}>
                        <TouchableOpacity
                            onPress={onClose}
                            style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', padding: 15, borderRadius: 15, alignItems: 'center' }}
                        >
                            <Text style={{ color: '#94A3B8', fontWeight: 'bold' }}>İPTAL</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={handleSubmit}
                            disabled={uploading}
                            style={{ flex: 2 }}
                        >
                            <LinearGradient
                                colors={[Colors.success, '#00C2FF']}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={{ padding: 15, borderRadius: 15, alignItems: 'center', opacity: uploading ? 0.7 : 1 }}
                            >
                                <Text style={{ color: '#000', fontWeight: '900' }}>
                                    {uploading ? 'YÜKLENİYOR...' : 'SONUCU GÖNDER'}
                                </Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const CountdownTimer = ({ startTime, durationMinutes = 40, onExpire, isFinished = false }: { startTime: string | null, durationMinutes?: number, onExpire?: () => void, isFinished?: boolean }) => {
    const [timeLeft, setTimeLeft] = useState<number | null>(null);

    useEffect(() => {
        if (!startTime || isFinished) return;

        const calculateTime = () => {
            const start = new Date(startTime).getTime();
            const end = start + durationMinutes * 60 * 1000;
            const now = new Date().getTime();
            const diff = end - now;

            if (diff <= 0) {
                setTimeLeft(0);
                onExpire?.();
                return false;
            } else {
                setTimeLeft(diff);
                return true;
            }
        };

        if (calculateTime()) {
            const interval = setInterval(() => {
                if (!calculateTime()) {
                    clearInterval(interval);
                }
            }, 1000);
            return () => clearInterval(interval);
        }
    }, [startTime, isFinished]);

    if (!startTime) return null;

    if (isFinished || (timeLeft !== null && timeLeft <= 0)) {
        return (
            <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: '#EF4444', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="time-outline" size={14} color="#EF4444" />
                <Text style={{ color: '#EF4444', fontSize: 13, fontWeight: '900' }}>
                    SÜRE BİTTİ
                </Text>
            </View>
        );
    }

    if (timeLeft === null) return null;

    const minutes = Math.floor(timeLeft / 60000);
    const seconds = Math.floor((timeLeft % 60000) / 1000);

    return (
        <View style={{ backgroundColor: timeLeft < 300000 ? 'rgba(239, 68, 68, 0.1)' : 'rgba(0, 242, 255, 0.05)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: timeLeft < 300000 ? '#EF4444' : 'rgba(0, 242, 255, 0.2)', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="time-outline" size={14} color={timeLeft < 300000 ? '#EF4444' : Colors.primary} />
            <Text style={{ color: timeLeft < 300000 ? '#EF4444' : Colors.primary, fontSize: 13, fontWeight: '900', fontVariant: ['tabular-nums'] }}>
                {minutes}:{seconds < 10 ? `0${seconds}` : seconds}
            </Text>
        </View>
    );
};

const LeagueFixtures = ({ tournamentId, groupName, isAdmin }: { tournamentId: string, groupName?: string, isAdmin?: boolean }) => {
    const [fixtures, setFixtures] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);
    const [selectedMatch, setSelectedMatch] = useState<any>(null);
    const [selectedWeek, setSelectedWeek] = useState<string | null>(null);
    const [userClanId, setUserClanId] = useState<string | null>(null);

    useEffect(() => {
        supabase.auth.getUser().then(({ data }) => {
            if (data.user) {
                setUserId(data.user.id);
                // Fetch clan id
                supabase.from('profiles').select('clan_id').eq('id', data.user.id).single()
                    .then(({ data: profile }) => setUserClanId(profile?.clan_id));
            }
        });
        fetchFixtures();
    }, [tournamentId, groupName]);

    const fetchFixtures = async () => {
        try {
            let query = supabase
                .from('tournament_fixtures')
                .select('*, home:profiles!home_team_id(team_name, full_name, avatar_url, phone_number), away:profiles!away_team_id(team_name, full_name, avatar_url, phone_number), home_clan:clans!home_clan_id(name, logo_url, captain:profiles!captain_id(phone_number, full_name, team_name)), away_clan:clans!away_clan_id(name, logo_url, captain:profiles!captain_id(phone_number, full_name, team_name)), tournament:tournaments(name)')
                .eq('tournament_id', tournamentId);

            if (groupName) {
                query = query.eq('group_name', groupName);
            }

            const { data, error } = await query.order('week', { ascending: true });

            if (data) setFixtures(data);
        } catch (error) {
            console.error("Fetch fixtures error:", error);
        } finally {
            setLoading(false);
        }
    };

    // Group by week
    const weeks: Record<string, any[]> = {};
    fixtures.forEach(f => {
        const w = (f.week || 0) + (groupName ? 0 : 1);
        const weekKey = groupName ? f.week : w;
        if (!weeks[weekKey]) weeks[weekKey] = [];
        weeks[weekKey].push(f);
    });

    const weekKeys = Object.keys(weeks).sort((a, b) => Number(a) - Number(b));

    useEffect(() => {
        if (weekKeys.length > 0 && !selectedWeek) {
            setSelectedWeek(weekKeys[0]);
        }
    }, [weekKeys]);

    if (loading) return <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: 10 }} />;
    if (fixtures.length === 0) return <Text style={styles.emptyTextSmall}>Fikstür bulunamadı.</Text>;

    return (
        <View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.weekSelector}>
                {weekKeys.map(wk => (
                    <TouchableOpacity
                        key={wk}
                        onPress={() => setSelectedWeek(wk)}
                        style={[styles.weekTab, selectedWeek === wk && styles.activeWeekTab]}
                    >
                        <Text style={[styles.weekTabText, selectedWeek === wk && styles.activeWeekTabText]}>
                            {wk}. HAFTA
                        </Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>

            <View style={{ gap: 8 }}>
                {selectedWeek && weeks[selectedWeek]?.map(fix => {
                    const isMyMatch = (fix.home_team_id === userId || fix.away_team_id === userId) || (userClanId && (fix.home_clan_id === userClanId || fix.away_clan_id === userClanId));
                    const canPlay = (isMyMatch || isAdmin) && fix.status === 'scheduled';

                    const homeName = fix.home_clan?.name || fix.home?.team_name || 'Bay';
                    const awayName = fix.away_clan?.name || fix.away?.team_name || 'Bay';
                    const homeLogo = fix.home_clan?.logo_url || fix.home?.avatar_url;
                    const awayLogo = fix.away_clan?.logo_url || fix.away?.avatar_url;

                    let opponentPhone = null;
                    let opponentName = 'Rakip';

                    if (fix.home_clan_id || fix.away_clan_id) {
                        // Clan Match WhatsApp Logic
                        if (userClanId) {
                            if (fix.home_clan_id === userClanId) {
                                opponentPhone = fix.away_clan?.captain?.phone_number;
                                opponentName = fix.away_clan?.captain?.team_name || fix.away_clan?.captain?.full_name || fix.away_clan?.name;
                            } else {
                                opponentPhone = fix.home_clan?.captain?.phone_number;
                                opponentName = fix.home_clan?.captain?.team_name || fix.home_clan?.captain?.full_name || fix.home_clan?.name;
                            }
                        } else if (isAdmin) {
                            // Admin can contact home captain by default for clan matches if not in a clan
                            opponentPhone = fix.home_clan?.captain?.phone_number || fix.away_clan?.captain?.phone_number;
                            opponentName = fix.home_clan?.captain?.team_name || fix.away_clan?.captain?.team_name || 'Rakip';
                        }
                    } else {
                        // Individual Match WhatsApp Logic
                        const isHomeFix = fix.home_team_id === userId;
                        const opp = isHomeFix ? fix.away : fix.home;
                        opponentPhone = opp?.phone_number || (isAdmin ? (fix.home?.phone_number || fix.away?.phone_number) : null);
                        opponentName = opp?.team_name || opp?.full_name || (isAdmin ? (fix.home?.team_name || fix.away?.team_name) : 'Rakip');
                    }

                    return (
                        <View key={fix.id} style={[styles.premiumGreenMatchCard, canPlay && { borderColor: Colors.success, borderWidth: 1.5 }]}>
                            <View style={[styles.premiumTeamSide, { flex: 1.2 }]}>
                                <View style={styles.matchAvatarContainer}>
                                    {homeLogo ? (
                                        <Image source={{ uri: homeLogo }} style={styles.matchAvatar} />
                                    ) : (
                                        <Ionicons name="shield-outline" size={12} color="#475569" />
                                    )}
                                </View>
                                <Text style={[styles.premiumMatchTeamName, fix.home_team_id === userId && { color: Colors.primary }]} numberOfLines={1}>
                                    {homeName}
                                </Text>
                            </View>

                            <View style={styles.premiumCenterColumn}>
                                {fix.status === 'finished' ? (
                                    <LinearGradient
                                        colors={['#0F172A', '#1E293B']}
                                        style={styles.premiumScorePill}
                                    >
                                        <Text style={styles.premiumScoreText}>{fix.home_score}</Text>
                                        <Text style={styles.premiumScoreSeparator}>-</Text>
                                        <Text style={styles.premiumScoreText}>{fix.away_score}</Text>
                                    </LinearGradient>
                                ) : (
                                    <View style={{ gap: 5, alignItems: 'center' }}>
                                        {canPlay && (
                                            <TouchableOpacity onPress={() => setSelectedMatch(fix)}>
                                                <LinearGradient
                                                    colors={[Colors.success, '#00C2FF']}
                                                    start={{ x: 0, y: 0 }}
                                                    end={{ x: 1, y: 0 }}
                                                    style={styles.premiumVsPillGreen}
                                                >
                                                    <Text style={styles.premiumVsTextGreen}>SKOR</Text>
                                                </LinearGradient>
                                            </TouchableOpacity>
                                        )}

                                        {(isMyMatch || isAdmin) && fix.status === 'scheduled' && opponentPhone && (
                                            <TouchableOpacity
                                                onPress={() => {
                                                    handleOpenWhatsApp(opponentPhone, opponentName, fix.tournament?.name);
                                                }}
                                                style={styles.smallWhatsAppBtn}
                                            >
                                                <Ionicons name="logo-whatsapp" size={14} color="#FFF" />
                                            </TouchableOpacity>
                                        )}

                                        {!canPlay && !isMyMatch && <Text style={styles.premiumVsTextGreen}>VS</Text>}
                                    </View>
                                )}
                            </View>

                            <View style={[styles.premiumTeamSide, { flex: 1.2, alignItems: 'center', justifyContent: 'flex-end' }]}>
                                <Text style={[styles.premiumMatchTeamName, fix.away_team_id === userId && { color: Colors.primary }, { textAlign: 'right' }]} numberOfLines={1}>
                                    {awayName}
                                </Text>
                                <View style={styles.matchAvatarContainer}>
                                    {awayLogo ? (
                                        <Image source={{ uri: awayLogo }} style={styles.matchAvatar} />
                                    ) : (
                                        <Ionicons name="shield-outline" size={12} color="#475569" />
                                    )}
                                </View>
                            </View>
                        </View>
                    );
                })}
            </View>
            <ScoreEntryModal
                visible={!!selectedMatch}
                onClose={() => setSelectedMatch(null)}
                match={selectedMatch}
                onSuccess={fetchFixtures}
            />
        </View>
    );
};

const TournamentApprovalModal = ({ visible, onClose, tournamentId, onSuccess }: any) => {
    const [matches, setMatches] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedProof, setSelectedProof] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        if (visible) fetchPendingReviews();
    }, [visible, tournamentId]);

    const fetchPendingReviews = async () => {
        if (!tournamentId) {
            console.error("TournamentApprovalModal: tournamentId matches missing");
            return;
        }
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('tournament_fixtures')
                .select('*, home:profiles!home_team_id(team_name, full_name, avatar_url), away:profiles!away_team_id(team_name, full_name, avatar_url), home_clan:clans!home_clan_id(name, logo_url), away_clan:clans!away_clan_id(name, logo_url)')
                .eq('tournament_id', tournamentId)
                .eq('status', 'review')
                .order('created_at', { ascending: false });

            if (error) {
                Alert.alert("Hata", "Sonuçlar yüklenirken bir sorun oluştu.");
                return;
            }

            setMatches(data || []);
        } catch (error: any) {
            console.error("Fetch reviews error:", error);
            Alert.alert("Beklenmedik Hata", error.message || "Bilinmeyen bir hata oluştu.");
        } finally {
            setLoading(false);
        }
    };

    const handleApproval = async (match: any, approve: boolean) => {
        setActionLoading(true);
        try {
            if (approve) {
                // APPROVAL LOGIC (Mirroring dashboard.tsx)
                const { error: fErr } = await supabase
                    .from('tournament_fixtures')
                    .update({ status: 'finished' })
                    .eq('id', match.id);

                if (fErr) throw fErr;

                // Handle Knockout Advancement
                const { data: tourney } = await supabase.from('tournaments').select('*').eq('id', tournamentId).single();

                if (['Çeyrek Final', 'Yarı Final', 'Final', 'Son 16', 'Son 32'].includes(match.stage)) {
                    const winnerId = match.home_score > match.away_score ? match.home_team_id : match.away_team_id;
                    const nextStageMap: any = {
                        'Son 32': 'Son 16',
                        'Son 16': 'Çeyrek Final',
                        'Çeyrek Final': 'Yarı Final',
                        'Yarı Final': 'Final'
                    };
                    const nextStage = nextStageMap[match.stage];

                    if (nextStage && winnerId) {
                        const matchIdx = match.week ?? 0;
                        const nextWeek = Math.floor(matchIdx / 2);
                        const slot = matchIdx % 2;

                        const updateData: any = {};
                        if (slot === 0) updateData.home_team_id = winnerId;
                        else updateData.away_team_id = winnerId;

                        await supabase
                            .from('tournament_fixtures')
                            .update(updateData)
                            .eq('tournament_id', tournamentId)
                            .eq('stage', nextStage)
                            .eq('week', nextWeek);
                    }
                } else if (tourney?.type === 'league' || match.stage === 'Lig Maçı' || match.stage === 'Grup Maçı') {
                    // Update League Standings
                    const updateTeam = async (teamId: string | null, clanId: string | null, gf: number, ga: number) => {
                        if (!teamId && !clanId) return;

                        const pts = gf > ga ? 3 : (gf === ga ? 1 : 0);
                        const won = gf > ga ? 1 : 0;
                        const drawn = gf === ga ? 1 : 0;
                        const lost = gf < ga ? 1 : 0;

                        let query = supabase.from('tournament_groups').select('*').eq('tournament_id', tournamentId);
                        if (match.group_name) query = query.eq('group_name', match.group_name);

                        if (clanId) query = query.eq('clan_id', clanId);
                        else if (teamId) query = query.eq('team_id', teamId);

                        const { data: current } = await query.single();

                        if (current) {
                            await supabase.from('tournament_groups').update({
                                played: (current.played || 0) + 1,
                                won: (current.won || 0) + won,
                                drawn: (current.drawn || 0) + drawn,
                                lost: (current.lost || 0) + lost,
                                gf: (current.gf || 0) + gf,
                                ga: (current.ga || 0) + ga,
                                points: (current.points || 0) + pts
                            }).eq('id', current.id);
                        }
                    };
                    await updateTeam(match.home_team_id, match.home_clan_id, match.home_score, match.away_score);
                    await updateTeam(match.away_team_id, match.away_clan_id, match.away_score, match.home_score);
                }
                Alert.alert("Başarılı", "Sonuç onaylandı ve kaydedildi! ✅");
            } else {
                // REJECTION LOGIC
                await supabase
                    .from('tournament_fixtures')
                    .update({
                        status: 'scheduled',
                        home_score: null,
                        away_score: null,
                        proof_url: null
                    })
                    .eq('id', match.id);
                Alert.alert("Bilgi", "Sonuç reddedildi ve maç tekrar plana alındı. ❌");
            }
            fetchPendingReviews();
            onSuccess?.();
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setActionLoading(false);
        }
    };

    return (
        <Modal visible={visible} animationType="slide" transparent>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', padding: 20 }}>
                <SafeAreaView style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                        <Text style={{ color: '#FFF', fontSize: 18, fontWeight: '900' }}>ONAY BEKLEYENLER</Text>
                        <TouchableOpacity onPress={onClose} style={{ padding: 10 }}>
                            <Ionicons name="close" size={24} color="#FFF" />
                        </TouchableOpacity>
                    </View>

                    {loading ? (
                        <ActivityIndicator size="large" color={Colors.primary} />
                    ) : matches.length === 0 ? (
                        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                            <Ionicons name="checkmark-circle-outline" size={60} color="#334155" />
                            <Text style={{ color: '#475569', marginTop: 10 }}>Onay bekleyen maç yok.</Text>
                        </View>
                    ) : (
                        <FlatList
                            data={matches}
                            keyExtractor={item => item.id}
                            renderItem={({ item }) => (
                                <View style={{ backgroundColor: '#1E293B', borderRadius: 12, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                                        <Text style={{ color: Colors.primary, fontSize: 9, fontWeight: 'bold' }}>{item.stage.toUpperCase()}</Text>
                                        <Text style={{ color: '#64748B', fontSize: 9 }}>{new Date(item.created_at).toLocaleTimeString().slice(0, 5)}</Text>
                                    </View>

                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                                        <View style={{ flex: 1.2, alignItems: 'flex-start' }}>
                                            <Text style={{ color: '#FFF', fontSize: 11, fontWeight: 'bold' }} numberOfLines={1}>
                                                {item.home_clan?.name || item.home?.team_name || item.home?.full_name}
                                            </Text>
                                        </View>

                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(0,0,0,0.2)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 6 }}>
                                            <Text style={{ color: Colors.primary, fontSize: 18, fontWeight: '900' }}>{item.home_score}</Text>
                                            <Text style={{ color: '#445566', fontSize: 14, fontWeight: 'bold' }}>-</Text>
                                            <Text style={{ color: Colors.primary, fontSize: 18, fontWeight: '900' }}>{item.away_score}</Text>
                                        </View>

                                        <View style={{ flex: 1.2, alignItems: 'flex-end' }}>
                                            <Text style={{ color: '#FFF', fontSize: 11, fontWeight: 'bold', textAlign: 'right' }} numberOfLines={1}>
                                                {item.away_clan?.name || item.away?.team_name || item.away?.full_name}
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                                        {item.proof_url && (
                                            <TouchableOpacity onPress={() => setSelectedProof(item.proof_url)} style={{ flex: 1 }}>
                                                <LinearGradient colors={['rgba(0, 242, 255, 0.1)', 'transparent']} style={{ borderRadius: 8, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(0, 242, 255, 0.2)' }}>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                                        <Ionicons name="image" size={14} color={Colors.primary} />
                                                        <Text style={{ color: Colors.primary, fontSize: 10, fontWeight: 'bold' }}>KANIT</Text>
                                                    </View>
                                                </LinearGradient>
                                            </TouchableOpacity>
                                        )}
                                        <TouchableOpacity
                                            disabled={actionLoading}
                                            onPress={() => handleApproval(item, true)}
                                            style={{ flex: 1.5, backgroundColor: Colors.success, paddingVertical: 8, borderRadius: 8, alignItems: 'center' }}
                                        >
                                            <Text style={{ color: '#000', fontWeight: 'bold', fontSize: 10 }}>ONAYLA</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            disabled={actionLoading}
                                            onPress={() => handleApproval(item, false)}
                                            style={{ flex: 1, backgroundColor: 'rgba(239, 68, 68, 0.1)', paddingVertical: 8, borderRadius: 8, alignItems: 'center', borderWidth: 1, borderColor: '#EF4444' }}
                                        >
                                            <Text style={{ color: '#EF4444', fontWeight: 'bold', fontSize: 10 }}>REDDET</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                        />
                    )}
                </SafeAreaView>
            </View>

            {/* Lightbox for proof photo */}
            <Modal visible={!!selectedProof} transparent animationType="fade">
                <TouchableOpacity activeOpacity={1} onPress={() => setSelectedProof(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
                    <Image source={{ uri: selectedProof || '' }} style={{ width: '100%', height: '80%', borderRadius: 15 }} resizeMode="contain" />
                    <TouchableOpacity onPress={() => setSelectedProof(null)} style={{ marginTop: 20, backgroundColor: '#FFF', paddingHorizontal: 30, paddingVertical: 12, borderRadius: 25 }}>
                        <Text style={{ color: '#000', fontWeight: 'bold' }}>KAPAT</Text>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>
        </Modal>
    );
};

const BracketView = ({ tournamentId, isAdmin }: { tournamentId: string, isAdmin?: boolean }) => {
    const [fixtures, setFixtures] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedStage, setSelectedStage] = useState<string | null>(null);
    const [selectedMatch, setSelectedMatch] = useState<any>(null);
    const [userId, setUserId] = useState<string | null>(null);
    const [stageStartTimes, setStageStartTimes] = useState<any>({});
    const [timerExpired, setTimerExpired] = useState(false);

    useEffect(() => {
        supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id || null));
        fetchFixtures();
    }, [tournamentId]);

    const fetchFixtures = async () => {
        try {
            const [fixturesRes, tourneyRes] = await Promise.all([
                supabase
                    .from('tournament_fixtures')
                    .select('*, home:profiles!home_team_id(team_name, full_name, avatar_url, phone_number), away:profiles!away_team_id(team_name, full_name, avatar_url, phone_number), home_clan:clans!home_clan_id(name, logo_url), away_clan:clans!away_clan_id(name, logo_url)')
                    .eq('tournament_id', tournamentId),
                supabase
                    .from('tournaments')
                    .select('stage_start_times')
                    .eq('id', tournamentId)
                    .single()
            ]);

            if (fixturesRes.data) {
                // Custom sorting for stages
                const stageOrder = ['Son 32', 'Son 16', 'Çeyrek Final', 'Yarı Final', 'Final'];
                const sorted = fixturesRes.data.sort((a: any, b: any) => {
                    const stageA = stageOrder.indexOf(a.stage);
                    const stageB = stageOrder.indexOf(b.stage);
                    if (stageA !== stageB) return stageA - stageB;
                    return (a.week || 0) - (b.week || 0);
                });
                setFixtures(sorted);
            }

            if (tourneyRes.data) {
                setStageStartTimes(tourneyRes.data.stage_start_times || {});
            }
        } catch (error) {
            console.error("Fetch fixtures error:", error);
        } finally {
            setLoading(false);
        }
    };

    const stageOrder = ['Son 32', 'Son 16', 'Çeyrek Final', 'Yarı Final', 'Final'];
    const stages = stageOrder.filter(s => fixtures.some(f => f.stage === s));

    useEffect(() => {
        if (stages.length > 0 && !selectedStage) {
            // Find the active stage: The first one that started but isn't reached expiration/finished
            const activeStage = stages.find(s => {
                const currentIdx = stageOrder.indexOf(s);
                const nextStage = stageOrder[currentIdx + 1];
                const hasNextStarted = nextStage ? !!stageStartTimes[nextStage] : false;
                const isCurrentAllFinished = fixtures.filter(f => f.stage === s).length > 0 &&
                    fixtures.filter(f => f.stage === s).every(f => f.status === 'finished');

                return stageStartTimes[s] && !hasNextStarted && !isCurrentAllFinished;
            });

            if (activeStage) {
                setSelectedStage(activeStage);
            } else {
                // If all finished, show the last one that started, or just the first stage
                const lastStarted = [...stages].reverse().find(s => stageStartTimes[s]);
                setSelectedStage(lastStarted || stages[0]);
            }
        }
    }, [stages, stageStartTimes, fixtures]);

    useEffect(() => {
        setTimerExpired(false);
    }, [selectedStage]);

    if (loading) return <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: 10 }} />;
    if (fixtures.length === 0) return <Text style={styles.emptyTextSmall}>Eşleşmeler henüz belirlenmedi.</Text>;

    const finalMatch = fixtures.find(f => f.stage === 'Final');
    const isFinalFinished = finalMatch?.status === 'finished';
    const champion = isFinalFinished
        ? (finalMatch.home_score > finalMatch.away_score ? finalMatch.home : finalMatch.away)
        : null;

    return (
        <View>
            {champion && (
                <View style={styles.championCard}>
                    <Ionicons name="trophy" size={80} color={Colors.gold} />
                    <Text style={styles.championLabel}>TURNUVA ŞAMPİYONU</Text>
                    <Text style={styles.championName}>{champion.team_name || champion.full_name}</Text>
                </View>
            )}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.weekSelector}>
                {stages.map(stage => (
                    <TouchableOpacity
                        key={stage}
                        onPress={() => setSelectedStage(stage)}
                        style={[styles.weekTab, selectedStage === stage && styles.activeWeekTab]}
                    >
                        <Text style={[styles.weekTabText, selectedStage === stage && styles.activeWeekTabText]}>
                            {stage?.toUpperCase()}
                        </Text>
                    </TouchableOpacity>
                ))}
            </ScrollView>

            {selectedStage && stageStartTimes[selectedStage] && (
                <View style={{ alignItems: 'center', marginBottom: 20, marginTop: 5 }}>
                    <Text style={{ color: '#94A3B8', fontSize: 11, fontWeight: 'bold', marginBottom: 8, letterSpacing: 1 }}>SÜRE BİTİMİNE KALAN</Text>
                    <CountdownTimer
                        startTime={stageStartTimes[selectedStage]}
                        onExpire={() => setTimerExpired(true)}
                        isFinished={(() => {
                            const currentIdx = stageOrder.indexOf(selectedStage);
                            const nextStage = stageOrder[currentIdx + 1];
                            const hasNextStarted = nextStage ? !!stageStartTimes[nextStage] : false;
                            const isCurrentAllFinished = fixtures.filter(f => f.stage === selectedStage).length > 0 && fixtures.filter(f => f.stage === selectedStage).every(f => f.status === 'finished');
                            return hasNextStarted || isCurrentAllFinished;
                        })()}
                    />
                </View>
            )}

            <View style={{ gap: 10 }}>
                {selectedStage && fixtures.filter(f => f.stage === selectedStage).map(fix => {
                    const isMyMatch = fix.home_team_id === userId || fix.away_team_id === userId;
                    const canPlay = (isMyMatch || isAdmin) && fix.status === 'scheduled' && (isAdmin ? true : !timerExpired);

                    return (
                        <View key={fix.id}>
                            <LinearGradient
                                colors={['rgba(30, 41, 59, 0.4)', 'rgba(0, 255, 148, 0.05)']}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={[
                                    styles.premiumBracketCard,
                                    { height: 'auto', paddingVertical: 12, width: '88%', alignSelf: 'center' },
                                    canPlay && { borderColor: Colors.success, borderWidth: 1.5 }
                                ]}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                    <View style={{ flex: 1 }}>
                                        <View style={styles.fixItem}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                                {fix.home?.avatar_url ? (
                                                    <Image source={{ uri: fix.home.avatar_url }} style={styles.bracketAvatar} />
                                                ) : (
                                                    <View style={styles.bracketAvatarPlaceholder}>
                                                        <Text style={{ color: '#FFF', fontSize: 10 }}>{fix.home?.team_name?.[0] || '?'}</Text>
                                                    </View>
                                                )}
                                                <Text style={[styles.fixTeam, !fix.home && { color: '#4B5563' }]} numberOfLines={1}>
                                                    {fix.home?.team_name || fix.home?.full_name || 'Belli Değil'}
                                                </Text>
                                            </View>
                                            <Text style={styles.fixScore}>{fix.home_score ?? '-'}</Text>
                                        </View>

                                        <View style={[styles.fixItem, { marginTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.03)', paddingTop: 8 }]}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                                {fix.away?.avatar_url ? (
                                                    <Image source={{ uri: fix.away.avatar_url }} style={styles.bracketAvatar} />
                                                ) : (
                                                    <View style={styles.bracketAvatarPlaceholder}>
                                                        <Text style={{ color: '#FFF', fontSize: 10 }}>{fix.away?.team_name?.[0] || '?'}</Text>
                                                    </View>
                                                )}
                                                <Text style={[styles.fixTeam, !fix.away && { color: '#4B5563' }]} numberOfLines={1}>
                                                    {fix.away?.team_name || fix.away?.full_name || 'Belli Değil'}
                                                </Text>
                                            </View>
                                            <Text style={styles.fixScore}>{fix.away_score ?? '-'}</Text>
                                        </View>
                                    </View>

                                    {canPlay && (
                                        <View style={{ marginLeft: 15, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                                            <TouchableOpacity
                                                style={{ backgroundColor: Colors.success, paddingHorizontal: 15, paddingVertical: 8, borderRadius: 8, shadowColor: Colors.success, shadowOpacity: 0.3, shadowRadius: 5 }}
                                                onPress={() => setSelectedMatch(fix)}
                                            >
                                                <Text style={{ color: '#000', fontSize: 10, fontWeight: '900' }}>SKOR</Text>
                                            </TouchableOpacity>

                                            {/* WhatsApp Button */}
                                            {(() => {
                                                const isHome = fix.home_team_id === userId;
                                                const opponent = isHome ? fix.away : (fix.away_team_id === userId ? fix.home : (isAdmin ? (fix.home || fix.away) : null));
                                                if (opponent?.phone_number) {
                                                    return (
                                                        <TouchableOpacity
                                                            style={[styles.whatsappActionBtn, { paddingHorizontal: 12, paddingVertical: 6 }]}
                                                            onPress={() => handleOpenWhatsApp(opponent.phone_number, opponent.team_name || opponent.full_name || 'Rakip', 'Fast Turnuva')}
                                                        >
                                                            <Ionicons name="logo-whatsapp" size={14} color="#FFF" />
                                                            <Text style={{ color: '#FFF', fontSize: 9, fontWeight: 'bold' }}>YAZ</Text>
                                                        </TouchableOpacity>
                                                    );
                                                }
                                                return null;
                                            })()}
                                        </View>
                                    )}
                                </View>
                            </LinearGradient>
                        </View>
                    );
                })}
            </View>
            <ScoreEntryModal
                visible={!!selectedMatch}
                onClose={() => setSelectedMatch(null)}
                match={selectedMatch}
                onSuccess={fetchFixtures}
            />
        </View >
    );
};

const TournamentCard = ({ item, isJoined, onJoin, loading, isAdmin, onDelete, onEdit, refreshKey, activeTab, onRefresh, onOpenRules, onInnerScrollStart, onInnerScrollEnd, onCloseModal }: any) => {
    const router = useRouter();
    const isLeague = (item as any).type === 'league' || (item.name?.toLowerCase().includes('lig'));
    const isClanChampions = (item as any).type === 'clan_champions';
    const [viewMode, setViewMode] = useState<'standings' | 'fixtures'>('standings');
    const [selectedGroup, setSelectedGroup] = useState('Grup A');
    const [simLoading, setSimLoading] = useState(false);
    const [hours, setHours] = useState(String(Math.floor((item.stage_duration || 45) / 60)));
    const [minutes, setMinutes] = useState(String((item.stage_duration || 45) % 60));
    const [savingDuration, setSavingDuration] = useState(false);
    const [durationModalVisible, setDurationModalVisible] = useState(false);
    const hourInputRef = useRef<any>(null);

    const handleSaveDuration = async () => {
        setSavingDuration(true);
        try {
            const h = parseInt(hours) || 0;
            const m = parseInt(minutes) || 0;
            const totalMinutes = h * 60 + m;

            const { error } = await supabase
                .from('tournaments')
                .update({ stage_duration: totalMinutes || 15 })
                .eq('id', item.id);
            if (error) throw error;
            Alert.alert("Başarılı", "Aşama süresi güncellendi. ✅");
            setDurationModalVisible(false);
            if (onRefresh) onRefresh();
        } catch (error: any) {
            Alert.alert("Hata", "Süre kaydedilemedi: " + error.message);
        } finally {
            setSavingDuration(false);
        }
    };

    const handleSimulateFill = async () => {
        if (!isClanChampions) return;
        Alert.alert(
            '⚡ Simülasyon',
            `Bu turnuvaya 32 klan eklenecek ve gruplar oluşturulacak.`,
            [
                { text: 'Vazgeç', style: 'cancel' },
                {
                    text: 'Başlat',
                    onPress: async () => {
                        setSimLoading(true);
                        try {
                            // 1. Mevcut katılımcıları al
                            const { data: existing } = await supabase
                                .from('tournament_participants').select('clan_id').eq('tournament_id', item.id);
                            const existingClanIds: string[] = (existing || []).map((e: any) => e.clan_id).filter(Boolean);
                            const slotsLeft = item.max_participants - existingClanIds.length;
                            let allClanIds = [...existingClanIds];

                            if (slotsLeft > 0) {
                                const { data: clans, error: clanErr } = await supabase
                                    .from('clans').select('id')
                                    .not('id', 'in', existingClanIds.length > 0 ? `(${existingClanIds.join(',')})` : '(00000000-0000-0000-0000-000000000000)')
                                    .limit(slotsLeft);
                                if (clanErr) throw clanErr;
                                if (!clans?.length) throw new Error('Eklenecek klan bulunamadı.');
                                const { error: insErr } = await supabase.from('tournament_participants')
                                    .insert(clans.map((c: any) => ({ tournament_id: item.id, clan_id: c.id })));
                                if (insErr) throw insErr;
                                allClanIds = [...allClanIds, ...clans.map((c: any) => c.id)];
                            }

                            allClanIds = allClanIds.slice(0, 32);
                            const groupNames = ['Grup A', 'Grup B', 'Grup C', 'Grup D', 'Grup E', 'Grup F', 'Grup G', 'Grup H'];

                            // 2. Temizle
                            await supabase.from('tournament_groups').delete().eq('tournament_id', item.id);
                            await supabase.from('tournament_fixtures').delete().eq('tournament_id', item.id);

                            // 3. tournament_groups oluştur
                            const groupRows = allClanIds.map((cid: string, i: number) => ({
                                tournament_id: item.id,
                                group_name: groupNames[Math.floor(i / 4)],
                                clan_id: cid,
                                points: 0, played: 0, gf: 0, ga: 0,
                            }));
                            const { error: gErr } = await supabase.from('tournament_groups').insert(groupRows);
                            if (gErr) throw gErr;

                            // 4. Round-robin fikstür (3 hafta × 2 maç × 8 grup)
                            const schedule = [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]];
                            const fixtureRows: any[] = [];
                            for (let gi = 0; gi < 8; gi++) {
                                const gc = allClanIds.slice(gi * 4, gi * 4 + 4);
                                schedule.forEach((week, wi) =>
                                    week.forEach(([h, a]) =>
                                        fixtureRows.push({
                                            tournament_id: item.id,
                                            group_name: groupNames[gi],
                                            home_clan_id: gc[h],
                                            away_clan_id: gc[a],
                                            week: wi + 1,
                                            status: 'pending',
                                        })
                                    )
                                );
                            }
                            const { error: fErr } = await supabase.from('tournament_fixtures').insert(fixtureRows);
                            if (fErr) throw fErr;

                            // 5. Turnuva aktif et
                            await supabase.from('tournaments')
                                .update({ status: 'active', participant_count: 32 }).eq('id', item.id);

                            Alert.alert('Başarılı', '32 klan, 8 grup ve fikstürler oluşturuldu! 🚀');
                            if (onRefresh) onRefresh();
                        } finally {
                            setSimLoading(false);
                        }
                    }
                }
            ]
        );
    };
    
    const handleShare = async () => {
        try {
            const message = `🎮 ONLINE FOOTBALL FEDERATION 🏆\n\n🚀 TURNUVA BAŞLIYOR: ${item.name.toUpperCase()}\n⚽ Sahaya çıkma ve yeteneğini gösterme sırası sende! 🔥\n\n📊 Turnuva Detayları:\n✅ Katılımcı Kapasitesi: ${item.max_participants} Oyuncu\n✅ Profesyonel Turnuva Yönetimi\n✅ Kesintisiz Rekabet ve Heyecan\n\n📲 Hemen Katılmak ve Yerini Ayırtmak İçin Uygulamayı İndir:\nhttps://play.google.com/store/apps/details?id=com.efootballfederation.mobile\n\n#eFootball #OnlineFootballFederation #Turnuva #FutbolHeyecanı`;
            await Share.share({
                message,
                title: item.name,
            });
        } catch (error: any) {
            console.error("Share error:", error);
        }
    };

    // Tasarım Kararları
    const isFederation = item.name?.toLowerCase().includes('federasyon');
    const isPrivate = item.pin_code || item.is_private || item.status === 'closed';
    const headerColor = isPrivate ? '#EAB308' : '#00F2FF';
    const headerTitle = isFederation ? 'FEDERASYON FAST' : (isPrivate ? 'ÖZEL FAST' : 'PREMIUM FAST');

    return (
        <View style={{ flex: 1 }}>
        <View style={styles.cardModern}>
            {/* --- ÃœST BANT (HEADER BAR) --- */}
            <View style={[styles.cardHeaderBar, { backgroundColor: headerColor }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={[styles.cardHeaderTitle, { color: '#000' }]}>
                        {headerTitle}
                    </Text>

                </View>
                
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <TouchableOpacity 
                        onPress={handleShare}
                        style={{ 
                            paddingHorizontal: 8, 
                            paddingVertical: 4, 
                            backgroundColor: 'rgba(0,0,0,0.05)', 
                            borderRadius: 8,
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5
                        }}
                    >
                        <Ionicons name="share-social-outline" size={14} color="rgba(0,0,0,0.8)" />
                        <Text style={{ fontSize: 10, fontWeight: '900', color: 'rgba(0,0,0,0.8)' }}>PAYLAŞ</Text>
                    </TouchableOpacity>

                    {isAdmin && (
                        <TouchableOpacity onPress={() => onDelete && onDelete(item.id, item.name)}>
                            <Ionicons name="trash-outline" size={16} color="rgba(0,0,0,0.6)" />
                        </TouchableOpacity>
                    )}
                    {isAdmin && (
                        <TouchableOpacity onPress={() => onEdit && onEdit(item)}>
                            <Ionicons name="create-outline" size={16} color="rgba(0,0,0,0.6)" />
                        </TouchableOpacity>
                    )}
                    <Ionicons 
                        name={isPrivate ? "lock-closed" : "flash"} 
                        size={14} 
                        color="rgba(0,0,0,0.7)" 
                    />
                </View>
            </View>

            {/* --- ANA Ã Ã‡ERÃ ÃK (BODY ROW) --- */}
            <TouchableOpacity 
                style={styles.cardBodyRow}
                activeOpacity={0.7}
                onPress={() => {
                    if (isJoined || isAdmin || item.status !== 'entry') {
                        router.push({
                            pathname: `/tournament/${item.id}`,
                            params: { music: activeTab === 'individual' ? 'fast' : undefined }
                        });
                    }
                }}
            >
                {/* Logo */}
                <View style={styles.cardLogoBox}>
                    {item.logo_url ? (
                        <Image source={{ uri: item.logo_url }} style={styles.cardLogo} />
                    ) : (
                        <View style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center', backgroundColor: '#020617' }}>
                            <Ionicons name="trophy-outline" size={30} color={headerColor} />
                        </View>
                    )}
                </View>

                {/* Bilgiler */}
                <View style={styles.cardInfoCol}>
                    <Text style={styles.cardNameMain} numberOfLines={1}>{item.name}</Text>
                    <Text style={styles.cardStatusSub}>
                        {isPrivate ? 'Kapalı Turnuva' : 'Açık Turnuva'}
                    </Text>
                </View>

                {/* SaÃ° Aksiyonlar */}
                <View style={styles.cardRightActions}>
                    <View style={styles.pCountWrapper}>
                        <Ionicons name="people" size={14} color="#64748B" />
                        <Text style={styles.pCountText}>
                            {item.participant_count || 0} / {item.max_participants}
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={[
                            styles.modernActionButton,
                            { backgroundColor: isJoined ? '#10B98120' : (item.status !== 'entry' || item.participant_count >= item.max_participants ? 'rgba(239, 68, 68, 0.1)' : headerColor) },
                            { borderWidth: 1, borderColor: isJoined ? '#10B981' : (item.status !== 'entry' || item.participant_count >= item.max_participants ? '#EF4444' : 'transparent') }
                        ]}
                        disabled={loading || (item.status !== 'entry' && !isJoined && !isAdmin) || (item.status === 'entry' && item.participant_count >= item.max_participants && !isJoined)}
                        onPress={() => {
                            if (isJoined || isAdmin || item.status !== 'entry') {
                                router.push({
                                    pathname: `/tournament/${item.id}`,
                                    params: { music: activeTab === 'individual' ? 'fast' : undefined }
                                });
                            } else {
                                onJoin(item.id);
                            }
                        }}
                    >
                        <Text style={[
                            styles.modernActionText, 
                            { color: isJoined ? '#10B981' : (item.status !== 'entry' || item.participant_count >= item.max_participants ? '#EF4444' : '#000') }
                        ]}>
                            {isJoined ? 'KATILDIN' : 
                             item.status !== 'entry' || item.participant_count >= item.max_participants ? 'DOLDU 🔒' : 
                             isPrivate ? 'GİRİŞ (ŞİFRELİ)' : 'KATIL'}
                        </Text>
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        </View>



            {/* Duration Setting Modal */}
            <Modal
                visible={durationModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setDurationModalVisible(false)}
            >
                <TouchableOpacity
                    activeOpacity={1}
                    onPress={() => setDurationModalVisible(false)}
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 }}
                >
                    <TouchableOpacity
                        activeOpacity={1}
                        style={{ width: '70%', maxWidth: 220, backgroundColor: '#1E293B', borderRadius: 16, padding: 15, borderWidth: 1, borderColor: Colors.primary }}
                    >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Ionicons name="stopwatch" size={16} color={Colors.primary} />
                                <Text style={{ color: '#FFF', fontSize: 12, fontWeight: '900' }}>SÜRE AYARI</Text>
                            </View>
                            <TouchableOpacity onPress={() => setDurationModalVisible(false)}>
                                <Ionicons name="close" size={18} color="#64748B" />
                            </TouchableOpacity>
                        </View>

                        <View style={{ backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 12, padding: 10, marginBottom: 15, alignItems: 'center' }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
                                <View style={{ alignItems: 'center' }}>
                                    <TextInput
                                        ref={hourInputRef}
                                        style={{
                                            fontSize: 28,
                                            fontWeight: '900',
                                            color: '#FFF',
                                            textAlign: 'center',
                                            width: 40
                                        }}
                                        value={hours}
                                        onChangeText={setHours}
                                        keyboardType="number-pad"
                                        maxLength={2}
                                        autoFocus
                                    />
                                    <Text style={{ color: '#64748B', fontSize: 7, fontWeight: '900' }}>SAAT</Text>
                                </View>
                                <Text style={{ fontSize: 24, fontWeight: '900', color: Colors.primary, marginTop: -10 }}>:</Text>
                                <View style={{ alignItems: 'center' }}>
                                    <TextInput
                                        style={{
                                            fontSize: 28,
                                            fontWeight: '900',
                                            color: '#FFF',
                                            textAlign: 'center',
                                            width: 40
                                        }}
                                        value={minutes}
                                        onChangeText={setMinutes}
                                        keyboardType="number-pad"
                                        maxLength={2}
                                        />
                                    <Text style={{ color: '#64748B', fontSize: 7, fontWeight: '900' }}>DAKİKA</Text>
                                </View>
                            </View>
                        </View>

                        <TouchableOpacity
                            style={[styles.durationSaveBtn, { height: 36, justifyContent: 'center', alignItems: 'center' }, savingDuration && { opacity: 0.7 }]}
                            onPress={handleSaveDuration}
                            disabled={savingDuration}
                        >
                            <Text style={[styles.durationSaveText, { fontSize: 11 }]}>
                                {savingDuration ? '...' : 'KAYDET'}
                            </Text>
                        </TouchableOpacity>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>
        </View>
    );
};

const CustomLeagueCard = ({ item, isAdmin, onDelete }: any) => {
    const router = useRouter();
    return (
        <TouchableOpacity
            style={[styles.card, { borderColor: Colors.gold, borderWidth: 1, backgroundColor: 'rgba(255, 215, 0, 0.05)' }]}
            onPress={() => router.push(`/leagues/${item.id}`)}
        >
            {/* Tiny Icon Overlay - Card Top Right Corner */}
            <View style={{
                position: 'absolute',
                top: -5,
                right: -5,
                backgroundColor: 'rgba(0,0,0,0.6)',
                borderRadius: 8,
                padding: 4,
                zIndex: 10,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.1)',
                alignItems: 'center'
            }}>
                <Ionicons
                    name={item.type === 'champions' ? "star" : item.type === 'mastercup' ? "planet" : item.type === 'cup' ? "trophy" : "list"}
                    size={20}
                    color={item.type === 'champions' ? "#BF77FF" : item.type === 'mastercup' ? "#FF3366" : item.type === 'cup' ? "#F59E0B" : "#00F2FF"}
                />
                <Text style={{
                    color: item.type === 'champions' ? "#BF77FF" : item.type === 'mastercup' ? "#FF3366" : item.type === 'cup' ? "#F59E0B" : "#00F2FF",
                    fontSize: 6,
                    fontWeight: '900',
                    marginTop: 1
                }}>
                    {item.type === 'champions' ? 'F. CHAMPIONS CUP' : item.type === 'mastercup' ? 'MASTER CUP' : item.type === 'cup' ? 'KUPA' : 'LİG'}
                </Text>
            </View>

            {isAdmin && (
                <TouchableOpacity
                    onPress={(e) => {
                        e.stopPropagation();
                        onDelete(item.id, item.name);
                    }}
                    style={{
                        position: 'absolute',
                        top: 40,
                        right: 1,
                        backgroundColor: 'rgba(0,0,0,0.6)',
                        borderRadius: 8,
                        padding: 8,
                        zIndex: 10,
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.1)',
                    }}
                >
                    <Ionicons name="trash-outline" size={18} color="#EF4444" />
                </TouchableOpacity>
            )}

            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 5 }}>
                <View style={{ width: 50, height: 50, borderRadius: 6, marginRight: 15, overflow: 'hidden', position: 'relative', backgroundColor: 'rgba(255,255,255,0.05)' }}>
                    {item.image_url === 'LOCAL_MASTERCUP_BANNER' || item.type === 'mastercup' || item.name === 'Efootball Master Cup' ? (
                        <View style={{ flex: 1, backgroundColor: '#000000' }}>
                            <Image
                                source={require('../../assets/images/mastercup_banner.png')}
                                style={{ width: '100%', height: '100%', transform: [{ scale: 1.1 }, { translateY: 3 }] }}
                                resizeMode="cover"
                            />
                        </View>
                    ) : item.image_url === 'LOCAL_UCL_BANNER' || item.type === 'champions' || (item.name && item.name.toLowerCase().includes('şampiyon')) ? (
                        <Image
                            source={require('../../assets/images/custom_cup.png')}
                            style={{ width: '100%', height: '100%' }}
                            resizeMode="cover"
                        />
                    ) : item.image_url ? (
                        <Image source={{ uri: item.image_url }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
                    ) : (
                        <View style={{ flex: 1, backgroundColor: '#334155', justifyContent: 'center', alignItems: 'center' }}>
                            <Ionicons name={item.type === 'cup' ? "trophy" : "list"} size={24} color={item.type === 'cup' ? "#F59E0B" : "#00F2FF"} />
                        </View>
                    )}
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.tournamentName, { color: Colors.gold, fontSize: 13 }]} numberOfLines={2}>{item.name}</Text>
                    <Text style={{ color: '#94A3B8', fontSize: 10 }}>Kurucu: {item.creator?.team_name || item.creator?.full_name}</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.gold} />
            </View>
        </TouchableOpacity >
    );
};


const ParticipantsList = ({ tournamentId, maxParticipants, isClan, refreshKey, onPressClock, stageDuration }: { tournamentId: string, maxParticipants: number, isClan: boolean, refreshKey?: number, onPressClock?: () => void, stageDuration?: number }) => {
    const [participants, setParticipants] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchParticipants = async () => {
        if (!tournamentId) return;
        try {
            const { data, error } = await supabase
                .from('tournament_participants')
                .select(`
                    profile_id,
                    clan_id,
                    profiles(team_name, full_name),
                    clans(name, logo_url)
                `)
                .eq('tournament_id', tournamentId)
                .order('id', { ascending: true });

            if (error) {
                console.error("fetchParticipants Supabase Error:", error);
                return;
            }
            if (data) setParticipants(data);
        } catch (error) {
            console.error("fetchParticipants Catch Error:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchParticipants();
    }, [tournamentId, refreshKey]);

    if (loading) {
        return (
            <View style={{ padding: 20, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={Colors.primary} />
            </View>
        );
    }

    return (
        <View style={{ marginTop: -5 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <Ionicons name="people-outline" size={18} color={Colors.primary} />
                <Text style={{ color: Colors.primary, fontSize: 13, fontWeight: '900', letterSpacing: 1.5 }}>KATILIMCI LİSTESİ</Text>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
                    {stageDuration !== undefined && (
                        <Text style={{ color: Colors.primary, fontSize: 11, fontWeight: '900' }}>
                            {Math.floor(stageDuration / 60) > 0 ? `${Math.floor(stageDuration / 60)}sa ` : ''}{stageDuration % 60}dk
                        </Text>
                    )}
                    {onPressClock ? (
                        <TouchableOpacity onPress={onPressClock} style={{ padding: 5 }}>
                            <Ionicons name="time-outline" size={26} color={Colors.primary} />
                        </TouchableOpacity>
                    ) : (
                        <Ionicons name="time-outline" size={26} color={Colors.primary} />
                    )}
                </View>
            </View>
            <ScrollView
                style={{ maxHeight: 400 }}
                showsVerticalScrollIndicator={true}
                nestedScrollEnabled={true}
                scrollEventThrottle={16}
            >
                <View style={{ gap: 8 }}>
                    {Array.from({ length: Math.max(0, maxParticipants) }).map((_, idx) => {
                        const participant = participants?.[idx];
                        const pName = participant
                            ? (participant.clans?.name || participant.profiles?.team_name || participant.profiles?.full_name)
                            : null;

                        return (
                            <View
                                key={idx}
                                style={{
                                    width: '100%',
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    paddingVertical: 10,
                                    paddingHorizontal: 16,
                                    borderRadius: 12,
                                    backgroundColor: participant ? 'rgba(0, 242, 255, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                                    borderWidth: 1,
                                    borderColor: participant ? 'rgba(0, 242, 255, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                                    minHeight: 44
                                }}
                            >
                                <Text style={{
                                    color: participant ? Colors.primary : '#4B5563',
                                    fontSize: 11,
                                    fontWeight: '900',
                                    width: 25,
                                    opacity: participant ? 1 : 0.3
                                }}>
                                    {String(idx + 1).padStart(2, '0')}
                                </Text>
                                {participant && isClan && participant.clans?.logo_url ? (
                                    <Image
                                        source={{ uri: participant.clans.logo_url }}
                                        style={{ width: 36, height: 36, borderRadius: 18, marginRight: 10 }}
                                    />
                                ) : participant && isClan ? (
                                    <View style={{ width: 36, height: 36, borderRadius: 18, marginRight: 10, backgroundColor: 'rgba(255,255,255,0.08)', justifyContent: 'center', alignItems: 'center' }}>
                                        <Ionicons name="shield-outline" size={18} color="#64748B" />
                                    </View>
                                ) : null}
                                <Text style={{
                                    color: participant ? '#F8FAFC' : 'transparent',
                                    fontSize: 13,
                                    fontWeight: '700',
                                    flex: 1
                                }} numberOfLines={1}>
                                    {pName || ''}
                                </Text>
                                {participant && (
                                    <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                                )}
                            </View>
                        );
                    })}
                </View>
            </ScrollView>
        </View>
    );
};

const FastRulesModal = ({ visible, onClose }: { visible: boolean; onClose: () => void }) => {
    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <View style={styles.rulesModalContent}>
                <LinearGradient colors={['#0F172A', '#020617']} style={styles.rulesGradient}>
                    {/* Header */}
                    <View style={styles.rulesHeader}>
                        <View style={styles.rulesIconCircle}>
                            <Ionicons name="shield" size={32} color={Colors.gold} />
                        </View>
                        <Text style={styles.rulesTitle}>FAST TURNUVA KURALLARI</Text>
                        <Text style={styles.rulesSubtitle}>ONLINE FOOTBALL FEDERATION</Text>
                    </View>

                    {/* Rules List */}
                    <ScrollView style={styles.rulesScroll} showsVerticalScrollIndicator={false}>
                        {[
                            { id: '1', icon: 'person', text: 'KULLANICI ADI:\nÜyelerin Profildeki TAKIM ADI ile oyundaki TAKIM ADI aynı olmak zorundadır! Aynı yapmayan üyeler her turnuvada elenirler.' },
                            { id: '2', icon: 'settings', text: 'MAÇ AYARLARI:\nDakika: 8 | Performans: Mükemmel\nDeğişiklik: 6 | Uzatma/Penaltı: Açık' },
                            { id: '3', icon: 'time', text: 'MAÇ SÜRESİ:\nTüm turlar belli bir süre içinde bitecektir. Süre bittiği an skor giremezsiniz.' },
                            { id: '4', icon: 'camera', text: 'KANIT ZORUNLULUĞU:\nMaç sonuçlarını skor görünecek şekilde giriniz. Rakibiniz maça gelmediyse veya oyun yarıda kaldıysa Whatsapp ile konuşup kalan süre veya hükmen alma durumunda konuşma kaydını skor yerine atınız.' },
                            { id: '5', icon: 'alert-circle', text: 'DİSİPLİN:\nMaçtan kaçmak, kasıtlı ağ koparmak. En önemlisi hakem düdüğü çalmadan maçtan çıkmak ceza sebebidir. Maç bitiminde skor ekranı geldikten sonra çıkabilirsiniz.' },
                            { id: '6', icon: 'chatbubble', text: 'MAÇ SONU:\nMaç sonu herhangi bir sebep ile rakibine hakaret ve küfür söyleyen mutlak ceza alacaktır. Ekran görüntüsü alıp Profilden Whatsapp iletişimden hangi turnuva olduğunu ve rakibin TAKIM ADINI yazınız.' },
                        ].map((rule) => (
                            <View key={rule.id} style={styles.ruleItem}>
                                <View style={styles.ruleNumberContainer}>
                                    <Ionicons name={rule.icon as any} size={20} color={Colors.gold} />
                                </View>
                                <Text style={styles.ruleText}>{rule.text}</Text>
                            </View>
                        ))}

                        <View style={{ height: 20 }} />
                        <View style={styles.rulesFooter}>
                            <Text style={styles.rulesFooterText}>Federasyon kuralları tüm oyuncular için bağlayıcıdır.</Text>
                        </View>
                    </ScrollView>

                    {/* Action Button */}
                    <TouchableOpacity style={styles.rulesCloseBtn} onPress={onClose}>
                        <LinearGradient colors={[Colors.gold, '#B45309']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.rulesCloseGradient}>
                            <Text style={styles.rulesCloseBtnText}>ANLADIM</Text>
                        </LinearGradient>
                    </TouchableOpacity>
                </LinearGradient>
            </View>
        </Modal>
    );
};



export default function TournamentScreen() {
    const params = useLocalSearchParams();
    const router = useRouter();
    const [tournaments, setTournaments] = useState<any[]>([]);
    const [customLeagues, setCustomLeagues] = useState<any[]>([]);
    const [myParticipations, setMyParticipations] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [activeTab, setActiveTab] = useState<'individual' | 'clan'>('individual');
    const [pendingChallengesCount, setPendingChallengesCount] = useState(0);
    const [isAdmin, setIsAdmin] = useState(false);
    const [isClanLeader, setIsClanLeader] = useState(false);

    const [isSelectionModalVisible, setIsSelectionModalVisible] = useState(false);
    const [participantsRefreshKey, setParticipantsRefreshKey] = useState(0);
    const [approvalTournamentId, setApprovalTournamentId] = useState<string | null>(null);
    const [fastRulesModalVisible, setFastRulesModalVisible] = useState(false);

    // Turnuva Düzenleme States
    const [editModalVisible, setEditModalVisible] = useState(false);
    const [editingTournament, setEditingTournament] = useState<any>(null);
    const [editName, setEditName] = useState('');
    const [editImageUri, setEditImageUri] = useState<string | null>(null);
    const [editImageBase64, setEditImageBase64] = useState<string | null>(null);
    const [isFastCreateVisible, setIsFastCreateVisible] = useState(false);
    const [fastParticipantCount, setFastParticipantCount] = useState(8);
    
    // Join Password States
    const [passwordModalVisible, setPasswordModalVisible] = useState(false);
    const [selectedTournamentForJoin, setSelectedTournamentForJoin] = useState<any>(null);
    const [passwordInput, setPasswordInput] = useState('');

    const participantOptions = [8, 16, 32, 64, 128, 256];

    // Refresh data when screen comes into focus
    useFocusEffect(
        useCallback(() => {
            refreshAllData(false);
        }, [])
    );

    useEffect(() => {
        if (params.tab === 'clan') {
            setActiveTab('clan');
        } else if (params.tab === 'individual') {
            setActiveTab('individual');
        }
    }, [params.tab]);

    useEffect(() => {
        const channelId = `tournaments-${Math.random().toString(36).substring(7)}`;
        const channel = supabase
            .channel(channelId)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'tournaments' }, (payload) => {
                console.log("Real-time tournament update:", payload.eventType);
                fetchTournaments(false);
            })
            .subscribe((status) => {
                if (status === 'SUBSCRIBED') {
                    console.log("Tournaments real-time subscribed!");
                }
            });

        return () => {
            supabase.removeChannel(channel);
        };
    }, []);

    const fetchUserRoleAndClan = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data: profile } = await supabase.from('profiles').select('id, clan_id, role').eq('id', user.id).single();
            if (!profile) return;

            setIsAdmin(profile.role === 'admin');

            if (profile.clan_id) {
                const { data: clan } = await supabase.from('clans').select('captain_id').eq('id', profile.clan_id).single();
                setIsClanLeader(profile.id === clan?.captain_id);

                // Also fetch pending challenges count while we're at it
                const { count } = await supabase
                    .from('clan_wars')
                    .select('*', { count: 'exact', head: true })
                    .eq('home_clan_id', profile.clan_id)
                    .eq('status', 'pending');
                setPendingChallengesCount(count || 0);
            }
        } catch (error) {
            console.error("Fetch user role/clan error:", error);
        }
    };

    const handleClanChampionsDraw = async () => {
        setIsSelectionModalVisible(true);
    };

    const handleCreateMasterLeague = async (selectedIds: string[]) => {
        if (selectedIds.length !== 32) {
            Alert.alert("Hata", "Lütfen tam olarak 32 klan seçin.");
            return;
        }

        setActionLoading(true);
        try {
            // Fetch the actual clan data (id and name) for the selected IDs
            const { data: clans, error: cError } = await supabase
                .from('clans')
                .select('id, name')
                .in('id', selectedIds);

            if (cError) throw cError;
            if (!clans || clans.length < 32) {
                throw new Error("Seçilen klanlar alınamadı!");
            }

            const { data: tourney, error: tErr } = await supabase.from('tournaments').insert([
                {
                    name: "EFF KLAN MASTER LİGİ",
                    status: 'active',
                    max_participants: 32,
                    is_clan: true,
                    type: 'clan_champions'
                }
            ]).select().single();

            if (tErr) throw tErr;

            // Shuffle the selected clans
            const shuffled = [...clans].sort(() => Math.random() - 0.5);
            const groups = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
            const groupEntries = [];
            const fixtureEntries = [];
            const participantEntries = [];

            for (let i = 0; i < shuffled.length; i++) {
                const groupIndex = Math.floor(i / 4);
                const groupName = `Grup ${groups[groupIndex]}`;

                groupEntries.push({
                    tournament_id: tourney.id,
                    group_name: groupName,
                    clan_id: shuffled[i].id,
                    played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0
                });

                // ALSO add them to participants table for consistency
                participantEntries.push({
                    tournament_id: tourney.id,
                    clan_id: shuffled[i].id,
                    status: 'confirmed'
                });
            }

            for (let g = 0; g < 8; g++) {
                const groupClans = shuffled.slice(g * 4, (g + 1) * 4);
                const groupName = `Grup ${groups[g]}`;
                const matches = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];

                matches.forEach((m, idx) => {
                    fixtureEntries.push({
                        tournament_id: tourney.id,
                        home_clan_id: groupClans[m[0]].id,
                        away_clan_id: groupClans[m[1]].id,
                        status: 'scheduled',
                        stage: 'Grup Maçı',
                        group_name: groupName,
                        week: Math.floor(idx / 2) + 1
                    });
                });
            }

            // PARALLEL INSERTS for speed
            const results = await Promise.allSettled([
                supabase.from('tournament_groups').insert(groupEntries),
                supabase.from('tournament_fixtures').insert(fixtureEntries),
                supabase.from('tournament_participants').insert(participantEntries)
            ]);

            // Check for major failures
            const errors = results.filter(r => r.status === 'rejected' || (r.status === 'fulfilled' && (r.value as any).error));
            if (errors.length > 0) {
                console.error("Parallel Insert Errors:", errors);
            }

            setIsSelectionModalVisible(false);
            await refreshAllData(false); // Silent refresh

            // Move alert to end so UI updates first
            setTimeout(() => {
                Alert.alert("Başarılı", "32 klan 8 gruba dağıtıldı ve EFF KLAN MASTER LİGİ oluşturuldu! 🏆✨");
            }, 100);

        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setActionLoading(false);
        }
    };

    const handleDeleteTournament = async (id: string, name: string) => {
        Alert.alert("Turnuvayı Sil", `"${name}" turnuvasını silmek istediğine emin misin? Bu işlem geri alınamaz.`, [
            { text: "Vazgeç" },
            {
                text: "Evet, Sil",
                style: 'destructive',
                onPress: async () => {
                    setActionLoading(true);
                    try {
                        await supabase.from('tournament_participants').delete().eq('tournament_id', id);
                        await supabase.from('tournament_fixtures').delete().eq('tournament_id', id);
                        await supabase.from('tournament_groups').delete().eq('tournament_id', id);

                        const { error } = await supabase.from('tournaments').delete().eq('id', id);
                        if (error) throw error;

                        Alert.alert("Başarılı", "Turnuva tamamen silindi.");
                        fetchTournaments();
                    } catch (error: any) {
                        Alert.alert("Hata", "Silme işlemi başarısız: " + error.message);
                    } finally {
                        setActionLoading(false);
                    }
                }
            }
        ]);
    };

    const handleDeleteCustomLeague = async (id: string, name: string) => {
        Alert.alert("Ligi Sil", `"${name}" ligini silmek istediğine emin misin? Bu işlem geri alınamaz.`, [
            { text: "Vazgeç" },
            {
                text: "Evet, Sil",
                style: 'destructive',
                onPress: async () => {
                    setActionLoading(true);
                    try {
                        await supabase.from('custom_league_participants').delete().eq('league_id', id);
                        await supabase.from('custom_league_fixtures').delete().eq('league_id', id);

                        const { error } = await supabase.from('custom_leagues').delete().eq('id', id);
                        if (error) throw error;

                        Alert.alert("Başarılı", "Lig tamamen silindi.");
                        fetchCustomLeagues();
                    } catch (error: any) {
                        Alert.alert("Hata", "Silme işlemi başarısız: " + error.message);
                    } finally {
                        setActionLoading(false);
                    }
                }
            }
        ]);
    };

    const refreshAllData = async (showLoading = true) => {
        if (showLoading) setLoading(true);

        // Safety timeout to prevent infinite spinner if network hangs
        const safetyTimer = setTimeout(() => {
            setLoading(false);
        }, 12000);

        try {
            await Promise.allSettled([
                fetchTournaments(false),
                fetchCustomLeagues(),
                fetchMyParticipations(),
                fetchUserRoleAndClan()
            ]);
        } catch (error) {
            console.error("refreshAllData error:", error);
        } finally {
            clearTimeout(safetyTimer);
            setLoading(false);
        }
    };

    const fetchMyParticipations = async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.user) return;

            const { data } = await supabase
                .from('tournament_participants')
                .select('tournament_id')
                .eq('profile_id', session.user.id);

            if (data) setMyParticipations(data.map(p => p.tournament_id));
        } catch (error) {
            console.error("fetchMyParticipations error:", error);
        }
    };

    const fetchTournaments = async (showLoading = true) => {
        if (showLoading) setLoading(true);
        try {
            const { data, error } = await supabase
                .from('tournaments')
                .select('*, tournament_participants(count)')
                .or('status.neq.archived,status.is.null')
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (data) {
                const formatted = data.map(t => ({
                    ...t,
                    participant_count: (t as any).tournament_participants?.[0]?.count || 0
                }));
                setTournaments(formatted);
            } else {
                setTournaments([]);
            }
        } catch (error) {
            console.error("fetchTournaments error:", error);
            setTournaments([]);
        } finally {
            if (showLoading) setLoading(false);
        }
    };

    const fetchCustomLeagues = async () => {
        try {
            const { data, error } = await supabase
                .from('custom_leagues')
                .select('*, creator:profiles!created_by(team_name, full_name), custom_league_participants(count)')
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (data) {
                const formatted = data.map(l => ({
                    ...l,
                    member_count: (l as any).custom_league_participants?.[0]?.count || 0
                }));
                setCustomLeagues(formatted);
            }
        } catch (error) {
            console.error("fetchCustomLeagues error:", error);
        }
    };

    const handleEditPress = (item: any) => {
        setEditingTournament(item);
        setEditName(item.name);
        setEditImageUri(item.logo_url);
        setEditImageBase64(null); // Reset base64 for new selection
        setEditModalVisible(true);
    };

    const pickEditImage = async () => {
        try {
            let result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.7,
                base64: true,
            });

            if (!result.canceled) {
                setEditImageUri(result.assets[0].uri);
                setEditImageBase64(result.assets[0].base64 || null);
            }
        } catch (e) {
            console.error('Pick edit image error', e);
        }
    };

    const handleUpdateTournament = async () => {
        if (!editingTournament) return;
        if (!editName.trim()) {
            Alert.alert("Hata", "Lütfen bir isim girin.");
            return;
        }

        setActionLoading(true);
        try {
            const updateData: any = {
                name: editName.trim()
            };

            if (editImageBase64) {
                updateData.logo_url = `data:image/jpeg;base64,${editImageBase64}`;
            }

            const { error } = await supabase
                .from('tournaments')
                .update(updateData)
                .eq('id', editingTournament.id);

            if (error) throw error;

            Alert.alert("Başarılı", "Turnuva güncellendi!");
            setEditModalVisible(false);
            fetchTournaments(false);
        } catch (error: any) {
            Alert.alert("Hata", "Güncelleme başarısız: " + error.message);
        } finally {
            setActionLoading(false);
        }
    };

    const handleJoin = async (tournamentId: string) => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            Alert.alert("Hata", "Önce giriş yapmalısınız.");
            return;
        }

        setActionLoading(true);
        try {
            // 1. Fetch Tournament & User Profile/Clan info
            const { data: tourney, error: tErr } = await supabase
                .from('tournaments')
                .select('id, max_participants, name, is_clan, type, pin_code, is_private, tournament_participants(count)')
                .eq('id', tournamentId)
                .single();

            if (tErr) throw tErr;

            const { data: profile } = await supabase.from('profiles').select('clan_id, role').eq('id', user.id).single();
            const isAdmin = profile?.role === 'admin';

            if (tourney.is_clan) {
                if (!profile?.clan_id) {
                    Alert.alert("Hata", "Bu turnuvaya katılmak için bir klanda olmalısınız.");
                    setActionLoading(false);
                    return;
                }

                if (!isAdmin) {
                    const { data: clan } = await supabase.from('clans').select('captain_id').eq('id', profile.clan_id).single();
                    if (clan?.captain_id !== user.id) {
                        Alert.alert("Yetki Yok", "Klan turnuvalarına sadece Klan Kaptanları veya Sistem Yöneticileri başvuru yapabilir.");
                        setActionLoading(false);
                        return;
                    }
                }
            }

            const currentCount = (tourney as any).tournament_participants?.[0]?.count || 0;
            if (currentCount >= tourney.max_participants) {
                Alert.alert("Üzgünüz", "Bu turnuva maalesef dolmuş. 😔");
                setActionLoading(false);
                fetchTournaments();
                return;
            }

            // --- PASSWORD CHECK ---
            if ((tourney.pin_code || tourney.is_private) && !isAdmin) {
                // If tournament is private/passworded and user didn't enter password yet
                setSelectedTournamentForJoin(tourney);
                setPasswordInput('');
                setPasswordModalVisible(true);
                setActionLoading(false);
                return;
            }

            // 2. Insert participant (Extracted to finalizeJoining for reusability with password)
            await finalizeJoining(tournamentId, profile);
        } catch (error: any) {
            Alert.alert("Hata", "İşlem başarısız: " + error.message);
        } finally {
            setActionLoading(false);
        }
    };

    const finalizeJoining = async (tournamentId: string, profileParam?: any) => {
        setActionLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Giriş yapmalısınız.");

            // Fetch profile if not provided
            let profile = profileParam;
            if (!profile) {
                const { data: p } = await supabase.from('profiles').select('clan_id, role').eq('id', user.id).single();
                profile = p;
            }

            // Also need tournament info for is_clan and max_participants
            const { data: tourney } = await supabase
                .from('tournaments')
                .select('id, max_participants, name, is_clan, type, tournament_participants(count), stage_duration')
                .eq('id', tournamentId)
                .single();

            if (!tourney) throw new Error("Turnuva bulunamadı.");

            const participantData: any = {
                tournament_id: tournamentId,
                profile_id: user.id,
                status: 'confirmed'
            };

            if (tourney.is_clan) {
                participantData.clan_id = profile?.clan_id;
            }

            const currentCount = (tourney as any).tournament_participants?.[0]?.count || 0;

            const { error: insErr } = await supabase
                .from('tournament_participants')
                .insert([participantData]);

            if (insErr) {
                if (insErr.code === '23505') {
                    Alert.alert("Bilgi", tourney.is_clan ? "Klanınız zaten katıldı." : "Zaten katıldınız.");
                } else {
                    throw insErr;
                }
                return; // Stop execution if there was an error
            }

            // SUCCESS: Refresh UI
            setParticipantsRefreshKey(prev => prev + 1);
            fetchMyParticipations();

            // 3. AUTO-START CHECK: If now full, generate bracket
            if (currentCount + 1 === tourney.max_participants) {
                    const { data: participants } = await supabase
                        .from('tournament_participants')
                        .select('profile_id, clan_id')
                        .eq('tournament_id', tournamentId);

                    if (participants && participants.length === tourney.max_participants) {
                        let groupEntries: any[] = [];
                        let fixtureEntries: any[] = [];
                        let firstStage: string | undefined;

                        if (tourney.type === 'clan_champions') {
                            // EFF KLAN MASTER LİGİ AUTO-START (8 groups of 4)
                            const clanIds = participants.map(p => p.clan_id);
                            const { data: clans } = await supabase.from('clans').select('id, name').in('id', clanIds);

                            if (clans && clans.length === 32) {
                                const shuffled = [...clans].sort(() => Math.random() - 0.5);
                                const groups = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

                                for (let i = 0; i < shuffled.length; i++) {
                                    const groupIndex = Math.floor(i / 4);
                                    groupEntries.push({
                                        tournament_id: tournamentId,
                                        group_name: `Grup ${groups[groupIndex]}`,
                                        clan_id: shuffled[i].id,
                                        played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0
                                    });
                                }

                                for (let g = 0; g < 8; g++) {
                                    const groupClans = shuffled.slice(g * 4, (g + 1) * 4);
                                    const groupName = `Grup ${groups[g]}`;
                                    const matches = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
                                    matches.forEach((m, idx) => {
                                        fixtureEntries.push({
                                            tournament_id: tournamentId,
                                            home_clan_id: groupClans[m[0]].id,
                                            away_clan_id: groupClans[m[1]].id,
                                            status: 'scheduled',
                                            stage: 'Grup Maçı',
                                            group_name: groupName,
                                            week: Math.floor(idx / 2) + 1
                                        });
                                    });
                                }
                            }
                        } else {
                            const isLeague = (tourney as any).type === 'league' || tourney.name?.toLowerCase().includes('lig');

                            if (isLeague) {
                                groupEntries = participants.map(p => ({
                                    tournament_id: tournamentId,
                                    group_name: 'Lig',
                                    team_id: p.profile_id,
                                    played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0
                                }));
                            } else {
                                // KNOCKOUT AUTO-START
                                const shuffled = [...participants].sort(() => Math.random() - 0.5);
                                const n = shuffled.length;
                                const autoStages = [];
                                if (n > 16) autoStages.push('Son 32');
                                if (n > 8) autoStages.push('Son 16');
                                if (n >= 4) autoStages.push('Çeyrek Final');
                                if (n >= 2) autoStages.push('Yarı Final');
                                autoStages.push('Final');

                                let startStageIdx = 0;
                                if (n <= 2) startStageIdx = autoStages.indexOf('Final');
                                else if (n <= 4) startStageIdx = autoStages.indexOf('Yarı Final');
                                else if (n <= 8) startStageIdx = autoStages.indexOf('Çeyrek Final');
                                else if (n <= 32 && n > 16) startStageIdx = autoStages.indexOf('Son 32');
                                else if (n <= 16 && n > 8) startStageIdx = autoStages.indexOf('Son 16');

                                const activeStages = autoStages.slice(startStageIdx);
                                firstStage = activeStages[0];
                                const numMatchesR1 = Math.pow(2, activeStages.length - 1);

                                for (let i = 0; i < numMatchesR1; i++) {
                                    fixtureEntries.push({
                                        tournament_id: tournamentId,
                                        home_team_id: shuffled[i * 2]?.profile_id || null,
                                        away_team_id: shuffled[i * 2 + 1]?.profile_id || null,
                                        status: 'scheduled',
                                        stage: firstStage,
                                        week: i
                                    });
                                }

                                for (let s = 1; s < activeStages.length; s++) {
                                    const currentStage = activeStages[s];
                                    const numMatches = Math.pow(2, activeStages.length - 1 - s);
                                    for (let i = 0; i < numMatches; i++) {
                                        fixtureEntries.push({
                                            tournament_id: tournamentId,
                                            home_team_id: null,
                                            away_team_id: null,
                                            status: 'scheduled',
                                            stage: currentStage,
                                            week: i
                                        });
                                    }
                                }
                            }
                        }

                        // Optimized: Parallel execution of start-up tasks
                        const startTasks = [];
                        if (groupEntries.length > 0) startTasks.push(supabase.from('tournament_groups').insert(groupEntries));
                        if (fixtureEntries.length > 0) startTasks.push(supabase.from('tournament_fixtures').insert(fixtureEntries));

                        // Set start time for the first stage if it's knockout
                        const startTime = new Date().toISOString();
                        const tourneyUpdate: any = { status: 'active' };
                        // @ts-ignore - firstStage might be defined in parent scope if knockout
                        if (typeof firstStage !== 'undefined') {
                            tourneyUpdate.stage_start_times = { [firstStage]: startTime };
                        }

                        // Use saved duration if available
                        if (tourney.stage_duration) {
                            tourneyUpdate.stage_duration = tourney.stage_duration;
                        }

                        startTasks.push(supabase.from('tournaments').update(tourneyUpdate).eq('id', tournamentId));

                        const results = await Promise.allSettled(startTasks);
                        const errors = results.filter(r => r.status === 'rejected' || (r.status === 'fulfilled' && (r.value as any).error));
                        if (errors.length > 0) console.error("Auto-start parallel error:", errors);

                        await refreshAllData(false); // Silent refresh
                        setTimeout(() => {
                            Alert.alert("BAŞLADI! 🏆", `${tourney.name} turnuvası doldu ve kuralar çekilerek otomatik olarak başlatıldı! Başarılar! ⚽✨`);
                        }, 100);
                }
            }
        } catch (error: any) {
            console.error("Join error:", error);
            Alert.alert("Hata", "Katılım işlemi başarısız.");
        } finally {
            setActionLoading(false);
        }
    };

    const handleRefresh = () => {
        setParticipantsRefreshKey(prev => prev + 1);
        refreshAllData(true);
    };

    const filteredTournaments = tournaments.filter(t => {
        const isClanChampions = (t as any).type === 'clan_champions';
        const isClan = t.is_clan === true || (t as any).is_clan === true || isClanChampions || (t.name?.toLowerCase().includes('klan') && t.is_clan !== false);

        if (activeTab === 'individual') {
            return !isClan;
        }

        // Klan sekmesi:
        return isClan;
    }).sort((a, b) => {
        const aIsPremium = a.name?.toLowerCase().includes('federasyon') || (!a.pin_code && !a.is_private && !a.name?.toLowerCase().includes('lig'));
        const bIsPremium = b.name?.toLowerCase().includes('federasyon') || (!b.pin_code && !b.is_private && !b.name?.toLowerCase().includes('lig'));
        
        if (aIsPremium && !bIsPremium) return -1;
        if (!aIsPremium && bIsPremium) return 1;
        
        const aTime = new Date(a.created_at || 0).getTime();
        const bTime = new Date(b.created_at || 0).getTime();
        return bTime - aTime;
    });

    const handleFastCreatePress = () => {
        Alert.alert(
            "HIZLI KUR",
            "Bir tournuva oluşturma yöntemi seçin:",
            [
                { text: "BAŞLAT", onPress: () => handleCreateFastTournament(false) },
                { text: "ÖZEL (ŞİFRELİ)", onPress: () => handleCreateFastTournament(true) },
                { text: "VAZGEÇ", style: "cancel" }
            ]
        );
    };

    const handleCreateFastTournament = async (isPrivate: boolean) => {
        let password = '';
        if (isPrivate) {
            // Simple prompt for password
            Alert.prompt(
                "Özel Turnuva Şifresi",
                "Lütfen 4 haneli bir şifre girin:",
                [
                    { text: "Vazgeç", style: "cancel" },
                    { 
                        text: "Oluştur", 
                        onPress: (val) => {
                            if (!val || val.length < 1) return;
                            executeFastCreate(val);
                        }
                    }
                ],
                'plain-text'
            );
            return;
        }
        executeFastCreate();
    };

    const executeFastCreate = async (pwd?: string) => {
        setActionLoading(true);
        try {
            const name = pwd ? "PREMIUM FAST" : "FEDERASYON FAST";
            const { error } = await supabase.from('tournaments').insert([
                {
                    name: name,
                    status: 'entry',
                    max_participants: fastParticipantCount,
                    is_clan: false,
                    type: 'knockout',
                    pin_code: pwd || null
                }
            ]);

            if (error) throw error;
            Alert.alert("Başarılı", "Hızlı turnuva kuruldu! 🚀");
            setIsFastCreateVisible(false);
            refreshAllData(true);
        } catch (error: any) {
            Alert.alert("Hata", "Turnuva kurulamadı: " + error.message);
        } finally {
            setActionLoading(false);
        }
    };

    const handleSpecialFastCreate = () => {
        router.push('/fast/create');
    };

    const renderFastCreateCard = () => {
        if (!isFastCreateVisible) return null;

        return (
            <View style={styles.fastCreateCard}>
                <LinearGradient
                    colors={['rgba(0, 242, 255, 0.15)', 'rgba(0,0,0,0.5)']}
                    style={styles.fastCreateGradient}
                >
                    <Text style={styles.fastCreateTitle}>KAÇ KİŞİLİK?</Text>
                    
                    <View style={styles.participantGrid}>
                        {participantOptions.map((count) => (
                            <TouchableOpacity
                                key={count}
                                style={[
                                    styles.participantBtn,
                                    fastParticipantCount === count && styles.participantBtnActive
                                ]}
                                onPress={() => setFastParticipantCount(count)}
                            >
                                <Text style={[
                                    styles.participantBtnText,
                                    fastParticipantCount === count && styles.participantBtnTextActive
                                ]}>{count}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <View style={styles.fastCreateActions}>
                        <TouchableOpacity 
                            style={styles.fastSubmitBtn}
                            onPress={() => executeFastCreate()}
                        >
                            <Text style={styles.fastSubmitBtnText}>BAŞLAT</Text>
                        </TouchableOpacity>
                        
                        <TouchableOpacity 
                            style={[styles.fastSubmitBtn, { backgroundColor: 'rgba(234, 179, 8, 0.1)', borderColor: 'rgba(234, 179, 8, 0.5)' }]}
                            onPress={handleSpecialFastCreate}
                        >
                            <Text style={[styles.fastSubmitBtnText, { color: Colors.gold }]}>ÖZEL</Text>
                        </TouchableOpacity>
                    </View>
                </LinearGradient>
            </View>
        );
    };

    const handleDeleteAllTournaments = () => {
        Alert.alert(
            "DİKKAT",
            "Tüm FAST turnuvaları silinecek. Onaylıyor musunuz?",
            [
                { text: "VAZGEÇ", style: "cancel" },
                { 
                    text: "SİL", 
                    style: "destructive",
                    onPress: async () => {
                        setActionLoading(true);
                        try {
                            const { error } = await supabase
                                .from('tournaments')
                                .delete()
                                .eq('is_clan', false)
                                .eq('status', 'entry');
                            if (error) throw error;
                            Alert.alert("Başarılı", "Tüm giriş aşamasındaki turnuvalar temizlendi.");
                            refreshAllData(true);
                        } catch (error: any) {
                            Alert.alert("Hata", error.message);
                        } finally {
                            setActionLoading(false);
                        }
                    }
                }
            ]
        );
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.header}>
                <View style={styles.headerTopRow}>
                    <Text style={styles.headerTitle}>TURNUVALAR</Text>
                    
                    {isAdmin && (
                        <View style={styles.headerActions}>
                            <TouchableOpacity 
                                style={styles.headerAdminBtnRed}
                                onPress={handleDeleteAllTournaments}
                            >
                                <Ionicons name="trash" size={18} color="#EF4444" />
                            </TouchableOpacity>
                            <TouchableOpacity 
                                style={styles.headerAdminBtnCyan}
                                onPress={() => setIsFastCreateVisible(!isFastCreateVisible)}
                            >
                                <Ionicons name="remove" size={24} color={Colors.primary} />
                            </TouchableOpacity>
                        </View>
                    )}
                </View>

                <LinearGradient
                    colors={[Colors.primary, 'transparent']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.premiumTitleUnderline}
                />

                {/* Segmented Control */}
                <View style={styles.segmentedControlContainer}>
                    <TouchableOpacity
                        onPress={() => router.push('/champions/fast')}
                        activeOpacity={0.7}
                        style={styles.premiumTrophyButton}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons name="star" size={8} color={Colors.gold} style={{ position: 'absolute', top: 6, left: 8 }} />
                        <Ionicons name="trophy" size={26} color={Colors.gold} />
                        <Ionicons name="star" size={8} color={Colors.gold} style={{ position: 'absolute', top: 4, right: 6 }} />
                        <Ionicons name="star" size={6} color={Colors.gold} style={{ position: 'absolute', bottom: 8, right: 8 }} />
                    </TouchableOpacity>

                    <View style={styles.segmentedControl}>
                        <TouchableOpacity
                            style={[styles.segment, activeTab === 'individual' && styles.segmentActive]}
                            onPress={() => setActiveTab('individual')}
                        >
                            <Text style={[styles.segmentText, activeTab === 'individual' && styles.segmentTextActive]}>FAST</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.segment, activeTab === 'clan' && styles.segmentActive]}
                            onPress={() => setActiveTab('clan')}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={[styles.segmentText, activeTab === 'clan' && styles.segmentTextActive]}>KLANLAR</Text>
                            </View>
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                        onPress={() => router.push('/champions/clan')}
                        activeOpacity={0.7}
                        style={styles.premiumTrophyButton}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons name="star" size={8} color={Colors.gold} style={{ position: 'absolute', top: 6, left: 8 }} />
                        <Ionicons name="trophy" size={26} color={Colors.gold} />
                        <Ionicons name="star" size={8} color={Colors.gold} style={{ position: 'absolute', top: 4, right: 6 }} />
                        <Ionicons name="star" size={6} color={Colors.gold} style={{ position: 'absolute', bottom: 8, right: 8 }} />
                    </TouchableOpacity>
                </View>
            </View>

            {loading && filteredTournaments.length === 0 ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={Colors.primary} />
                </View>
            ) : (
                <View style={{ flex: 1 }}>
                    <FlatList
                        data={filteredTournaments}
                        keyExtractor={(item) => item.id}
                        contentContainerStyle={styles.list}
                        scrollEventThrottle={16}
                        ListHeaderComponent={(
                            <View>
                                {renderFastCreateCard()}
                                <View style={{ height: 25 }} />
                            </View>
                        )}
                        renderItem={({ item, index }) => {
                            const isPremium = item.name?.toLowerCase().includes('federasyon') || (!item.pin_code && !item.is_private && !item.name?.toLowerCase().includes('lig'));
                            const prevItem = index > 0 ? filteredTournaments[index - 1] : null;
                            const prevIsPremium = prevItem ? (prevItem.name?.toLowerCase().includes('federasyon') || (!prevItem.pin_code && !prevItem.is_private && !prevItem.name?.toLowerCase().includes('lig'))) : false;
                            
                            // ÖZEL ORGANİZASYONLAR başlangıcını yakala
                            const showSectionHeader = (!isPremium && (index === 0 || prevIsPremium));

                            return (
                                <View>
                                    {showSectionHeader && (
                                        <Text style={styles.sectionHeaderSari}>ÖZEL ORGANİZASYONLAR</Text>
                                    )}
                                    <TournamentCard
                                        item={{ ...item, onOpenApproval: (id: string) => setApprovalTournamentId(id) }}
                                        isJoined={myParticipations.includes(item.id)}
                                        onJoin={handleJoin}
                                        loading={actionLoading}
                                        isAdmin={isAdmin}
                                        onDelete={handleDeleteTournament}
                                        onEdit={handleEditPress}
                                        refreshKey={participantsRefreshKey}
                                        activeTab={activeTab}
                                        onRefresh={handleRefresh}
                                        onOpenRules={() => setFastRulesModalVisible(true)}
                                    />
                                </View>
                            );
                        }}
                        refreshControl={
                            <RefreshControl refreshing={loading} onRefresh={handleRefresh} tintColor={Colors.primary} />
                        }
                        ListEmptyComponent={
                            <View style={styles.emptyContainer}>
                                <Ionicons name="trophy-outline" size={80} color={Colors.border} />
                                <Text style={styles.emptyText}>
                                    Henüz turnuva yok.
                                </Text>
                            </View>
                        }
                    />
                </View>
            )}

            <ClanSelectionModal
                visible={isSelectionModalVisible}
                onClose={() => setIsSelectionModalVisible(false)}
                onConfirm={handleCreateMasterLeague}
                actionLoading={actionLoading}
            />

            <TournamentApprovalModal
                visible={!!approvalTournamentId}
                onClose={() => setApprovalTournamentId(null)}
                tournamentId={approvalTournamentId}
                onSuccess={() => fetchTournaments(false)}
            />

            <FastRulesModal
                visible={fastRulesModalVisible}
                onClose={() => setFastRulesModalVisible(false)}
            />

            {/* --- TURNUVA DÜZENLEME MODALI --- */}
            <Modal visible={editModalVisible} transparent animationType="fade" onRequestClose={() => setEditModalVisible(false)}>
                <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
                    <View style={{ backgroundColor: '#1E293B', width: '100%', borderRadius: 24, padding: 25, borderWidth: 1, borderColor: Colors.primary + '30' }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <Text style={{ color: '#FFF', fontSize: 18, fontWeight: '900' }}>TURNUVAYI DÜZENLE</Text>
                            <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                                <Ionicons name="close" size={24} color="#64748B" />
                            </TouchableOpacity>
                        </View>

                        <Text style={{ color: '#94A3B8', fontSize: 12, marginBottom: 8, fontWeight: 'bold' }}>TURNUVA ADI</Text>
                        <TextInput
                            style={{ 
                                backgroundColor: 'rgba(0,0,0,0.3)', 
                                color: '#FFF', 
                                padding: 15, 
                                borderRadius: 12, 
                                borderWidth: 1, 
                                borderColor: 'rgba(255,255,255,0.05)',
                                marginBottom: 20,
                                fontWeight: 'bold'
                            }}
                            value={editName}
                            onChangeText={setEditName}
                            placeholder="Turnuva İsmi"
                            placeholderTextColor="#475569"
                        />

                        <Text style={{ color: '#94A3B8', fontSize: 12, marginBottom: 8, fontWeight: 'bold' }}>TURNUVA LOGOSU</Text>
                        <TouchableOpacity 
                            onPress={pickEditImage}
                            style={{ 
                                width: '100%', 
                                height: 160, 
                                backgroundColor: 'rgba(0,0,0,0.3)', 
                                borderRadius: 16, 
                                justifyContent: 'center', 
                                alignItems: 'center',
                                borderWidth: 1,
                                borderColor: 'rgba(255,255,255,0.05)',
                                marginBottom: 25,
                                overflow: 'hidden'
                            }}
                        >
                            {editImageUri ? (
                                <View style={{ width: '100%', height: '100%' }}>
                                    <Image source={{ uri: editImageUri }} style={{ width: '100%', height: '100%' }} />
                                    <View style={{ position: 'absolute', bottom: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.7)', padding: 8, borderRadius: 10 }}>
                                        <Ionicons name="camera" size={20} color={Colors.primary} />
                                    </View>
                                </View>
                            ) : (
                                <View style={{ alignItems: 'center', gap: 10 }}>
                                    <Ionicons name="image-outline" size={40} color="#475569" />
                                    <Text style={{ color: '#475569', fontWeight: 'bold', fontSize: 12 }}>FOTOĞRAF SEÇ</Text>
                                </View>
                            )}
                        </TouchableOpacity>

                        <View style={{ flexDirection: 'row', gap: 10 }}>
                            <TouchableOpacity 
                                onPress={() => setEditModalVisible(false)}
                                style={{ flex: 1, padding: 15, borderRadius: 12, borderWidth: 1, borderColor: '#334155', alignItems: 'center' }}
                            >
                                <Text style={{ color: '#94A3B8', fontWeight: 'bold' }}>İPTAL</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                onPress={handleUpdateTournament}
                                disabled={actionLoading}
                                style={{ flex: 1.5, padding: 15, backgroundColor: Colors.primary, borderRadius: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 10 }}
                            >
                                {actionLoading ? <ActivityIndicator color="#000" /> : (
                                    <>
                                        <Ionicons name="save-outline" size={18} color="#000" />
                                        <Text style={{ color: '#000', fontWeight: 'bold' }}>GÜNCELLE</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Join Password Modal */}
            <Modal
                visible={passwordModalVisible}
                transparent
                animationType="fade"
                onRequestClose={() => setPasswordModalVisible(false)}
            >
                <View style={{ flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.95)', justifyContent: 'center', padding: 20 }}>
                    <View style={{ backgroundColor: '#0F172A', borderRadius: 24, padding: 25, borderWidth: 1, borderColor: '#00F2FF', shadowColor: '#00F2FF', shadowOpacity: 0.2, shadowRadius: 20 }}>
                        <View style={{ alignItems: 'center', marginBottom: 20 }}>
                            <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(0, 242, 255, 0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 15 }}>
                                <Ionicons name="lock-closed" size={30} color="#00F2FF" />
                            </View>
                            <Text style={{ color: '#F8FAFC', fontSize: 18, fontWeight: '900', textAlign: 'center' }}>GİRİŞ ŞİFRESİ</Text>
                            <Text style={{ color: '#94A3B8', fontSize: 12, textAlign: 'center', marginTop: 5 }}>"{selectedTournamentForJoin?.name}" turnuvasına katılmak için şifreyi giriniz.</Text>
                        </View>

                        <TextInput
                            style={{ backgroundColor: 'rgba(255,255,255,0.05)', color: '#FFF', width: '100%', height: 60, borderRadius: 16, textAlign: 'center', fontSize: 24, fontWeight: 'bold', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', marginBottom: 20 }}
                            keyboardType="numeric"
                            value={passwordInput}
                            onChangeText={setPasswordInput}
                            placeholder="****"
                            placeholderTextColor="#475569"
                            maxLength={8}
                            secureTextEntry
                            autoFocus
                        />

                        <View style={{ flexDirection: 'row', gap: 10 }}>
                            <TouchableOpacity 
                                style={{ flex: 1, padding: 18, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center' }}
                                onPress={() => setPasswordModalVisible(false)}
                            >
                                <Text style={{ color: '#94A3B8', fontWeight: 'bold' }}>İPTAL</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                style={{ flex: 2, padding: 18, borderRadius: 15, backgroundColor: '#00F2FF', alignItems: 'center' }}
                                onPress={() => {
                                    if (passwordInput === selectedTournamentForJoin?.pin_code) {
                                        setPasswordModalVisible(false);
                                        // Finalize joining after successful password validation
                                        finalizeJoining(selectedTournamentForJoin.id);
                                    } else {
                                        Alert.alert("Hata", "Girdiğiniz şifre yanlış.");
                                    }
                                }}
                            >
                                <Text style={{ color: '#000', fontWeight: '900' }}>DOĞRULA VE KATIL</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: Colors.background },
    header: { padding: 15, backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border, paddingBottom: 10 },
    headerTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 5,
        marginTop: 25,
    },
    headerTitle: {
        color: '#FFFFFF',
        fontSize: 22,
        fontWeight: '900',
        letterSpacing: 3,
        textShadowColor: Colors.primary,
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 15,
        width: '100%',
        textAlign: 'center',
    },
    headerActions: {
        position: 'absolute',
        right: 0,
        top: 5,
        flexDirection: 'row',
        gap: 10,
        alignItems: 'center',
    },
    headerAdminBtnRed: {
        width: 38,
        height: 38,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(239, 68, 68, 0.05)',
        borderWidth: 1.5,
        borderColor: 'rgba(239, 68, 68, 0.3)',
    },
    headerAdminBtnCyan: {
        width: 38,
        height: 38,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 242, 255, 0.05)',
        borderWidth: 1.5,
        borderColor: 'rgba(0, 242, 255, 0.3)',
    },
    premiumTitleUnderline: {
        height: 2,
        width: 60,
        alignSelf: 'center',
        marginTop: 2,
        borderRadius: 1,
        marginBottom: 15,
    },
    segmentedControlContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 10,
        marginBottom: 5,
        gap: 10,
    },
    segmentedControl: {
        flexDirection: 'row',
        backgroundColor: '#0F172A',
        borderRadius: 25,
        padding: 4,
        borderWidth: 1,
        borderColor: Colors.primary,
        flex: 1,
    },
    premiumTrophyButton: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: 'rgba(234, 179, 8, 0.3)',
        backgroundColor: 'rgba(15, 23, 42, 0.5)',
        zIndex: 10,
        elevation: 10,
    },
    segment: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        borderRadius: 20,
    },
    segmentActive: {
        backgroundColor: Colors.primary,
        shadowColor: Colors.primary,
        shadowOpacity: 0.5,
        shadowRadius: 10,
    },
    segmentText: {
        color: '#64748B',
        fontWeight: 'bold',
        fontSize: 12,
        letterSpacing: 1
    },
    segmentTextActive: {
        color: '#000000',
        fontWeight: '900',
    },
    list: { paddingHorizontal: 15, paddingTop: 20, paddingBottom: 100 },
    
    // Fast Create Card Styles
    fastCreateCard: {
        marginBottom: 20,
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.3)',
        backgroundColor: '#0F172A',
    },
    fastCreateGradient: {
        padding: 20,
    },
    fastCreateTitle: {
        color: Colors.primary,
        fontSize: 14,
        fontWeight: '900',
        letterSpacing: 2,
        textAlign: 'center',
        marginBottom: 15,
    },
    participantGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 10,
        marginBottom: 20,
    },
    participantBtn: {
        width: 50,
        height: 50,
        borderRadius: 12,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    participantBtnActive: {
        backgroundColor: Colors.primary,
        borderColor: Colors.primary,
        shadowColor: Colors.primary,
        shadowOpacity: 0.5,
        shadowRadius: 10,
        elevation: 5,
    },
    participantBtnText: {
        color: '#64748B',
        fontSize: 14,
        fontWeight: 'bold',
    },
    participantBtnTextActive: {
        color: '#000',
        fontWeight: '900',
    },
    fastCreateActions: {
        flexDirection: 'row',
        gap: 12,
    },
    fastSubmitBtn: {
        flex: 1,
        height: 50,
        borderRadius: 12,
        backgroundColor: Colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.5)',
    },
    fastSubmitBtnText: {
        color: '#000',
        fontSize: 14,
        fontWeight: '900',
        letterSpacing: 1,
    },

    card: { backgroundColor: Colors.card, borderRadius: 15, padding: 12, marginBottom: 15, borderWidth: 1, borderColor: Colors.border },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
    tournamentName: { color: Colors.text, fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
    participantCount: { color: Colors.textSecondary, fontSize: 12, fontWeight: 'bold' },
    statusBadge: { backgroundColor: 'rgba(0, 255, 148, 0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: Colors.success },
    statusBadgeClosed: { borderColor: '#EF4444', backgroundColor: 'rgba(239, 68, 68, 0.1)' },
    statusText: { color: Colors.text, fontSize: 10, fontWeight: 'bold' },
    joinButton: { backgroundColor: Colors.primary, height: 38, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginTop: 5 },
    joinedButton: { backgroundColor: 'rgba(0, 242, 255, 0.1)', borderWidth: 1, borderColor: Colors.primary },
    joinButtonText: { color: Colors.background, fontSize: 12, fontWeight: '900', letterSpacing: 0.5 },
    joinedButtonText: { color: Colors.primary },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    emptyContainer: { alignItems: 'center', marginTop: 100, opacity: 0.5 },
    emptyText: { color: Colors.textSecondary, marginTop: 20, fontSize: 16 },
    emptyTextSmall: { color: '#4B5563', fontSize: 11, textAlign: 'center', padding: 10 },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
    typeBadge: { backgroundColor: 'rgba(234, 179, 8, 0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, borderWidth: 0.5, borderColor: Colors.gold },
    typeText: { color: Colors.gold, fontSize: 9, fontWeight: '900' },
    standingsToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.05)', gap: 8, marginBottom: 10 },
    standingsToggleText: { color: Colors.primary, fontSize: 12, fontWeight: 'bold' },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.05)',
        marginBottom: 5
    },
    sectionHeaderText: {
        color: Colors.primary,
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1
    },
    standingsContainer: { backgroundColor: 'rgba(30, 41, 59, 0.3)', borderRadius: 12, padding: 10, marginBottom: 15 },
    standingsHeader: { flexDirection: 'row', paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(255, 255, 255, 0.05)', marginBottom: 5 },
    stLabel: { color: '#64748B', fontSize: 10, fontWeight: 'bold', textAlign: 'center' },
    stRow: { flexDirection: 'row', paddingVertical: 6, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: 'rgba(255, 255, 255, 0.02)' },
    stValue: { color: '#F1F5F9', fontSize: 12, textAlign: 'center' },
    bracketContainer: { backgroundColor: 'rgba(30, 41, 59, 0.3)', borderRadius: 12, padding: 15, marginBottom: 15 },
    stageSection: { marginBottom: 20 },
    stageTitle: { color: Colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 1, marginBottom: 10, textAlign: 'center' },
    fixtureCard: { backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', height: 65, justifyContent: 'center' },
    fixItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    fixTeam: { color: Colors.text, fontSize: 11, fontWeight: '600', flex: 1 },
    fixScore: { color: Colors.primary, fontSize: 12, fontWeight: 'bold', width: 20, textAlign: 'right' },
    teamIndicator: { width: 3, height: 12, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.1)', marginRight: 6 },
    teamIndicatorWinner: { backgroundColor: Colors.primary },
    finishedBadge: { position: 'absolute', right: -5, top: -5, backgroundColor: Colors.success, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    finishedText: { color: '#000', fontSize: 8, fontWeight: 'bold' },
    championCard: {
        alignItems: 'center',
        paddingVertical: 30,
        backgroundColor: 'rgba(234, 179, 8, 0.05)',
        borderRadius: 20,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.2)',
        marginHorizontal: 10,
    },
    championLabel: {
        color: Colors.gold,
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 2,
        marginTop: 15,
    },
    cardModern: {
        backgroundColor: '#1E293B',
        borderRadius: 16,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
        overflow: 'hidden',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    cardHeaderBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
    },
    cardHeaderTitle: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1,
    },
    cardHeaderSubtitle: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: 9,
        marginLeft: 6,
        fontWeight: 'bold',
    },
    cardBodyRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        gap: 12,
    },
    cardLogoBox: {
        width: 64,
        height: 64,
        borderRadius: 12,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        overflow: 'hidden',
    },
    cardLogo: {
        width: '100%',
        height: '100%',
    },
    cardInfoCol: {
        flex: 1,
        justifyContent: 'center',
    },
    cardNameMain: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: '900',
        marginBottom: 2,
    },
    cardStatusSub: {
        color: '#64748B',
        fontSize: 11,
        fontWeight: 'bold',
    },
    cardRightActions: {
        alignItems: 'flex-end',
        gap: 8,
    },
    pCountWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    pCountText: {
        color: '#F8FAFC',
        fontSize: 12,
        fontWeight: '900',
    },
    modernActionButton: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        minWidth: 90,
        alignItems: 'center',
    },
    modernActionText: {
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    sectionHeaderSari: {
        color: '#EAB308',
        fontSize: 13,
        fontWeight: '900',
        letterSpacing: 1,
        marginBottom: 12,
        marginTop: 5,
        paddingHorizontal: 5,
    },
    championName: {
        color: '#FFFFFF',
        fontSize: 24,
        fontWeight: 'bold',
        marginTop: 5,
        textAlign: 'center',
    },
    // My Match Styles
    myMatchContainer: {
        backgroundColor: '#161B22',
        borderRadius: 16,
        padding: 20,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: Colors.primary,
        shadowColor: Colors.primary,
        shadowOpacity: 0.1,
        shadowRadius: 10,
    },
    myMatchHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    myMatchTitle: { color: Colors.primary, fontWeight: 'bold', fontSize: 13, letterSpacing: 0.5 },
    liveBadge: { backgroundColor: 'rgba(255, 59, 59, 0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
    liveText: { color: '#FF3B3B', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
    mmContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
    mmTeam: { flex: 1, alignItems: 'center' },
    mmTeamName: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 13, textAlign: 'center' },
    mmVersus: { width: 30, alignItems: 'center' },
    mmVsText: { color: '#4B5563', fontSize: 10, fontWeight: '900' },
    uploadBtn: {
        backgroundColor: Colors.primary,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        borderRadius: 12,
        gap: 8,
    },
    uploadBtnText: { color: '#000000', fontWeight: '900', fontSize: 12 },
    proofSent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        padding: 10,
        backgroundColor: 'rgba(0, 255, 148, 0.1)',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Colors.success,
    },
    badge: {
        backgroundColor: '#EF4444',
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 4,
    },
    badgeText: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: '900',
    },
    notifHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 4,
    },
    whatsappActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#25D366',
        paddingHorizontal: 15,
        borderRadius: 12,
        gap: 8,
    },
    whatsappActionText: {
        color: '#FFF',
        fontWeight: '900',
        fontSize: 11,
    },
    smallWhatsAppBtn: {
        backgroundColor: '#25D366',
        width: 24,
        height: 24,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    catCard: {
        marginBottom: 12,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    catGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 15,
        gap: 15,
    },
    catIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    catInfo: {
        flex: 1,
    },
    catSubtitle: {
        color: 'rgba(255,255,255,0.5)',
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 1,
    },
    catTitle: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: '900',
    },
    catActions: {
        flexDirection: 'row',
        gap: 8,
    },
    catButton: {
        backgroundColor: '#FFF',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    catButtonText: {
        color: '#000',
        fontSize: 10,
        fontWeight: '900',
    },
    // Premium Redesign Styles
    premiumChampionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
        backgroundColor: 'rgba(234, 179, 8, 0.08)',
        borderRadius: 16,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.3)',
    },
    premiumChampionLabel: {
        color: Colors.gold,
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 2,
    },
    premiumChampionName: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: 'bold',
        marginTop: 2,
    },
    premiumTableContainer: {
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        borderRadius: 0,
        padding: 5,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        overflow: 'hidden',
    },
    premiumTableHeader: {
        flexDirection: 'row',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.1)',
        marginBottom: 5,
    },
    premiumTh: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '900',
        textAlign: 'center',
    },
    premiumThSmall: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '900',
        textAlign: 'center',
    },
    premiumTableRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.03)',
    },
    top3Row: {
        backgroundColor: 'rgba(255,255,255,0.02)',
    },
    rankContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    medalIcon: {
        fontSize: 18,
    },
    rankNumber: {
        color: '#F8FAFC',
        fontSize: 11,
        fontWeight: '800',
    },
    teamInfoContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 10,
    },
    premiumAvatarContainer: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
        borderWidth: 1.5,
        borderColor: 'rgba(255,255,255,0.15)',
        overflow: 'hidden',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
    },
    premiumAvatar: {
        width: '100%',
        height: '100%',
    },
    premiumTeamName: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '800',
        letterSpacing: 0.5,
    },
    premiumTdSmall: {
        color: '#CBD5E1',
        fontSize: 10.5,
        textAlign: 'center',
        fontWeight: '600',
    },
    premiumMatchCard: {
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        borderRadius: 16,
        padding: 10,
        marginBottom: 8,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1.2,
        borderColor: 'rgba(255,255,255,0.08)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 6,
        elevation: 4,
    },
    premiumTeamSide: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    matchAvatarContainer: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        overflow: 'hidden'
    },
    matchAvatar: {
        width: '100%',
        height: '100%',
    },
    premiumMatchTeamName: {
        color: '#F1F5F9',
        fontSize: 12,
        fontWeight: '700',
        flex: 1,
    },
    premiumCenterColumn: {
        width: 100,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
    },
    premiumScorePill: {
        backgroundColor: '#0F172A',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    premiumScoreText: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: '900',
        minWidth: 12,
        textAlign: 'center',
    },
    premiumScoreSeparator: {
        color: '#475569',
        marginHorizontal: 8,
        fontWeight: 'bold',
    },
    premiumVsPill: {
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        paddingHorizontal: 15,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Colors.primary,
    },
    premiumVsText: {
        color: Colors.primary,
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1,
    },
    premiumWeekTabText: {
        color: Colors.success,
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1.5,
    },
    premiumBracketCard: {
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        borderRadius: 15,
        padding: 12,
        marginBottom: 10,
        borderWidth: 1.5,
        borderColor: 'rgba(0, 255, 148, 0.15)',
        shadowColor: Colors.success,
        shadowOpacity: 0.1,
        shadowRadius: 10,
        height: 70,
        justifyContent: 'center',
    },
    bracketAvatar: {
        width: 24,
        height: 24,
        borderRadius: 12,
        marginRight: 8,
        borderWidth: 1,
        borderColor: 'rgba(0, 255, 148, 0.3)',
    },
    bracketAvatarPlaceholder: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#1E293B',
        marginRight: 8,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    premiumWeekTag: {
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 10,
        marginBottom: 12,
        borderLeftWidth: 3,
        borderLeftColor: Colors.success,
    },
    premiumGreenMatchCard: {
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        borderRadius: 16,
        padding: 12,
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0, 255, 148, 0.1)',
    },
    premiumVsPillGreen: {
        backgroundColor: 'rgba(0, 255, 148, 0.15)',
        paddingHorizontal: 15,
        paddingVertical: 6,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Colors.success,
    },
    premiumVsTextGreen: {
        color: Colors.success,
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1,
    },
    weekSelector: {
        marginBottom: 20,
    },
    weekTab: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        marginRight: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        minWidth: 90,
        alignItems: 'center',
    },
    activeWeekTab: {
        backgroundColor: 'rgba(0, 255, 148, 0.15)',
        borderColor: Colors.success,
    },
    weekTabText: {
        color: '#64748B',
        fontSize: 12,
        fontWeight: '900',
    },
    activeWeekTabText: {
        color: Colors.success,
    },
    durationContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 15,
        paddingTop: 15,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.05)',
        gap: 10
    },
    durationInput: {
        backgroundColor: 'rgba(0,0,0,0.3)',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 6,
        color: Colors.primary,
        fontSize: 14,
        fontWeight: '900',
        width: 60,
        textAlign: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)'
    },
    durationSaveBtn: {
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: Colors.primary
    },
    durationSaveText: {
        color: Colors.primary,
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 1
    },
    // Fast Rules Modal Styles
    rulesModalContent: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.85)',
        justifyContent: 'center',
    },
    rulesGradient: {
        margin: 20,
        borderRadius: 30,
        padding: 25,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.2)',
        maxHeight: '80%',
    },
    rulesHeader: {
        alignItems: 'center',
        marginBottom: 25,
    },
    rulesIconCircle: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: 'rgba(234, 179, 8, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 15,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.3)',
    },
    rulesTitle: {
        color: Colors.gold,
        fontSize: 18,
        fontWeight: '900',
        letterSpacing: 1,
        textAlign: 'center',
    },
    rulesSubtitle: {
        color: '#64748B',
        fontSize: 12,
        fontWeight: 'bold',
        marginTop: 4,
        letterSpacing: 2,
    },
    rulesScroll: {
        marginBottom: 20,
    },
    ruleItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.03)',
        padding: 15,
        borderRadius: 15,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    ruleNumberContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(234, 179, 8, 0.15)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    ruleText: {
        color: '#F1F5F9',
        fontSize: 13,
        fontWeight: '600',
        flex: 1,
        lineHeight: 18,
    },
    rulesFooter: {
        alignItems: 'center',
        opacity: 0.6,
    },
    rulesFooterText: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: 'bold',
        textAlign: 'center',
    },
    rulesCloseBtn: {
        height: 55,
        borderRadius: 15,
        overflow: 'hidden',
    },
    rulesCloseGradient: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    rulesCloseBtnText: {
        color: '#000',
        fontSize: 16,
        fontWeight: '900',
        letterSpacing: 1,
    },
    fastRulesBtn: {
        marginTop: 10,
        borderRadius: 10,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.3)',
    },
    fastRulesGradient: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
        gap: 8,
    },
    fastRulesBtnText: {
        color: Colors.gold,
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 1,
    }
});
