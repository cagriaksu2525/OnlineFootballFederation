import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    FlatList,
    Image,
    Modal,
    RefreshControl,
    SafeAreaView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function ClanMatchApprovals() {
    const router = useRouter();
    const [matches, setMatches] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedProof, setSelectedProof] = useState<string | null>(null);

    useEffect(() => {
        fetchPendingMatches();
    }, []);

    const fetchPendingMatches = async () => {
        setLoading(true);
        try {
            // 1. Fetch Clan War Matchups
            const { data: clanData, error: clanError } = await supabase
                .from('clan_war_matchups')
                .select(`
                    *,
                    clan_war:clan_wars!clan_war_id(
                        home_clan:clans!home_clan_id(name),
                        away_clan:clans!away_clan_id(name)
                    ),
                    home_player:profiles!home_player_id(full_name, team_name, avatar_url),
                    away_player:profiles!away_player_id(full_name, team_name, avatar_url)
                `)
                .eq('status', 'pending_approval')
                .order('updated_at', { ascending: false });

            if (clanError) throw clanError;

            // 2. Fetch Tournament Matchups
            const { data: tournamentData, error: tourneyError } = await supabase
                .from('tournament_matchups')
                .select(`
                    *,
                    fixture:tournament_fixtures!fixture_id(
                        home_clan:clans!home_clan_id(name),
                        away_clan:clans!away_clan_id(name),
                        home_team:profiles!home_team_id(full_name, team_name),
                        away_team:profiles!away_team_id(full_name, team_name)
                    ),
                    home_player:profiles!home_player_id(full_name, team_name, avatar_url),
                    away_player:profiles!away_player_id(full_name, team_name, avatar_url)
                `)
                .eq('status', 'pending_approval')
                .order('updated_at', { ascending: false });

            if (tourneyError) throw tourneyError;

            // Mark the source
            const combined = [
                ...(clanData || []).map(m => ({ ...m, type: 'clan_war' })),
                ...(tournamentData || []).map(m => ({ ...m, type: 'tournament' }))
            ].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

            setMatches(combined);
        } catch (error: any) {
            console.error("Fetch pending error:", error);
            Alert.alert("Hata", "Veriler yüklenemedi: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (match: any, action: 'approve' | 'reject') => {
        const title = action === 'approve' ? "Onayla" : "Reddet";
        const message = action === 'approve'
            ? "Bu skoru onaylıyor musunuz? Puanlar işlenecektir."
            : "Bu skoru reddetmek üzeresiniz. Maç tekrar oynanması veya skor girilmesi gerekecek.";

        const tableName = match.type === 'clan_war' ? 'clan_war_matchups' : 'tournament_matchups';

        Alert.alert(title, message, [
            { text: "Vazgeç" },
            {
                text: "Evet",
                style: action === 'reject' ? 'destructive' : 'default',
                onPress: async () => {
                    setLoading(true);
                    try {
                        let updateData: any = {};
                        if (action === 'approve') {
                            updateData = { status: 'played' };
                        } else {
                            updateData = {
                                status: 'scheduled',
                                home_score: 0,
                                away_score: 0,
                                winner_id: null,
                                is_draw: false,
                                proof_url: null
                            };
                        }

                        const { error } = await supabase
                            .from(tableName)
                            .update(updateData)
                            .eq('id', match.id);

                        if (error) throw error;

                        // Tournament Standings Sync
                        if (action === 'approve' && match.type === 'tournament' && match.fixture_id) {
                            // 1. Check if all matchups for this fixture are completed
                            const { data: allMatchups } = await supabase
                                .from('tournament_matchups')
                                .select('status, home_score, away_score')
                                .eq('fixture_id', match.fixture_id);

                            const allPlayed = allMatchups?.every(m => m.status === 'played' || m.status === 'finished');

                            if (allPlayed) {
                                // 2. Calculate Final Fixture Score
                                const homeWins = allMatchups?.filter(m => (m.home_score || 0) > (m.away_score || 0)).length || 0;
                                const awayWins = allMatchups?.filter(m => (m.away_score || 0) > (m.home_score || 0)).length || 0;

                                // 3. Update Fixture Status to 'finished'
                                const { data: fixture } = await supabase
                                    .from('tournament_fixtures')
                                    .update({
                                        home_score: homeWins,
                                        away_score: awayWins,
                                        status: 'finished',
                                        updated_at: new Date().toISOString()
                                    })
                                    .eq('id', match.fixture_id)
                                    .select('id, tournament_id, group_name, home_team_id, away_team_id, home_clan_id, away_clan_id, stage')
                                    .single();

                                if (fixture) {
                                    // 4. Update Standings (Tournament Groups)
                                    const updateStandings = async (teamId: string | null, clanId: string | null, gf: number, ga: number) => {
                                        if (!teamId && !clanId) return;
                                        const pts = gf > ga ? 3 : (gf === ga ? 1 : 0);
                                        const won = gf > ga ? 1 : 0;
                                        const drawn = gf === ga ? 1 : 0;
                                        const lost = gf < ga ? 1 : 0;

                                        let query = supabase.from('tournament_groups').select('*').eq('tournament_id', fixture.tournament_id);
                                        if (fixture.group_name) query = query.eq('group_name', fixture.group_name);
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

                                    await updateStandings(fixture.home_team_id, fixture.home_clan_id, homeWins, awayWins);
                                    await updateStandings(fixture.away_team_id, fixture.away_clan_id, awayWins, homeWins);

                                    // 5. Knockout Advancement Logic
                                    const knockoutStages = ['Son 128', 'Son 64', 'Son 32', 'Son 16', 'Çeyrek Final', 'Yarı Final'];
                                    if (fixture.stage && knockoutStages.includes(fixture.stage)) {
                                        const winnerId = homeWins > awayWins ? fixture.home_team_id : (awayWins > homeWins ? fixture.away_team_id : fixture.home_team_id);
                                        const nextStageMap: any = {
                                            'Son 128': 'Son 64',
                                            'Son 64': 'Son 32',
                                            'Son 32': 'Son 16',
                                            'Son 16': 'Çeyrek Final',
                                            'Çeyrek Final': 'Yarı Final',
                                            'Yarı Final': 'Final'
                                        };
                                        const nextStage = nextStageMap[fixture.stage];

                                        if (nextStage && winnerId) {
                                            // Find the current fixture's index (week) to determine next slot
                                            const { data: currentFixture } = await supabase
                                                .from('tournament_fixtures')
                                                .select('week, tournament_id')
                                                .eq('id', fixture.id)
                                                .single();

                                            if (currentFixture) {
                                                const matchIdx = currentFixture.week ?? 0;
                                                const nextWeek = Math.floor(matchIdx / 2);
                                                const slot = matchIdx % 2;

                                                const updateData: any = {};
                                                if (slot === 0) updateData.home_team_id = winnerId;
                                                else updateData.away_team_id = winnerId;

                                                console.log(`[PROGRESSION] Advancing ${winnerId} to ${nextStage} W${nextWeek}`);
                                                await supabase
                                                    .from('tournament_fixtures')
                                                    .update(updateData)
                                                    .eq('tournament_id', currentFixture.tournament_id)
                                                    .eq('stage', nextStage)
                                                    .eq('week', nextWeek);

                                                // Stage Advancement Timer
                                                const { data: tourney } = await supabase.from('tournaments').select('*').eq('id', fixture.tournament_id).single();
                                                if (tourney) {
                                                    const { data: nextFixes } = await supabase
                                                        .from('tournament_fixtures')
                                                        .select('home_team_id, away_team_id')
                                                        .eq('tournament_id', fixture.tournament_id)
                                                        .eq('stage', nextStage);

                                                    const { data: currentFixes } = await supabase
                                                        .from('tournament_fixtures')
                                                        .select('status')
                                                        .eq('tournament_id', fixture.tournament_id)
                                                        .eq('stage', fixture.stage);

                                                    const allCurrentFinished = currentFixes?.every(f => f.status === 'finished');
                                                    const allNextSlotsFilled = nextFixes?.every(f => f.home_team_id && f.away_team_id);

                                                    if (allCurrentFinished && allNextSlotsFilled) {
                                                        const currentStarts = tourney.stage_start_times || {};
                                                        if (!currentStarts[nextStage]) {
                                                            currentStarts[nextStage] = new Date().toISOString();
                                                            await supabase.from('tournaments')
                                                                .update({ stage_start_times: currentStarts })
                                                                .eq('id', fixture.tournament_id);
                                                            console.log(`[PROGRESSION] Timer started for ${nextStage}`);
                                                        }
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        Alert.alert("Başarılı", `İşlem tamamlandı! (${title})`);
                        fetchPendingMatches();
                    } catch (error: any) {
                        Alert.alert("Hata", error.message);
                        setLoading(false);
                    }
                }
            }
        ]);
    };

    const renderMatchItem = ({ item }: { item: any }) => {
        const isClanWar = item.type === 'clan_war';
        const homeHeader = isClanWar ? item.clan_war?.home_clan?.name : (item.fixture?.home_clan?.name || item.fixture?.home_team?.team_name);
        const awayHeader = isClanWar ? item.clan_war?.away_clan?.name : (item.fixture?.away_clan?.name || item.fixture?.away_team?.team_name);

        return (
            <View style={styles.card}>
                <View style={styles.cardHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons
                            name={isClanWar ? "shield" : "trophy"}
                            size={12}
                            color={isClanWar ? Colors.primary : Colors.gold}
                        />
                        <Text style={[styles.clanNames, { color: isClanWar ? Colors.primary : Colors.gold }]}>
                            {isClanWar ? 'KLAN SAVAŞI' : 'TURNUVA FİKSTÜRÜ'}
                        </Text>
                    </View>
                    <Text style={styles.dateText}>
                        {new Date(item.updated_at).toLocaleDateString('tr-TR')}
                    </Text>
                </View>

                <View style={{ marginBottom: 10 }}>
                    <Text style={{ color: '#F1F5F9', fontSize: 13, fontWeight: 'bold' }}>
                        {homeHeader} vs {awayHeader}
                    </Text>
                </View>

                <View style={styles.matchDetail}>
                    <View style={styles.playerInfo}>
                        <Text style={styles.playerName} numberOfLines={1}>
                            {item.home_player?.team_name || item.home_player?.full_name}
                        </Text>
                    </View>

                    <View style={styles.scoreBox}>
                        <Text style={styles.scoreText}>{item.home_score} - {item.away_score}</Text>
                    </View>

                    <View style={[styles.playerInfo, { alignItems: 'flex-end' }]}>
                        <Text style={styles.playerName} numberOfLines={1}>
                            {item.away_player?.team_name || item.away_player?.full_name}
                        </Text>
                    </View>
                </View>

                <View style={styles.actionsFooter}>
                    <TouchableOpacity
                        style={[styles.proofBtn, !item.proof_url && styles.disabledBtn]}
                        disabled={!item.proof_url}
                        onPress={() => setSelectedProof(item.proof_url)}
                    >
                        <Ionicons name="image" size={18} color={item.proof_url ? "#000" : "#64748B"} />
                        <Text style={[styles.proofBtnText, !item.proof_url && { color: '#64748B' }]}>
                            {item.proof_url ? "Kanıtı Gör" : "Kanıt Yok"}
                        </Text>
                    </TouchableOpacity>

                    <View style={styles.decisionBtns}>
                        <TouchableOpacity
                            style={styles.rejectBtn}
                            onPress={() => handleAction(item, 'reject')}
                        >
                            <Ionicons name="close" size={20} color="#FFF" />
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.approveBtn}
                            onPress={() => handleAction(item, 'approve')}
                        >
                            <Ionicons name="checkmark" size={20} color="#FFF" />
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>KLAN MAÇ SONUÇLARI</Text>
                <View style={{ width: 40 }} />
            </View>

            <FlatList
                data={matches}
                keyExtractor={item => item.id}
                renderItem={renderMatchItem}
                contentContainerStyle={styles.list}
                refreshControl={
                    <RefreshControl refreshing={loading} onRefresh={fetchPendingMatches} tintColor={Colors.primary} />
                }
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        {!loading && <Text style={styles.emptyText}>Bekleyen onay bulunmuyor. ✅</Text>}
                    </View>
                }
            />

            {/* Proof Modal */}
            <Modal visible={!!selectedProof} transparent={true} animationType="fade">
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={styles.closeModalTarget} onPress={() => setSelectedProof(null)} />
                    <View style={styles.modalContent}>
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
    header: { marginTop: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
    headerTitle: { color: Colors.gold, fontSize: 16, fontWeight: '900', letterSpacing: 1 },
    backBtn: { padding: 5 },
    list: { padding: 15 },

    card: {
        backgroundColor: '#1E293B',
        borderRadius: 16,
        padding: 15,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)'
    },
    cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 15 },
    clanNames: { color: '#94A3B8', fontSize: 12, fontWeight: 'bold' },
    dateText: { color: '#64748B', fontSize: 11 },

    matchDetail: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 15 },
    playerInfo: { flex: 1 },
    playerName: { color: '#F8FAFC', fontWeight: 'bold', fontSize: 14 },
    scoreBox: { backgroundColor: '#0F172A', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 8, marginHorizontal: 10, borderWidth: 1, borderColor: Colors.gold },
    scoreText: { color: Colors.gold, fontWeight: '900', fontSize: 18 },

    actionsFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', paddingTop: 12 },
    proofBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, gap: 5 },
    disabledBtn: { backgroundColor: 'rgba(255,255,255,0.05)' },
    proofBtnText: { color: '#000', fontSize: 12, fontWeight: 'bold' },

    decisionBtns: { flexDirection: 'row', gap: 10 },
    rejectBtn: { backgroundColor: '#EF4444', padding: 10, borderRadius: 8 },
    approveBtn: { backgroundColor: '#22C55E', padding: 10, borderRadius: 8 },

    emptyContainer: { alignItems: 'center', marginTop: 50 },
    emptyText: { color: '#64748B', fontSize: 16 },

    // Modal
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' },
    closeModalTarget: { position: 'absolute', width: '100%', height: '100%' },
    modalContent: { width: '90%', height: '80%', backgroundColor: '#000', borderRadius: 12, overflow: 'hidden', alignItems: 'center' },
    fullImage: { width: '100%', height: '90%' },
    closeBtn: { padding: 15, width: '100%', alignItems: 'center', backgroundColor: '#333' },
    closeText: { color: '#FFF', fontWeight: 'bold' }
});
