import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    SafeAreaView,
    SectionList,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function ScoreEntry() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [fixtures, setFixtures] = useState<any[]>([]);
    const [teams, setTeams] = useState<any[]>([]);
    const [scores, setScores] = useState<Record<string, { home: string, away: string }>>({});

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            // Try with join first
            const { data: teamData, error: teamError } = await supabase
                .from('federation_teams')
                .select('id, name, profiles(team_name, full_name)');

            if (teamError) {
                console.warn("Teams join failed, fallback to basic:", teamError.message);
                const { data: fbTeamData, error: fbTeamError } = await supabase
                    .from('federation_teams')
                    .select('id, name');
                if (fbTeamError) throw fbTeamError;
                setTeams(fbTeamData || []);
            } else {
                setTeams(teamData || []);
            }

            const { data: fixtureData, error: fixtureError } = await supabase
                .from('fixtures')
                .select('*')
                .in('status', ['scheduled', 'pending'])
                .order('week', { ascending: true });

            if (fixtureError) throw fixtureError;
            setFixtures(fixtureData || []);

            // Pre-fill scores for pending matches or existing scores
            const initialScores: Record<string, { home: string, away: string }> = {};
            fixtureData?.forEach(f => {
                if (f.home_score !== null || f.away_score !== null) {
                    initialScores[f.id] = {
                        home: f.home_score?.toString() || '',
                        away: f.away_score?.toString() || ''
                    };
                }
            });
            setScores(initialScores);
        } catch (error: any) {
            console.error("Score fetch error:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleScoreChange = (id: string, side: 'home' | 'away', val: string) => {
        setScores(prev => ({
            ...prev,
            [id]: { ...prev[id] || { home: '', away: '' }, [side]: val }
        }));
    };

    const submitScore = async (fixture: any) => {
        const fixtureScores = scores[fixture.id];
        if (!fixtureScores || fixtureScores.home === '' || fixtureScores.away === '') {
            Alert.alert("Hata", "Lütfen maç sonucunu girin.");
            return;
        }

        const hScore = parseInt(fixtureScores.home);
        const aScore = parseInt(fixtureScores.away);

        if (isNaN(hScore) || isNaN(aScore)) {
            Alert.alert("Hata", "Lütfen geçerli bir sayı girin.");
            return;
        }

        setLoading(true);
        try {
            // Use RPC for atomic and safe update of fixture and standings
            const { error: rpcError } = await supabase.rpc('update_match_score', {
                p_fixture_id: fixture.id,
                p_home_score: hScore,
                p_away_score: aScore
            });

            if (rpcError) {
                console.error("RPC Error:", rpcError);
                // Check if the error is because the RPC doesn't exist yet
                if (rpcError.code === 'PGRST202') {
                    throw new Error("Veritabanı fonksiyonu eksik. Lütfen database_setup.sql'deki yeni kodu Supabase'de çalıştırın.");
                }
                throw rpcError;
            }



            // Clear local score for this fixture
            setScores(prev => {
                const newScores = { ...prev };
                delete newScores[fixture.id];
                return newScores;
            });

            fetchData();
        } catch (error: any) {
            Alert.alert("Hata", error.message || "Bilinmeyen bir hata oluştu.");
        } finally {
            setLoading(false);
        }
    };

    const renderFixture = ({ item }: any) => {
        const hTeam = teams.find(t => t.id === item.home_team_id);
        const aTeam = teams.find(t => t.id === item.away_team_id);
        const homeTeam = hTeam?.profiles?.team_name || hTeam?.profiles?.full_name || hTeam?.name || '???';
        const awayTeam = aTeam?.profiles?.team_name || aTeam?.profiles?.full_name || aTeam?.name || '???';

        return (
            <View style={styles.scoreRow}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: '100%', alignItems: 'center', marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        {item.status === 'finished' && (
                            <View style={{ backgroundColor: 'rgba(34, 197, 94, 0.2)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, marginBottom: 10 }}>
                                <Text style={{ color: '#22c55e', fontSize: 10, fontWeight: 'bold' }}>TAMAMLANDI ✅</Text>
                            </View>
                        )}
                    </View>
                </View>
                <View style={styles.matchMain}>
                    <View style={styles.teamSide}>
                        <Text style={styles.teamName} numberOfLines={1}>{homeTeam}</Text>
                        <TextInput
                            style={styles.scoreInput}
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor="#4B5563"
                            value={scores[item.id]?.home}
                            onChangeText={(v) => handleScoreChange(item.id, 'home', v)}
                        />
                    </View>
                    <Text style={styles.vsText}>-</Text>
                    <View style={styles.teamSide}>
                        <TextInput
                            style={styles.scoreInput}
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor="#4B5563"
                            value={scores[item.id]?.away}
                            onChangeText={(v) => handleScoreChange(item.id, 'away', v)}
                        />
                        <Text style={[styles.teamName, { textAlign: 'right' }]} numberOfLines={1}>{awayTeam}</Text>
                    </View>
                </View>
                <TouchableOpacity style={styles.saveBtn} onPress={() => submitScore(item)}>
                    <Ionicons name="checkmark-circle" size={28} color={Colors.primary} />
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                        <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>
                    <Text style={styles.title}>SKOR GİRİŞİ</Text>
                    <TouchableOpacity onPress={fetchData} style={styles.refreshBtn}>
                        <Ionicons name="refresh" size={20} color={Colors.primary} />
                    </TouchableOpacity>
                </View>

                <View style={styles.container}>
                    {fixtures.length === 0 ? (
                        <View style={styles.emptyState}>
                            <Ionicons name="football-outline" size={80} color="rgba(255,255,255,0.05)" />
                            <Text style={styles.emptyText}>Bekleyen maç bulunamadı.</Text>
                        </View>
                    ) : (
                        <SectionList
                            sections={Object.values(fixtures.reduce((acc: any, fixture) => {
                                const week = fixture.week;
                                if (!acc[week]) acc[week] = { title: `${week}. Hafta`, data: [] };
                                acc[week].data.push(fixture);
                                return acc;
                            }, {})).sort((a: any, b: any) => parseInt(a.title) - parseInt(b.title)) as any}
                            keyExtractor={(item) => item.id}
                            renderItem={renderFixture}
                            renderSectionHeader={({ section: { title } }) => (
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionHeaderText}>{title}</Text>
                                </View>
                            )}
                            contentContainerStyle={styles.list}
                            showsVerticalScrollIndicator={false}
                            stickySectionHeadersEnabled={false}
                        />
                    )}
                </View>
            </KeyboardAvoidingView>


            {loading && (
                <View style={styles.loadingOverlay}>
                    <ActivityIndicator size="large" color={Colors.primary} />
                </View>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: Colors.background },
    header: {
        marginTop: 15,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
        justifyContent: 'space-between'
    },
    backBtn: { padding: 8 },
    refreshBtn: { padding: 8 },
    title: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: 2 },
    container: { flex: 1, paddingHorizontal: 20 },
    emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    emptyText: { color: '#4B5563', marginTop: 20, fontSize: 16 },
    list: { paddingBottom: 50 },
    sectionHeader: {
        marginBottom: 5,
        marginTop: 10,
        borderLeftWidth: 3,
        borderLeftColor: Colors.primary,
        paddingLeft: 10
    },
    sectionHeaderText: {
        color: Colors.primary,
        fontSize: 16,
        fontWeight: 'bold',
        letterSpacing: 1
    },
    scoreRow: {
        backgroundColor: 'rgba(255,255,255,0.02)',
        borderRadius: 15,
        padding: 15,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        alignItems: 'center'
    },
    weekBadge: {
        backgroundColor: 'rgba(0,242,255,0.1)',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
        alignSelf: 'flex-start',
        marginBottom: 10
    },
    weekText: { color: Colors.primary, fontSize: 10, fontWeight: 'bold' },
    matchMain: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        paddingRight: 40
    },
    teamSide: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1
    },
    teamName: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', flex: 1 },
    scoreInput: {
        width: 44,
        height: 44,
        backgroundColor: 'rgba(0,0,0,0.3)',
        color: Colors.primary,
        borderRadius: 10,
        textAlign: 'center',
        fontSize: 18,
        fontWeight: 'bold',
        marginHorizontal: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)'
    },
    vsText: { color: '#4B5563', fontSize: 18, fontWeight: 'bold' },
    saveBtn: {
        position: 'absolute',
        right: 15,
        top: '50%',
        marginTop: -5 // Corrected centering logic offset
    },
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.7)',
        justifyContent: 'center',
        alignItems: 'center'
    }
});
