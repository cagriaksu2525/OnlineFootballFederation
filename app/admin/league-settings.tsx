import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function LeagueSettingsScreen() {
    const router = useRouter();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [settings, setSettings] = useState<any>({ promotion_count: 0, relegation_count: 0, short_code: '' });
    const [teams, setTeams] = useState<any[]>([]);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch Settings - Explicitly use ID 1
            const { data: settingsData, error: settingsError } = await supabase
                .from('federation_settings')
                .select('*')
                .eq('id', 1)
                .maybeSingle();
            
            if (settingsData) {
                setSettings(settingsData);
            } else {
                setSettings({ id: 1, promotion_count: 0, relegation_count: 0, short_code: '' });
            }

            // Fetch Teams
            const { data: teamsData, error: teamsError } = await supabase
                .from('federation_teams')
                .select('*, profiles(team_name, full_name, avatar_url)')
                .neq('id', '00000000-0000-0000-0000-000000000000')
                .order('points', { ascending: false });

            if (teamsError) throw teamsError;
            setTeams(teamsData || []);

        } catch (error: any) {
            Alert.alert("Hata", "Veriler yüklenirken hata oluştu: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveSettings = async () => {
        setSaving(true);
        try {
            // 1. Update Settings - Force ID 1
            const { error: settingsError } = await supabase
                .from('federation_settings')
                .update({
                    promotion_count: parseInt(settings.promotion_count),
                    relegation_count: parseInt(settings.relegation_count)
                })
                .eq('id', 1);

            if (settingsError) throw settingsError;

            // 2. Update Penalties
            for (const team of teams) {
                const { error: teamError } = await supabase
                    .from('federation_teams')
                    .update({ penalty_points: parseInt(team.penalty_points) || 0 })
                    .eq('id', team.id);

                if (teamError) throw teamError;
            }

            Alert.alert("Başarılı", "Ayarlar kaydedildi.");
            router.back();
        } catch (error: any) {
            Alert.alert("Hata", "Kaydetme hatası: " + error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleResetCode = async () => {
        const newCode = Math.floor(1000 + Math.random() * 9000).toString();
        setSaving(true);
        try {
            const { error } = await supabase
                .from('federation_settings')
                .upsert({ 
                    id: 1, 
                    short_code: newCode 
                });
            
            if (error) throw error;
            setSettings({ ...settings, short_code: newCode });
            Alert.alert("Başarılı", "Yeni katılım kodu oluşturuldu: " + newCode);
        } catch (error: any) {
            Alert.alert("Hata", "Kod sıfırlanamadı: " + error.message);
        } finally {
            setSaving(false);
        }
    };

    const updateTeamPenalty = (id: string, value: string) => {
        setTeams(prev => prev.map(t => t.id === id ? { ...t, penalty_points: value } : t));
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={Colors.primary} />
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Süper Lig Ayarları</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                {/* Join Code Settings */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Katılım Ayarları</Text>
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Mevcut Katılım Kodu</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0F172A', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#334155' }}>
                            <Text style={{ color: Colors.primary, fontSize: 18, fontWeight: 'bold', letterSpacing: 2 }}>{settings.short_code || '---'}</Text>
                            <TouchableOpacity onPress={handleResetCode} disabled={saving}>
                                <Ionicons name="refresh-circle" size={30} color={Colors.primary} />
                            </TouchableOpacity>
                        </View>
                        <Text style={styles.helperText}>Oyuncular bu kodu kullanarak lige başvurabilirler.</Text>
                    </View>
                </View>

                {/* General Settings */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Lig Kuralları</Text>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Üst Lige Çıkacak Takım Sayısı</Text>
                        <TextInput
                            style={styles.input}
                            value={settings.promotion_count?.toString()}
                            onChangeText={(text) => setSettings({ ...settings, promotion_count: text })}
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor="#64748B"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Küme Düşecek Takım Sayısı</Text>
                        <TextInput
                            style={styles.input}
                            value={settings.relegation_count?.toString()}
                            onChangeText={(text) => setSettings({ ...settings, relegation_count: text })}
                            keyboardType="numeric"
                            placeholder="0"
                            placeholderTextColor="#64748B"
                        />
                    </View>
                </View>

                {/* Team Penalties */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Takım Cezaları (Puan Silme)</Text>
                    <Text style={styles.helperText}>Takımların puan durumunda düşülecek ceza puanlarını girin.</Text>

                    {teams.map((team, index) => (
                        <View key={team.id} style={styles.teamRow}>
                            <View style={styles.teamInfo}>
                                <Text style={styles.rank}>{index + 1}</Text>
                                {team.profiles?.avatar_url ? (
                                    <Image source={{ uri: team.profiles.avatar_url }} style={styles.avatar} />
                                ) : (
                                    <View style={styles.avatarPlaceholder}>
                                        <Ionicons name="shield" size={16} color="#FFF" />
                                    </View>
                                )}
                                <Text style={styles.teamName} numberOfLines={1}>
                                    {team.profiles?.team_name || team.profiles?.full_name || team.name}
                                </Text>
                            </View>

                            <View style={styles.penaltyInputContainer}>
                                <Text style={styles.penaltyLabel}>Ceza:</Text>
                                <TextInput
                                    style={styles.penaltyInput}
                                    value={team.penalty_points?.toString()}
                                    onChangeText={(text) => updateTeamPenalty(team.id, text)}
                                    keyboardType="numeric"
                                    placeholder="0"
                                    placeholderTextColor="#64748B"
                                />
                            </View>
                        </View>
                    ))}
                </View>

                <TouchableOpacity
                    style={[styles.saveBtn, saving && { opacity: 0.7 }]}
                    onPress={handleSaveSettings}
                    disabled={saving}
                >
                    {saving ? (
                        <ActivityIndicator color="#000" />
                    ) : (
                        <Text style={styles.saveBtnText}>Değişiklikleri Kaydet</Text>
                    )}
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: Colors.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 20,
        backgroundColor: '#1E293B',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    backBtn: {
        padding: 5,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#FFF',
    },
    content: {
        padding: 20,
        paddingBottom: 40,
    },
    section: {
        marginBottom: 30,
        backgroundColor: '#1E293B',
        padding: 15,
        borderRadius: 12,
    },
    sectionTitle: {
        color: Colors.primary,
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 15,
    },
    inputGroup: {
        marginBottom: 15,
    },
    label: {
        color: '#E2E8F0',
        marginBottom: 8,
        fontSize: 14,
    },
    input: {
        backgroundColor: '#0F172A',
        color: '#FFF',
        padding: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#334155',
        fontSize: 16,
    },
    helperText: {
        color: '#94A3B8',
        fontSize: 13,
        marginBottom: 15,
        fontStyle: 'italic',
    },
    teamRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    teamInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    rank: {
        color: '#64748B',
        width: 25,
        fontWeight: 'bold',
    },
    avatar: {
        width: 30,
        height: 30,
        borderRadius: 15,
        marginRight: 10,
    },
    avatarPlaceholder: {
        width: 30,
        height: 30,
        borderRadius: 15,
        marginRight: 10,
        backgroundColor: '#334155',
        justifyContent: 'center',
        alignItems: 'center',
    },
    teamName: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: '600',
        flex: 1,
    },
    penaltyInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    penaltyLabel: {
        color: '#EF4444',
        marginRight: 8,
        fontSize: 12,
        fontWeight: 'bold',
    },
    penaltyInput: {
        backgroundColor: '#0F172A',
        color: '#EF4444',
        width: 50,
        padding: 8,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: '#EF4444',
        textAlign: 'center',
        fontWeight: 'bold',
    },
    saveBtn: {
        backgroundColor: Colors.primary,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 10,
    },
    saveBtnText: {
        color: '#000',
        fontWeight: 'bold',
        fontSize: 16,
    }
});
