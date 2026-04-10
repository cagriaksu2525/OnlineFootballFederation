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
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function AdminLeague() {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [fixtures, setFixtures] = useState<any[]>([]);

    useEffect(() => {
        fetchFixtures();
    }, []);

    const fetchFixtures = async () => {
        setLoading(true);
        const { data } = await supabase
            .from('fixtures')
            .select(`
                *,
                home:home_team_id(team_name),
                away:away_team_id(team_name)
            `)
            .order('week', { ascending: true });

        if (data) setFixtures(data);
        setLoading(false);
    };

    const handleUpdateScore = async (fixtureId: string, homeScore: string, awayScore: string) => {
        try {
            const { error } = await supabase
                .from('fixtures')
                .update({
                    home_score: parseInt(homeScore),
                    away_score: parseInt(awayScore),
                    status: 'played'
                })
                .eq('id', fixtureId);

            if (error) throw error;
            fetchFixtures();
        } catch (error: any) {
            Alert.alert("Hata", "Skor güncellenemedi.");
        }
    };

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()}>
                    <Ionicons name="chevron-back" size={28} color={Colors.primary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>LİG YÖNETİMİ</Text>
                <TouchableOpacity onPress={fetchFixtures}>
                    <Ionicons name="refresh" size={24} color={Colors.primary} />
                </TouchableOpacity>
            </View>

            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color={Colors.primary} />
                </View>
            ) : (
                <FlatList
                    data={fixtures}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.list}
                    renderItem={({ item }) => (
                        <View style={styles.fixtureCard}>
                            <Text style={styles.weekText}>{item.week}. HAFTA</Text>
                            <View style={styles.scoreRow}>
                                <Text style={styles.teamName}>{item.home?.team_name || 'Ev Sahibi'}</Text>
                                <View style={styles.scoreInputs}>
                                    <TextInput
                                        style={styles.scoreInput}
                                        keyboardType="numeric"
                                        defaultValue={item.home_score?.toString() || '0'}
                                        onEndEditing={(e) => handleUpdateScore(item.id, e.nativeEvent.text, item.away_score?.toString() || '0')}
                                    />
                                    <Text style={styles.scoreDivider}>-</Text>
                                    <TextInput
                                        style={styles.scoreInput}
                                        keyboardType="numeric"
                                        defaultValue={item.away_score?.toString() || '0'}
                                        onEndEditing={(e) => handleUpdateScore(item.id, item.home_score?.toString() || '0', e.nativeEvent.text)}
                                    />
                                </View>
                                <Text style={styles.teamName}>{item.away?.team_name || 'Deplasman'}</Text>
                            </View>
                        </View>
                    )}
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: Colors.background },
    header: {
        marginTop: 15,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        backgroundColor: Colors.surface,
        borderBottomWidth: 1,
        borderBottomColor: Colors.border,
    },
    headerTitle: { color: Colors.text, fontSize: 18, fontWeight: '900' },
    list: { padding: 15 },
    fixtureCard: {
        backgroundColor: Colors.surface,
        borderRadius: 12,
        padding: 15,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    weekText: { color: Colors.primary, fontSize: 10, fontWeight: 'bold', marginBottom: 10 },
    scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    teamName: { color: Colors.text, fontSize: 14, fontWeight: 'bold', flex: 1, textAlign: 'center' },
    scoreInputs: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    scoreInput: {
        backgroundColor: Colors.card,
        width: 40,
        height: 40,
        textAlign: 'center',
        color: Colors.primary,
        fontWeight: 'bold',
        borderRadius: 5,
        borderWidth: 1,
        borderColor: Colors.border,
    },
    scoreDivider: { color: Colors.textSecondary, fontWeight: 'bold' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center' }
});
