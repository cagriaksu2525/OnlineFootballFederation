import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    Share,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function FederationTeamManagement() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [teams, setTeams] = useState<any[]>([]);
    const [participants, setParticipants] = useState<any[]>([]);
    const [shortCode, setShortCode] = useState('');
    const [loadingShortCode, setLoadingShortCode] = useState(false);
    const [editingTeam, setEditingTeam] = useState<{ id: string, name: string, profile_id: string | null } | null>(null);

    useEffect(() => {
        fetchTeams();
        fetchParticipants();
        fetchShortCode();

        // Listen for BOTH participants and teams changes
        const channel = supabase
            .channel('federation_updates')
            .on('postgres_changes', { event: '*', table: 'federation_participants', schema: 'public' }, () => {
                console.log('REAL-TIME: Participant joined!');
                fetchParticipants();
            })
            .on('postgres_changes', { event: '*', table: 'federation_teams', schema: 'public' }, () => {
                fetchTeams();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, []);

    const fetchShortCode = async () => {
        setLoadingShortCode(true);
        try {
            const { data } = await supabase.from('federation_settings').select('*').eq('id', 1).maybeSingle();
            if (data) {
                // Herhangi bir dolu kodu al (short_code, join_code veya code)
                const codeValue = data.short_code || data.join_code || data.code;
                if (codeValue) setShortCode(codeValue.toString());
            } else {
                // Eğer hiç satır yoksa varsayılan oluşturmaya çalış
                await supabase.from('federation_settings').upsert({ id: 1, short_code: '1907' });
                setShortCode('1907');
            }
        } catch (error) {
            console.error('Error fetching short code:', error);
        } finally {
            setLoadingShortCode(false);
        }
    };

    const handleManualRefreshCode = async () => {
        setLoadingShortCode(true);
        try {
            // Önce mevcut sütunları kontrol et
            const { data: checkData, error: fetchErr } = await supabase.from('federation_settings').select('*').eq('id', 1).maybeSingle();
            
            if (fetchErr) {
                Alert.alert("Veri Hatası", "Ayarlar okunamadı: " + fetchErr.message);
                return;
            }

            // Gelen verilere göre sütun belirle (Ekran görüntüsündeki sütunlara göre)
            const availableKeys = checkData ? Object.keys(checkData) : [];
            let targetColumn = 'join_code'; // Ekran görüntüsünde join_code varmış
            
            if (availableKeys.includes('join_code')) targetColumn = 'join_code';
            else if (availableKeys.includes('short_code')) targetColumn = 'short_code';
            else if (availableKeys.includes('code')) targetColumn = 'code';

            const newCode = Math.floor(1000 + Math.random() * 9000).toString();
            
            const { error: upsertError } = await supabase.from('federation_settings').upsert({ 
                id: 1, 
                [targetColumn]: newCode 
            });

            if (upsertError) {
                console.error('UPSERT ERROR:', upsertError);
                if (upsertError.message.includes('row-level security')) {
                    Alert.alert("Erişim Yetkisi Yok", "Veritabanı güvenlik politikaları (RLS) bu işlemi engelliyor. Lütfen size verdiğim SQL komutlarını Supabase panelinden çalıştırın.");
                } else {
                    Alert.alert("Hata", `Kod güncellenemedi! \nHata: ${upsertError.message}`);
                }
            } else {
                setShortCode(newCode);
                Alert.alert("Başarılı", `Kod güncellendi: ${newCode}`);
            }
        } catch (e: any) {
            Alert.alert("Sistem Hatası", e.message);
        } finally {
            setLoadingShortCode(false);
        }
    };

    const fetchParticipants = async () => {
        try {
            const { data: rawData, error: rawError } = await supabase
                .from('federation_participants')
                .select('*');

            if (rawError) {
                console.error('Critical Fetch Error:', rawError);
                return;
            }

            if (!rawData) return;

            // Sort manually in JS to avoid SQL ordering errors
            const sortedData = [...rawData].sort((a, b) => 
                (a.created_at || a.id || '').toString().localeCompare((b.created_at || b.id || '').toString())
            );

            // Enrich profiles
            const profileIds = sortedData.map(d => d.profile_id).filter(Boolean);
            if (profileIds.length > 0) {
                const { data: profiles } = await supabase
                    .from('profiles')
                    .select('id, full_name, team_name, avatar_url')
                    .in('id', profileIds);
                
                const enriched = sortedData.map(d => ({
                    ...d,
                    profiles: profiles?.find(p => p.id === d.profile_id) || null
                }));
                setParticipants(enriched);
            } else {
                setParticipants(sortedData);
            }
        } catch (e: any) {
            console.error('Unexpected fetch error:', e);
        }
    };

    const handleDeleteParticipant = async (participantId: string) => {
        Alert.alert("Katılımcıyı Sil", "Bu kullanıcıyı çıkarmak istediğinize emin misiniz?", [
            { text: "Vazgeç" },
            { 
                text: "Sil", 
                style: 'destructive', 
                onPress: async () => {
                    setLoading(true);
                    try {
                        const { error } = await supabase.from('federation_participants').delete().eq('id', participantId);
                        if (error) throw error;
                        fetchParticipants();
                    } catch (e: any) {
                        Alert.alert("Hata", e.message);
                    } finally {
                        setLoading(false);
                    }
                }
            }
        ]);
    };

    const fetchTeams = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('federation_teams')
                .select('*, profiles(team_name, full_name)')
                .order('created_at', { ascending: true });

            if (error) throw error;
            setTeams(data || []);
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateTeam = async (teamId: string) => {
        if (!editingTeam || editingTeam.id !== teamId) return;
        setLoading(true);
        try {
            const { error } = await supabase.from('federation_teams').update({
                name: editingTeam.name.trim() || null,
                profile_id: editingTeam.profile_id
            }).eq('id', teamId);
            if (error) throw error;
            Alert.alert('Başarılı', 'Güncellendi! ⚽');
            setEditingTeam(null);
            fetchTeams();
        } catch (error: any) {
            Alert.alert('Hata', error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleFinalizeSeason = async () => {
        const isFull = participants.length === teams.length;
        if (!isFull) {
            Alert.alert("DİKKAT", "Lig kontenjanı tam dolmadan (Örn: 20/20) başlatamazsınız! 🚨");
            return;
        }

        Alert.alert("Sezonu Resmen Başlat", "Tüm kayıtlı oyuncular yuvalara atanacak ve lig fikstürü (takvim) oluşturulacak. Emin misiniz?", [
            { text: "VAZGEÇ" },
            {
                text: "BAŞLAT", onPress: async () => {
                    setLoading(true);
                    setProgress(0);
                    try {
                        const { data: slots } = await supabase.from('federation_teams').select('*').order('created_at', { ascending: true });
                        setProgress(20);
                        
                        // 1. Assign Participants to Teams
                        if (participants.length > 0 && slots) {
                            const updates = [];
                            for (let i = 0; i < Math.min(participants.length, slots.length); i++) {
                                updates.push(supabase.from('federation_teams').update({
                                    profile_id: participants[i].profiles.id,
                                    name: participants[i].profiles.team_name || participants[i].profiles.full_name
                                }).eq('id', slots[i].id));
                            }
                            await Promise.all(updates);
                            setProgress(50);
                            
                            // Clear Participant Queue
                            await supabase.from('federation_participants').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                        }

                        // 2. Generate Round Robin Fixtures
                        const { data: finalTeams } = await supabase.from('federation_teams').select('id');
                        if (finalTeams && finalTeams.length >= 2) {
                            const teamList = [...finalTeams];
                            if (teamList.length % 2 !== 0) teamList.push({ id: null });
                            const n = teamList.length, rounds = n - 1, matchesPerRound = n / 2, fixtures = [];
                            for (let r = 0; r < rounds; r++) {
                                for (let m = 0; m < matchesPerRound; m++) {
                                    const h = teamList[m], a = teamList[n - 1 - m];
                                    if (h.id && a.id) fixtures.push({ week: r + 1, home_team_id: h.id, away_team_id: a.id, status: 'scheduled' });
                                }
                                teamList.splice(1, 0, teamList.pop()!);
                            }
                            await supabase.from('fixtures').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                            await supabase.from('fixtures').insert(fixtures);
                            
                            // Reset Stats
                            await supabase.from('federation_teams').update({ played: 0, won: 0, drawn: 0, lost: 0, goals_for: 0, goals_against: 0, points: 0 }).neq('id', '00000000-0000-0000-0000-000000000000');
                        }
                        
                        setProgress(100);
                        Alert.alert("Başarılı", "Süper Lig başarıyla başlatıldı ve fikstürler oluşturuldu! 🏆⚽");
                        fetchTeams(); fetchParticipants();
                        router.push('/admin/fixtures' as any);
                    } catch (e: any) { Alert.alert("Hata", e.message); } finally { setLoading(false); setProgress(0); }
                }
            }
        ]);
    };

    const handleInitializeTeams = async () => {
        Alert.alert("Emin misiniz?", "16 varsayılan yuva oluşturulacak. Mevcut tüm veriler silinecek.", [
            { text: "Vazgeç" },
            {
                text: "Yükle", onPress: async () => {
                    setLoading(true);
                    try {
                        await supabase.from('fixtures').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                        await supabase.from('federation_teams').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                        const teamEntries = Array.from({length: 16}).map((_, i) => ({ name: `Slot ${i+1}` }));
                        await supabase.from('federation_teams').insert(teamEntries);
                        Alert.alert("Başarılı", "16 yuva oluşturuldu! ⚽");
                        fetchTeams();
                    } catch (error: any) {
                        Alert.alert("Hata", error.message);
                    } finally {
                        setLoading(false);
                    }
                }
            }
        ]);
    };

    const renderTeamItem = ({ item, index }: { item: any, index: number }) => {
        const isLinked = !!item.profile_id;
        const displayName = isLinked ? (item.profiles?.team_name || item.profiles?.full_name) : (item.name || 'İSİMSİZ YUVA');
        return (
            <View style={styles.card}>
                <View style={[styles.rankBadge, isLinked && styles.linkedBadge]}>
                    <Text style={[styles.rankText, isLinked && styles.linkedText]}>{index + 1}</Text>
                </View>
                <View style={styles.infoContainer}>
                    {editingTeam?.id === item.id ? (
                        <View style={styles.editRow}>
                            <TextInput style={styles.input} value={editingTeam.name} placeholder="Takım İsmi..." placeholderTextColor="#4B5563" onChangeText={(text) => setEditingTeam({ ...editingTeam, name: text })} autoFocus />
                            <TouchableOpacity style={styles.iconBtn} onPress={() => handleUpdateTeam(item.id)}><Ionicons name="checkmark" size={24} color="#00FF94" /></TouchableOpacity>
                            <TouchableOpacity style={styles.iconBtn} onPress={() => setEditingTeam(null)}><Ionicons name="close" size={24} color="#FF3B3B" /></TouchableOpacity>
                        </View>
                    ) : (
                        <View style={styles.displayRow}>
                            <View>
                                <Text style={styles.teamName}>{displayName}</Text>
                                {isLinked && <Text style={styles.linkedInfo}><Ionicons name="person" size={10} /> {item.profiles?.full_name}</Text>}
                            </View>
                            <TouchableOpacity onPress={() => setEditingTeam({ id: item.id, name: item.name || '', profile_id: item.profile_id })}>
                                <Ionicons name="create-outline" size={20} color={Colors.primary} />
                            </TouchableOpacity>
                        </View>
                    )}
                    <Text style={styles.statsText}>Puan: {item.points} | O: {item.played} | AV: {(item.goals_for || 0) - (item.goals_against || 0)}</Text>
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}><Ionicons name="arrow-back" size={24} color="#FFFFFF" /></TouchableOpacity>
                    <View style={{ flex: 1, marginLeft: 15 }}>
                        <Text style={styles.headerTitle}>O.F.F SÜPER LİG</Text>
                        <LinearGradient colors={['rgba(0, 242, 255, 0.15)', 'rgba(0, 242, 255, 0.05)']} style={styles.headerPremiumCard}>
                            <View style={styles.headerCardIconBox}><Ionicons name="people" size={14} color={Colors.primary} /></View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.headerCardTitle}>FEDERASYON LİGİ KATILIMCILAR</Text>
                                <View style={styles.headerCardCodeRow}>
                                    <Text style={styles.headerCardCodeLabel}>Katılım Kodu: <Text style={styles.headerCardCodeValue}>{shortCode || '----'}</Text></Text>
                                    <TouchableOpacity onPress={handleManualRefreshCode}><Ionicons name="refresh-circle" size={18} color={Colors.primary} /></TouchableOpacity>
                                    <TouchableOpacity onPress={async () => {
                                        const appLink = 'https://play.google.com/store/apps/details?id=com.efootballfederation.mobile';
                                        const shareMsg = `🏆 O.F.F SÜPER LİG: DEVLER ARENASI BAŞLIYOR! 🏆\n\n⚽ Yeni Sezon İçin Kapılar Açıldı! ⚽\nEn iyi takımların çarpışacağı Federasyon Ligi'nde sen de yerini al!\n\n📊 DURUM: ${participants.length} / ${teams.length} oyuncu hazır!\n\n🚀 NASIL KATILIRIM?\n1. O.F.F Mobile uygulamasını aç 📲\n2. Ana menüden "LİGE KATIL" butonuna bas 🏁\n3. Aşağıdaki özel kodu gir ve takımını seç! 🎯\n\n⏰ Acele et, kontenjan dolmadan efsaneler arasına ismini yazdır! 🔥\n\n🔑 KATILIM KODU: *${shortCode}*\n\n📲 Uygulamayı İndir:\n${appLink}`;
                                        Share.share({ message: shareMsg });
                                    }} style={{marginLeft: 10}}><Ionicons name="share-social" size={16} color="#FFF" /></TouchableOpacity>
                                </View>
                            </View>
                        </LinearGradient>
                    </View>
                    <TouchableOpacity style={styles.refreshBtn} onPress={() => { fetchTeams(); fetchParticipants(); }}><Ionicons name="refresh" size={22} color={Colors.primary} /></TouchableOpacity>
                </View>

                <FlatList
                    data={teams}
                    renderItem={renderTeamItem}
                    keyExtractor={item => item.id}
                    contentContainerStyle={styles.list}
                    ListHeaderComponent={
                        <View style={{ paddingBottom: 10 }}>
                            <View style={styles.participantsSection}>
                                <View style={styles.premiumHeaderRow}>
                                    <View>
                                        <Text style={styles.sectionTitle}>FEDERASYON LİGİ KATILIMCILAR</Text>
                                        <Text style={styles.sectionSubtitle}>{teams.length > 0 ? `${teams.length} Kişilik Kontenjan Hazır` : 'Sıralı Katılımcı Listesi'}</Text>
                                    </View>
                                    <View style={styles.participantCountBadge}>
                                        <Text style={styles.participantCountText}>{participants.length} / {teams.length || '?'}</Text>
                                    </View>
                                </View>
                                <View style={styles.participantsListContainer}>
                                    {Array.from({ length: Math.max(teams.length || 0, participants.length) }).map((_, i) => {
                                        const p = participants[i];
                                        if (p) {
                                            return (
                                                <LinearGradient key={i} colors={['#1e293b', '#0f172a']} style={styles.participantCard}>
                                                    <View style={styles.participantMainArea}>
                                                        <View style={styles.rankBadgeSmall}>
                                                            <Text style={styles.rankTextSmall}>{i + 1}.</Text>
                                                        </View>
                                                        <View style={styles.participantAvatarContainer}>
                                                            {p.profiles?.avatar_url ? (
                                                                <Image source={{ uri: p.profiles.avatar_url }} style={styles.participantAvatar} />
                                                            ) : (
                                                                <View style={[styles.participantAvatar, {backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center'}]}>
                                                                    <Ionicons name="person" size={20} color={Colors.primary} />
                                                                </View>
                                                            )}
                                                            <View style={styles.onlineDot} />
                                                        </View>
                                                        <View style={styles.participantInfo}>
                                                            <Text style={styles.participantName}>{p.profiles?.team_name?.toUpperCase() || 'TAKIM ATANMAMIŞ'}</Text>
                                                            <Text style={{ color: '#4B5563', fontSize: 10 }}>O.F.F Lisanslı Oyuncu</Text>
                                                        </View>
                                                        <View style={styles.participantActionArea}>
                                                            <TouchableOpacity style={styles.participantRemoveBtn} onPress={() => handleDeleteParticipant(p.id)}>
                                                                <Ionicons name="trash" size={18} color="#EF4444" />
                                                            </TouchableOpacity>
                                                        </View>
                                                    </View>
                                                </LinearGradient>
                                            );
                                        } else {
                                            // Empty Slot
                                            return (
                                                <View key={i} style={[styles.participantCard, { backgroundColor: 'rgba(255,255,255,0.02)', borderLeftColor: 'rgba(255,255,255,0.1)', borderStyle: 'dashed', borderWidth: 1 }]}>
                                                    <View style={[styles.participantMainArea, { opacity: 0.3 }]}>
                                                              <View style={styles.rankBadgeSmall}>
                                                            <Text style={[styles.rankTextSmall, { color: '#4B5563' }]}>{i + 1}.</Text>
                                                        </View>
                                                        <View style={[styles.participantAvatarContainer, { borderStyle: 'dashed', backgroundColor: 'transparent' }]}>
                                                            <View style={[styles.participantAvatar, { justifyContent: 'center', alignItems: 'center' }]}>
                                                                <Ionicons name="time-outline" size={20} color="#4B5563" />
                                                            </View>
                                                        </View>
                                                        <View style={styles.participantInfo}>
                                                            <Text style={[styles.participantName, { color: '#4B5563', letterSpacing: 1 }]}>OYUNCU BEKLENİYOR...</Text>
                                                            <Text style={{ color: '#414853', fontSize: 10 }}>Kod girilince buraya eklenecek</Text>
                                                        </View>
                                                    </View>
                                                </View>
                                            );
                                        }
                                    })}
                                </View>

                                {/* START BUTTON INSIDE THE FRAME */}
                                {teams.length > 0 && (
                                    <View style={{ marginTop: 25, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', paddingTop: 20 }}>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                                            <Text style={{ color: '#FFF', fontSize: 13, fontWeight: 'bold' }}>Sezon Başlatma İlerlemesi</Text>
                                            <Text style={{ color: participants.length === teams.length ? '#00FF94' : Colors.primary, fontWeight: '900' }}>
                                                {participants.length} / {teams.length}
                                            </Text>
                                        </View>
                                        
                                        <View style={{ height: 10, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 5, overflow: 'hidden', marginBottom: 20 }}>
                                            <View style={{ height: '100%', width: `${Math.min(100, (participants.length / (teams.length || 1)) * 100)}%`, backgroundColor: participants.length === teams.length ? '#00FF94' : Colors.primary }} />
                                        </View>

                                        <TouchableOpacity 
                                            disabled={participants.length !== teams.length || loading}
                                            onPress={handleFinalizeSeason}
                                            style={{ opacity: participants.length === teams.length ? 1 : 0.5 }}
                                        >
                                            <LinearGradient
                                                colors={participants.length === teams.length ? ['#00FF94', '#00C2CF'] : ['#4B5563', '#1E293B']}
                                                style={styles.startBtnGradient}
                                            >
                                                <Text style={[styles.startBtnText, { color: participants.length === teams.length ? '#000' : '#8B949E' }]}>
                                                    {participants.length === teams.length ? 'SEZONU VE FİKSTÜRLERİ BAŞLAT 🔥' : 'TAM DOLUNCA BAŞLATILABİLİR'}
                                                </Text>
                                            </LinearGradient>
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </View>
                        </View>
                    }
                    ListFooterComponent={<View style={{ height: 100 }} />}
                />

                {loading && (
                    <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10,14,20,0.9)', justifyContent: 'center', alignItems: 'center', zIndex: 9999 }}>
                        <ActivityIndicator size="large" color={Colors.primary} />
                        <Text style={{ color: '#FFF', marginTop: 20, fontWeight: 'bold' }}>İşlem Yapılıyor... %{progress}</Text>
                    </View>
                )}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#0D1117' },
    header: { marginTop: 15, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
    headerPremiumCard: { marginTop: 10, padding: 10, borderRadius: 12, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(0, 242, 255, 0.2)' },
    headerCardIconBox: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0, 242, 255, 0.2)', justifyContent: 'center', alignItems: 'center', marginRight: 10 },
    headerCardTitle: { color: Colors.primary, fontSize: 9, fontWeight: 'bold', letterSpacing: 1 },
    headerCardCodeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
    headerCardCodeLabel: { color: '#94A3B8', fontSize: 11, marginRight: 5 },
    headerCardCodeValue: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 14 },
    backBtn: { padding: 8, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12 },
    refreshBtn: { padding: 8 },
    headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
    list: { padding: 20 },
    card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#161B22', padding: 15, borderRadius: 15, marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' },
    rankBadge: { width: 35, height: 35, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)', justifyContent: 'center', alignItems: 'center', marginRight: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    linkedBadge: { backgroundColor: 'rgba(0, 255, 148, 0.1)', borderColor: 'rgba(0, 255, 148, 0.2)' },
    rankText: { color: '#4B5563', fontWeight: 'bold' },
    linkedText: { color: '#00FF94' },
    infoContainer: { flex: 1 },
    displayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    editRow: { flexDirection: 'row', alignItems: 'center' },
    teamName: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
    linkedInfo: { color: '#00FF94', fontSize: 10, marginTop: 2 },
    input: { flex: 1, backgroundColor: '#0D1117', color: Colors.primary, fontSize: 16, fontWeight: 'bold', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: Colors.primary + '40' },
    iconBtn: { padding: 5, marginLeft: 10 },
    statsText: { color: '#4B5563', fontSize: 12, marginTop: 6 },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 50 },
    emptyText: { color: '#4B5563', fontSize: 14, marginTop: 10, marginBottom: 20 },
    initBtn: { backgroundColor: Colors.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
    initBtnText: { color: '#0D1117', fontWeight: '900', fontSize: 12 },
    participantsSection: { 
        backgroundColor: '#11161D', 
        borderRadius: 24, 
        padding: 20, 
        borderWidth: 1, 
        borderColor: 'rgba(0, 242, 255, 0.1)', 
        marginBottom: 35,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 8
    },
    premiumHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, paddingHorizontal: 5 },
    sectionTitle: { color: Colors.primary, fontSize: 13, fontWeight: '900', letterSpacing: 1 },
    sectionSubtitle: { color: '#4B5563', fontSize: 11, marginTop: 2 },
    participantCountBadge: { backgroundColor: 'rgba(0, 242, 255, 0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0, 242, 255, 0.2)' },
    participantCountText: { color: Colors.primary, fontWeight: 'bold', fontSize: 14 },
    participantsListContainer: { gap: 12 },
    participantCard: { borderRadius: 16, borderLeftWidth: 4, borderLeftColor: Colors.primary, overflow: 'hidden', backgroundColor: '#161B22', elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
    participantMainArea: { flexDirection: 'row', alignItems: 'center', padding: 15 },
    participantAvatarContainer: { position: 'relative', width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: 'rgba(255,255,255,0.05)', marginRight: 15 },
    participantAvatar: { width: '100%', height: '100%', borderRadius: 24 },
    onlineDot: { position: 'absolute', bottom: 0, right: 0, width: 12, height: 12, borderRadius: 6, backgroundColor: '#00FF94', borderWidth: 2, borderColor: '#0f172a' },
    rankBadgeSmall: { width: 24, justifyContent: 'center', alignItems: 'center', marginRight: 5 },
    rankTextSmall: { color: Colors.primary, fontWeight: 'bold', fontSize: 13 },
    participantInfo: { flex: 1 },
    participantName: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
    teamBadge: { flexDirection: 'row', alignItems: 'center', marginTop: 4, backgroundColor: 'rgba(255,255,255,0.03)', alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
    participantTeam: { color: 'rgba(255,255,255,0.6)', fontSize: 11 },
    participantActionArea: { marginLeft: 10 },
    participantRemoveBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(239, 68, 68, 0.1)', justifyContent: 'center', alignItems: 'center' },
    startBtnGradient: { width: '100%', paddingVertical: 18, borderRadius: 14, alignItems: 'center' },
    startBtnText: { fontWeight: '900', fontSize: 14, letterSpacing: 0.5 },
    seasonSettingsCard: { padding: 20, backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }
});
