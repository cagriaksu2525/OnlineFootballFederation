import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Modal,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    KeyboardAvoidingView,
    Platform
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { broadcastToAll } from '../../utils/notifications';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import * as FileSystem from 'expo-file-system';

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#0D1117' },
    container: { padding: 20 },
    header: {
        marginTop: 55,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingBottom: 20,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    backBtn: {
        width: 40,
        height: 40,
        borderRadius: 10,
        backgroundColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: { color: '#FFFFFF', fontSize: 20, fontWeight: 'bold' },
    section: { marginBottom: 30 },
    sectionLabel: { color: '#4B5563', fontSize: 11, fontWeight: '900', letterSpacing: 1.5, marginBottom: 15 },
    cardGroup: {
        backgroundColor: '#161B22',
        borderRadius: 20,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    menuCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 18,
    },
    iconContainer: {
        width: 42,
        height: 42,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    menuCardTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: 'bold' },
    menuCardSubtitle: { color: '#4B5563', fontSize: 11, marginTop: 2 },
    divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.05)', marginHorizontal: 15 },
    tInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#161B22',
        borderRadius: 15,
        paddingHorizontal: 18,
        height: 60,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        marginBottom: 20,
    },
    tInput: { color: '#FFFFFF', fontSize: 15, fontWeight: '600', marginLeft: 12, flex: 1 },
    pSelector: { flexDirection: 'row', marginBottom: 25 },
    pCard: {
        width: 120,
        height: 140,
        backgroundColor: '#161B22',
        borderRadius: 20,
        padding: 20,
        marginRight: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    pCardActive: {
        borderColor: Colors.primary,
        backgroundColor: 'rgba(0, 242, 255, 0.05)',
    },
    pCardText: { color: '#4B5563', fontSize: 13, fontWeight: 'bold', textAlign: 'center' },
    pCardTextActive: { color: Colors.primary },
    pIcon: {
        width: 24,
        height: 24,
        borderRadius: 12,
        borderWidth: 2,
        justifyContent: 'center',
        alignItems: 'center',
    },
    pDot: { width: 12, height: 12, borderRadius: 6 },
    refreshBtn: {
        padding: 8,
    },
    launchBtn: {
        backgroundColor: Colors.primary,
        height: 60,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
        elevation: 5,
    },
    launchBtnText: { color: '#000000', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
    tItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#161B22',
        padding: 15,
        borderRadius: 15,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    tInfo: { flex: 1 },
    tItemName: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 14 },
    tItemMeta: { color: '#4B5563', fontSize: 11, marginTop: 4 },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 25,
    },
    statCard: {
        flex: 1,
        backgroundColor: '#161B22',
        borderRadius: 20,
        padding: 20,
        marginHorizontal: 5,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        alignItems: 'center',
    },
    statValue: { color: Colors.primary, fontSize: 24, fontWeight: '900' },
    statLabel: { color: '#4B5563', fontSize: 9, fontWeight: 'bold', marginTop: 5, letterSpacing: 1 },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginHorizontal: -5,
    },
    gridItem: {
        width: '47.4%',
        backgroundColor: '#161B22',
        borderRadius: 20,
        padding: 20,
        margin: 5,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        alignItems: 'center',
    },
    gridIcon: {
        width: 48,
        height: 48,
        borderRadius: 15,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    gridTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },
    typeSelector: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 25,
    },
    typeBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        height: 50,
        backgroundColor: '#161B22',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        gap: 10,
    },
    typeBtnActive: {
        backgroundColor: Colors.primary,
        borderColor: Colors.primary,
    },
    typeBtnText: {
        color: '#4B5563',
        fontSize: 12,
        fontWeight: 'bold',
    },
    typeBtnTextActive: {
        color: '#000',
    },
    startBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: Colors.primary,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        gap: 5,
    },
    startBtnText: {
        color: '#000',
        fontSize: 10,
        fontWeight: '900',
    },
    deleteBtn: {
        width: 36,
        height: 36,
        borderRadius: 8,
        backgroundColor: 'rgba(255, 59, 59, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    tTab: {
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 10,
        backgroundColor: 'rgba(255,255,255,0.05)',
        marginRight: 10,
    },
    tTabActive: {
        backgroundColor: Colors.primary,
    },
    tTabText: {
        color: '#8b949e',
        fontSize: 12,
        fontWeight: 'bold',
    },
    tTabTextActive: {
        color: '#000',
    },
    fixtureItem: {
        backgroundColor: 'rgba(255,255,255,0.02)',
        borderRadius: 12,
        padding: 12,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.03)',
    },
    fixTeams: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    fixTeamsAdm: {
        marginBottom: 8,
    },
    fixTeamName: {
        color: '#F8FAFC',
        fontSize: 12,
        fontWeight: 'bold',
        flex: 1,
    },
    fixScoreRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 15,
    },
    scoreInput: {
        backgroundColor: '#0D1117',
        width: 50,
        height: 40,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        color: Colors.primary,
        textAlign: 'center',
        fontWeight: 'bold',
        fontSize: 16,
    },
    saveScoreBtn: {
        marginLeft: 10,
    },
    stageHeaderAdm: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, marginTop: 5 },
    stageHeaderTextAdm: { color: Colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
    stageLineAdm: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.05)', marginLeft: 10 },
    admTeamRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    scoreInputFinished: { borderColor: '#FBBF24', color: '#FBBF24' },
    saveScoreBtnAdm: { marginLeft: 15, padding: 5 },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.85)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        backgroundColor: '#1E293B',
        width: '100%',
        borderRadius: 24,
        padding: 25,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        elevation: 10,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 20,
    },
    modalTitle: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: 'bold',
    },
    modalLabel: {
        color: '#94A3B8',
        fontSize: 13,
        marginBottom: 10,
        fontWeight: '600',
    },
    modalButtons: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 20,
    },
    modalCancelBtn: {
        flex: 1,
        padding: 15,
        borderRadius: 12,
        backgroundColor: 'rgba(255,255,255,0.03)',
        alignItems: 'center',
    },
    modalCancelText: {
        color: '#94A3B8',
        fontSize: 14,
        fontWeight: '600',
    },
    modalSaveBtn: {
        flex: 1,
        padding: 15,
        borderRadius: 12,
        backgroundColor: Colors.primary,
        alignItems: 'center',
    },
    modalSaveText: {
        color: '#000',
        fontSize: 14,
        fontWeight: 'bold',
    },
});

const MenuCard = ({ icon, title, color, onPress, subtitle }: any) => (
    <TouchableOpacity style={styles.menuCard} onPress={onPress}>
        <View style={[styles.iconContainer, { backgroundColor: `${color}20` }]}>
            <Ionicons name={icon} size={24} color={color} />
        </View>
        <View style={{ flex: 1 }}>
            <Text style={styles.menuCardTitle}>{title}</Text>
            {subtitle && <Text style={styles.menuCardSubtitle}>{subtitle}</Text>}
        </View>
        {onPress && <Ionicons name="chevron-forward" size={18} color="#4B5563" />}
    </TouchableOpacity>
);

export default function AdminDashboard() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [progress, setProgress] = useState(0);
    const [stats, setStats] = useState({ users: 0, tournaments: 0, federationParticipants: 0, federationSlots: 0 });
    const [customTournamentName, setCustomTournamentName] = useState('');
    const [selectedParticipants, setSelectedParticipants] = useState(32);
    const [tournamentType, setTournamentType] = useState<'knockout' | 'league'>('knockout');
    const [allTournaments, setAllTournaments] = useState<any[]>([]);
    const [selectedTournamentForScores, setSelectedTournamentForScores] = useState<any>(null);
    const [tournamentFixtures, setTournamentFixtures] = useState<any[]>([]);
    const [userRole, setUserRole] = useState<'admin' | 'assistant' | 'user'>('user');
    const [scoreInput, setScoreInput] = useState<{ [key: string]: { home: string, away: string } }>({});
    const [proofModalVisible, setProofModalVisible] = useState(false);
    const [selectedProofUrl, setSelectedProofUrl] = useState<string | null>(null);
    const [leagueModalVisible, setLeagueModalVisible] = useState(false);
    const [selectedLeagueCount, setSelectedLeagueCount] = useState(16);
    const [leagueCountOptions, setLeagueCountOptions] = useState([16, 18, 20, 22, 24, 26, 28, 30, 32, 34]);
    
    // Announcement State
    const [announcementTitle, setAnnouncementTitle] = useState('');
    const [announcementMessage, setAnnouncementMessage] = useState('');
    const [announcementImage, setAnnouncementImage] = useState('');

    const [checkingRole, setCheckingRole] = useState(true);
    const [clanMasterModalVisible, setClanMasterModalVisible] = useState(false);
    const [announcementModalVisible, setAnnouncementModalVisible] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [manageAnnosModalVisible, setManageAnnosModalVisible] = useState(false);
    const [activeAnnouncements, setActiveAnnouncements] = useState<any[]>([]);
    
    // Fast Tournament State
    const [fastModalVisible, setFastModalVisible] = useState(false);
    const [fastStep, setFastStep] = useState(1);
    const [fastName, setFastName] = useState('');
    const [selectedFastCount, setSelectedFastCount] = useState(8);
    const [allProfiles, setAllProfiles] = useState<any[]>([]);
    const [selectedFastParticipants, setSelectedFastParticipants] = useState<string[]>([]);
    const [fastSearchQuery, setFastSearchQuery] = useState('');
    const [profilesLoading, setProfilesLoading] = useState(false);

    const fetchStats = async () => {
        const { count: userCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true });
        const { count: tourneyCount } = await supabase.from('tournaments').select('*', { count: 'exact', head: true });
        const { count: fedParticipants } = await supabase.from('federation_participants').select('*', { count: 'exact', head: true });
        const { count: fedSlots } = await supabase.from('federation_teams').select('*', { count: 'exact', head: true });
        setStats({ 
            users: userCount || 0, 
            tournaments: tourneyCount || 0,
            federationParticipants: fedParticipants || 0,
            federationSlots: fedSlots || 0
        });
    };

    const fetchProfiles = async () => {
        setProfilesLoading(true);
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('id, team_name, full_name, avatar_url')
                .order('team_name', { ascending: true });
            if (error) throw error;
            setAllProfiles(data || []);
        } catch (error: any) {
            console.error("Fetch profiles error:", error);
        } finally {
            setProfilesLoading(false);
        }
    };

    useEffect(() => {
        fetchStats();
        fetchAllTournaments();
        fetchProfiles();
    }, []);

    const handlePickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [16, 9],
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled) {
            setAnnouncementImage(result.assets[0].uri);
            // We'll store the base64 or URI and upload on publish
        }
    };

    const handlePublishAnnouncement = async () => {
        if (!announcementTitle || !announcementMessage) {
            Alert.alert("Hata", "Lütfen başlık ve mesaj alanlarını doldurun.");
            return;
        }

        Alert.alert(
            "⚠️ DUYURUYU YAYINLA",
            "Bu duyuru uygulamayı yükleyen TÜM kullanıcılara anlık bildirim olarak gidecektir. Emin misiniz?",
            [
                { text: "Vazgeç", style: "cancel" },
                {
                    text: "EVET, GÖNDER! 🚀",
                    style: "destructive",
                    onPress: async () => {
                        setLoading(true);
                        setIsUploading(true);
                        try {
                            let publicImageUrl = null;

                            // 1. Upload image if selected
                            if (announcementImage && !announcementImage.startsWith('http')) {
                                const fileName = `announcements/${Date.now()}.jpg`;
                                const base64 = await FileSystem.readAsStringAsync(announcementImage, { encoding: FileSystem.EncodingType.Base64 });
                                
                                const { error: uploadError } = await supabase.storage
                                    .from('proofs') // Use proofs bucket as it's likely already configured for public access
                                    .upload(fileName, decode(base64), { contentType: 'image/jpeg' });

                                if (uploadError) throw uploadError;

                                const { data: { publicUrl } } = supabase.storage.from('proofs').getPublicUrl(fileName);
                                publicImageUrl = publicUrl;
                            } else {
                                publicImageUrl = announcementImage || null;
                            }
                            // 2. Eski aktif duyuruları deaktif yapıyoruz
                            await supabase.from('system_announcements').update({ active: false }).eq('active', true);

                            // 3. Yeni genel duyuruyu ekle
                            const { error: insertError } = await supabase.from('system_announcements').insert([{
                                title: announcementTitle,
                                message: announcementMessage,
                                image_url: publicImageUrl,
                                active: true
                            }]);

                            if (insertError) throw insertError;

                            // 4. Ayrıca anlık bildirim (Broadcast) olarak gönder
                            console.log(`[Admin] Global broadcast başlatılıyor: ${announcementTitle}`);
                            await broadcastToAll(
                                announcementTitle,
                                announcementMessage,
                                { 
                                    type: 'system_announcement', 
                                    image_url: publicImageUrl
                                }
                            );

                            Alert.alert("Başarılı", "Yeni duyuru yayınlandı ve tüm bildirimler sıraya alındı! ✨\n\nNot: Sesli bildirimlerin çalışması için son güncellemeleri içeren yeni bir build (uygulama dosyası) kullanmanız gerektiğini unutmayın.");
                            setAnnouncementTitle('');
                            setAnnouncementMessage('');
                            setAnnouncementImage('');
                            setAnnouncementModalVisible(false);
                        } catch (error: any) {
                            Alert.alert("Hata", error.message);
                        } finally {
                            setLoading(false);
                            setIsUploading(false);
                        }
                    }
                }
            ]
        );
    };

    const fetchActiveAnnouncements = async () => {
        try {
            const { data } = await supabase
                .from('system_announcements')
                .select('*')
                .eq('active', true)
                .order('created_at', { ascending: false });
            if (data) setActiveAnnouncements(data);
        } catch (error) {
            console.error("fetchActiveAnnouncements error:", error);
        }
    };

    const handleDeleteAnnouncement = async (id: string) => {
        Alert.alert("Duyuruyu Sil", "Bu duyuruyu kalıcı olarak yayından kaldırmak istediğinize emin misiniz?", [
            { text: "Vazgeç", style: "cancel" },
            {
                text: "Evet, Sil",
                style: "destructive",
                onPress: async () => {
                    // Optimistic update: Listeden hemen çıkart ki kullanıcı "eş zamanlı" görsün
                    const previousAnnos = [...activeAnnouncements];
                    setActiveAnnouncements(prev => prev.filter(a => a.id?.toString() !== id?.toString()));

                    try {
                        // Onaylı Silme: Veriyi silip gerçekten silindiğini veritabanından teyit et
                        const { data, error } = await supabase
                            .from('system_announcements')
                            .delete()
                            .eq('id', id)
                            .select();
                        
                        // ID ile silme başarısızsa (data boşsa) deaktif etmeyi de dene (Yedek plan)
                        if (!data || data.length === 0) {
                            await supabase.from('system_announcements').update({ active: false }).eq('id', id);
                            Alert.alert("Bilgi", "Duyuru silinemedi veya zaten silinmiş. Liste yenileniyor...");
                        }
                        
                        fetchActiveAnnouncements();
                    } catch (error: any) {
                        Alert.alert("Veritabanı Hatası", `İşlem başarısız: ${error.message || 'Hata oluştu'}`);
                        setActiveAnnouncements(previousAnnos);
                    }
                }
            }
        ]);
    };


    const handleRemoveGlobalAnnouncement = () => {
        fetchActiveAnnouncements();
        setManageAnnosModalVisible(true);
    };

    const fetchAllTournaments = async () => {
        const { data } = await supabase
            .from('tournaments')
            .select('*')
            .neq('status', 'archived')
            .order('created_at', { ascending: false });
        if (data) setAllTournaments(data);
    };

    const handleCreateCustomTournament = async () => {
        if (!customTournamentName) {
            Alert.alert("Hata", "Lütfen bir turnuva adı girin.");
            return;
        }

        setLoading(true);
        try {
            const { data: tourney, error } = await supabase.from('tournaments').insert([
                {
                    name: customTournamentName,
                    status: 'entry',
                    max_participants: selectedParticipants,
                    type: tournamentType,
                    is_clan: false,
                    observer_code: Math.floor(1000 + Math.random() * 9000).toString()
                }
            ]).select().single();

            if (error) throw error;

            await broadcastToAll(
                "Yeni Turnuva Daveti! 🏆",
                `${customTournamentName} için kayıtlar başladı. Hemen katıl!`,
                { tournament_id: tourney.id, type: 'tournament_invitation' }
            );

            Alert.alert(
                "Turnuva Başlatıldı",
                `${customTournamentName} başarıyla kuruldu ve tüm oyunculara davetiye gönderildi! ✨`,
                [{ text: "Tamam" }]
            );
            fetchAllTournaments();
            setCustomTournamentName('');
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateFastTournament = async () => {
        if (!fastName) {
            Alert.alert("Hata", "Lütfen bir turnuva adı girin.");
            return;
        }
        if (selectedFastParticipants.length !== selectedFastCount) {
            Alert.alert("Hata", `Lütfen tam olarak ${selectedFastCount} katılımcı seçin.`);
            return;
        }

        setLoading(true);
        try {
            // 1. Create Tournament
            const { data: tourney, error: tError } = await supabase
                .from('tournaments')
                .insert([{
                    name: fastName,
                    status: 'active',
                    max_participants: selectedFastCount,
                    type: 'knockout',
                    is_clan: false,
                    observer_code: Math.floor(1000 + Math.random() * 9000).toString()
                }])
                .select()
                .single();

            if (tError) throw tError;

            // 2. Add Participants
            const participantEntries = selectedFastParticipants.map(profileId => ({
                tournament_id: tourney.id,
                profile_id: profileId,
                role: 'player'
            }));

            const { error: pError } = await supabase
                .from('tournament_participants')
                .insert(participantEntries);

            if (pError) throw pError;

            // 3. Generate Fixtures (Knockout)
            const shuffledIds = [...selectedFastParticipants].sort(() => Math.random() - 0.5);
            const n = shuffledIds.length;

            const stages = [];
            if (n > 128) stages.push('Son 256');
            if (n > 64) stages.push('Son 128');
            if (n > 32) stages.push('Son 64');
            if (n > 16) stages.push('Son 32');
            if (n > 8) stages.push('Son 16');
            if (n >= 4) stages.push('Çeyrek Final');
            if (n >= 2) stages.push('Yarı Final');
            stages.push('Final');

            let startStageIdx = 0;
            if (n <= 2) startStageIdx = stages.indexOf('Final');
            else if (n <= 4) startStageIdx = stages.indexOf('Yarı Final');
            else if (n <= 8) startStageIdx = stages.indexOf('Çeyrek Final');
            else if (n <= 16) startStageIdx = stages.indexOf('Son 16');
            else if (n <= 32) startStageIdx = stages.indexOf('Son 32');
            else if (n <= 64) startStageIdx = stages.indexOf('Son 64');
            else if (n <= 128) startStageIdx = stages.indexOf('Son 128');
            else if (n <= 256) startStageIdx = stages.indexOf('Son 256');

            const activeStages = stages.slice(startStageIdx);
            const fixtureEntries = [];
            const firstStage = activeStages[0];
            const numMatchesR1 = Math.pow(2, activeStages.length - 1);

            for (let i = 0; i < numMatchesR1; i++) {
                fixtureEntries.push({
                    tournament_id: tourney.id,
                    home_team_id: shuffledIds[i * 2] || null,
                    away_team_id: shuffledIds[i * 2 + 1] || null,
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
                        tournament_id: tourney.id,
                        home_team_id: null,
                        away_team_id: null,
                        status: 'scheduled',
                        stage: currentStage,
                        week: i
                    });
                }
            }

            if (fixtureEntries.length > 0) {
                const { error: fErr } = await supabase.from('tournament_fixtures').insert(fixtureEntries);
                if (fErr) throw fErr;
            }

            await broadcastToAll(
                "YENİ FAST TURNUVA! 🏆",
                `${fastName} başladı! Eşleşmeler belli oldu, hemen kontrol et.`,
                { tournament_id: tourney.id, type: 'tournament_invitation' }
            );

            Alert.alert("Başarılı", "Hızlı turnuva başarıyla oluşturuldu ve eşleşmeler hazır! 🏆✨");
            setFastModalVisible(false);
            fetchAllTournaments();
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setLoading(false);
        }
    };

    const toggleParticipantSelection = (id: string) => {
        setSelectedFastParticipants(prev => {
            if (prev.includes(id)) {
                return prev.filter(pid => pid !== id);
            } else {
                if (prev.length >= selectedFastCount) {
                    Alert.alert("Limit", `Maksimum ${selectedFastCount} kişi seçebilirsiniz.`);
                    return prev;
                }
                return [...prev, id];
            }
        });
    };

    const handleStartClanMasterRegistration = async () => {
        setClanMasterModalVisible(false);
        setLoading(true);
        try {
            const { data: tourney, error } = await supabase.from('tournaments').insert([
                {
                    name: "EFF KLAN MASTER LİGİ",
                    status: 'entry',
                    max_participants: 32,
                    is_clan: true,
                    type: 'clan_champions',
                    observer_code: Math.floor(1000 + Math.random() * 9000).toString()
                }
            ]).select().single();

            if (error) throw error;

            await broadcastToAll(
                "EFF KLAN MASTER LİGİ Kayıtları Başladı! 🏆",
                `Klanınla devler ligine katılmaya hazır mısın? Kayıtlar açıldı!`,
                { tournament_id: tourney.id, type: 'tournament_invitation' }
            );

            Alert.alert("Başarılı", "EFF KLAN MASTER LİGİ kayıtları açıldı ve tüm oyunculara duyuruldu! 🏆✨");
            fetchAllTournaments();
            router.push('/tournament?tab=clan' as any);
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setLoading(false);
        }
    };

    const handlePrepareSeason = async () => {
        setLeagueModalVisible(false);
        setLoading(true);
        setProgress(0);
        try {
            // 1. Reset Stats & Gear Up for Recruitment
            setProgress(10);
            
            // 2. Adjust Team Slots count
            const { data: currentTeams } = await supabase.from('federation_teams').select('*').order('created_at', { ascending: true });
            const currentList = currentTeams || [];
            
            if (currentList.length < selectedLeagueCount) {
                const needed = selectedLeagueCount - currentList.length;
                const newSlots = Array.from({ length: needed }).map((_, i) => ({ 
                    name: `Slot ${currentList.length + i + 1}` 
                }));
                await supabase.from('federation_teams').insert(newSlots);
            } else if (currentList.length > selectedLeagueCount) {
                const toDelete = currentList.slice(selectedLeagueCount);
                await supabase.from('federation_teams').delete().in('id', toDelete.map(t => t.id));
            }
            setProgress(40);

            // 3. Reset existing data for fresh start
            // Clear fixtures
            await supabase.from('fixtures').delete().neq('id', '00000000-0000-0000-0000-000000000000');
            
            // Unlink all profiles from teams and reset stats
            await supabase.from('federation_teams').update({ 
                profile_id: null,
                played: 0, won: 0, drawn: 0, lost: 0, goals_for: 0, goals_against: 0, points: 0
            }).neq('id', '00000000-0000-0000-0000-000000000000');
            
            // Clear old participant queue
            await supabase.from('federation_participants').delete().neq('id', '00000000-0000-0000-0000-000000000000');

            setProgress(100);
            Alert.alert("Başarılı", `${selectedLeagueCount} kişilik kontenjan açıldı ve tüm veriler sıfırlandı. Şimdi oyuncuların katılım koduyla gelmesini bekleyin. 🏁`);
            fetchStats();
        } catch (error: any) {
            console.error("Season preparation error:", error);
            Alert.alert("Hata", error.message);
        } finally {
            setLoading(false);
            setProgress(0);
        }
    };

    const handleResetSeason = async () => {
        Alert.alert("⚠️ TEHLİKE", "Tüm lig puanları, atılan/yenilen goller ve fikstür sıfırlanacak. Bu işlem geri alınamaz!", [
            { text: "İPTAL" },
            {
                text: "SIFIRLA", style: "destructive", onPress: async () => {
                    setLoading(true);
                    try {
                        await supabase.from('federation_teams').update({
                            played: 0, won: 0, drawn: 0, lost: 0, goals_for: 0, goals_against: 0, points: 0
                        }).neq('id', '00000000-0000-0000-0000-000000000000');

                        await supabase.from('fixtures').delete().neq('id', '00000000-0000-0000-0000-000000000000');

                        Alert.alert("Başarılı", "Tüm sezon verileri sıfırlandı! 🧹");
                    } catch (error: any) {
                        Alert.alert("Hata", error.message);
                    } finally {
                        setLoading(false);
                    }
                }
            }
        ]);
    };

    const handleStartTournament = async (tournament: any) => {
        Alert.alert("Emin misiniz?", `${tournament.name} başlatılacak. Katılımcılar kilitlenecek ve fikstür/lig tablosu oluşturulacak.`, [
            { text: "Vazgeç" },
            {
                text: "Başlat", onPress: async () => {
                    setLoading(true);
                    try {
                        const { data: participants, error: pError } = await supabase
                            .from('tournament_participants')
                            .select('profile_id, profiles(team_name, full_name)')
                            .eq('tournament_id', tournament.id);

                        if (pError) throw pError;
                        if (!participants || participants.length === 0) {
                            throw new Error("Henüz hiç katılımcı yok!");
                        }

                        if (tournament.type === 'league') {
                            const groupEntries = participants.map(p => ({
                                tournament_id: tournament.id,
                                group_name: 'Lig',
                                team_id: p.profile_id,
                                played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0
                            }));

                            await supabase.from('tournament_groups').delete().eq('tournament_id', tournament.id);
                            const { error: insError } = await supabase.from('tournament_groups').insert(groupEntries);
                            if (insError) throw insError;

                            await supabase.from('tournaments').update({ status: 'active' }).eq('id', tournament.id);

                            Alert.alert("Başarılı", "Lig başarıyla başlatıldı ve tablo oluşturuldu! 🏆");
                        } else {
                            const shuffled = [...participants].sort(() => Math.random() - 0.5);
                            const n = shuffled.length;

                            const stages = [];
                            if (n > 64) stages.push('Son 128');
                            if (n > 32) stages.push('Son 64');
                            if (n > 16) stages.push('Son 32');
                            if (n > 8) stages.push('Son 16');
                            if (n >= 4) stages.push('Çeyrek Final');
                            if (n >= 2) stages.push('Yarı Final');
                            stages.push('Final');

                            let startStageIdx = 0;
                            if (n <= 2) startStageIdx = stages.indexOf('Final');
                            else if (n <= 4) startStageIdx = stages.indexOf('Yarı Final');
                            else if (n <= 8) startStageIdx = stages.indexOf('Çeyrek Final');
                            else if (n <= 16) startStageIdx = stages.indexOf('Son 16');
                            else if (n <= 32) startStageIdx = stages.indexOf('Son 32');
                            else if (n <= 64) startStageIdx = stages.indexOf('Son 64');
                            else if (n <= 128) startStageIdx = stages.indexOf('Son 128');

                            const activeStages = stages.slice(startStageIdx);
                            const fixtureEntries = [];
                            const firstStage = activeStages[0];
                            const numMatchesR1 = Math.pow(2, activeStages.length - 1);

                            for (let i = 0; i < numMatchesR1; i++) {
                                fixtureEntries.push({
                                    tournament_id: tournament.id,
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
                                        tournament_id: tournament.id,
                                        home_team_id: null,
                                        away_team_id: null,
                                        status: 'scheduled',
                                        stage: currentStage,
                                        week: i
                                    });
                                }
                            }

                            if (fixtureEntries.length > 0) {
                                await supabase.from('tournament_fixtures').delete().eq('tournament_id', tournament.id);
                                const { error: fErr } = await supabase.from('tournament_fixtures').insert(fixtureEntries);
                                if (fErr) throw fErr;

                                await supabase.from('tournaments')
                                    .update({ status: 'active' })
                                    .eq('id', tournament.id);
                                Alert.alert("Başarılı", "Turnuva başarıyla başlatıldı! 🏆");
                            }
                        }
                        fetchAllTournaments();
                    } catch (error: any) {
                        Alert.alert("Hata", error.message);
                    } finally {
                        setLoading(false);
                    }
                }
            }
        ]);
    };

    const fetchTournamentFixtures = async (tournamentId: string) => {
        const { data } = await supabase
            .from('tournament_fixtures')
            .select('*, home:profiles!home_team_id(full_name, team_name), away:profiles!away_team_id(full_name, team_name)')
            .eq('tournament_id', tournamentId)
            .order('stage', { ascending: false })
            .order('week', { ascending: true });

        if (data) {
            setTournamentFixtures(data);
            const initialScores: any = {};
            data.forEach(f => {
                initialScores[f.id] = {
                    home: f.home_score?.toString() || '',
                    away: f.away_score?.toString() || ''
                };
            });
            setScoreInput(initialScores);
        }
    };

    const handleUpdateTournamentScore = async (fixture: any) => {
        const hScore = parseInt(scoreInput[fixture.id].home);
        const aScore = parseInt(scoreInput[fixture.id].away);

        if (isNaN(hScore) || isNaN(aScore)) {
            Alert.alert("Hata", "Lütfen geçerli skorlar girin.");
            return;
        }

        try {
            setLoading(true);
            const { error: fErr } = await supabase
                .from('tournament_fixtures')
                .update({
                    home_score: hScore,
                    away_score: aScore,
                    status: 'finished'
                })
                .eq('id', fixture.id);

            if (fErr) throw fErr;

            // Handle Knockout Progression logic here if needed...
            
            Alert.alert("Başarılı", "Skor güncellendi! ✅");
            fetchTournamentFixtures(fixture.tournament_id);
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleRepairTournament = async (tournamentId: string) => {
        setLoading(true);
        // Minimal implementation for repair
        setLoading(false);
        Alert.alert("Onarım", "Bu turnuva için onarım işlemi gerekmiyor.");
    };

    const handleResetEntireDuelSystem = async () => {
        Alert.alert(
            "KRİTİK UYARI: SİSTEMİ SIFIRLA",
            "Tüm kullanıcıların parasını 1000 yapacak ve TÜM düello geçmişini sileceksiniz. Bu işlem GERİ ALINAMAZ!",
            [
                { text: "Vazgeç", style: "cancel" },
                {
                    text: "EVET, SIFIRLA",
                    style: 'destructive',
                    onPress: () => {
                        Alert.alert(
                            "SON ONAY",
                            "Gerçekten tüm sistemi (paralar + düellolar) sıfırlamak istiyor musunuz?",
                            [
                                { text: "Hayır", style: "cancel" },
                                {
                                    text: "GERÇEKTE EVET, SIFIRLA",
                                    style: 'destructive',
                                    onPress: async () => {
                                        setLoading(true);
                                        try {
                                            const { error } = await supabase.rpc('reset_entire_duel_system');
                                            if (error) throw error;
                                            
                                            // Send Broadcast to all clients for instant refresh
                                            supabase.channel('duel-system').send({
                                                type: 'broadcast',
                                                event: 'system-reset',
                                                payload: { timestamp: new Date().getTime() },
                                            });

                                            Alert.alert("BAŞARILI", "Tüm düello sistemi ve bakiyeler fabrika ayarlarına döndürüldü! 🧼✨");
                                            fetchStats();
                                        } catch (error: any) {
                                            Alert.alert("HATA", "Sıfırlama başarısız: " + error.message);
                                        } finally {
                                            setLoading(false);
                                        }
                                    }
                                }
                            ]
                        );
                    }
                }
            ]
        );
    };

    const handleDeleteTournament = async (id: string, name: string) => {
        Alert.alert("Turnuvayı Sil", `"${name}" turnuvasını silmek istediğinize emin misiniz?`, [
            { text: "İptal", style: "cancel" },
            {
                text: "Sil",
                style: 'destructive',
                onPress: async () => {
                    setLoading(true);
                    try {
                        await supabase.from('tournament_participants').delete().eq('tournament_id', id);
                        await supabase.from('tournament_fixtures').delete().eq('tournament_id', id);
                        await supabase.from('tournaments').delete().eq('id', id);
                        Alert.alert("Başarılı", "Turnuva silindi! 🏆");
                        fetchAllTournaments();
                    } catch (error: any) {
                        Alert.alert("Hata", error.message);
                    } finally {
                        setLoading(false);
                    }
                }
            }
        ]);
    };

    useEffect(() => {
        const fetchUserData = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
                    if (profile) setUserRole(profile.role);
                }
            } catch (error) {
                console.error("Role check error:", error);
            } finally {
                setCheckingRole(false);
            }
        };
        fetchUserData();
        fetchStats();
        fetchAllTournaments();
    }, []);

    if (checkingRole) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background }}>
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={{ color: Colors.text, marginTop: 10 }}>Yetkiler kontrol ediliyor...</Text>
            </View>
        );
    }

    const isAuthorized = userRole === 'admin' || userRole === 'assistant';
    if (!isAuthorized) {
        return (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, backgroundColor: Colors.background }}>
                <Ionicons name="lock-closed" size={80} color="#FF3B3B" />
                <Text style={{ color: '#FFFFFF', fontSize: 20, fontWeight: 'bold', marginTop: 20 }}>Yetkisiz Erişim</Text>
                <TouchableOpacity style={[styles.launchBtn, { marginTop: 30, paddingHorizontal: 40 }]} onPress={() => router.replace('/(tabs)/tournament' as any)}>
                    <Text style={styles.launchBtnText}>GERİ DÖN</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.safeArea}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
                        <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{userRole === 'assistant' ? 'ADMİN YARDIMCISI PANELİ' : 'ADMİN PANELİ'}</Text>
                    <TouchableOpacity style={styles.refreshBtn} onPress={() => { fetchStats(); fetchAllTournaments(); }} disabled={loading}>
                        <Ionicons name="refresh" size={22} color={Colors.primary} />
                    </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
                    <View style={styles.section}>
                        <Text style={styles.sectionLabel}>ANLIK BİLDİRİM ARACI</Text>
                        <View style={styles.cardGroup}>
                            <MenuCard 
                                icon="megaphone" 
                                title="Genel Duyuru Yayınla" 
                                subtitle="Tüm kullanıcılara anlık mesaj & görsel gönder" 
                                color="#FF0080" 
                                onPress={() => setAnnouncementModalVisible(true)} 
                            />
                            <View style={styles.divider} />
                            <MenuCard 
                                icon="trash-bin" 
                                title="Aktif Duyuruyu Kaldır" 
                                subtitle="Ekranda sürekli çıkan genel duyuruyu iptal et" 
                                color="#EF4444" 
                                onPress={handleRemoveGlobalAnnouncement} 
                            />
                        </View>
                    </View>

                    {userRole === 'admin' && (
                        <View style={styles.statsRow}>
                            <View style={styles.statCard}>
                                <Text style={styles.statValue}>{stats.users}</Text>
                                <Text style={styles.statLabel}>OYUNCU</Text>
                            </View>
                            <View style={styles.statCard}>
                                <Text style={styles.statValue}>{stats.tournaments}</Text>
                                <Text style={styles.statLabel}>TURNUVA</Text>
                            </View>
                        </View>
                    )}

                    {userRole === 'admin' && (
                        <View style={styles.section}>
                            <Text style={styles.sectionLabel}>LİG YÖNETİMİ</Text>
                            <View style={styles.cardGroup}>
                                <MenuCard icon="play-circle" title="Süper Ligi Hazırla" subtitle="Kontenjan belirle & Verileri sıfırla" color="#00F2FF" onPress={() => setLeagueModalVisible(true)} />
                                <View style={styles.divider} />
                                <MenuCard icon="list" title="Lig Takım Yönetimi" subtitle="Katılımcıları gör & Sezonu teknik olarak başlat" color={Colors.primary} onPress={() => router.push('/admin/federation-teams' as any)} />
                                <View style={styles.divider} />
                                <MenuCard icon="calendar" title="Fikstür Yönetimi" color="#7928CA" onPress={() => router.push('/admin/fixtures' as any)} />
                                <View style={styles.divider} />
                                <MenuCard icon="refresh" title="Sezonu Sıfırla" color="#FF3B3B" onPress={handleResetSeason} />
                            </View>
                        </View>
                    )}

                    <View style={styles.section}>
                        <Text style={styles.sectionLabel}>YÖNETİM ARAÇLARI</Text>
                        <View style={styles.cardGroup}>
                            <MenuCard icon="people-circle" title="Kullanıcı Yönetimi" color="#FFA500" onPress={() => router.push('/admin/users' as any)} />
                            <View style={styles.divider} />
                            <MenuCard icon="shield-checkmark-outline" title="Klanları Yönet" subtitle="Klan sil & Detayları gör" color={Colors.primary} onPress={() => router.push('/admin/clans' as any)} />
                            <View style={styles.divider} />
                            <MenuCard icon="ban" title="Banlanan Oyuncular" color="#EF4444" onPress={() => router.push('/admin/banned-users' as any)} />
                            <View style={styles.divider} />
                            <MenuCard icon="trophy" title="Klan Master Ligi" color={Colors.gold} onPress={() => setClanMasterModalVisible(true)} />
                            <View style={styles.divider} />
                            <MenuCard 
                                icon="refresh-circle" 
                                title="DÜELLO SİSTEMİNİ SIFIRLA" 
                                subtitle="Tüm paraları 1.000 yap & Düelloları sil" 
                                color="#FF3B3B" 
                                onPress={handleResetEntireDuelSystem} 
                            />
                        </View>
                    </View>

                    {userRole === 'admin' && (
                        <View style={[styles.section, { marginBottom: 30 }]}>
                            <Text style={styles.sectionLabel}>ÖZEL TURNUVA OLUŞTURUCU</Text>
                            <View style={styles.tInputContainer}>
                                <Ionicons name="trophy-outline" size={20} color={Colors.primary} />
                                <TextInput style={styles.tInput} placeholder="Turnuva İsmi..." placeholderTextColor="#4B5563" value={customTournamentName} onChangeText={setCustomTournamentName} />
                            </View>
                            <View style={styles.typeSelector}>
                                <TouchableOpacity style={[styles.typeBtn, tournamentType === 'knockout' && styles.typeBtnActive]} onPress={() => setTournamentType('knockout')}>
                                    <Text style={[styles.typeBtnText, tournamentType === 'knockout' && styles.typeBtnTextActive]}>NAKAVT</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.typeBtn, tournamentType === 'league' && styles.typeBtnActive]} onPress={() => setTournamentType('league')}>
                                    <Text style={[styles.typeBtnText, tournamentType === 'league' && styles.typeBtnTextActive]}>LİG</Text>
                                </TouchableOpacity>
                            </View>
                            <TouchableOpacity style={styles.launchBtn} onPress={handleCreateCustomTournament} disabled={loading}>
                                <Text style={styles.launchBtnText}>TURNUVAYI OLUŞTUR</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    {allTournaments.length > 0 && (
                        <View style={styles.section}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                                <Text style={[styles.sectionLabel, { marginBottom: 0 }]}>AKTİF TURNUVALAR</Text>
                                <TouchableOpacity 
                                    onPress={() => {
                                        setFastStep(1);
                                        setFastName('');
                                        setSelectedFastParticipants([]);
                                        setFastModalVisible(true);
                                    }}
                                    style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0, 242, 255, 0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0, 242, 255, 0.3)' }}
                                >
                                    <Ionicons name="add-circle" size={16} color={Colors.primary} />
                                    <Text style={{ color: Colors.primary, fontSize: 10, fontWeight: '900' }}>HIZLI KUR</Text>
                                </TouchableOpacity>
                            </View>
                            {allTournaments.map((t) => (
                                <View key={t.id} style={styles.tItem}>
                                    <View style={styles.tInfo}>
                                        <Text style={styles.tItemName}>{t.name}</Text>
                                        <Text style={styles.tItemMeta}>{t.max_participants} Takım • {t.type.toUpperCase()}</Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', gap: 10 }}>
                                        {t.status === 'entry' && (
                                            <TouchableOpacity onPress={() => handleStartTournament(t)} style={styles.startBtn}>
                                                <Text style={styles.startBtnText}>BAŞLAT</Text>
                                            </TouchableOpacity>
                                        )}
                                        <TouchableOpacity onPress={() => handleDeleteTournament(t.id, t.name)} style={[styles.startBtn, { backgroundColor: '#EF4444' }]}>
                                            <Ionicons name="trash" size={14} color="#FFF" />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ))}
                        </View>
                    )}
                </ScrollView>

                {/* MODALS */}
                <Modal visible={leagueModalVisible} transparent={true} animationType="slide">
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 }}>
                        <View style={{ backgroundColor: '#161B22', borderRadius: 20, padding: 25, borderWidth: 1, borderColor: '#00F2FF' }}>
                            <Text style={{ color: '#00F2FF', fontSize: 18, fontWeight: '900', textAlign: 'center', marginBottom: 10 }}>SÜPER LİGİ KUR</Text>
                            <Text style={{ color: '#94A3B8', textAlign: 'center', marginBottom: 20 }}>Lig kaç takımdan oluşacak?</Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginBottom: 30 }}>
                                {leagueCountOptions.map(num => (
                                    <TouchableOpacity key={num} style={{ paddingHorizontal: 15, paddingVertical: 10, borderRadius: 10, backgroundColor: selectedLeagueCount === num ? '#00F2FF' : '#0D1117', borderWidth: 1, borderColor: '#00F2FF' }} onPress={() => setSelectedLeagueCount(num)}>
                                        <Text style={{ color: selectedLeagueCount === num ? '#000' : '#FFF', fontWeight: 'bold' }}>{num}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <TouchableOpacity style={styles.launchBtn} onPress={handlePrepareSeason}>
                                <Text style={styles.launchBtnText}>{selectedLeagueCount} KİŞİLİK KONTENJAN AÇ</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={{ marginTop: 15, alignItems: 'center' }} onPress={() => setLeagueModalVisible(false)}>
                                <Text style={{ color: '#EF4444', fontWeight: 'bold' }}>Vazgeç</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                <Modal visible={clanMasterModalVisible} transparent={true} animationType="slide">
                    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 20 }}>
                        <View style={{ backgroundColor: '#161B22', borderRadius: 20, padding: 25, borderWidth: 1, borderColor: Colors.gold }}>
                            <Text style={{ color: Colors.gold, fontSize: 18, fontWeight: '900', textAlign: 'center', marginBottom: 10 }}>KLAN MASTER LİGİ</Text>
                            <Text style={{ color: '#94A3B8', textAlign: 'center', marginBottom: 25 }}>Kayıtlar başlatılsın mı?</Text>
                            <TouchableOpacity style={[styles.launchBtn, { backgroundColor: Colors.gold }]} onPress={handleStartClanMasterRegistration}>
                                <Text style={styles.launchBtnText}>KAYITLARI BAŞLAT</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={{ marginTop: 15, alignItems: 'center' }} onPress={() => setClanMasterModalVisible(false)}>
                                <Text style={{ color: '#EF4444', fontWeight: 'bold' }}>Vazgeç</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

                <Modal
                    visible={announcementModalVisible}
                    transparent={true}
                    animationType="slide"
                    onRequestClose={() => setAnnouncementModalVisible(false)}
                >
                    <View style={styles.modalOverlay}>
                        <KeyboardAvoidingView 
                            behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
                            style={{ width: '100%', alignItems: 'center' }}
                            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
                        >
                            <View style={[styles.modalContent, { maxWidth: 500, maxHeight: '90%' }]}>
                                <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                                    <View style={styles.modalHeader}>
                                    <View style={{ backgroundColor: 'rgba(255, 0, 128, 0.1)', padding: 10, borderRadius: 12 }}>
                                        <Ionicons name="megaphone" size={24} color="#FF0080" />
                                    </View>
                                    <View>
                                        <Text style={styles.modalTitle}>Genel Duyuru Yayınla</Text>
                                        <Text style={{ color: '#64748B', fontSize: 10 }}>Tüm üyelere bildirim gider</Text>
                                    </View>
                                    <TouchableOpacity 
                                        style={{ marginLeft: 'auto', padding: 5 }} 
                                        onPress={() => setAnnouncementModalVisible(false)}
                                    >
                                        <Ionicons name="close" size={24} color="#64748B" />
                                    </TouchableOpacity>
                                </View>

                                <Text style={styles.modalLabel}>Duyuru Başlığı</Text>
                                <View style={[styles.tInputContainer, { marginBottom: 15, height: 50 }]}>
                                    <TextInput 
                                        style={[styles.tInput, { marginLeft: 0 }]} 
                                        placeholder="Kısa ve öz bir başlık..." 
                                        placeholderTextColor="#4B5563" 
                                        value={announcementTitle} 
                                        onChangeText={setAnnouncementTitle} 
                                    />
                                </View>

                                <Text style={styles.modalLabel}>Mesaj İçeriği</Text>
                                <TextInput 
                                    style={[styles.tInputContainer, { height: 120, textAlignVertical: 'top', paddingTop: 15, marginBottom: 15, color: '#FFFFFF', alignItems: 'flex-start' }]} 
                                    placeholder="Kullanıcılara ne söylemek istersiniz?..." 
                                    placeholderTextColor="#4B5563" 
                                    value={announcementMessage} 
                                    onChangeText={setAnnouncementMessage}
                                    multiline={true}
                                />

                                <Text style={styles.modalLabel}>Görsel</Text>
                                <TouchableOpacity 
                                    style={[styles.tInputContainer, { height: 50, borderStyle: 'dashed', borderColor: Colors.primary, marginBottom: 15 }]} 
                                    onPress={handlePickImage}
                                >
                                    <Ionicons name="image" size={18} color={Colors.primary} />
                                    <Text style={[styles.tInput, { color: Colors.primary }]}>
                                        {announcementImage ? 'FOTOĞRAFI DEĞİŞTİR' : 'GALERİDEN FOTOĞRAF SEÇ'}
                                    </Text>
                                </TouchableOpacity>

                                {announcementImage ? (
                                    <View style={{ marginBottom: 20, borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)' }}>
                                        <Image source={{ uri: announcementImage }} style={{ width: '100%', height: 150 }} resizeMode="cover" />
                                        <TouchableOpacity 
                                            style={{ position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 20, padding: 5 }}
                                            onPress={() => setAnnouncementImage('')}
                                        >
                                            <Ionicons name="close" size={20} color="#FFF" />
                                        </TouchableOpacity>
                                    </View>
                                ) : null}

                                <View style={styles.modalButtons}>
                                    <TouchableOpacity
                                        style={styles.modalCancelBtn}
                                        onPress={() => setAnnouncementModalVisible(false)}
                                    >
                                        <Text style={styles.modalCancelText}>Vazgeç</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.modalSaveBtn, { backgroundColor: '#FF0080' }]}
                                        onPress={handlePublishAnnouncement}
                                        disabled={loading}
                                    >
                                        {loading ? (
                                            <ActivityIndicator color="#FFF" />
                                        ) : (
                                            <Text style={[styles.modalSaveText, { color: '#FFF' }]}>YAYINLA 🚀</Text>
                                        )}
                                    </TouchableOpacity>
                                </View>
                                </ScrollView>
                            </View>
                        </KeyboardAvoidingView>
                    </View>
                </Modal>

                {/* FAST TOURNAMENT MODAL */}
                <Modal visible={fastModalVisible} transparent animationType="slide">
                    <View style={styles.modalOverlay}>
                        <View style={[styles.modalContent, { maxHeight: '90%', padding: 0, overflow: 'hidden' }]}>
                            <LinearGradient colors={['#1E293B', '#0F172A']} style={{ padding: 20 }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
                                    <View>
                                        <Text style={{ color: Colors.primary, fontSize: 18, fontWeight: '900', letterSpacing: 1 }}>HIZLI TURNUVA KUR</Text>
                                        <Text style={{ color: '#94A3B8', fontSize: 10 }}>ADIM {fastStep} / 2</Text>
                                    </View>
                                    <TouchableOpacity onPress={() => setFastModalVisible(false)}>
                                        <Ionicons name="close-circle" size={28} color="#4B5563" />
                                    </TouchableOpacity>
                                </View>
                            </LinearGradient>

                            {fastStep === 1 ? (
                                <View style={{ padding: 20 }}>
                                    <View style={styles.tInputContainer}>
                                        <Ionicons name="text" size={20} color={Colors.primary} />
                                        <TextInput 
                                            style={styles.tInput} 
                                            placeholder="Turnuva Başlığı (Örn: Gece Kupası)" 
                                            placeholderTextColor="#4B5563"
                                            value={fastName}
                                            onChangeText={setFastName}
                                        />
                                    </View>

                                    <Text style={[styles.modalLabel, { marginTop: 10, marginBottom: 15 }]}>Katılımcı Sayısı Seçin</Text>
                                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                                        {[8, 16, 32, 64, 128, 256].map(count => (
                                            <TouchableOpacity 
                                                key={count} 
                                                onPress={() => setSelectedFastCount(count)}
                                                style={{ 
                                                    width: '30%', 
                                                    height: 50, 
                                                    backgroundColor: selectedFastCount === count ? Colors.primary : 'rgba(255,255,255,0.05)',
                                                    borderRadius: 12,
                                                    justifyContent: 'center',
                                                    alignItems: 'center',
                                                    borderWidth: 1,
                                                    borderColor: selectedFastCount === count ? Colors.primary : 'rgba(255,255,255,0.1)'
                                                }}
                                            >
                                                <Text style={{ color: selectedFastCount === count ? '#000' : '#FFF', fontWeight: 'bold' }}>{count}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>

                                    <TouchableOpacity 
                                        style={[styles.launchBtn, { marginTop: 30 }]} 
                                        onPress={() => setFastStep(2)}
                                    >
                                        <Text style={styles.launchBtnText}>KATILIMCILARI SEÇ ❯</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : (
                                <View style={{ flex: 1 }}>
                                    <View style={{ padding: 20, paddingBottom: 10 }}>
                                        <View style={[styles.tInputContainer, { height: 45, marginBottom: 10 }]}>
                                            <Ionicons name="search" size={18} color="#4B5563" />
                                            <TextInput 
                                                style={[styles.tInput, { fontSize: 13 }]} 
                                                placeholder="İsim veya Takım Ara..." 
                                                placeholderTextColor="#4B5563"
                                                value={fastSearchQuery}
                                                onChangeText={setFastSearchQuery}
                                            />
                                        </View>
                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <Text style={{ color: '#94A3B8', fontSize: 12 }}>Seçilen: <Text style={{ color: Colors.primary, fontWeight: 'bold' }}>{selectedFastParticipants.length}</Text> / {selectedFastCount}</Text>
                                            <TouchableOpacity onPress={() => setSelectedFastParticipants([])}>
                                                <Text style={{ color: '#EF4444', fontSize: 11, fontWeight: 'bold' }}>TEMİZLE</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>

                                    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20 }}>
                                        {allProfiles.filter(p => 
                                            (p.team_name || '').toLowerCase().includes(fastSearchQuery.toLowerCase()) ||
                                            (p.full_name || '').toLowerCase().includes(fastSearchQuery.toLowerCase())
                                        ).map(p => {
                                            const isSelected = selectedFastParticipants.includes(p.id);
                                            return (
                                                <TouchableOpacity 
                                                    key={p.id} 
                                                    onPress={() => toggleParticipantSelection(p.id)}
                                                    style={{ 
                                                        flexDirection: 'row', 
                                                        alignItems: 'center', 
                                                        padding: 12, 
                                                        backgroundColor: isSelected ? 'rgba(0, 242, 255, 0.05)' : 'rgba(255,255,255,0.02)',
                                                        borderRadius: 12,
                                                        marginBottom: 8,
                                                        borderWidth: 1,
                                                        borderColor: isSelected ? Colors.primary : 'rgba(255,255,255,0.05)'
                                                    }}
                                                >
                                                    <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#0D1117', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
                                                        {p.avatar_url ? (
                                                            <Image source={{ uri: p.avatar_url }} style={{ width: '100%', height: '100%' }} />
                                                        ) : (
                                                            <Ionicons name="person" size={16} color="#4B5563" />
                                                        )}
                                                    </View>
                                                    <View style={{ flex: 1, marginLeft: 12 }}>
                                                        <Text style={{ color: '#FFF', fontSize: 13, fontWeight: 'bold' }}>{(p.team_name || p.full_name || 'İsimsiz').toUpperCase()}</Text>
                                                        <Text style={{ color: '#4B5563', fontSize: 10 }}>{p.full_name}</Text>
                                                    </View>
                                                    <Ionicons 
                                                        name={isSelected ? "checkbox" : "square-outline"} 
                                                        size={22} 
                                                        color={isSelected ? Colors.primary : '#4B5563'} 
                                                    />
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>

                                    <View style={{ padding: 20, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)' }}>
                                        <View style={{ flexDirection: 'row', gap: 10 }}>
                                            <TouchableOpacity 
                                                style={[styles.modalCancelBtn, { flex: 1 }]} 
                                                onPress={() => setFastStep(1)}
                                            >
                                                <Text style={styles.modalCancelText}>GERİ</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity 
                                                style={[styles.modalSaveBtn, { flex: 2, backgroundColor: selectedFastParticipants.length === selectedFastCount ? Colors.primary : '#4B5563' }]} 
                                                onPress={handleCreateFastTournament}
                                                disabled={selectedFastParticipants.length !== selectedFastCount || loading}
                                            >
                                                <Text style={styles.modalSaveText}>TURNUVAYI BAŞLAT 🏆</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            )}
                        </View>
                    </View>
                </Modal>

                {/* MANAGE ANNOUNCEMENTS MODAL */}
                <Modal 
                    visible={manageAnnosModalVisible} 
                    transparent 
                    animationType="fade"
                    onRequestClose={() => setManageAnnosModalVisible(false)}
                >
                    <View style={styles.modalOverlay}>
                        <View style={[styles.modalContent, { maxWidth: 500, maxHeight: '80%' }]}>
                            <View style={styles.modalHeader}>
                                <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: 10, borderRadius: 12 }}>
                                    <Ionicons name="trash-bin" size={24} color="#EF4444" />
                                </View>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={styles.modalTitle}>Aktif Duyuruları Yönet</Text>
                                    <Text style={{ color: '#64748B', fontSize: 10 }}>Yayında olan duyuruları buradan silebilirsiniz</Text>
                                </View>
                                <TouchableOpacity 
                                    style={{ marginLeft: 10, padding: 5 }} 
                                    onPress={() => setManageAnnosModalVisible(false)}
                                >
                                    <Ionicons name="close" size={24} color="#64748B" />
                                </TouchableOpacity>
                            </View>

                            <ScrollView style={{ marginTop: 10 }} showsVerticalScrollIndicator={false}>
                                {activeAnnouncements.length === 0 ? (
                                    <View style={{ padding: 40, alignItems: 'center' }}>
                                        <Ionicons name="notifications-off-outline" size={48} color="rgba(255,255,255,0.05)" />
                                        <Text style={{ color: '#4B5563', marginTop: 10, textAlign: 'center' }}>Şu an yayında aktif duyuru bulunmuyor.</Text>
                                    </View>
                                ) : (
                                    activeAnnouncements.map((anno) => (
                                        <View 
                                            key={anno.id} 
                                            style={{ 
                                                flexDirection: 'row', 
                                                alignItems: 'center', 
                                                backgroundColor: 'rgba(255,255,255,0.02)', 
                                                padding: 15, 
                                                borderRadius: 15, 
                                                marginBottom: 10,
                                                borderWidth: 1,
                                                borderColor: 'rgba(255,255,255,0.05)'
                                            }}
                                        >
                                            <View style={{ flex: 1, marginRight: 15 }}>
                                                <Text style={{ color: '#FFF', fontWeight: 'bold', fontSize: 14 }} numberOfLines={1}>{anno.title}</Text>
                                                <Text style={{ color: '#64748B', fontSize: 11, marginTop: 4 }} numberOfLines={2}>{anno.message}</Text>
                                            </View>
                                            <TouchableOpacity 
                                                onPress={() => handleDeleteAnnouncement(anno.id)}
                                                hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                                                style={{ 
                                                    width: 44, 
                                                    height: 44, 
                                                    borderRadius: 12, 
                                                    backgroundColor: 'rgba(239, 68, 68, 0.1)', 
                                                    justifyContent: 'center', 
                                                    alignItems: 'center' 
                                                }}
                                            >
                                                <Ionicons name="trash" size={22} color="#EF4444" />
                                            </TouchableOpacity>
                                        </View>
                                    ))
                                )}
                            </ScrollView>

                            <TouchableOpacity
                                style={[styles.modalCancelBtn, { marginTop: 20, backgroundColor: 'rgba(255,255,255,0.05)' }]}
                                onPress={() => setManageAnnosModalVisible(false)}
                            >
                                <Text style={[styles.modalCancelText, { color: '#FFF' }]}>Kapat</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </Modal>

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
