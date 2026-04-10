import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Modal,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { Colors } from '../constants/theme';
import { supabase } from '../lib/supabase';

interface CaptainManagementPanelProps {
    clanId: string;
}

export default function CaptainManagementPanel({ clanId }: CaptainManagementPanelProps) {
    const [pendingChallenges, setPendingChallenges] = useState<any[]>([]);
    const [pendingScores, setPendingScores] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    // Modal State
    const [modalVisible, setModalVisible] = useState(false);
    const [selectedMatch, setSelectedMatch] = useState<any>(null);
    const [homeScoreInput, setHomeScoreInput] = useState('');
    const [awayScoreInput, setAwayScoreInput] = useState('');
    const [proofImage, setProofImage] = useState<any>(null); // Kept for structure, though specific upload might not be needed here if just approving
    const [submitting, setSubmitting] = useState(false);

    // Image Preview Modal
    const [selectedProof, setSelectedProof] = useState<string | null>(null);

    useEffect(() => {
        if (clanId) {
            fetchData();
        }
    }, [clanId]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // 1. Fetch Pending Challenges (Incoming)
            const { data: challenges } = await supabase
                .from('clan_wars')
                .select(`
                    id, 
                    created_at, 
                    away_clan:clans!away_clan_id(name, logo_url)
                `)
                .eq('home_clan_id', clanId)
                .eq('status', 'pending');

            setPendingChallenges(challenges || []);

            // 2. Fetch Pending Score Approvals (Only for this clan's wars)
            const { data: scores } = await supabase
                .from('clan_war_matchups')
                .select(`
                    *,
                    clan_war:clan_wars!clan_war_id(
                        home_clan:clans!home_clan_id(id, name),
                        away_clan:clans!away_clan_id(id, name)
                    ),
                    home_player:profiles!home_player_id(full_name, team_name),
                    away_player:profiles!away_player_id(full_name, team_name)
                `)
                .eq('status', 'pending_approval')
                .order('updated_at', { ascending: false });

            if (scores) {
                // Filter: User's clan must be Home or Away in the WAR
                const myClanScores = scores.filter(s =>
                    s.clan_war.home_clan.id === clanId || s.clan_war.away_clan.id === clanId
                );
                setPendingScores(myClanScores);
            }

        } catch (error) {
            console.error("Captain panel fetch error:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleRespondToChallenge = async (warId: string, accept: boolean) => {
        try {
            if (accept) {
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
            fetchData();
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        }
    };

    const openMatchModal = (match: any) => {
        setSelectedMatch(match);
        setHomeScoreInput(match.home_score?.toString() || '0');
        setAwayScoreInput(match.away_score?.toString() || '0');
        setModalVisible(true);
    };

    const handleApproveScore = async () => {
        if (!selectedMatch) return;

        Alert.alert("Onayla", "Bu skoru ve sonucu onaylıyor musunuz?", [
            { text: "Vazgeç", style: "cancel" },
            {
                text: "Evet, Onayla",
                onPress: async () => {
                    setSubmitting(true);
                    try {
                        // If scores were edited in the modal, update them too
                        const hScore = parseInt(homeScoreInput) || 0;
                        const aScore = parseInt(awayScoreInput) || 0;
                        let winnerId = null;
                        let isDraw = false;

                        if (hScore > aScore) winnerId = selectedMatch.home_player_id;
                        else if (aScore > hScore) winnerId = selectedMatch.away_player_id;
                        else isDraw = true;

                        const { error } = await supabase
                            .from('clan_war_matchups')
                            .update({
                                status: 'played',
                                home_score: hScore,
                                away_score: aScore,
                                winner_id: winnerId,
                                is_draw: isDraw
                            })
                            .eq('id', selectedMatch.id);

                        if (error) throw error;

                        Alert.alert("Başarılı", "Skor onaylandı! ✅");
                        setModalVisible(false);
                        fetchData();
                    } catch (error: any) {
                        Alert.alert("Hata", error.message);
                    } finally {
                        setSubmitting(false);
                    }
                }
            }
        ]);
    };

    const handleRejectScore = async () => {
        if (!selectedMatch) return;

        Alert.alert("Reddet", "Bu skoru reddedip maçı tekrar 'Planlandı' durumuna getirmek istiyor musunuz? Skorlar sıfırlanacaktır.", [
            { text: "Vazgeç", style: "cancel" },
            {
                text: "Evet, Reddet",
                style: "destructive",
                onPress: async () => {
                    setSubmitting(true);
                    try {
                        const { error } = await supabase
                            .from('clan_war_matchups')
                            .update({
                                status: 'scheduled',
                                home_score: 0,
                                away_score: 0,
                                winner_id: null,
                                is_draw: false,
                                proof_url: null
                            })
                            .eq('id', selectedMatch.id);

                        if (error) throw error;

                        Alert.alert("Başarılı", "Skor reddedildi, maç tekrar oynanabilir.");
                        setModalVisible(false);
                        fetchData();
                    } catch (error: any) {
                        Alert.alert("Hata", error.message);
                    } finally {
                        setSubmitting(false);
                    }
                }
            }
        ]);
    };

    if (loading) return <ActivityIndicator color={Colors.primary} style={{ marginVertical: 20 }} />;

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Ionicons name="construct" size={20} color={Colors.primary} />
                <Text style={styles.headerTitle}>KAPTAN YÖNETİM PANELİ</Text>
            </View>

            {/* Challenges Section */}
            {pendingChallenges.length > 0 && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>GELEN MEYDAN OKUMALAR</Text>
                    {pendingChallenges.map(war => (
                        <View key={war.id} style={styles.card}>
                            <View style={styles.row}>
                                <Image
                                    source={{ uri: war.away_clan?.logo_url || 'https://via.placeholder.com/40' }}
                                    style={styles.logo}
                                />
                                <Text style={styles.text}>{war.away_clan?.name}</Text>
                            </View>
                            <View style={styles.actions}>
                                <TouchableOpacity
                                    style={[styles.btn, styles.acceptBtn]}
                                    onPress={() => handleRespondToChallenge(war.id, true)}
                                >
                                    <Text style={styles.btnText}>KABUL</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.btn, styles.rejectBtn]}
                                    onPress={() => handleRespondToChallenge(war.id, false)}
                                >
                                    <Text style={styles.btnText}>RET</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))}
                </View>
            )}

            {/* Scores Section */}
            {pendingScores.length > 0 && (
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>BEKLEYEN SKOR ONAYLARI</Text>
                    {pendingScores.map(match => (
                        <TouchableOpacity
                            key={match.id}
                            style={styles.card}
                            onPress={() => openMatchModal(match)}
                            activeOpacity={0.7}
                        >
                            <View style={{ marginBottom: 10 }}>
                                <Text style={styles.matchTitle}>
                                    {match.clan_war?.home_clan?.name} vs {match.clan_war?.away_clan?.name}
                                </Text>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 5 }}>
                                    <Text style={styles.subText}>
                                        {match.home_player?.full_name} vs {match.away_player?.full_name}
                                    </Text>
                                    <View style={styles.pendingBadge}>
                                        <Text style={styles.pendingBadgeText}>ONAY BEKLİYOR</Text>
                                    </View>
                                </View>
                                <Text style={styles.scoreText}>
                                    {match.home_score} - {match.away_score}
                                </Text>
                            </View>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                <Ionicons name="eye-outline" size={14} color={Colors.primary} />
                                <Text style={{ color: Colors.primary, fontSize: 10 }}>Detaylar için tıkla</Text>
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            {pendingChallenges.length === 0 && pendingScores.length === 0 && (
                <View style={{ padding: 20, alignItems: 'center' }}>
                    <Ionicons name="checkmark-circle-outline" size={48} color="rgba(255,255,255,0.1)" />
                    <Text style={{ color: '#64748B', marginTop: 10, fontSize: 12 }}>Bekleyen işlem yok.</Text>
                </View>
            )}

            {/* Match Detail & Approval Modal */}
            <Modal
                visible={modalVisible}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>SKOR ONAYI</Text>

                        {/* Teams / Players */}
                        <Text style={{ color: '#94A3B8', fontSize: 12, marginBottom: 5 }}>
                            {selectedMatch?.clan_war?.home_clan?.name} vs {selectedMatch?.clan_war?.away_clan?.name}
                        </Text>

                        <View style={styles.scoreInputs}>
                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel}>{selectedMatch?.home_player?.team_name || 'Ev Sahibi'}</Text>
                                <TextInput
                                    style={styles.scoreInput}
                                    keyboardType="number-pad"
                                    value={homeScoreInput}
                                    onChangeText={setHomeScoreInput}
                                />
                            </View>
                            <Text style={styles.vsText}>-</Text>
                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel}>{selectedMatch?.away_player?.team_name || 'Deplasman'}</Text>
                                <TextInput
                                    style={styles.scoreInput}
                                    keyboardType="number-pad"
                                    value={awayScoreInput}
                                    onChangeText={setAwayScoreInput}
                                />
                            </View>
                        </View>

                        {/* Proof Image */}
                        {selectedMatch?.proof_url ? (
                            <TouchableOpacity
                                style={styles.proofBtn}
                                onPress={() => setSelectedProof(selectedMatch.proof_url)}
                            >
                                <Ionicons name="image" size={24} color="#000" />
                                <Text style={styles.proofBtnText}>KANIT GÖSTER</Text>
                            </TouchableOpacity>
                        ) : (
                            <Text style={{ color: '#64748B', fontSize: 12, marginBottom: 20, fontStyle: 'italic' }}>Kanıt yüklenmemiş.</Text>
                        )}

                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                                <Text style={styles.cancelText}>KAPAT</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.rejectBtn, { flex: 1, padding: 15, borderRadius: 12 }]} onPress={handleRejectScore} disabled={submitting}>
                                <Text style={styles.saveText}>REDDET</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.saveBtn} onPress={handleApproveScore} disabled={submitting}>
                                {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveText}>ONAYLA ✅</Text>}
                            </TouchableOpacity>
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

        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        borderRadius: 16,
        padding: 15,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: Colors.primary,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
        gap: 10,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.1)',
        paddingBottom: 10
    },
    headerTitle: {
        color: Colors.primary,
        fontSize: 16,
        fontWeight: '900',
        letterSpacing: 1
    },
    section: {
        marginBottom: 15
    },
    sectionTitle: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 8,
        letterSpacing: 0.5
    },
    card: {
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        borderRadius: 12,
        padding: 12,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)'
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
        gap: 10
    },
    logo: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#333'
    },
    text: {
        color: '#F8FAFC',
        fontWeight: 'bold',
        fontSize: 14
    },
    actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 10
    },
    btn: {
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4
    },
    acceptBtn: { backgroundColor: '#22C55E' },
    rejectBtn: { backgroundColor: '#EF4444' },
    proofBtn: { backgroundColor: Colors.primary, padding: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 20, width: '100%' },
    proofBtnText: { color: '#000', fontWeight: 'bold' },
    btnText: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },

    // Match styles
    matchTitle: { color: '#F8FAFC', fontSize: 13, fontWeight: 'bold' },
    subText: { color: '#94A3B8', fontSize: 11, marginBottom: 4 },
    scoreText: { color: Colors.gold, fontSize: 16, fontWeight: '900', marginTop: 5 },
    pendingBadge: { backgroundColor: 'rgba(234, 179, 8, 0.2)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: Colors.warning },
    pendingBadgeText: { color: Colors.warning, fontSize: 8, fontWeight: 'bold' },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { backgroundColor: '#1E293B', borderRadius: 20, padding: 20, width: '100%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center' },
    modalTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 10 },

    scoreInputs: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 20, gap: 15, marginTop: 10 },
    inputGroup: { alignItems: 'center', width: 80 },
    inputLabel: { color: '#94A3B8', fontSize: 10, marginBottom: 5, textAlign: 'center', height: 28 },
    scoreInput: { backgroundColor: '#334155', color: '#FFF', fontSize: 24, fontWeight: 'bold', width: 60, height: 60, borderRadius: 12, textAlign: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    vsText: { color: '#64748B', fontSize: 24, fontWeight: 'bold' },

    modalActions: { flexDirection: 'row', gap: 10, width: '100%' },
    cancelBtn: { flex: 1, padding: 15, backgroundColor: '#334155', borderRadius: 12, alignItems: 'center' },
    cancelText: { color: '#F8FAFC', fontWeight: 'bold' },
    saveBtn: { flex: 1, padding: 15, backgroundColor: Colors.success, borderRadius: 12, alignItems: 'center' },
    saveText: { color: '#FFF', fontWeight: 'bold' },

    // Image Modal
    closeModalTarget: { position: 'absolute', width: '100%', height: '100%' },
    fullImageContent: { width: '90%', height: '80%', backgroundColor: '#000', borderRadius: 12, overflow: 'hidden', alignItems: 'center' },
    fullImage: { width: '100%', height: '90%' },
    closeBtn: { padding: 15, width: '100%', alignItems: 'center', backgroundColor: '#333' },
    closeText: { color: '#FFF', fontWeight: 'bold' }
});
