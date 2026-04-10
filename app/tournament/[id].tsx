import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useState, useRef } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Linking,
    Modal as RNModal,
    SafeAreaView,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View,
    Animated
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { broadcastToAll, sendBroadcastNotification } from '../../utils/notifications';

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

// --- ScoreEntryModal Component ---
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

        if (!result.canceled && result.assets && result.assets[0].base64) {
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

    const homeName = (match.home?.team_name || match.home?.full_name || 'Ev Sahibi').toUpperCase();
    const awayName = (match.away?.team_name || match.away?.full_name || 'Deplasman').toUpperCase();

    return (
        <RNModal visible={visible} transparent animationType="fade">
            <View style={{ flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.95)', justifyContent: 'center', padding: 20 }}>
                <View style={{ backgroundColor: '#0F172A', borderRadius: 24, padding: 25, borderWidth: 1, borderColor: 'rgba(0, 255, 148, 0.2)' }}>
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
        </RNModal>
    );
};

// --- TournamentApprovalModal Component ---
const TournamentApprovalModal = ({ visible, onClose, tournamentId, onSuccess }: any) => {
    const [matches, setMatches] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedProof, setSelectedProof] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        if (visible) fetchPendingReviews();
    }, [visible, tournamentId]);

    const fetchPendingReviews = async () => {
        if (!tournamentId) return;
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('tournament_fixtures')
                .select('*, home:profiles!home_team_id(team_name, full_name, avatar_url), away:profiles!away_team_id(team_name, full_name, avatar_url)')
                .eq('tournament_id', tournamentId)
                .eq('status', 'review')
                .order('created_at', { ascending: false });

            if (error) throw error;
            setMatches(data || []);
        } catch (error: any) {
            Alert.alert("Hata", "Sonuçlar yüklenirken bir sorun oluştu.");
        } finally {
            setLoading(false);
        }
    };

    const handleApproval = async (match: any, approve: boolean) => {
        setActionLoading(true);
        try {
            if (approve) {
                const { error: fErr } = await supabase
                    .from('tournament_fixtures')
                    .update({ status: 'finished' })
                    .eq('id', match.id);

                if (fErr) throw fErr;

                // Knockout Advancement Logic
                const { data: tourney } = await supabase.from('tournaments').select('*').eq('id', tournamentId).single();

                if (match.stage === 'Final') {
                    // Update tournament status to finished
                    const { error: tsErr } = await supabase
                        .from('tournaments')
                        .update({ status: 'finished' })
                        .eq('id', tournamentId);
                    if (tsErr) console.error("[PROGRESSION] Error updating tournament status:", tsErr);
                }

                const knockoutStages = ['Son 128', 'Son 64', 'Son 32', 'Son 16', 'Çeyrek Final', 'Yarı Final'];
                if (knockoutStages.includes(match.stage)) {
                    // Force numeric comparison to avoid string comparison bugs
                    const hScore = Number(match.home_score || 0);
                    const aScore = Number(match.away_score || 0);
                    const winnerId = hScore > aScore ? match.home_team_id : (aScore > hScore ? match.away_team_id : match.home_team_id);

                    const nextStageMap: any = {
                        'Son 128': 'Son 64',
                        'Son 64': 'Son 32',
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

                        console.log(`[PROGRESSION] Moving winner ${winnerId} to ${nextStage} W${nextWeek} Slot ${slot === 0 ? 'Home' : 'Away'}`);

                        const { error: upErr } = await supabase
                            .from('tournament_fixtures')
                            .update(updateData)
                            .eq('tournament_id', tournamentId)
                            .eq('stage', nextStage)
                            .eq('week', nextWeek);

                        if (upErr) console.error("[PROGRESSION] Error moving winner:", upErr);

                        // Stage Advancement Timer - Set start time for next stage IF all matches in current stage are finished 
                        // AND all slots in the next stage are filled
                        if (tourney && nextStage) {
                            const { data: nextFixes } = await supabase
                                .from('tournament_fixtures')
                                .select('home_team_id, away_team_id')
                                .eq('tournament_id', tournamentId)
                                .eq('stage', nextStage);

                            const { data: currentFixes } = await supabase
                                .from('tournament_fixtures')
                                .select('status')
                                .eq('tournament_id', tournamentId)
                                .eq('stage', match.stage);

                            const allCurrentFinished = currentFixes?.every(f => f.status === 'finished');
                            const allNextSlotsFilled = nextFixes?.every(f => f.home_team_id && f.away_team_id);

                            if (allCurrentFinished && allNextSlotsFilled) {
                                const currentStarts = tourney.stage_start_times || {};
                                if (!currentStarts[nextStage]) {
                                    currentStarts[nextStage] = new Date().toISOString();
                                    await supabase.from('tournaments')
                                        .update({ stage_start_times: currentStarts })
                                        .eq('id', tournamentId);
                                    console.log(`[PROGRESSION] Stage ${nextStage} is full and ready. Timer started.`);
                                }
                            }
                        }
                    }
                } else if (tourney && (tourney.type === 'league' || match.stage === 'Grup Maçı' || match.stage === 'Lig Maçı')) {
                    // Update Standings Logic
                    const updateTeamStats = async (teamId: string | null, clanId: string | null, gf: number, ga: number) => {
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

                    await updateTeamStats(match.home_team_id, match.home_clan_id, match.home_score, match.away_score);
                    await updateTeamStats(match.away_team_id, match.away_clan_id, match.away_score, match.home_score);
                }
                Alert.alert("Başarılı", "Sonuç onaylandı! ✅");
            } else {
                await supabase
                    .from('tournament_fixtures')
                    .update({ status: 'scheduled', home_score: null, away_score: null, proof_url: null })
                    .eq('id', match.id);
                Alert.alert("Bilgi", "Sonuç reddedildi. ❌");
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
        <RNModal visible={visible} animationType="slide" transparent>
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', padding: 20 }}>
                <SafeAreaView style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                        <Text style={{ color: '#fff', fontSize: 20, fontWeight: 'bold' }}>Bekleyen Onaylar</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Ionicons name="close" size={28} color="#fff" />
                        </TouchableOpacity>
                    </View>

                    {loading ? (
                        <ActivityIndicator color={Colors.primary} size="large" />
                    ) : (
                        <FlatList
                            data={matches}
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => (
                                <View style={{ backgroundColor: '#1a1a1a', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#333' }}>
                                    <Text style={{ color: '#bbb', fontSize: 12, marginBottom: 5 }}>{item.stage} - Maç {item.week + 1}</Text>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <Text style={{ color: '#fff', flex: 1 }}>{item.home?.team_name || 'Ev Sahibi'}</Text>
                                        <Text style={{ color: Colors.primary, fontSize: 20, fontWeight: 'bold', marginHorizontal: 15 }}>{item.home_score} - {item.away_score}</Text>
                                        <Text style={{ color: '#fff', flex: 1, textAlign: 'right' }}>{item.away?.team_name || 'Deplasman'}</Text>
                                    </View>

                                    {item.proof_url && (
                                        <TouchableOpacity onPress={() => setSelectedProof(item.proof_url)} style={{ marginTop: 10 }}>
                                            <Image source={{ uri: item.proof_url }} style={{ width: '100%', height: 100, borderRadius: 8 }} />
                                            <View style={{ position: 'absolute', bottom: 5, right: 5, backgroundColor: 'rgba(0,0,0,0.7)', padding: 4, borderRadius: 4 }}>
                                                <Text style={{ color: '#fff', fontSize: 10 }}>Büyütmek İçin Tıkla</Text>
                                            </View>
                                        </TouchableOpacity>
                                    )}

                                    <View style={{ flexDirection: 'row', marginTop: 15, gap: 10 }}>
                                        <TouchableOpacity
                                            onPress={() => handleApproval(item, true)}
                                            disabled={actionLoading}
                                            style={{ flex: 1, backgroundColor: '#4CAF50', padding: 10, borderRadius: 8, alignItems: 'center' }}
                                        >
                                            <Text style={{ color: '#fff', fontWeight: 'bold' }}>ONAYLA</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            onPress={() => handleApproval(item, false)}
                                            disabled={actionLoading}
                                            style={{ flex: 1, backgroundColor: '#f44336', padding: 10, borderRadius: 8, alignItems: 'center' }}
                                        >
                                            <Text style={{ color: '#fff', fontWeight: 'bold' }}>REDDET</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            )}
                            ListEmptyComponent={<Text style={{ color: '#666', textAlign: 'center', marginTop: 50 }}>Onay bekleyen maç bulunmuyor.</Text>}
                        />
                    )}

                    {selectedProof && (
                        <RNModal visible={!!selectedProof} transparent onRequestClose={() => setSelectedProof(null)}>
                            <View style={{ flex: 1, backgroundColor: 'black', justifyContent: 'center' }}>
                                <Image source={{ uri: selectedProof }} style={{ width: '100%', height: '80%' }} resizeMode="contain" />
                                <TouchableOpacity
                                    onPress={() => setSelectedProof(null)}
                                    style={{ position: 'absolute', top: 50, right: 20, backgroundColor: 'rgba(0,0,0,0.5)', padding: 10, borderRadius: 25 }}
                                >
                                    <Ionicons name="close" size={30} color="white" />
                                </TouchableOpacity>
                            </View>
                        </RNModal>
                    )}
                </SafeAreaView>
            </View>
        </RNModal>
    );
};


// --- DurationEditModal Component ---
const DurationEditModal = ({ visible, onClose, currentDuration, onSave }: any) => {
    const [minutes, setMinutes] = useState(String(currentDuration || '60'));

    useEffect(() => {
        if (visible) setMinutes(String(currentDuration || '60'));
    }, [visible, currentDuration]);

    const presets = [15, 30, 45, 60, 90, 120];

    return (
        <RNModal visible={visible} transparent animationType="fade">
            <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: 20 }}>
                <View style={{ backgroundColor: '#1E293B', borderRadius: 20, padding: 25, borderWidth: 1, borderColor: 'rgba(0, 242, 255, 0.2)' }}>
                    <Text style={{ color: '#FFF', fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 }}>TUR SÜRESİNİ AYARLA</Text>
                    
                    <Text style={{ color: '#94A3B8', fontSize: 12, marginBottom: 15 }}>Hızlı Seçim (Dakika):</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 25 }}>
                        {presets.map(p => (
                            <TouchableOpacity 
                                key={p} 
                                onPress={() => setMinutes(String(p))}
                                style={{ 
                                    paddingHorizontal: 15, 
                                    paddingVertical: 10, 
                                    borderRadius: 10, 
                                    backgroundColor: minutes === String(p) ? Colors.primary : 'rgba(255,255,255,0.05)',
                                    borderWidth: 1,
                                    borderColor: minutes === String(p) ? Colors.primary : 'rgba(255,255,255,0.1)'
                                }}
                            >
                                <Text style={{ color: minutes === String(p) ? '#000' : '#FFF', fontWeight: 'bold' }}>{p}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <Text style={{ color: '#94A3B8', fontSize: 12, marginBottom: 10 }}>Özel Süre (Dakika):</Text>
                    <TextInput
                        style={{ 
                            backgroundColor: 'rgba(255,255,255,0.05)', 
                            color: '#FFF', 
                            padding: 15, 
                            borderRadius: 12, 
                            fontSize: 18, 
                            fontWeight: 'bold',
                            borderWidth: 1,
                            borderColor: 'rgba(255,255,255,0.1)',
                            marginBottom: 25
                        }}
                        placeholder="Örn: 60"
                        placeholderTextColor="#475569"
                        keyboardType="numeric"
                        value={minutes}
                        onChangeText={setMinutes}
                    />

                    <View style={{ flexDirection: 'row', gap: 12 }}>
                        <TouchableOpacity 
                            onPress={onClose}
                            style={{ flex: 1, padding: 15, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center' }}
                        >
                            <Text style={{ color: '#94A3B8', fontWeight: 'bold' }}>İPTAL</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                            onPress={() => onSave(parseInt(minutes))}
                            style={{ flex: 2, padding: 15, borderRadius: 12, backgroundColor: Colors.primary, alignItems: 'center' }}
                        >
                            <Text style={{ color: '#000', fontWeight: '900' }}>SÜREYİ GÜNCELLE</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </RNModal>
    );
};


// --- ChampionCelebration Component (ULTIMATE CHAMPIONS - 100% MOCKUP FIDELITY) ---
const ChampionCelebration = ({ champion }: { champion: any }) => {
    if (!champion) return null;

    const cardSize = 250;
    const bgColor = '#020617'; // Main app background color
    const winnerName = (champion?.team?.team_name || champion?.team?.full_name || 'ŞAMPİYON').toUpperCase();
    const [fetchedClanName, setFetchedClanName] = useState<string>('');

    useEffect(() => {
        const getClan = async () => {
            const clanId = champion?.clan?.id || champion?.team?.clan_id;
            if (clanId) {
                const { data } = await supabase.from('clans').select('name').eq('id', clanId).single();
                if (data && data.name) {
                    setFetchedClanName(data.name.toUpperCase());
                }
            }
        };
        getClan();
    }, [champion]);

    const clanName = (
        champion?.clan?.name ||
        champion?.team?.clan?.name ||
        champion?.team?.clans?.name ||
        (Array.isArray(champion?.team?.clans) ? champion.team.clans[0]?.name : '') ||
        fetchedClanName ||
        ''
    ).toUpperCase();
    const showClanName = !!clanName; // Show it if it exists, regardless of similarity for now to verify it's there

    return (
        <View style={[ultimateStyles.container, { backgroundColor: bgColor }]}>
            <View style={[ultimateStyles.cardBase, { width: cardSize, height: cardSize, backgroundColor: bgColor }]}>
                <Image
                    source={require('../../assets/images/ultimate_trophy_shining.jpg')}
                    style={{ width: cardSize, height: cardSize }}
                    resizeMode="cover"
                />

                {/* 4-WAY FEATHERING (VIGNETTE) TO BLEND EDGES SEAMLESSLY */}
                {/* TOP BLEND */}
                <LinearGradient
                    colors={[bgColor, 'transparent']}
                    style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 40 }}
                />
                {/* BOTTOM BLEND */}
                <LinearGradient
                    colors={['transparent', bgColor]}
                    style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 40 }}
                />
                {/* LEFT BLEND */}
                <LinearGradient
                    colors={[bgColor, 'transparent']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 40 }}
                />
                {/* RIGHT BLEND */}
                <LinearGradient
                    colors={['transparent', bgColor]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: 40 }}
                />
            </View>

            {/* Premium Nameplate (Isimlik) */}
            <View style={{ marginTop: -15, alignItems: 'center', zIndex: 20 }}>
                <View style={{ position: 'relative' }}>
                    <LinearGradient
                        colors={['rgba(212, 175, 55, 0.3)', 'rgba(184, 134, 11, 0.15)']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={{
                            paddingHorizontal: 20,
                            paddingVertical: 12,
                            borderRadius: 15,
                            borderWidth: 1.5,
                            borderColor: 'rgba(212, 175, 55, 0.4)',
                            backgroundColor: 'rgba(2, 6, 23, 0.6)',
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            shadowColor: '#D4AF37',
                            shadowOffset: { width: 0, height: 4 },
                            shadowOpacity: 0.6,
                            shadowRadius: 15,
                            elevation: 10,
                            minWidth: 240, // Ensure it's never too short
                        }}
                    >
                        <Ionicons name="trophy-sharp" size={20} color="#D4AF37" style={{ marginBottom: 2, textShadowColor: '#D4AF37', textShadowRadius: 10 }} />
                        <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 10, justifyContent: 'center' }}>
                            <Text
                                numberOfLines={1}
                                adjustsFontSizeToFit={true}
                                minimumFontScale={0.7}
                                style={{
                                    color: '#FFF',
                                    fontSize: 18,
                                    fontWeight: '900',
                                    letterSpacing: 2,
                                    textAlign: 'center',
                                    textShadowColor: 'rgba(212, 175, 55, 0.8)',
                                    textShadowOffset: { width: 0, height: 0 },
                                    textShadowRadius: 15,
                                    width: '100%',
                                }}
                            >
                                {winnerName}
                            </Text>
                            {showClanName && (
                                <Text
                                    numberOfLines={1}
                                    adjustsFontSizeToFit={true}
                                    minimumFontScale={0.8}
                                    style={{
                                        color: 'rgba(255, 255, 255, 0.9)',
                                        fontSize: 11,
                                        fontWeight: '800',
                                        letterSpacing: 1,
                                        marginTop: 2,
                                        textAlign: 'center',
                                        textShadowColor: 'rgba(255, 255, 255, 0.3)',
                                        textShadowRadius: 5,
                                        width: '100%',
                                    }}
                                >
                                    {clanName}
                                </Text>
                            )}
                        </View>
                        <Ionicons name="trophy-sharp" size={20} color="#D4AF37" style={{ marginBottom: 2, textShadowColor: '#D4AF37', textShadowRadius: 10 }} />
                    </LinearGradient>

                    {/* NAMEPLATE FEATHERING (SOFT EDGES) */}
                    <LinearGradient
                        colors={[bgColor, 'transparent']}
                        style={{ position: 'absolute', top: -2, left: 0, right: 0, height: 8, borderRadius: 15 }}
                    />
                    <LinearGradient
                        colors={['transparent', bgColor]}
                        style={{ position: 'absolute', bottom: -2, left: 0, right: 0, height: 8, borderRadius: 15 }}
                    />
                    <LinearGradient
                        colors={[bgColor, 'transparent']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={{ position: 'absolute', top: 0, bottom: 0, left: -2, width: 10, borderRadius: 15 }}
                    />
                    <LinearGradient
                        colors={['transparent', bgColor]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={{ position: 'absolute', top: 0, bottom: 0, right: -2, width: 10, borderRadius: 15 }}
                    />
                </View>
            </View>
        </View>
    );
};


// --- StageTimer Component ---
const StageTimer = ({ startTime, durationMinutes = 15 }: { startTime: string | null, durationMinutes?: number }) => {
    const [timeLeft, setTimeLeft] = useState<string | null>(null);
    const pulseAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 1000,
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 0,
                    duration: 1000,
                    useNativeDriver: true,
                })
            ])
        ).start();
    }, []);

    useEffect(() => {
        if (!startTime) return;

        const updateTimer = () => {
            const start = new Date(startTime).getTime();
            const end = start + durationMinutes * 60 * 1000;
            const now = new Date().getTime();
            const diff = end - now;

            if (diff <= 0) {
                setTimeLeft('SÜRE DOLDU');
                return;
            }

            const hrs = Math.floor(diff / 3600000);
            const mins = Math.floor((diff % 3600000) / 60000);
            const secs = Math.floor((diff % 60000) / 1000);

            if (hrs > 0) {
                setTimeLeft(`${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`);
            } else {
                setTimeLeft(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
            }
        };

        const timer = setInterval(updateTimer, 1000);
        updateTimer();
        return () => clearInterval(timer);
    }, [startTime, durationMinutes]);

    if (!startTime) return (
        <View style={styles.timerButtonEmpty}>
            <Ionicons name="time-outline" size={12} color="rgba(148, 163, 184, 0.5)" style={{ marginRight: 6 }} />
            <Text style={styles.timerButtonTextEmpty}>BAŞLAMADI</Text>
        </View>
    );

    if (isNaN(new Date(startTime).getTime())) return null;

    const pulseOpacity = pulseAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0.3, 1]
    });

    const pulseScale = pulseAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0.98, 1.02]
    });

    return (
        <Animated.View style={{ opacity: pulseOpacity, transform: [{ scale: pulseScale }], marginBottom: 15, marginTop: 5 }}>
            <LinearGradient
                colors={['transparent', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.timerButtonPremium, { borderWidth: 1.5, borderColor: 'rgba(239, 68, 68, 0.8)' }]}
            >
                <View style={styles.timerInner}>
                    <Ionicons name="stopwatch" size={14} color="#EF4444" style={{ marginRight: 6 }} />
                    <Text style={[styles.timerButtonTextPremium, { color: '#EF4444', textShadowColor: 'rgba(239, 68, 68, 0.5)', textShadowRadius: 8 }]}>
                        {timeLeft}
                    </Text>
                </View>
            </LinearGradient>
        </Animated.View>
    );
};

// --- BracketView Component ---
const BracketView = ({ tournamentId, initialTournament, participants }: { tournamentId: string, initialTournament: any, participants: any[] }) => {
    const [fixtures, setFixtures] = useState<any[]>([]);
    const [tournament, setTournament] = useState<any>(initialTournament || null);
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);
    const [userRole, setUserRole] = useState<string | null>(null);
    const [selectedMatch, setSelectedMatch] = useState<any>(null);
    const [scoreModalVisible, setScoreModalVisible] = useState(false);
    const [approvalModalVisible, setApprovalModalVisible] = useState(false);
    const [observerModalVisible, setObserverModalVisible] = useState(false);
    const [joiningAsObserver, setJoiningAsObserver] = useState(false);
    const [observerCodeInput, setObserverCodeInput] = useState('');
    
    const actualParticipants = participants.filter(p => !p.role || p.role !== 'observer');

    const isCreator = userId && tournament && userId === tournament.created_by;
    const currentParticipant = participants.find(p => p.profile_id === userId);
    const isObserver = currentParticipant?.role === 'observer';
    const canManage = isCreator || userRole === 'admin' || isObserver;
    const [championModalVisible, setChampionModalVisible] = useState(false);
    const [hasSeenChampionModal, setHasSeenChampionModal] = useState(false);
    const [championData, setChampionData] = useState<any>(null);
    const [durationModalVisible, setDurationModalVisible] = useState(false);
    const navigation = useNavigation();
    const router = useRouter();

    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', () => {
            fetchFixtures();
        });
        return unsubscribe;
    }, [navigation]);

    useEffect(() => {
        if (initialTournament) setTournament(initialTournament);
    }, [initialTournament]);

    const fetchFixtures = async () => {
        const { data } = await supabase
            .from('tournament_fixtures')
            .select(`
                *,
                home_clan:clans!home_clan_id(name, logo_url, captain:profiles!captain_id(phone_number)),
                away_clan:clans!away_clan_id(name, logo_url, captain:profiles!captain_id(phone_number)),
                home:profiles!home_team_id(team_name, full_name, avatar_url, phone_number, clan_id),
                away:profiles!away_team_id(team_name, full_name, avatar_url, phone_number, clan_id)
            `)
            .eq('tournament_id', tournamentId);

        const { data: tourney } = await supabase.from('tournaments').select('*').eq('id', tournamentId).single();
        if (tourney) setTournament(tourney);

        if (data && data.length > 0) {
            const stageOrder = ['Son 128', 'Son 64', 'Son 32', 'Son 16', 'Çeyrek Final', 'Yarı Final', 'Final'];
            const sortedFixtures = data.sort((a, b) => stageOrder.indexOf(a.stage) - stageOrder.indexOf(b.stage));
            setFixtures(sortedFixtures);

            // Check if final is finished to show champion modal to everyone on screen
            const finalMatch = sortedFixtures.find(f => f.stage === 'Final' && f.status === 'finished');
            if (finalMatch && !hasSeenChampionModal) {
                const isHomeWin = (finalMatch.home_score || 0) > (finalMatch.away_score || 0);
                const champ = isHomeWin ? { clan: finalMatch.home_clan, team: finalMatch.home } : { clan: finalMatch.away_clan, team: finalMatch.away };
                if (champ.team) {
                    setChampionData(champ);
                    setChampionModalVisible(true);
                    setHasSeenChampionModal(true);
                    router.setParams({ music: 'winner' });
                }
            }
            setLoading(false);
        } else {
            // No fixtures yet, check if we should generate
            const { count } = await supabase.from('tournament_participants').select('*', { count: 'exact', head: true }).eq('tournament_id', tournamentId);
            const maxP = tourney ? parseInt(tourney.max_participants?.toString() || '0') : 0;
            const currentP = count || 0;

            if (tourney && currentP >= maxP && maxP > 0) {
                await generateBracket(tourney);
            } else {
                setLoading(false);
            }
        }
    };

    const handleUpdateTournamentDuration = async (minutes: number) => {
        if (!minutes || minutes < 1) {
            Alert.alert("Hata", "Lütfen geçerli bir süre girin.");
            return;
        }

        try {
            const { error } = await supabase
                .from('tournaments')
                .update({ stage_duration: minutes })
                .eq('id', tournamentId);

            if (error) throw error;
            
            Alert.alert("Başarılı", `Tur süresi ${minutes} dakika olarak güncellendi. ✅`);
            setDurationModalVisible(false);
            fetchFixtures(); // Refresh local state
        } catch (error: any) {
            Alert.alert("Hata", "Süre güncellenemedi: " + error.message);
        }
    };

    const generateBracket = async (tourney: any) => {
        try {
            const { count: existingCount } = await supabase
                .from('tournament_fixtures')
                .select('*', { count: 'exact', head: true })
                .eq('tournament_id', tournamentId);

            if (existingCount && existingCount > 0) {
                fetchFixtures();
                return;
            }

            const { data: participantsData } = await supabase
                .from('tournament_participants')
                .select('profile_id, clan_id, role')
                .eq('tournament_id', tournamentId);

            // Filter out observers from tournament bracket generation
            const participants = participantsData?.filter(p => !p.role || p.role !== 'observer') || [];

            if (!participants || participants.length < 2) {
                setLoading(false);
                return;
            }

            const shuffled = [...participants].sort(() => Math.random() - 0.5);
            const count = shuffled.length;
            const isClanTourney = tourney.is_clan;

            const stages = {
                128: 'Son 128',
                64: 'Son 64',
                32: 'Son 32',
                16: 'Son 16',
                8: 'Çeyrek Final',
                4: 'Yarı Final',
                2: 'Final'
            };

            let currentCount = count;
            const stageOrder = ['Son 128', 'Son 64', 'Son 32', 'Son 16', 'Çeyrek Final', 'Yarı Final', 'Final'];
            const startStage = (stages as any)[count] || 'Final';
            const startIndex = stageOrder.indexOf(startStage);

            const newFixtures: any[] = [];

            for (let i = startIndex; i < stageOrder.length; i++) {
                const stage = stageOrder[i];
                const matchesInStage = currentCount / 2;

                for (let week = 0; week < matchesInStage; week++) {
                    const fixture: any = {
                        tournament_id: tournamentId,
                        stage: stage,
                        week: week,
                        status: 'scheduled'
                    };

                    if (i === startIndex) {
                        const p1 = shuffled[week * 2];
                        const p2 = shuffled[week * 2 + 1];

                        if (isClanTourney) {
                            fixture.home_clan_id = p1.clan_id;
                            fixture.away_clan_id = p2.clan_id;
                        }
                        fixture.home_team_id = p1.profile_id;
                        fixture.away_team_id = p2.profile_id;
                    }

                    newFixtures.push(fixture);
                }
                currentCount = Math.ceil(currentCount / 2);
            }

            const { error: insErr } = await supabase.from('tournament_fixtures').insert(newFixtures);
            if (insErr) throw insErr;

            const startTime = new Date().toISOString();
            await supabase.from('tournaments').update({
                status: 'ongoing',
                stage_start_times: { [startStage]: startTime },
                stage_duration: tourney.stage_duration || 45
            }).eq('id', tournamentId);

            // --- BİLDİRİM SİSTEMİ (FAST TURNUVA BAŞLADIĞINDA) ---
            try {
                await broadcastToAll(
                    'Hızlı Turnuva Başladı! ⚽',
                    `${tourney.name} turnuvası kuraları çekildi ve maçlar başladı. Hemen katılarak oynamaya başla!`,
                    { tournament_id: tournamentId, type: 'fast_tournament_start' }
                );
            } catch (notifErr) {
                console.error("Bildirim gönderilirken bir hata oluştu:", notifErr);
            }

            fetchFixtures();
        } catch (error: any) {
            Alert.alert("Braket Hatası", error.message);
            setLoading(false);
        }
    };

    useEffect(() => {
        let channel: any;
        const init = async () => {
            setLoading(true);
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    setUserId(user.id);
                    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
                    setUserRole(profile?.role || 'user');
                }
                await fetchFixtures();

                // Subscribe to real-time updates for fixtures in this tournament
                channel = supabase
                    .channel(`tournament_fixtures_${tournamentId}`)
                    .on(
                        'postgres_changes',
                        {
                            event: '*',
                            schema: 'public',
                            table: 'tournament_fixtures',
                            filter: `tournament_id=eq.${tournamentId}`
                        },
                        () => {
                            fetchFixtures();
                        }
                    )
                    .subscribe();
            } catch (err) {
                console.error("Init error:", err);
                setLoading(false);
            }
        };
        init();
        return () => {
            if (channel) supabase.removeChannel(channel);
        };
    }, [tournamentId]);

    const renderStage = (stage: string) => {
        const isFinal = stage.toLowerCase() === 'final';
        const isSemi = stage.toLowerCase() === 'yarı final';

        let headerColors: readonly [string, string, ...string[]] = ['rgba(15, 23, 42, 0.9)', 'rgba(30, 41, 59, 0.9)'];
        let borderColor = 'rgba(0, 242, 255, 0.4)';

        if (isFinal) {
            headerColors = ['#B45309', '#F59E0B', '#B45309'] as const;
            borderColor = 'rgba(234, 179, 8, 0.9)';
        } else if (isSemi) {
            headerColors = ['#1E3A8A', '#3B82F6', '#1E3A8A'] as const;
            borderColor = 'rgba(59, 130, 246, 0.7)';
        }

        return (
            <View key={stage} style={{ width: 280, marginRight: 20 }}>
                <LinearGradient
                    colors={headerColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.stageHeaderBr, { borderColor: borderColor, overflow: 'hidden' }]}
                >
                    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '45%', backgroundColor: 'rgba(255,255,255,0.15)' }} />
                    <Text style={[styles.stageHeaderTextBr, isFinal && { color: '#000', fontWeight: '900' }]}>
                        {stage.toUpperCase()}
                    </Text>
                </LinearGradient>

                <StageTimer
                    startTime={(() => {
                        if (!tournament?.stage_start_times) return null;
                        const keys = Object.keys(tournament.stage_start_times);
                        const foundKey = keys.find(k => k.toLowerCase() === stage.toLowerCase());
                        return foundKey ? tournament.stage_start_times[foundKey] : null;
                    })()}
                    durationMinutes={tournament?.stage_duration || 45}
                />

                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 150 }} showsVerticalScrollIndicator={false}>
                    {fixtures.filter(f => f.stage === stage).sort((a, b) => (a.week || 0) - (b.week || 0)).map((fix) => {
                        const hasScore = (Number(fix.home_score || 0) > 0 || Number(fix.away_score || 0) > 0) || fix.status === 'finished' || fix.status === 'review';
                        const isHomeWin = (fix.status === 'finished' || (tournament?.is_clan)) && hasScore && (Number(fix.home_score || 0) > Number(fix.away_score || 0));
                        const isAwayWin = (fix.status === 'finished' || (tournament?.is_clan)) && hasScore && (Number(fix.away_score || 0) > Number(fix.home_score || 0));
                        const hName = fix.home_clan?.name || fix.home?.team_name || fix.home?.full_name || 'Belli Değil';
                        const aName = fix.away_clan?.name || fix.away?.team_name || fix.away?.full_name || 'Belli Değil';
                        const isMyMatch = userId && (fix.home_team_id === userId || fix.away_team_id === userId);
                        const isAdmin = userRole === 'admin';
                        const canPlay = (isMyMatch || isAdmin) && fix.status === 'scheduled';

                        return (
                            <View key={fix.id}>
                                <LinearGradient
                                    colors={['#1E293B', '#0F172A']}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={[
                                        styles.bracketMatch,
                                        { borderColor: 'rgba(255,255,255,0.15)', borderWidth: 0.7 },
                                        isMyMatch && {
                                            borderColor: Colors.primary,
                                            borderWidth: 2,
                                            shadowColor: Colors.primary,
                                            shadowOpacity: 0.6,
                                            shadowRadius: 15,
                                            backgroundColor: 'rgba(0, 242, 255, 0.05)'
                                        }
                                    ]}
                                >
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        <View style={{ flex: 1 }}>
                                            <View style={styles.bracketTeamRow}>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                                    {fix.home_clan?.logo_url || fix.home?.avatar_url ? (
                                                        <Image source={{ uri: fix.home_clan?.logo_url || fix.home?.avatar_url }} style={{ width: 30, height: 30, borderRadius: 15, marginRight: 6, borderWidth: 1.5, borderColor: isHomeWin ? Colors.gold : 'rgba(255,255,255,0.1)' }} />
                                                    ) : <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.08)', marginRight: 6, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person-outline" size={14} color="#64748B" /></View>}
                                                    <Text style={[styles.bracketTeamName, (isAwayWin && hasScore) && { opacity: 0.2 }, (isHomeWin && hasScore) && { color: '#FFF', fontWeight: '800' }]} numberOfLines={1}>
                                                        {hName}
                                                    </Text>
                                                </View>
                                                <Text style={[styles.bracketScore, (isHomeWin && hasScore) && { color: Colors.gold, textShadowColor: 'rgba(234, 179, 8, 0.4)', textShadowRadius: 8, fontWeight: '900' }]}>{hasScore ? (fix.home_score ?? 0) : '-'}</Text>
                                            </View>

                                            <LinearGradient colors={['transparent', 'rgba(255,255,255,0.05)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 1.5, marginVertical: 8 }} />

                                            <View style={styles.bracketTeamRow}>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                                                    {fix.away_clan?.logo_url || fix.away?.avatar_url ? (
                                                        <Image source={{ uri: fix.away_clan?.logo_url || fix.away?.avatar_url }} style={{ width: 30, height: 30, borderRadius: 15, marginRight: 6, borderWidth: 1.5, borderColor: isAwayWin ? Colors.gold : 'rgba(255,255,255,0.1)' }} />
                                                    ) : <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.08)', marginRight: 6, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person-outline" size={14} color="#64748B" /></View>}
                                                    <Text style={[styles.bracketTeamName, (isHomeWin && hasScore) && { opacity: 0.2 }, (isAwayWin && hasScore) && { color: '#FFF', fontWeight: '800' }]} numberOfLines={1}>
                                                        {aName}
                                                    </Text>
                                                </View>
                                                <Text style={[styles.bracketScore, (isAwayWin && hasScore) && { color: Colors.gold, textShadowColor: 'rgba(234, 179, 8, 0.4)', textShadowRadius: 8, fontWeight: '900' }]}>{hasScore ? (fix.away_score ?? 0) : '-'}</Text>
                                            </View>
                                        </View>

                                        {(canPlay || (isMyMatch && fix.status === 'scheduled')) && (
                                            <View style={{ marginLeft: 10, gap: 5 }}>
                                                <TouchableOpacity
                                                    onPress={() => {
                                                        setSelectedMatch(fix);
                                                        setScoreModalVisible(true);
                                                    }}
                                                    style={{ overflow: 'hidden', borderRadius: 6 }}
                                                >
                                                    <LinearGradient colors={[Colors.success, '#10B981']} style={{ paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center', minWidth: 50 }}>
                                                        <Text style={{ color: '#000', fontSize: 9, fontWeight: '900' }}>SKOR</Text>
                                                    </LinearGradient>
                                                </TouchableOpacity>

                                                {(() => {
                                                    const hPhone = fix.home?.phone_number || fix.home_clan?.captain?.phone_number;
                                                    const aPhone = fix.away?.phone_number || fix.away_clan?.captain?.phone_number;

                                                    if (!hPhone && !aPhone) return null;

                                                    const openWhatsApp = (phone: string, name: string) => handleOpenWhatsApp(phone, name, 'Fast Turnuva');

                                                    const handlePress = () => {
                                                        if (fix.home_team_id === userId) {
                                                            if (aPhone) openWhatsApp(aPhone, fix.away?.team_name || fix.away?.full_name || 'Rakip');
                                                            else Alert.alert("Hata", "Rakibin telefon numarası kayıtlı değil.");
                                                            return;
                                                        }
                                                        if (fix.away_team_id === userId) {
                                                            if (hPhone) openWhatsApp(hPhone, fix.home?.team_name || fix.home?.full_name || 'Rakip');
                                                            else Alert.alert("Hata", "Rakibin telefon numarası kayıtlı değil.");
                                                            return;
                                                        }
                                                        if (hPhone && aPhone) {
                                                            Alert.alert(
                                                                "Kime Yazılsın?",
                                                                "Hangi tarafla iletişime geçmek istiyorsunuz?",
                                                                [
                                                                    { text: "EV SAHİBİ", onPress: () => openWhatsApp(hPhone, fix.home?.team_name || fix.home?.full_name || 'Ev Sahibi') },
                                                                    { text: "DEPLASMAN", onPress: () => openWhatsApp(aPhone, fix.away?.team_name || fix.away?.full_name || 'Deplasman') },
                                                                    { text: "İPTAL", style: "cancel" }
                                                                ]
                                                            );
                                                        } else {
                                                            const p = hPhone || aPhone;
                                                            const n = hPhone ? (fix.home?.team_name || fix.home?.full_name || 'Ev Sahibi') : (fix.away?.team_name || fix.away?.full_name || 'Deplasman');
                                                            if (p) openWhatsApp(p, n);
                                                        }
                                                    };

                                                    return (
                                                        <TouchableOpacity onPress={handlePress} style={{ overflow: 'hidden', borderRadius: 6 }}>
                                                            <LinearGradient colors={['#25D366', '#059669']} style={{ paddingHorizontal: 10, paddingVertical: 5, alignItems: 'center', flexDirection: 'row', gap: 4, minWidth: 55, justifyContent: 'center' }}>
                                                                <Ionicons name="logo-whatsapp" size={10} color="#FFF" />
                                                                <Text style={{ color: '#FFF', fontSize: 9, fontWeight: '900' }}>YAZ</Text>
                                                            </LinearGradient>
                                                        </TouchableOpacity>
                                                    );
                                                })()}
                                            </View>
                                        )}
                                    </View>
                                    {fix.status === 'finished' && (
                                        <View style={{ position: 'absolute', top: -8, right: -8, backgroundColor: Colors.gold, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, transform: [{ rotate: '12deg' }], borderWidth: 1, borderColor: '#FFF', elevation: 5, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 5 }}>
                                            <Text style={{ color: '#000', fontSize: 9, fontWeight: '900' }}>BİTTİ</Text>
                                        </View>
                                    )}
                                </LinearGradient>

                                {isFinal && fix.status === 'finished' && (
                                    <View style={{ width: 280, alignItems: 'center', marginTop: 10 }}>
                                        <ChampionCelebration
                                            champion={isHomeWin ?
                                                { clan: fix.home_clan, team: fix.home } :
                                                { clan: fix.away_clan, team: fix.away }
                                            }
                                        />
                                    </View>
                                )}
                            </View>
                        );
                    })}
                </ScrollView>
            </View>
        );
    };

    if (loading) return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 50 }}>
            <ActivityIndicator color={Colors.primary} size="large" />
            <Text style={{ color: '#94A3B8', marginTop: 15, fontWeight: '700' }}>Yükleniyor...</Text>
        </View>
    );

    const stages = ['Son 128', 'Son 64', 'Son 32', 'Son 16', 'Çeyrek Final', 'Yarı Final', 'Final']
        .filter(s => fixtures.some(f => f.stage === s));

    return (
        <>
            <ScrollView 
                horizontal={false} 
                style={{ flex: 1 }} 
                contentContainerStyle={{ paddingBottom: 50 }}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.bracketHeader}>
                    <Text style={styles.bracketTitle}>EŞLEŞMELER</Text>
                    {canManage && (
                        <TouchableOpacity
                            onPress={() => setApprovalModalVisible(true)}
                            style={styles.adminReviewButton}
                        >
                            <Ionicons name="checkmark-done-circle" size={14} color="#000" />
                            <Text style={styles.adminReviewButtonText}>SONUÇLARI ONAYLA</Text>
                            {(() => {
                                const pendingCount = fixtures.filter(f => f.status === 'review').length;
                                if (pendingCount > 0) {
                                    return (
                                        <View style={styles.badge}>
                                            <Text style={styles.badgeText}>{pendingCount}</Text>
                                        </View>
                                    );
                                }
                                return null;
                            })()}
                        </TouchableOpacity>
                    )}
                </View>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bracketScrollView}>
                    <View style={styles.bracketContainer}>
                        {stages.map((stage) => renderStage(stage))}
                    </View>
                </ScrollView>

                <ParticipantsLists
                    participants={participants}
                    actualParticipants={actualParticipants}
                    tournament={tournament}
                    userId={userId}
                    canManage={canManage}
                    fixtures={fixtures}
                    onJoinObserver={async () => {
                        if (!userId || !tournament) return;
                        if (!observerCodeInput || observerCodeInput.length !== 4) {
                            Alert.alert("Hata", "Lütfen 4 haneli geçerli bir kod girin.");
                            return;
                        }

                        if (observerCodeInput !== tournament.observer_code) {
                            Alert.alert("Hata", "Geçersiz gözcü kodu.");
                            return;
                        }

                        setJoiningAsObserver(true);
                        try {
                            const { error } = await supabase
                                .from('tournament_participants')
                                .insert({
                                    tournament_id: tournamentId,
                                    profile_id: userId,
                                    role: 'observer'
                                });

                            if (error) throw error;
                            Alert.alert("Başarılı", "Gözcü hakem olarak başarıyla eklendiniz.");
                            setObserverCodeInput('');
                            fetchFixtures();
                        } catch (error: any) {
                            Alert.alert("Hata", error.message);
                        } finally {
                            setJoiningAsObserver(false);
                        }
                    }}
                    onOpenObserverModal={() => setObserverModalVisible(true)}
                    onOpenApprovalModal={() => setApprovalModalVisible(true)}
                    observerCodeInput={observerCodeInput}
                    setObserverCodeInput={setObserverCodeInput}
                    joiningAsObserver={joiningAsObserver}
                    onJoin={async () => {
                        if (!userId || !tournament) return;
                        if (participants.some(p => p.profile_id === userId)) {
                            Alert.alert("Bilgi", "Zaten katılmışsınız.");
                            return;
                        }
                        setLoading(true);
                        try {
                            const { error } = await supabase
                                .from('tournament_participants')
                                .insert({ tournament_id: tournamentId, profile_id: userId });
                            if (error) throw error;
                            Alert.alert("Başarılı", "Turnuvaya katıldınız! ⚽");
                            fetchFixtures();
                        } catch (e: any) {
                            Alert.alert("Hata", e.message);
                        } finally {
                            setLoading(false);
                        }
                    }}
                    onUpdateDuration={() => setDurationModalVisible(true)}
                />
            </ScrollView>
            <DurationEditModal 
                visible={durationModalVisible}
                onClose={() => setDurationModalVisible(false)}
                currentDuration={tournament?.stage_duration}
                onSave={handleUpdateTournamentDuration}
            />
            <ScoreEntryModal
                visible={scoreModalVisible}
                onClose={() => setScoreModalVisible(false)}
                match={selectedMatch}
                onSuccess={fetchFixtures}
            />
            <TournamentApprovalModal
                visible={approvalModalVisible}
                onClose={() => setApprovalModalVisible(false)}
                tournamentId={tournamentId}
                onSuccess={fetchFixtures}
            />

            {/* FULL SCREEN CHAMPION CELEBRATION MODAL */}
            <RNModal
                visible={championModalVisible}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setChampionModalVisible(false)}
            >
                <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{
                        color: Colors.gold,
                        fontSize: 32,
                        fontWeight: '900',
                        fontStyle: 'italic',
                        marginBottom: 60, // pushed higher above trophy
                        letterSpacing: 3,
                        textAlign: 'center',
                        zIndex: 999,
                        elevation: 999,
                        textShadowColor: '#D4AF37',
                        textShadowOffset: { width: 0, height: 0 },
                        textShadowRadius: 20
                    }}>
                        TURNUVA ŞAMPİYONU!
                    </Text>

                    {championData && (
                        <View style={{ transform: [{ scale: 1.2 }], zIndex: 1, elevation: 1 }}>
                            <ChampionCelebration champion={championData} />
                        </View>
                    )}

                    <TouchableOpacity
                        onPress={() => setChampionModalVisible(false)}
                        style={{ marginTop: 60, paddingHorizontal: 40, paddingVertical: 15, backgroundColor: Colors.primary, borderRadius: 30 }}
                    >
                        <Text style={{ color: '#000', fontSize: 16, fontWeight: 'bold' }}>KAPAT</Text>
                    </TouchableOpacity>
                </View>
            </RNModal>
        </>
    );
};

/* ─── REUSABLE PARTICIPANTS LIST COMPONENT ─── */
const ParticipantsLists = ({
    participants,
    actualParticipants,
    tournament,
    userId,
    canManage,
    fixtures,
    onJoinObserver,
    onOpenObserverModal,
    onOpenApprovalModal,
    observerCodeInput,
    setObserverCodeInput,
    joiningAsObserver,
    onJoin, // Pass the join function from parent if available
    onUpdateDuration
}: any) => {
    const isFederation = tournament?.name?.toLowerCase().includes('federasyon');
    const isPrivate = !!tournament?.pin_code;
    const isJoined = participants.some((p: any) => p.profile_id === userId);

    return (
        <View style={{ paddingBottom: 100 }}>
            {/* Unified Tournament Card (Frame) */}
            <View style={styles.oldListFrame}>
                {/* Tournament Info Header inside Frame */}
                <View style={styles.oldInfoCard}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.oldInfoTitle}>{tournament?.name?.toUpperCase() || (isPrivate ? 'ÖZEL FAST' : 'FEDERASYON FAST')}</Text>
                    </View>
                    <View style={{ flex: 1, alignItems: 'center' }}>
                        <Text style={styles.oldInfoCount}>{actualParticipants.length}/{tournament?.max_participants || 16}</Text>
                    </View>
                    <View style={styles.oldStatusBadge}>
                        <Text style={styles.oldStatusText}>KAYITLAR AÇIK</Text>
                    </View>
                </View>

                {/* List Content inside Frame */}
                <View style={{ paddingHorizontal: 15, paddingBottom: 15 }}>
                    <View style={styles.oldListHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <Ionicons name="people" size={20} color={Colors.primary} />
                            <Text style={styles.oldListHeaderText}>KATILIMCI LİSTESİ</Text>
                        </View>
                        <TouchableOpacity 
                            onPress={() => {
                                if (canManage) {
                                    onUpdateDuration?.();
                                } else {
                                    Alert.alert("Bilgi", "Süre sadece yönetici tarafından güncellenebilir.");
                                }
                            }}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                            activeOpacity={0.6}
                        >
                            <Text style={styles.oldTimeText}>{tournament?.stage_duration || 45}dk</Text>
                            <Ionicons name="time" size={20} color={Colors.primary} />
                        </TouchableOpacity>
                    </View>

                    {/* Unified Slots Container (Boydan Çerçeve) */}
                    <View style={styles.oldSlotsListContainer}>
                        {Array.from({ length: tournament?.max_participants || 16 }).map((_, idx) => {
                            const participant = actualParticipants[idx];
                            const isLast = idx === (tournament?.max_participants || 16) - 1;
                            
                            return (
                                <View 
                                    key={idx} 
                                    style={[
                                        styles.oldSlotCard, 
                                        participant && styles.oldSlotCardFilled,
                                        !isLast && { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' }
                                    ]}
                                >
                                    <Text style={[styles.oldSlotRank, participant && { color: Colors.primary }]}>
                                        {String(idx + 1).padStart(2, '0')}
                                    </Text>
                                    <View style={styles.oldSlotAvatar}>
                                        {participant?.profile?.avatar_url ? (
                                            <Image source={{ uri: participant.profile.avatar_url }} style={styles.oldSlotAvatarImg} />
                                        ) : (
                                            <Ionicons name="person" size={16} color="rgba(255,255,255,0.2)" />
                                        )}
                                    </View>
                                    <Text style={[styles.oldSlotName, !participant && styles.oldSlotNameEmpty]} numberOfLines={1}>
                                        {participant ? (participant.profile?.team_name || participant.profile?.full_name || 'İsimsiz') : 'BOŞ SLOT'}
                                    </Text>
                                    {participant && (
                                        <Ionicons name="checkmark-circle" size={16} color={Colors.success} />
                                    )}
                                </View>
                            );
                        })}
                    </View>
                </View>
            </View>

            {/* Old Footer Action Buttons */}
            <View style={styles.oldFooterActions}>
                <TouchableOpacity 
                    style={[styles.oldFooterBtn, isJoined && { backgroundColor: 'rgba(16, 185, 129, 0.2)', borderColor: '#10B981' }]}
                    onPress={onJoin}
                    disabled={isJoined || (actualParticipants.length >= (tournament?.max_participants || 16))}
                >
                    <Text style={[styles.oldFooterBtnText, isJoined && { color: '#10B981' }]}>
                        {isJoined ? 'KATILDIN ✅' : 'KATIL ⚽'}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    style={styles.oldFooterBtn}
                    disabled={true} // For now, status only
                >
                    <Text style={styles.oldFooterBtnText}>
                        {actualParticipants.length}/{tournament?.max_participants || 16} DEVAM ▶
                    </Text>
                </TouchableOpacity>
            </View>

            {/* Admin/Observer Actions (Keeping functional) */}
            {canManage && (
                <View style={{ marginTop: 30, paddingHorizontal: 5 }}>
                    <TouchableOpacity
                        onPress={onOpenObserverModal}
                        style={styles.oldAdminBtn}
                    >
                        <Ionicons name="key" size={18} color={Colors.gold} />
                        <Text style={styles.oldAdminBtnText}>GÖZCÜ KODUNU GÖSTER</Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
};


const GROUPS = ['Grup A', 'Grup B', 'Grup C', 'Grup D', 'Grup E', 'Grup F', 'Grup G', 'Grup H'];

/* ─── PUAN DURUMU ─── */
const GroupStandings = ({ tournamentId, groupName }: { tournamentId: string; groupName: string }) => {
    const [rows, setRows] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        supabase
            .from('tournament_groups')
            .select('*, clan:clans(name, logo_url), team:profiles(team_name, full_name, avatar_url)')
            .eq('tournament_id', tournamentId)
            .eq('group_name', groupName)
            .order('points', { ascending: false })
            .order('gf', { ascending: false })
            .then(({ data }) => {
                setRows(data || []);
                setLoading(false);
            });
    }, [tournamentId, groupName]);

    if (loading) return <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: 16 }} />;
    if (rows.length === 0) return (
        <View style={{ padding: 20, alignItems: 'center' }}>
            <Text style={{ color: '#4B5563', fontSize: 12, textAlign: 'center' }}>
                Henüz puan verisi yok.
            </Text>
        </View>
    );

    return (
        <View style={styles.standingsContainer}>
            {/* Table Header */}
            <View style={styles.standingsHeaderRow}>
                <View style={[styles.headerRankSpace, { width: 24, marginRight: 8 }]} />
                <View style={styles.headerInfoSpace}>
                    <Text style={styles.headerLabel}>TAKIM</Text>
                </View>
                <View style={styles.headerStatsGrid}>
                    <View style={styles.headerStatItem}><Text style={styles.headerLabel}>O</Text></View>
                    <View style={styles.headerStatItem}><Text style={styles.headerLabel}>G</Text></View>
                    <View style={styles.headerStatItem}><Text style={styles.headerLabel}>B</Text></View>
                    <View style={styles.headerStatItem}><Text style={styles.headerLabel}>M</Text></View>
                    <View style={styles.headerStatItem}><Text style={styles.headerLabel}>A</Text></View>
                    <View style={styles.headerStatItem}><Text style={styles.headerLabel}>Y</Text></View>
                    <View style={styles.headerStatItem}><Text style={styles.headerLabel}>AV</Text></View>
                    <View style={[styles.headerStatItem, { minWidth: 28 }]}><Text style={[styles.headerLabel, { color: Colors.gold }]}>P</Text></View>
                </View>
            </View>

            {rows.map((row, idx) => {
                const name = row.clan?.name || row.team?.team_name || row.team?.full_name || '-';
                const logo = row.clan?.logo_url || row.team?.avatar_url;
                const isTop4 = idx < 4;
                const isTop2 = idx < 2;

                return (
                    <View key={row.id || idx} style={styles.standingsRowWrapper}>
                        {/* Rank */}
                        <View style={[
                            styles.rankBadge,
                            isTop4 ? styles.rankBadgeMid : styles.rankBadgeBottom
                        ]}>
                            <Text style={styles.rankText}>{idx + 1}</Text>
                        </View>

                        <View
                            style={styles.premiumStandingsCard}
                        >
                            <View style={styles.cardInfoSection}>
                                <View style={styles.teamLogoWrapper}>
                                    {logo ? (
                                        <Image source={{ uri: logo }} style={styles.premiumTeamLogo} />
                                    ) : (
                                        <View style={styles.placeholderLogo}>
                                            <Ionicons name="shield-outline" size={14} color="#475569" />
                                        </View>
                                    )}
                                </View>
                                <Text style={styles.premiumTeamName} numberOfLines={1}>{name.toUpperCase()}</Text>
                            </View>

                            <View style={styles.statsGrid}>
                                <View style={styles.statItem}><Text style={styles.statValue}>{row.played ?? 0}</Text></View>
                                <View style={styles.statItem}><Text style={styles.statValue}>{row.won ?? 0}</Text></View>
                                <View style={styles.statItem}><Text style={styles.statValue}>{row.drawn ?? 0}</Text></View>
                                <View style={styles.statItem}><Text style={styles.statValue}>{row.lost ?? 0}</Text></View>
                                <View style={styles.statItem}><Text style={styles.statValue}>{row.gf ?? 0}</Text></View>
                                <View style={styles.statItem}><Text style={styles.statValue}>{row.ga ?? 0}</Text></View>
                                <View style={styles.statItem}><Text style={styles.statValue}>{(row.gf ?? 0) - (row.ga ?? 0)}</Text></View>
                                <View style={[styles.statItem, styles.pointsHighlight]}>
                                    <Text style={styles.pointsValue}>{row.points ?? 0}</Text>
                                </View>
                            </View>

                            {/* Zone Indicator */}
                            <View style={[
                                styles.zoneIndicator,
                                isTop4 ? { backgroundColor: 'rgba(59, 130, 246, 0.3)' } : { backgroundColor: 'rgba(51, 65, 85, 0.2)' }
                            ]} />
                        </View>
                    </View>
                );
            })}
        </View>
    );
};

/* ─── FİKSTÜR ─── */
const GroupFixtures = ({ tournamentId, groupName }: { tournamentId: string; groupName: string }) => {
    const router = useRouter();
    const [fixtures, setFixtures] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentUserInfo, setCurrentUserInfo] = useState<{ id: string, clan_id: string | null, role: string } | null>(null);
    const navigation = useNavigation();

    const fetchFixturesList = async () => {
        const { data } = await supabase
            .from('tournament_fixtures')
            .select(`
                    *,
                    home_clan:clans!home_clan_id(name, logo_url, captain:profiles!captain_id(phone_number)),
                    away_clan:clans!away_clan_id(name, logo_url, captain:profiles!captain_id(phone_number)),
                    home:profiles!home_team_id(team_name, full_name, avatar_url, phone_number, clan_id),
                    away:profiles!away_team_id(team_name, full_name, avatar_url, phone_number, clan_id)
                `)
            .eq('tournament_id', tournamentId)
            .eq('group_name', groupName)
            .order('week', { ascending: true });

        setFixtures(data || []);
        setLoading(false);
    };

    useEffect(() => {
        const unsubscribe = navigation.addListener('focus', () => {
            fetchFixturesList();
        });
        return unsubscribe;
    }, [navigation]);

    const submitMatchResult = async () => {
        // Function no longer used in this view
    };

    useEffect(() => {
        let channel: any;
        const init = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data: profile } = await supabase.from('profiles').select('id, clan_id, role').eq('id', user.id).single();
                if (profile) setCurrentUserInfo({ id: profile.id, clan_id: profile.clan_id, role: profile.role });
            }

            await fetchFixturesList();

            channel = supabase
                .channel(`group_fixtures_${tournamentId}_${groupName}`)
                .on(
                    'postgres_changes',
                    {
                        event: '*',
                        schema: 'public',
                        table: 'tournament_fixtures',
                        filter: `tournament_id=eq.${tournamentId}`
                    },
                    () => {
                        fetchFixturesList();
                    }
                )
                .subscribe();
        };
        init();
        return () => {
            if (channel) supabase.removeChannel(channel);
        };
    }, [tournamentId, groupName]);

    if (loading) return <ActivityIndicator size="small" color={Colors.primary} style={{ marginVertical: 16 }} />;
    if (fixtures.length === 0) return (
        <View style={{ padding: 20, alignItems: 'center' }}>
            <Text style={{ color: '#4B5563', fontSize: 12 }}>Henüz fikstür yok.</Text>
        </View>
    );

    // group by week
    const byWeek: Record<number, any[]> = {};
    fixtures.forEach(f => {
        const w = f.week ?? 0;
        if (!byWeek[w]) byWeek[w] = [];
        byWeek[w].push(f);
    });

    return (
        <View>
            {Object.entries(byWeek).sort(([a], [b]) => Number(a) - Number(b)).map(([week, matches]) => (
                <View key={week} style={{ marginBottom: 16 }}>
                    <View style={styles.weekHeader}>
                        <Ionicons name="calendar-outline" size={13} color={Colors.primary} />
                        <Text style={styles.weekLabel}>{week}. HAFTA</Text>
                    </View>
                    {matches.map((m, i) => {
                        const homeName = m.home_clan?.name || m.home?.team_name || m.home?.full_name || 'TBD';
                        const awayName = m.away_clan?.name || m.away?.team_name || m.away?.full_name || 'TBD';
                        const homeLogo = m.home_clan?.logo_url || m.home?.avatar_url;
                        const awayLogo = m.away_clan?.logo_url || m.away?.avatar_url;
                        const finished = m.status === 'finished';

                        // Check if current user is involved in this match
                        let isMyMatch = false;
                        let opponentPhone: string | null = null;

                        if (currentUserInfo && !finished) {
                            const isHome = (currentUserInfo.clan_id && currentUserInfo.clan_id === m.home_clan_id) || currentUserInfo.id === m.home_team_id;
                            const isAway = (currentUserInfo.clan_id && currentUserInfo.clan_id === m.away_clan_id) || currentUserInfo.id === m.away_team_id;

                            if (isHome) {
                                isMyMatch = true;
                                opponentPhone = m.away_clan?.captain?.phone_number || m.away?.phone_number;
                            } else if (isAway) {
                                isMyMatch = true;
                                opponentPhone = m.home_clan?.captain?.phone_number || m.home?.phone_number;
                            }
                        }

                        return (
                            <View
                                key={m.id || i}
                                style={[
                                    styles.matchRow,
                                    isMyMatch && {
                                        borderColor: Colors.primary,
                                        borderWidth: 1.5,
                                        backgroundColor: 'rgba(0, 242, 255, 0.05)',
                                        shadowColor: Colors.primary,
                                        shadowOpacity: 0.2,
                                        shadowRadius: 5
                                    }
                                ]}
                            >
                                {/* home */}
                                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.matchTeam, { textAlign: 'right' }]} numberOfLines={1}>{homeName}</Text>
                                    </View>
                                    {homeLogo
                                        ? <Image source={{ uri: homeLogo }} style={styles.matchLogo} />
                                        : <Ionicons name="shield-outline" size={18} color="#475569" />
                                    }
                                </View>
                                {/* score or action */}
                                <View style={styles.scoreBox}>
                                    {finished ? (
                                        <Text style={styles.scoreText}>{m.home_score ?? 0} - {m.away_score ?? 0}</Text>
                                    ) : (
                                        <View style={{ alignItems: 'center', gap: 4 }}>
                                            {(m.home_score || m.away_score || finished) ? (
                                                <Text style={[styles.scoreText, { color: Colors.gold, marginBottom: 2 }]}>{m.home_score ?? 0} - {m.away_score ?? 0}</Text>
                                            ) : (
                                                <Text style={styles.vsText}>vs</Text>
                                            )}
                                            <TouchableOpacity
                                                style={styles.playBtn}
                                                onPress={() => router.push(`/tournament/fixture/${m.id}`)}
                                            >
                                                <Text style={styles.playBtnText}>OYNA</Text>
                                            </TouchableOpacity>

                                            {(() => {
                                                const hP = m.home?.phone_number || m.home_clan?.captain?.phone_number;
                                                const aP = m.away?.phone_number || m.away_clan?.captain?.phone_number;

                                                if (!hP && !aP) return null;

                                                const handleGPress = () => {
                                                    const curId = currentUserInfo?.id;
                                                    const isH = (currentUserInfo?.clan_id && currentUserInfo.clan_id === m.home_clan_id) || curId === m.home_team_id;
                                                    const isA = (currentUserInfo?.clan_id && currentUserInfo.clan_id === m.away_clan_id) || curId === m.away_team_id;

                                                    if (isH) {
                                                        if (aP) handleOpenWhatsApp(aP, awayName, 'Fast Turnuva');
                                                        else Alert.alert("Hata", "Rakibin telefon numarası kayıtlı değil.");
                                                    } else if (isA) {
                                                        if (hP) handleOpenWhatsApp(hP, homeName, 'Fast Turnuva');
                                                        else Alert.alert("Hata", "Rakibin telefon numarası kayıtlı değil.");
                                                    } else if (currentUserInfo?.role === 'admin') {
                                                        if (hP && aP) {
                                                            Alert.alert("Kime Yazılsın?", "Seçim yapınız:", [
                                                                { text: "EV SAHİBİ", onPress: () => handleOpenWhatsApp(hP, homeName, 'Fast Turnuva') },
                                                                { text: "DEPLASMAN", onPress: () => handleOpenWhatsApp(aP, awayName, 'Fast Turnuva') },
                                                                { text: "İPTAL", style: "cancel" }
                                                            ]);
                                                        } else {
                                                            const p = hP || aP;
                                                            const n = hP ? homeName : awayName;
                                                            if (p) handleOpenWhatsApp(p, n, 'Fast Turnuva');
                                                        }
                                                    }
                                                };

                                                return (
                                                    <TouchableOpacity onPress={handleGPress} style={{ marginTop: 4 }}>
                                                        <LinearGradient colors={['#25D366', '#059669']} style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                                                            <Ionicons name="logo-whatsapp" size={10} color="#FFF" />
                                                            <Text style={{ color: '#FFF', fontSize: 8, fontWeight: '900' }}>YAZ</Text>
                                                        </LinearGradient>
                                                    </TouchableOpacity>
                                                );
                                            })()}
                                        </View>
                                    )}
                                </View>
                                {/* away */}
                                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                    {awayLogo
                                        ? <Image source={{ uri: awayLogo }} style={styles.matchLogo} />
                                        : <Ionicons name="shield-outline" size={18} color="#475569" />
                                    }
                                    <Text style={styles.matchTeam} numberOfLines={1}>{awayName}</Text>
                                </View>
                            </View>
                        );
                    })}
                </View>
            ))}

        </View>
    );
};

/* ─── ANA EKRAN ─── */
export default function TournamentDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const router = useRouter();
    const [tournament, setTournament] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [selectedGroup, setSelectedGroup] = useState('Grup A');
    const [viewMode, setViewMode] = useState<'standings' | 'fixtures'>('standings');
    const [userId, setUserId] = useState<string | null>(null);
    const [userRole, setUserRole] = useState<string | null>(null);
    const [participants, setParticipants] = useState<any[]>([]);
    const actualParticipants = participants.filter(p => !p.role || p.role !== 'observer');
    const [observerModalVisible, setObserverModalVisible] = useState(false);
    const [observerCodeInput, setObserverCodeInput] = useState('');
    const [joiningAsObserver, setJoiningAsObserver] = useState(false);
    const [durationModalVisible, setDurationModalVisible] = useState(false);
    const [passwordModalVisible, setPasswordModalVisible] = useState(false);
    const [passwordInput, setPasswordInput] = useState('');

    const isCreator = userId && tournament && userId === tournament.created_by;
    const currentParticipant = participants.find(p => p.profile_id === userId);
    const isObserver = currentParticipant?.role === 'observer';
    const canManage = isCreator || userRole === 'admin' || isObserver;

    const handleUpdateTournamentDuration = async (minutes: number) => {
        if (!minutes || minutes < 1) {
            Alert.alert("Hata", "Lütfen geçerli bir süre girin.");
            return;
        }

        try {
            const { error } = await supabase
                .from('tournaments')
                .update({ stage_duration: minutes })
                .eq('id', id);

            if (error) throw error;
            
            Alert.alert("Başarılı", `Tur süresi ${minutes} dakika olarak güncellendi. ✅`);
            setDurationModalVisible(false);
            // Re-fetch tournament to update local state
            const { data } = await supabase.from('tournaments').select('*').eq('id', id).single();
            if (data) setTournament(data);
        } catch (error: any) {
            Alert.alert("Hata", "Süre güncellenemedi: " + error.message);
        }
    };

    useEffect(() => {
        const fetchTourney = async () => {
            const { data } = await supabase.from('tournaments').select('*').eq('id', id).single();
            if (data) setTournament(data);
            
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setUserId(user.id);
                const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
                setUserRole(profile?.role || 'user');
            }

            const { data: pData } = await supabase
                .from('tournament_participants')
                .select('*, profile:profiles(team_name, full_name, avatar_url, phone_number)')
                .eq('tournament_id', id);
            if (pData) setParticipants(pData);

            setLoading(false);
        };

        fetchTourney();

        // Use a more unique channel name to avoid collisions
        const channelName = `tournament_updates_${id}_${Date.now()}`;
        const channel = supabase
            .channel(channelName)
            .on('postgres_changes', {
                event: 'UPDATE',
                schema: 'public',
                table: 'tournaments',
                filter: `id=eq.${id}`
            }, (payload) => {
                setTournament(payload.new);
            })
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'tournament_participants',
                filter: `tournament_id=eq.${id}`
            }, () => {
                fetchTourney();
            })
            .subscribe((status) => {
                if (status === 'CHANNEL_ERROR') {
                    console.error(`[Realtime] Channel error occurred for ${channelName}. Check if Realtime is enabled for tournaments and tournament_participants tables in Supabase.`);
                }
            });

        return () => {
            supabase.removeChannel(channel);
        };
    }, [id]);

    const handleJoinAsObserver = async () => {
        if (!userId || !tournament) return;
        if (!observerCodeInput || observerCodeInput.length !== 4) {
            Alert.alert("Hata", "Lütfen 4 haneli geçerli bir kod girin.");
            return;
        }

        if (observerCodeInput !== tournament.observer_code) {
            Alert.alert("Hata", "Geçersiz gözcü kodu.");
            return;
        }

        const observers = participants.filter(p => p.role === 'observer');
        if (observers.length >= 10) {
            Alert.alert("Kontenjan Dolu", "Bu turnuva için maksimum gözcü sayısına (10) ulaşılmış.");
            return;
        }

        if (participants.some(p => p.profile_id === userId)) {
            Alert.alert("Zaten Katıldınız", "Bu turnuvaya zaten bir rol ile katılmışsınız.");
            return;
        }

        setJoiningAsObserver(true);
        try {
            const { error } = await supabase
                .from('tournament_participants')
                .insert({
                    tournament_id: id,
                    profile_id: userId,
                    role: 'observer'
                });

            if (error) throw error;
            Alert.alert("Başarılı", "Gözcü hakem olarak başarıyla eklendiniz.");
            setObserverCodeInput('');
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setJoiningAsObserver(false);
        }
    };

    const finalizeJoining = async () => {
        if (!userId || !id) return;
        setLoading(true);
        try {
            const { error } = await supabase
                .from('tournament_participants')
                .insert({ 
                    tournament_id: id, 
                    profile_id: userId 
                });
            if (error) throw error;
            Alert.alert("Başarılı", "Turnuvaya katıldınız! ⚽");
        } catch (e: any) {
            Alert.alert("Hata", e.message);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <ActivityIndicator size="large" color={Colors.primary} style={{ flex: 1 }} />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            {/* Premium Gold Header */}
            <View style={styles.headerPremium}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtnPremium}>
                    <Ionicons name="close" size={24} color={Colors.gold} />
                </TouchableOpacity>

                <View style={styles.goldHeaderContainer}>
                    <Text style={styles.headerTitleGold}>
                        {tournament?.pin_code ? `ÖZEL TURNUVA (ŞİFRELİ)` : (tournament?.name?.toUpperCase() || 'TURNUVA')}
                    </Text>
                </View>

                <View style={{ width: 42, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' }}>
                    {(isCreator || userRole === 'admin') && (
                        <TouchableOpacity 
                            onPress={() => setObserverModalVisible(true)}
                            style={styles.observerBtnHeader}
                        >
                            <Ionicons name="eye-outline" size={18} color={Colors.primary} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* İçerik */}
            {tournament?.type === 'knockout' ? (
                <BracketView 
                    tournamentId={id as string} 
                    initialTournament={tournament} 
                    participants={participants}
                />
            ) : (
                <>
                    {/* Grup Seçici */}
                    <View style={styles.groupScrollWrapper}>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.groupScrollContent}
                        >
                            {GROUPS.map(g => {
                                const isActive = selectedGroup === g;
                                return (
                                    <TouchableOpacity
                                        key={g}
                                        onPress={() => setSelectedGroup(g)}
                                        activeOpacity={0.7}
                                    >
                                        {isActive ? (
                                            <LinearGradient
                                                colors={[Colors.gold, '#B45309']}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 1 }}
                                                style={styles.groupTabPremiumActive}
                                            >
                                                <Text style={styles.groupTabTextPremiumActive}>{g}</Text>
                                            </LinearGradient>
                                        ) : (
                                            <View style={styles.groupTabPremium}>
                                                <Text style={styles.groupTabTextPremium}>{g}</Text>
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>

                    {/* PUAN DURUMU / FİKSTÜR Seçici */}
                    <View style={styles.modeSelector}>
                        <TouchableOpacity
                            onPress={() => setViewMode('standings')}
                            style={[styles.modeBtn, viewMode === 'standings' && styles.modeBtnActive]}
                        >
                            <Text style={[styles.modeBtnText, viewMode === 'standings' && styles.modeBtnTextActive]}>PUAN DURUMU</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => setViewMode('fixtures')}
                            style={[styles.modeBtn, viewMode === 'fixtures' && styles.modeBtnActive]}
                        >
                            <Text style={[styles.modeBtnText, viewMode === 'fixtures' && styles.modeBtnTextActive]}>
                                {tournament?.type === 'knockout' ? 'EŞLEŞMELER' : 'FİKSTÜR'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView contentContainerStyle={{ paddingHorizontal: 5, paddingTop: 15, paddingBottom: 40 }}>
                        {viewMode === 'standings'
                            ? <GroupStandings tournamentId={id as string} groupName={selectedGroup} />
                            : <GroupFixtures tournamentId={id as string} groupName={selectedGroup} />
                        }

                    <ParticipantsLists
                        participants={participants}
                        actualParticipants={actualParticipants}
                        tournament={tournament}
                        userId={userId}
                        canManage={canManage}
                        fixtures={null} 
                        onJoinObserver={handleJoinAsObserver}
                        onOpenObserverModal={() => setObserverModalVisible(true)}
                        onOpenApprovalModal={() => {}} 
                        observerCodeInput={observerCodeInput}
                        setObserverCodeInput={setObserverCodeInput}
                        joiningAsObserver={joiningAsObserver}
                        onJoin={async () => {
                            if (!userId || !tournament) return;
                            if (participants.some(p => p.profile_id === userId)) {
                                Alert.alert("Bilgi", "Zaten katılmışsınız.");
                                return;
                            }

                            // Password check for private tournaments
                            if (tournament.pin_code && userId !== tournament.created_by && userRole !== 'admin') {
                                setPasswordInput('');
                                setPasswordModalVisible(true);
                                return;
                            }

                            await finalizeJoining();
                        }}
                        onUpdateDuration={() => setDurationModalVisible(true)}
                    />
                    </ScrollView>

                    <DurationEditModal 
                        visible={durationModalVisible}
                        onClose={() => setDurationModalVisible(false)}
                        currentDuration={tournament?.stage_duration}
                        onSave={handleUpdateTournamentDuration}
                    />

                    <ObserverCodeModal
                        visible={observerModalVisible}
                        onClose={() => setObserverModalVisible(false)}
                        code={tournament?.observer_code || ''}
                        name={tournament?.name || 'Turnuva'}
                    />

                    {/* Join Password Modal */}
                    <RNModal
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
                                    <Text style={{ color: '#94A3B8', fontSize: 12, textAlign: 'center', marginTop: 5 }}>"{tournament?.name}" turnuvasına katılmak için şifreyi giriniz.</Text>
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
                                            if (passwordInput === tournament?.pin_code) {
                                                setPasswordModalVisible(false);
                                                finalizeJoining();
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
                    </RNModal>
                </>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#020617', paddingTop: 40 },
    participantFrame: {
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.1)',
        padding: 16,
        marginTop: 20,
        marginHorizontal: 20,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 5,
    },
    participantFrameHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 15,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    },
    participantFrameTitle: {
        color: Colors.gold,
        fontSize: 15,
        fontWeight: '900',
        letterSpacing: 1,
    },
    participantBadge: {
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)',
    },
    participantBadgeText: {
        color: Colors.primary,
        fontSize: 10,
        fontWeight: '900',
    },
    participantItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.03)',
        padding: 12,
        borderRadius: 12,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
    },
    participantRank: {
        width: 24,
        color: 'rgba(148, 163, 184, 0.5)',
        fontSize: 12,
        fontWeight: '900',
    },
    participantAvatar: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: '#1E293B',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    participantInfo: {
        flex: 1,
        marginLeft: 12,
    },
    participantName: {
        color: '#F1F5F9',
        fontSize: 14,
        fontWeight: 'bold',
    },
    participantSubtext: {
        color: Colors.primary,
        fontSize: 10,
        fontWeight: '800',
        marginTop: 2,
    },
    actionButtonContainer: {
        marginTop: 25,
        paddingHorizontal: 20,
        gap: 12,
    },
    primaryActionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Colors.primary,
        paddingVertical: 14,
        borderRadius: 12,
        gap: 8,
    },
    primaryActionButtonText: {
        color: '#000',
        fontSize: 14,
        fontWeight: '900',
    },
    sectionTitle: { color: '#FFF', fontSize: 18, fontWeight: '900', letterSpacing: 1 },
    headerPremium: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 18,
        backgroundColor: 'rgba(15, 23, 42, 0.4)',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255, 255, 255, 0.03)',
    },
    backBtnPremium: {
        width: 38,
        height: 38,
        borderRadius: 12,
        backgroundColor: 'rgba(255, 255, 255, 0.03)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.1)',
    },
    goldHeaderContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginHorizontal: 10,
    },
    goldPlate: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.4)',
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#FFD700',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 10,
        overflow: 'hidden', // Required for shimmer
    },
    goldShimmer: {
        position: 'absolute',
        top: 0,
        left: -50,
        width: 100,
        height: '100%',
        backgroundColor: 'rgba(255, 255, 255, 0.4)',
        transform: [{ rotate: '25deg' }],
        opacity: 0.5,
    },
    headerTitleGold: {
        color: Colors.gold,
        fontSize: 16,
        fontWeight: '900',
        letterSpacing: 1.5,
        textAlign: 'center',
        textShadowColor: 'rgba(0,0,0,0.5)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 4,
        marginTop: -10, // Move title slightly up
    },
    observerBtnHeader: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: 'rgba(0,242,255,0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0,242,255,0.3)',
    },

    // Old Styles - Participation List
    oldInfoCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.03)',
        paddingVertical: 15,
        paddingHorizontal: 20,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    oldInfoTitle: {
        color: '#F8FAFC',
        fontSize: 14,
        fontWeight: '900',
        letterSpacing: 1,
    },
    oldInfoCount: {
        color: '#F8FAFC',
        fontSize: 16,
        fontWeight: '900',
    },
    oldStatusBadge: {
        backgroundColor: 'rgba(0, 242, 255, 0.15)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.4)',
    },
    oldStatusText: {
        color: Colors.primary,
        fontSize: 10,
        fontWeight: '900',
    },

    oldListFrame: {
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        marginHorizontal: 15,
        marginTop: 10,
        borderRadius: 24,
        borderWidth: 1.5,
        borderColor: 'rgba(0, 242, 255, 0.1)',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 15,
        elevation: 10,
        overflow: 'hidden', // Required to keep absolute children inside rounded corners
    },
    oldListHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 15,
        marginBottom: 15,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
        paddingHorizontal: 5,
    },
    oldListHeaderText: {
        color: Colors.primary,
        fontSize: 14,
        fontWeight: '900',
        letterSpacing: 1.5,
    },
    oldTimeText: {
        color: Colors.primary,
        fontSize: 13,
        fontWeight: '900',
    },

    oldSlotsListContainer: {
        backgroundColor: 'rgba(15, 23, 42, 0.4)',
        borderRadius: 18,
        borderWidth: 1.5,
        borderColor: 'rgba(0, 242, 255, 0.08)',
        overflow: 'hidden',
        marginHorizontal: 10, // Fix alignment/overflow appearance
    },
    oldSlotCard: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 15,
        minHeight: 54,
    },
    oldSlotCardFilled: {
        backgroundColor: 'rgba(0, 242, 255, 0.03)',
    },
    oldSlotRank: {
        color: '#475569',
        fontSize: 11,
        fontWeight: '900',
        width: 25,
    },
    oldSlotAvatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.03)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    oldSlotAvatarImg: {
        width: '100%',
        height: '100%',
        borderRadius: 16,
    },
    oldSlotName: {
        color: '#F1F5F9',
        fontSize: 13,
        fontWeight: 'bold',
        flex: 1,
    },
    oldSlotNameEmpty: {
        color: '#475569',
        fontSize: 12,
        fontWeight: '800',
    },

    oldFooterActions: {
        flexDirection: 'row',
        gap: 10,
        marginHorizontal: 15,
        marginTop: 20,
    },
    oldFooterBtn: {
        flex: 1,
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.3)',
    },
    oldFooterBtnText: {
        color: Colors.primary,
        fontSize: 13,
        fontWeight: '900',
        letterSpacing: 1,
    },

    oldAdminBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(234, 179, 8, 0.05)',
        paddingVertical: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.2)',
        gap: 8,
    },
    oldAdminBtnText: {
        color: Colors.gold,
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 1,
    },

    groupScrollWrapper: {
        height: 54,
        marginBottom: 10,
        backgroundColor: 'rgba(15, 23, 42, 0.2)',
    },
    groupScrollContent: {
        paddingHorizontal: 15,
        gap: 12,
        alignItems: 'center'
    },
    groupTabPremium: {
        paddingHorizontal: 18,
        paddingVertical: 9,
        borderRadius: 14,
        backgroundColor: 'rgba(255, 255, 255, 0.02)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.06)',
    },
    groupTabPremiumActive: {
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 14,
        shadowColor: Colors.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 10,
        elevation: 8,
    },
    groupTabTextPremium: {
        color: '#64748B',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.8
    },
    groupTabTextPremiumActive: {
        color: '#000',
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 0.8
    },

    modeSelector: { flexDirection: 'row', marginHorizontal: 15, marginBottom: 12, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: 3 },
    modeBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
    modeBtnActive: { backgroundColor: 'rgba(255,255,255,0.1)' },
    modeBtnText: { color: '#64748B', fontSize: 12, fontWeight: '700' },
    modeBtnTextActive: { color: Colors.primary },

    // Professional Standings
    standingsContainer: { paddingVertical: 10 },
    standingsHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 15,
        paddingRight: 0, // Absolute zero right
        marginBottom: 8,
    },
    headerRankSpace: { width: 24, marginRight: 8 },
    headerInfoSpace: { flex: 8 }, // Extreme right push
    headerStatsGrid: {
        flex: 1,
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 5
    },
    headerStatItem: {
        alignItems: 'center',
        minWidth: 16
    },
    headerLabel: {
        color: '#475569',
        fontSize: 10,
        fontWeight: '900',
        textTransform: 'uppercase'
    },
    standingsRowWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
        gap: 8
    },
    rankBadge: {
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1
    },
    rankBadgeTop: {
        backgroundColor: 'rgba(234, 179, 8, 0.08)',
        borderColor: 'rgba(234, 179, 8, 0.3)'
    },
    rankBadgeMid: {
        backgroundColor: 'rgba(59, 130, 246, 0.08)',
        borderColor: 'rgba(59, 130, 246, 0.3)'
    },
    rankBadgeBottom: {
        backgroundColor: 'rgba(255, 255, 255, 0.02)',
        borderColor: 'rgba(255, 255, 255, 0.05)'
    },
    rankText: {
        color: '#64748B',
        fontSize: 10,
        fontWeight: '900'
    },
    premiumStandingsCard: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 10,
        paddingLeft: 12,
        paddingRight: 0, // Absolute zero right
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.04)',
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        overflow: 'hidden'
    },
    premiumStandingsCardTop: {
        borderColor: 'rgba(234, 179, 8, 0.15)',
        backgroundColor: 'rgba(234, 179, 8, 0.03)',
    },
    cardInfoSection: {
        flex: 8, // Extreme right push
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8
    },
    teamLogoWrapper: {
        width: 26,
        height: 26
    },
    premiumTeamLogo: {
        width: 26,
        height: 26,
        borderRadius: 13,
        borderWidth: 0.5,
        borderColor: 'rgba(255, 255, 255, 0.1)'
    },
    placeholderLogo: {
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: 'rgba(255, 255, 255, 0.02)',
        alignItems: 'center',
        justifyContent: 'center'
    },
    premiumTeamName: {
        color: '#F8FAFC',
        fontSize: 11,
        fontWeight: '800',
        letterSpacing: 0.2
    },
    statsGrid: {
        flex: 1,
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 5
    },
    statItem: {
        alignItems: 'center',
        minWidth: 16
    },
    statValue: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: '700'
    },
    pointsHighlight: {
        backgroundColor: 'rgba(0,0,0,0.15)',
        paddingHorizontal: 6,
        paddingVertical: 3,
        borderRadius: 5,
        minWidth: 30
    },
    pointsValue: {
        color: Colors.gold,
        fontSize: 12,
        fontWeight: '900'
    },
    zoneIndicator: {
        position: 'absolute',
        right: 0,
        top: 0,
        bottom: 0,
        width: 2.5,
        borderTopRightRadius: 12,
        borderBottomRightRadius: 12
    },

    // Fixtures
    weekHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
    weekLabel: { color: Colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
    matchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 10, marginBottom: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.06)' },
    matchTeam: { color: '#F1F5F9', fontSize: 11, fontWeight: '700', flex: 1 },
    matchLogo: { width: 32, height: 32, borderRadius: 16 },
    scoreBox: { paddingHorizontal: 4, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 10, marginHorizontal: 8, minWidth: 65, alignItems: 'center', justifyContent: 'center' },
    scoreText: { color: Colors.gold, fontSize: 14, fontWeight: '900' },
    vsText: { color: '#64748B', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    playBtn: { backgroundColor: Colors.gold, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, marginTop: 2 },
    playBtnText: { color: '#000', fontSize: 8, fontWeight: '900' },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { backgroundColor: '#1E293B', borderRadius: 20, padding: 20, width: '100%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    modalTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
    scoreInputs: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 20, gap: 15 },
    inputGroup: { alignItems: 'center', width: 100 },
    inputLabel: { color: '#94A3B8', fontSize: 11, marginBottom: 5, textAlign: 'center' },
    scoreInput: { backgroundColor: '#334155', color: '#FFF', fontSize: 24, fontWeight: 'bold', width: 60, height: 60, borderRadius: 12, textAlign: 'center' },
    modalActions: { flexDirection: 'row', gap: 10 },
    cancelBtn: { flex: 1, padding: 15, backgroundColor: '#334155', borderRadius: 12, alignItems: 'center' },
    cancelText: { color: '#F8FAFC', fontWeight: 'bold' },
    saveBtn: { flex: 1, padding: 15, backgroundColor: Colors.success, borderRadius: 12, alignItems: 'center' },
    saveText: { color: '#FFF', fontWeight: 'bold' },

    // Bracket Styles
    stageHeaderBr: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
        marginTop: 10,
        paddingHorizontal: 15,
        paddingVertical: 10,
        width: 250,
        backgroundColor: 'rgba(0, 242, 255, 0.05)',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)',
        alignSelf: 'center',
    },
    stageHeaderTextBr: {
        color: Colors.primary,
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 2,
        textAlign: 'center',
    },
    stageLineBr: {
        display: 'none', // Removed in favor of the frame
    },
    bracketMatch: {
        backgroundColor: '#1E293B',
        borderRadius: 16,
        paddingVertical: 12,
        paddingHorizontal: 10,
        marginBottom: 15,
        borderWidth: 0.8,
        borderColor: 'rgba(255,255,255,0.15)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 5,
    },
    bracketTeamRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    bracketTeamName: {
        color: '#F8FAFC',
        fontSize: 13,
        fontWeight: '700',
        flex: 1,
    },
    bracketScore: {
        color: '#94A3B8',
        fontSize: 14,
        fontWeight: '900',
        marginLeft: 10,
        width: 25,
        textAlign: 'right',
    },
    bracketHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 15,
        paddingBottom: 5,
    },
    bracketTitle: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: '900',
    },
    adminReviewButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.success,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 10,
        gap: 5,
    },
    adminReviewButtonText: {
        color: '#000',
        fontSize: 10,
        fontWeight: '900',
    },
    badge: {
        position: 'absolute',
        top: -8,
        right: -8,
        backgroundColor: '#FF3B30',
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: '#000',
        paddingHorizontal: 4,
    },
    badgeText: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: '900',
    },
    bracketScrollView: {
        flex: 1,
    },
    bracketContainer: {
        paddingHorizontal: 20,
        flexDirection: 'row',
        paddingBottom: 40,
    },
    timerButtonPremium: {
        borderRadius: 12,
        padding: 1.5,
        alignSelf: 'center',
        marginTop: -12,
        marginBottom: 15,
        minWidth: 120,
        zIndex: 10,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
        elevation: 8,
    },
    timerInner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
        borderRadius: 11,
        paddingVertical: 7,
        paddingHorizontal: 15,
    },
    timerButtonTextPremium: {
        color: '#FFF',
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 2,
        textShadowColor: 'rgba(0, 242, 255, 0.5)',
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 10,
    },
    timerButtonEmpty: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(15, 23, 42, 0.4)',
        borderWidth: 1,
        borderColor: 'rgba(71, 85, 105, 0.2)',
        borderRadius: 8,
        paddingVertical: 5,
        paddingHorizontal: 10,
        alignSelf: 'center',
        marginTop: -10,
        marginBottom: 15,
        minWidth: 100,
        zIndex: 10,
    },
    timerButtonTextEmpty: {
        color: 'rgba(148, 163, 184, 0.5)',
        fontSize: 9,
        fontWeight: '700',
        letterSpacing: 1,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        width: '85%',
        backgroundColor: '#1E293B',
        borderRadius: 24,
        padding: 30,
        alignItems: 'center',
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
    },
});

const ultimateStyles = StyleSheet.create({
    container: {
        marginTop: -35,
        marginBottom: 10,
        width: '100%',
        alignItems: 'center',
    },
    cardBase: {
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    teamNameOverlay: {
        position: 'absolute',
        width: '100%',
        alignItems: 'center',
        zIndex: 10,
    },
    playersOverlay: {
        position: 'absolute',
        width: '100%',
        alignItems: 'center',
        zIndex: 10,
    },
    teamNameText: {
        color: '#FFF',
        fontWeight: '900',
        letterSpacing: 2,
        textShadowColor: '#00E5FF',
        textShadowRadius: 10,
    },
    playerRowText: {
        color: '#FFF',
        fontWeight: 'bold',
        opacity: 0.85,
        letterSpacing: 3,
    },
    claimButtonOverlay: {
        position: 'absolute',
        alignSelf: 'center',
        zIndex: 15,
        // Invisible touch area
    },
});

const ObserverCodeModal = ({ visible, onClose, code, name }: { visible: boolean, onClose: () => void, code: string, name: string }) => {
    const handleShare = async () => {
        try {
            const appLink = 'https://play.google.com/store/apps/details?id=com.efootballfederation.mobile';
            await Share.share({
                message: `${name} Organizasyonu için Gözcü Katılım Kodu: ${code}\nBu kod ile turnuvada gözcü hakem olarak yer alabilir ve skorları onaylayabilirsiniz.\n\n📲 Uygulamayı İndir:\n${appLink}`,
            });
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        }
    };

    return (
        <RNModal
            visible={visible}
            transparent={true}
            animationType="fade"
            onRequestClose={onClose}
        >
            <TouchableWithoutFeedback onPress={onClose}>
                <View style={styles.modalOverlay}>
                    <TouchableWithoutFeedback>
                        <View style={[styles.modalContent, { backgroundColor: '#1E293B', padding: 30, borderRadius: 24, width: '85%', alignItems: 'center' }]}>
                            <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(0,242,255,0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 20 }}>
                                <Ionicons name="eye" size={32} color={Colors.primary} />
                            </View>
                            
                            <Text style={{ color: '#FFF', fontSize: 18, fontWeight: 'bold', marginBottom: 10, textAlign: 'center' }}>Gözcü Hakem Kodu</Text>
                            <Text style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center', marginBottom: 25, lineHeight: 18 }}>
                                Bu kodu turnuvaya gözcü hakem olarak eklemek istediğiniz kişilerle paylaşın.
                            </Text>

                            <View style={{ backgroundColor: '#0F172A', paddingHorizontal: 30, paddingVertical: 15, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(0,242,255,0.3)', marginBottom: 25 }}>
                                <Text style={{ color: Colors.primary, fontSize: 32, fontWeight: '900', letterSpacing: 8 }}>{code}</Text>
                            </View>

                            <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
                                <TouchableOpacity 
                                    onPress={onClose}
                                    style={{ flex: 1, height: 50, borderRadius: 12, backgroundColor: '#334155', justifyContent: 'center', alignItems: 'center' }}
                                >
                                    <Text style={{ color: '#FFF', fontWeight: 'bold' }}>Kapat</Text>
                                </TouchableOpacity>
                                <TouchableOpacity 
                                    onPress={handleShare}
                                    style={{ flex: 1, height: 50, borderRadius: 12, backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 8 }}
                                >
                                    <Ionicons name="share-social" size={18} color="#000" />
                                    <Text style={{ color: '#000', fontWeight: '900' }}>PAYLAŞ</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </TouchableWithoutFeedback>
                </View>
            </TouchableWithoutFeedback>
        </RNModal>
    );
};
