import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    SafeAreaView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    Modal,
    TextInput
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function FixtureManagement() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [fixtures, setFixtures] = useState<any[]>([]);
    const [teams, setTeams] = useState<any[]>([]);
    
    // Score Edit States
    const [scoreInput, setScoreInput] = useState<{ [key: string]: { home: string, away: string } }>({});
    const [saving, setSaving] = useState(false);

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
                .order('week', { ascending: true });

            if (fixtureError) throw fixtureError;
            setFixtures(fixtureData || []);

            const initialScores: any = {};
            (fixtureData || []).forEach((f: any) => {
                initialScores[f.id] = {
                    home: f.home_score?.toString() || '',
                    away: f.away_score?.toString() || ''
                };
            });
            setScoreInput(initialScores);
        } catch (error: any) {
            console.error("Fetch data error:", error);
            Alert.alert("Hata", error.message);
        } finally {
            setLoading(false);
        }
    };

    const generateFixtures = async () => {
        if (teams.length < 2) {
            Alert.alert("Hata", `Fikstür oluşturmak için en az 2 takım gereklidir. Şu an bulunan: ${teams.length}. Lütfen 'Takım Ekle' butonunu kullandığınızdan emin olun.`);
            return;
        }

        Alert.alert("Onay", `${teams.length} takım için yeni fikstür oluşturulsun mu?`, [
            { text: "Vazgeç" },
            {
                text: "Oluştur", onPress: async () => {
                    setLoading(true);
                    try {
                        // 1. Delete old fixtures
                        const { error: delError } = await supabase.from('fixtures').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                        if (delError) {
                            console.error("Delete fixtures error:", delError);
                            throw new Error(`Eski veriler silinemedi: ${delError.message}`);
                        }

                        // 2. Round Robin Logic
                        const teamList = [...teams];
                        if (teamList.length % 2 !== 0) {
                            teamList.push({ id: null, name: 'BYE' });
                        }

                        const numTeams = teamList.length;
                        const numWeeks = numTeams - 1;
                        const matchesPerWeek = numTeams / 2;
                        const newFixtures: any[] = [];

                        for (let week = 1; week <= numWeeks; week++) {
                            for (let i = 0; i < matchesPerWeek; i++) {
                                const home = teamList[i];
                                const away = teamList[numTeams - 1 - i];

                                if (home.id && away.id) {
                                    newFixtures.push({
                                        week,
                                        home_team_id: home.id,
                                        away_team_id: away.id,
                                        status: 'scheduled'
                                    });
                                }
                            }
                            // Rotate teams (keep first team fixed)
                            teamList.splice(1, 0, teamList.pop()!);
                        }

                        console.log("Inserting new fixtures:", newFixtures.length);
                        setProgress(80);
                        const { error: insError } = await supabase.from('fixtures').insert(newFixtures);
                        if (insError) {
                            console.error("Insert fixtures error:", insError);
                            throw new Error(`Fikstür kaydedilemedi: ${insError.message} (${insError.code})`);
                        }
                        setProgress(100);

                        Alert.alert("Başarılı", "Fikstür başarıyla oluşturuldu! 📅");
                        fetchData();
                    } catch (error: any) {
                        Alert.alert("Hata", error.message);
                    } finally {
                        setLoading(false);
                    }
                }
            }
        ]);
    };

    const recalculateTeamStats = async (teamId: string) => {
        const { data: teamFixtures, error: fErr } = await supabase
            .from('fixtures')
            .select('*')
            .in('status', ['finished'])
            .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`);
            
        if (fErr) throw fErr;

        let played = 0, won = 0, drawn = 0, lost = 0, gf = 0, ga = 0, points = 0;

        (teamFixtures || []).forEach((f: any) => {
            const hScore = f.home_score;
            const aScore = f.away_score;
            if (hScore === null || aScore === null) return;
            
            played++;
            if (f.home_team_id === teamId) {
                gf += hScore;
                ga += aScore;
                if (hScore > aScore) { won++; points += 3; }
                else if (hScore === aScore) { drawn++; points += 1; }
                else { lost++; }
            } else if (f.away_team_id === teamId) {
                gf += aScore;
                ga += hScore;
                if (aScore > hScore) { won++; points += 3; }
                else if (aScore === hScore) { drawn++; points += 1; }
                else { lost++; }
            }
        });

        const { error: tErr } = await supabase
            .from('federation_teams')
            .update({ played, won, drawn, lost, goals_for: gf, goals_against: ga, points })
            .eq('id', teamId);
            
        if (tErr) throw tErr;
    };

    const handleSaveScore = async (fixture: any) => {
        const hScore = parseInt(scoreInput[fixture.id]?.home);
        const aScore = parseInt(scoreInput[fixture.id]?.away);

        if (isNaN(hScore) || isNaN(aScore)) {
            Alert.alert("Hata", "Lütfen geçerli maç skorlarını girin.");
            return;
        }

        setSaving(true);
        try {
            const { error: fErr } = await supabase
                .from('fixtures')
                .update({ home_score: hScore, away_score: aScore, status: 'finished' })
                .eq('id', fixture.id);

            if (fErr) throw fErr;

            await recalculateTeamStats(fixture.home_team_id);
            await recalculateTeamStats(fixture.away_team_id);

            Alert.alert("Başarılı", "Skor başarıyla kaydedildi! ✅");
            fetchData();
        } catch (error: any) {
            console.error("Save score error:", error);
            Alert.alert("Hata", "Skor kaydedilirken hata oluştu: " + error.message);
        } finally {
            setSaving(false);
        }
    };

    const renderFixture = ({ item }: any) => {
        const hTeam = teams.find(t => t.id === item.home_team_id);
        const aTeam = teams.find(t => t.id === item.away_team_id);
        const homeTeamName = hTeam?.profiles?.team_name || hTeam?.profiles?.full_name || hTeam?.name || '???';
        const awayTeamName = aTeam?.profiles?.team_name || aTeam?.profiles?.full_name || aTeam?.name || '???';

        return (
            <View style={[styles.matchCard, item.status === 'finished' && { borderColor: Colors.primary }]}>
                <Text style={styles.weekLabel}>{item.week}. HAFTA</Text>
                <View style={styles.matchRow}>
                    <Text style={styles.teamName}>{homeTeamName}</Text>
                    
                    <View style={styles.inlineScoreRow}>
                        <TextInput
                            style={[styles.inlineScoreInput, item.status === 'finished' && { borderColor: Colors.primary, color: Colors.primary }]}
                            keyboardType="numeric"
                            maxLength={2}
                            value={scoreInput[item.id]?.home || ''}
                            onChangeText={(text) => setScoreInput(prev => ({ ...prev, [item.id]: { ...prev[item.id], home: text } }))}
                            placeholder="-"
                            placeholderTextColor="#334155"
                        />
                        <Text style={{ color: '#4B5563', fontWeight: 'bold' }}>-</Text>
                        <TextInput
                            style={[styles.inlineScoreInput, item.status === 'finished' && { borderColor: Colors.primary, color: Colors.primary }]}
                            keyboardType="numeric"
                            maxLength={2}
                            value={scoreInput[item.id]?.away || ''}
                            onChangeText={(text) => setScoreInput(prev => ({ ...prev, [item.id]: { ...prev[item.id], away: text } }))}
                            placeholder="-"
                            placeholderTextColor="#334155"
                        />
                        <TouchableOpacity style={{ marginLeft: 8 }} onPress={() => handleSaveScore(item)} disabled={saving}>
                            <Ionicons name="checkmark-circle" size={28} color={item.status === 'finished' ? Colors.primary : (saving ? '#4B5563' : '#FBBF24')} />
                        </TouchableOpacity>
                    </View>

                    <Text style={[styles.teamName, { textAlign: 'right' }]}>{awayTeamName}</Text>
                </View>
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                </TouchableOpacity>
                <Text style={styles.title}>FİKSTÜR YÖNETİMİ</Text>
                <TouchableOpacity onPress={fetchData} style={styles.refreshBtn}>
                    <Ionicons name="refresh" size={20} color={Colors.primary} />
                </TouchableOpacity>
            </View>

            <View style={styles.container}>
                {fixtures.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Ionicons name="calendar-outline" size={80} color="rgba(255,255,255,0.05)" />
                        <Text style={styles.emptyText}>Henüz fikstür oluşturulmamış.</Text>
                        <TouchableOpacity style={styles.generateBtn} onPress={generateFixtures}>
                            <Text style={styles.generateBtnText}>YENİ FİKSTÜR OLUŞTUR</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <>
                        <FlatList
                            data={fixtures}
                            keyExtractor={(item, index) => index.toString()}
                            renderItem={renderFixture}
                            contentContainerStyle={styles.list}
                            showsVerticalScrollIndicator={false}
                        />
                        <TouchableOpacity style={styles.resetBtn} onPress={generateFixtures}>
                            <Text style={styles.resetBtnText}>FİKSTÜRÜ YENİLE (SIFIRLAR)</Text>
                        </TouchableOpacity>
                    </>
                )}
            </View>
            {loading && (
                <View style={styles.loadingOverlay}>
                    <ActivityIndicator size="large" color={Colors.primary} />
                    <Text style={{ color: Colors.primary, fontSize: 18, fontWeight: '900', marginTop: 10 }}>%{progress}</Text>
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
    emptyText: { color: '#4B5563', marginTop: 20, fontSize: 16, marginBottom: 30 },
    generateBtn: {
        backgroundColor: Colors.primary,
        paddingHorizontal: 30,
        paddingVertical: 18,
        borderRadius: 15,
        shadowColor: Colors.primary,
        shadowRadius: 10,
        shadowOpacity: 0.3
    },
    generateBtnText: { color: Colors.background, fontWeight: '900', letterSpacing: 1 },
    list: { paddingBottom: 100 },
    matchCard: {
        backgroundColor: 'rgba(255,255,255,0.03)',
        borderRadius: 15,
        padding: 15,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)'
    },
    weekLabel: { color: Colors.primary, fontSize: 10, fontWeight: '900', marginBottom: 10 },
    matchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    teamName: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold', flex: 1 },
    inlineScoreRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginHorizontal: 10,
    },
    inlineScoreInput: {
        backgroundColor: '#0D1117',
        width: 36,
        height: 36,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        color: '#FFF',
        textAlign: 'center',
        fontWeight: 'bold',
        fontSize: 14,
    },
    resetBtn: {
        position: 'absolute',
        bottom: 30,
        left: 20,
        right: 20,
        backgroundColor: '#1E293B',
        height: 56,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)'
    },
    resetBtnText: { color: '#EF4444', fontWeight: 'bold', letterSpacing: 1 },
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.7)',
        justifyContent: 'center',
        alignItems: 'center'
    }
});
