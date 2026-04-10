import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Modal,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    Animated,
    Easing
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { handleOpenWhatsApp } from '../../utils/whatsapp';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { sendPushNotification } from '../../utils/notifications';

const styles = StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: '#000' },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' },
    header: {
        paddingTop: 50,
        paddingBottom: 25,
        borderBottomLeftRadius: 0,
        borderBottomRightRadius: 0,
    },
    headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerIcon: {
        width: 45,
        height: 45,
        borderRadius: 12,
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(245, 158, 11, 0.2)',
        marginLeft: 10,
    },
    headerIconActive: {
        borderColor: Colors.primary,
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
    },
    headerTitle: { color: '#FFF', fontSize: 20, fontWeight: '900', letterSpacing: 2 },
    balanceContainer: { alignItems: 'flex-end' },
    balanceLabel: { color: Colors.primary, fontSize: 10, fontWeight: '900' },
    balanceValue: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
    subtitle: { color: '#94A3B8', fontSize: 13, textAlign: 'center', marginTop: 10, fontWeight: '600' },
    list: { padding: 20, paddingBottom: 100 },
    duelCard: {
        borderRadius: 20,
        padding: 12,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    duelCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    userInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    cardAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center' },
    userName: { color: '#FFF', fontSize: 15, fontWeight: 'bold' },
    userTeam: { color: Colors.primary, fontSize: 11, fontWeight: '700' },
    amountBadge: { backgroundColor: 'rgba(34, 197, 94, 0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: Colors.success, flexDirection: 'row', alignItems: 'center' },
    amountText: { color: Colors.success, fontWeight: '900', fontSize: 14 },
    challengeBtn: { backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: 8, alignItems: 'center', flex: 1 },
    challengeBtnText: { color: '#000', fontWeight: '900', fontSize: 13 },
    cardActionRow: { flexDirection: 'row', gap: 10 },
    actionBtn: { flex: 1, borderRadius: 12, paddingVertical: 8, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
    playBtn: { backgroundColor: Colors.primary },
    playBtnText: { color: '#000', fontWeight: '900', fontSize: 12 },
    writeBtn: { backgroundColor: '#22C55E', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    writeBtnText: { color: '#FFF', fontWeight: '900', fontSize: 12 },
    vsContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', paddingVertical: 10 },
    vsPlayer: { alignItems: 'center', flex: 1 },
    vsName: { color: '#FFF', fontSize: 13, fontWeight: 'bold', marginTop: 8, textAlign: 'center' },
    vsTeam: { color: Colors.primary, fontSize: 10, fontWeight: '700', marginTop: 2 },
    vsBadge: { alignItems: 'center', gap: 4, paddingHorizontal: 5 },
    vsText: { color: Colors.primary, fontWeight: '900', fontSize: 20, fontStyle: 'italic' },
    vsAmountBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(245, 158, 11, 0.1)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    vsAmountText: { color: '#F59E0B', fontSize: 10, fontWeight: '900' },
    timerBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255, 255, 255, 0.05)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1, borderColor: 'rgba(0, 194, 255, 0.2)', marginBottom: 4 },
    timerText: { color: Colors.primary, fontSize: 11, fontWeight: '800', fontVariant: ['tabular-nums'] },
    emptyView: { alignItems: 'center', marginTop: 100 },
    emptyText: { color: '#64748B', marginTop: 15, fontSize: 16 },
    rankItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: 'rgba(30,31,59,0.4)',
        padding: 15,
        borderRadius: 15,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.03)',
    },
    rankLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    rankNumber: { color: Colors.primary, fontWeight: '900', width: 25 },
    rankAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    rankAvatarImg: { width: '100%', height: '100%', borderRadius: 16 },
    rankName: { color: '#F1F5F9', fontWeight: 'bold', fontSize: 14 },
    rankBalance: { color: '#FFF', fontWeight: '900' },
    fab: { position: 'absolute', bottom: 30, right: 30, width: 64, height: 64, borderRadius: 32, elevation: 8, shadowColor: Colors.primary, shadowOpacity: 0.3, shadowRadius: 10 },
    fabGradient: { flex: 1, borderRadius: 32, justifyContent: 'center', alignItems: 'center' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', padding: 25 },
    modalContent: { backgroundColor: '#1E293B', borderRadius: 30, padding: 0, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)', backgroundColor: 'rgba(255,255,255,0.02)' },
    modalTitle: { color: '#FFF', fontSize: 20, fontWeight: '900', letterSpacing: 1, textAlign: 'center' },
    modalLabel: { color: Colors.primary, fontSize: 13, fontWeight: '900', marginBottom: 15, textAlign: 'center', letterSpacing: 1 },
    modalMessage: { color: '#F1F5F9', fontSize: 15, textAlign: 'center', lineHeight: 22, fontWeight: '600' },
    modalAmountBadge: { 
        backgroundColor: 'rgba(245, 158, 11, 0.15)', 
        paddingHorizontal: 22, 
        paddingVertical: 12, 
        borderRadius: 20, 
        borderWidth: 1.5, 
        borderColor: '#F59E0B', 
        flexDirection: 'row', 
        alignItems: 'center', 
        shadowColor: '#F59E0B',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
        elevation: 8,
        marginVertical: 15
    },
    modalAmountText: { color: '#FFF', fontSize: 28, fontWeight: '900', textShadowColor: 'rgba(245, 158, 11, 0.5)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 },
    amountSelector: { flexDirection: 'row', gap: 8, justifyContent: 'space-between', marginBottom: 5 },
    amountChip: { 
        flex: 1,
        paddingVertical: 12, 
        borderRadius: 12, 
        backgroundColor: 'rgba(255,255,255,0.05)', 
        borderWidth: 1, 
        borderColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'center'
    },
    amountChipActive: { 
        backgroundColor: 'rgba(0, 242, 255, 0.1)', 
        borderColor: Colors.primary 
    },
    amountChipText: { color: '#64748B', fontWeight: 'bold', fontSize: 15 },
    amountChipTextActive: { color: Colors.primary },
    modalHint: { color: '#64748B', fontSize: 11, marginTop: 15, textAlign: 'center' },
    modalButtons: { flexDirection: 'row', gap: 15, marginTop: 25 },
    modalBtnCancel: { flex: 1, paddingVertical: 15, alignItems: 'center', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)' },
    modalBtnConfirm: { flex: 1, paddingVertical: 15, alignItems: 'center', borderRadius: 12, backgroundColor: Colors.primary },
    modalBtnText: { color: '#FFF', fontWeight: '900' },
    premiumIconCircle: { 
        width: 80, 
        height: 80, 
        borderRadius: 40, 
        backgroundColor: 'rgba(0, 194, 255, 0.1)', 
        justifyContent: 'center', 
        alignItems: 'center', 
        borderWidth: 1.5, 
        borderColor: 'rgba(0, 194, 255, 0.3)',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.4,
        shadowRadius: 15,
        elevation: 10
    },
    resultContainer: { padding: 20 },
    scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 30 },
    scoreInputGroup: { flex: 1, alignItems: 'center' },
    scoreTeamName: { color: '#94A3B8', fontSize: 12, marginBottom: 8, fontWeight: '700' },
    scoreInput: { backgroundColor: 'rgba(255,255,255,0.05)', width: 60, height: 60, borderRadius: 15, textAlign: 'center', color: '#FFF', fontSize: 24, fontWeight: '900', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    scoreVsText: { color: Colors.primary, fontSize: 30, fontWeight: '900', marginHorizontal: 15 },
    uploadBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0, 194, 255, 0.05)', borderStyle: 'dashed', borderWidth: 1, borderColor: Colors.primary, padding: 20, borderRadius: 15, marginBottom: 20 },
    uploadBtnText: { color: Colors.primary, fontWeight: '800', marginLeft: 10 },
    imagePreviewContainer: { marginBottom: 20, borderRadius: 15, overflow: 'hidden', height: 180, position: 'relative' },
    imagePreview: { width: '100%', height: '100%' },
    imageRemoveBtn: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.5)', padding: 8, borderRadius: 20 },
    submitBtn: { backgroundColor: Colors.primary, padding: 18, borderRadius: 15, alignItems: 'center' },
    submitBtnText: { color: '#000', fontWeight: '900', fontSize: 14 },
    winnersSection: { marginBottom: 20 },
    sectionTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, paddingHorizontal: 5 },
    sectionTitle: { color: Colors.primary, fontSize: 13, fontWeight: '900', letterSpacing: 1.5 },
    winnerCard: {
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        borderRadius: 18,
        padding: 12,
        marginRight: 12,
        alignItems: 'center',
        width: 100,
        borderWidth: 1,
        borderColor: 'rgba(245, 158, 11, 0.2)',
    },
    winnerAvatarContainer: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
        borderWidth: 2,
        borderColor: '#F59E0B',
        overflow: 'hidden'
    },
    winnerAvatarImg: { width: '100%', height: '100%' },
    winnerName: { color: '#FFF', fontSize: 10, fontWeight: 'bold', marginBottom: 4 },
    // Fast Tournament Styles
    fastTournamentsContainer: { marginBottom: 20, paddingHorizontal: 5 },
    fastTournamentsTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 5 },
    fastTournamentsTitle: { color: Colors.gold, fontSize: 13, fontWeight: '900', letterSpacing: 1.5 },
    fastCard: {
        backgroundColor: 'rgba(30, 41, 59, 0.6)',
        borderRadius: 20,
        padding: 12,
        marginRight: 15,
        width: 160,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.15)',
        shadowColor: Colors.primary,
        shadowOpacity: 0.1,
        shadowRadius: 10,
    },
    fastCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    fastParticipantBadge: { backgroundColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
    fastParticipantText: { color: '#94A3B8', fontSize: 9, fontWeight: 'bold' },
    fastTournamentName: { color: '#FFF', fontSize: 13, fontWeight: 'bold', marginBottom: 12, height: 32 },
    fastJoinBtn: { backgroundColor: Colors.primary, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
    fastJoinBtnText: { color: '#000', fontWeight: '900', fontSize: 11 },
    modalWinnerItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.05)',
    },
    tabBar: {
        flexDirection: 'row',
        backgroundColor: '#0F172A',
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        paddingBottom: 5,
        borderWidth: 1,
        borderTopWidth: 0,
        borderColor: 'rgba(255,255,255,0.05)',
        overflow: 'hidden'
    },
    tabButton: {
        flex: 1,
        paddingVertical: 15,
        alignItems: 'center',
        justifyContent: 'center',
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    tabButtonActive: {
        borderBottomColor: Colors.primary,
        backgroundColor: 'rgba(0, 242, 255, 0.05)',
    },
    tabText: {
        color: '#64748B',
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 1
    },
    tabTextActive: {
        color: Colors.primary,
    },
});

// Countdown Timer Component
const CountdownTimer = ({ matchedAt }: { matchedAt: string }) => {
    const [timeLeft, setTimeLeft] = React.useState<string>('59:00');
    const [isExpired, setIsExpired] = React.useState(false);

    React.useEffect(() => {
        const calculateTime = () => {
            const start = new Date(matchedAt).getTime();
            const now = new Date().getTime();
            const diffInSeconds = Math.floor((now - start) / 1000);
            const totalSeconds = 59 * 60; // 59 minutes
            const remaining = totalSeconds - diffInSeconds;

            if (remaining <= 0) {
                setTimeLeft('00:00');
                setIsExpired(true);
                return;
            }

            const minutes = Math.floor(remaining / 60);
            const seconds = remaining % 60;
            setTimeLeft(`${minutes < 10 ? '0' : ''}${minutes}:${seconds < 10 ? '0' : ''}${seconds}`);
        };

        calculateTime();
        const interval = setInterval(calculateTime, 1000);
        return () => clearInterval(interval);
    }, [matchedAt]);

    return (
        <View style={[styles.timerBadge, isExpired && { borderColor: '#EF4444' }]}>
            <Ionicons name="time-outline" size={12} color={isExpired ? '#EF4444' : Colors.primary} style={{ marginRight: 4 }} />
            <Text style={[styles.timerText, isExpired && { color: '#EF4444' }]}>{timeLeft}</Text>
        </View>
    );
};

// Mock veriler (Sistem kurulana kadar görünüm için)
const MOCK_DUELS = [
    { id: '1', creator_name: 'Behlül Arslan', amount: 500, team: 'GALATASARAY', avatar: null },
    { id: '2', creator_name: 'Mert Demir', amount: 200, team: 'FENERBAHÇE', avatar: null },
    { id: '3', creator_name: 'Selin Yılmaz', amount: 1000, team: 'BEŞİKTAŞ', avatar: null },
];

export default function DuelScreen() {
    const router = useRouter();
    const [viewMode, setViewMode] = useState<'duels' | 'history' | 'management' | 'leaderboard'>('duels');
    const [balance, setBalance] = useState(1000);
    const [loading, setLoading] = useState(true);
    const [isAdmin, setIsAdmin] = useState(false);
    const [duels, setDuels] = useState<any[]>([]);
    const [managementDuels, setManagementDuels] = useState<any[]>([]);
    const [approvedDuels, setApprovedDuels] = useState<any[]>([]);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [duelAmount, setDuelAmount] = useState('100');
    const [memberCount, setMemberCount] = useState(67);
    const [leaderboard, setLeaderboard] = useState<any[]>([]);
    const [showJoinConfirmModal, setShowJoinConfirmModal] = useState(false);
    const [selectedDuelForJoin, setSelectedDuelForJoin] = useState<any>(null);
    const [isJoining, setIsJoining] = useState(false);
    const [currentUserId, setCurrentUserId] = useState<string | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [alertConfig, setAlertConfig] = useState<{
        visible: boolean;
        title: string;
        message: string;
        type: 'success' | 'error' | 'confirm' | 'info';
        buttons: Array<{
            text: string;
            onPress: () => void;
            style?: 'default' | 'cancel' | 'destructive';
        }>;
    }>({
        visible: false,
        title: '',
        message: '',
        type: 'info',
        buttons: []
    });

    // Skor ve Kanıt State'leri
    const [showResultModal, setShowResultModal] = useState(false);
    const [selectedDuelForResult, setSelectedDuelForResult] = useState<any>(null);
    const [creatorScore, setCreatorScore] = useState('');
    const [opponentScore, setOpponentScore] = useState('');
    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState(1);
    const [viewingProofUrl, setViewingProofUrl] = useState<string | null>(null);
    const [pendingApprovalCount, setPendingApprovalCount] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Kupa Animasyonu için Animated Değeri
    const trophyScale = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        const startAnimation = () => {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(trophyScale, {
                        toValue: 1.2,
                        duration: 1500,
                        easing: Easing.inOut(Easing.ease),
                        useNativeDriver: true,
                    }),
                    Animated.timing(trophyScale, {
                        toValue: 1,
                        duration: 1500,
                        easing: Easing.inOut(Easing.ease),
                        useNativeDriver: true,
                    }),
                ])
            ).start();
        };

        startAnimation();
    }, []);

    // Müzik Ref'leri
    const soundRef = useRef<Audio.Sound | null>(null);
    const isFocusedRef = useRef(false);

    useFocusEffect(
        useCallback(() => {
            isFocusedRef.current = true;
            let fadeInterval: any = null;
            
            async function playMusic() {
                try {
                    // Ses ayarlarını yap
                    await Audio.setAudioModeAsync({
                        playsInSilentModeIOS: true,
                        staysActiveInBackground: false,
                        shouldDuckAndroid: true,
                    });

                    // Eğer fonksiyon çalışana kadar kullanıcı sayfadan çıktıysa başlama
                    if (!isFocusedRef.current) return;

                    const { sound } = await Audio.Sound.createAsync(
                        require('../../assets/audio/duel_bg.mp3'),
                        { shouldPlay: true, isLooping: true, volume: 0.5 }
                    );
                    
                    soundRef.current = sound;
                    console.log("Background music started on focus.");
                } catch (error) {
                    console.log("Background music failed.", error);
                }
            }

            playMusic();

            return () => {
                isFocusedRef.current = false;
                if (fadeInterval) clearInterval(fadeInterval);
                
                const cleanupSound = async () => {
                    if (soundRef.current) {
                        const sound = soundRef.current;
                        soundRef.current = null; // Hemen null yap ki yeni ses başlamasın
                        try {
                            // Sesi durdur ve temizle
                            await sound.stopAsync();
                            await sound.unloadAsync();
                            console.log("Background music stopped and unloaded.");
                        } catch (e) {
                            console.log("Error during music cleanup:", e);
                        }
                    }
                };
                cleanupSound();
            };
        }, [])
    );

    useEffect(() => {
        fetchInitialData();

        // Realtime aboneliğini optimize et
        let refreshTimeout: any = null;
        const debouncedRefresh = () => {
            if (refreshTimeout) clearTimeout(refreshTimeout);
            refreshTimeout = setTimeout(() => {
                if (isFocusedRef.current) fetchInitialData(true); // 'true' parametresi sessiz yenileme sağlar
            }, 300);
        };

        const subscription = supabase
            .channel('duel-system')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'duels' },
                () => debouncedRefresh()
            )
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'profiles' },
                () => debouncedRefresh()
            )
            .on(
                'broadcast',
                { event: 'system-reset' },
                () => debouncedRefresh()
            )
            .subscribe();

        return () => {
            subscription.unsubscribe();
            if (refreshTimeout) clearTimeout(refreshTimeout);
        };
    }, []);

    const fetchInitialData = async (silent = false) => {
        if (!silent) setLoading(viewMode === 'duels' && !duels.length);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) {
                setLoading(false);
                return;
            }

            setCurrentUserId(user.id);
            console.log("Checking permissions for User ID:", user.id);

            // 1. KULLANICI YETKİSİNİ ÇEK (Mevcut 'role' sütununu kullanarak)
            const { data: roleData } = await supabase
                .from('profiles')
                .select('role')
                .eq('id', user.id)
                .single();
            
            const roleVal = roleData?.role?.toLowerCase() || '';
            const isSuperAdmin = roleVal.includes('admin') || roleVal.includes('yönetici') || roleVal.includes('fede');
            const isAssistant = roleVal.includes('assistant') || roleVal.includes('yardımcı');
            
            setIsAdmin(isSuperAdmin || isAssistant);

            // 2. BAKİYE VE PROFİL BİLGİLERİ
            const { data: profile } = await supabase
                .from('profiles')
                .select('virtual_balance')
                .eq('id', user.id)
                .single();
            if (profile) setBalance(profile.virtual_balance || 0);

            // 3. İSTATİSTİKLER VE DİĞER VERİLER
            const { count } = await supabase.from('profiles').select('*', { count: 'exact', head: true });
            if (count !== null) setMemberCount(count);

            // Aktif ve eşleşmiş düelloları çek
            const { data: duelData } = await supabase
                .from('duels')
                .select(`
                    *,
                    creator:profiles!creator_id(full_name, team_name, avatar_url, phone_number, push_token),
                    opponent:profiles!opponent_id(full_name, team_name, avatar_url, phone_number, push_token)
                `)
                .or(`status.eq.open,status.eq.matched,status.eq.finished,creator_id.eq.${user?.id},opponent_id.eq.${user?.id}`)
                .order('created_at', { ascending: false });
            
            console.log("Fetched duels count:", duelData?.length);
            if (duelData) {
                const formattedDuels = duelData
                    .filter(d => d.status === 'open' || d.status === 'matched' || d.status === 'finished')
                    .map(d => ({
                        id: d.id,
                        creator_id: d.creator_id,
                        opponent_id: d.opponent_id,
                        creator_name: d.creator?.full_name || 'İsimsiz',
                        creator_team: d.creator?.team_name || 'TAKIMSIZ',
                        creator_avatar: d.creator?.avatar_url,
                        creator_phone: d.creator?.phone_number,
                        creator_push_token: d.creator?.push_token,
                        opponent_name: d.opponent?.full_name || 'İsimsiz',
                        opponent_team: d.opponent?.team_name || 'TAKIMSIZ',
                        opponent_avatar: d.opponent?.avatar_url,
                        opponent_phone: d.opponent?.phone_number,
                        amount: d.amount,
                        status: d.status,
                        matched_at: d.matched_at,
                        created_at: d.created_at
                    }))
                    .sort((a, b) => {
                        // finished (onay bekleyen) olanları en başa al
                        if (a.status === 'finished' && b.status !== 'finished') return -1;
                        if (a.status !== 'finished' && b.status === 'finished') return 1;
                        // Kendi içlerinde en yeni en üstte kalacak şekilde (created_at desc)
                        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
                    });
                
                console.log("Formatted and sorted duels statuses:", formattedDuels.map(f => f.status));
                setDuels(formattedDuels);
            }

            // Tüm üyeleri sıralı olarak çek ( limit kaldırıldı )
            const { data: lb } = await supabase
                .from('profiles')
                .select('id, full_name, team_name, virtual_balance, avatar_url')
                .order('virtual_balance', { ascending: false });
            
            if (lb) setLeaderboard(lb);

            // Yönetim için: Bitmiş (Onay Bekleyen) veya Süresi Dolmuş/Devam Eden maçları çek
            const { data: mgmtData } = await supabase
                .from('duels')
                .select(`
                    id, creator_id, opponent_id, amount, status, creator_score, opponent_score, proof_url, matched_at,
                    creator:profiles!creator_id(full_name, team_name, avatar_url, push_token),
                    opponent:profiles!opponent_id(full_name, team_name, avatar_url, push_token)
                `)
                .in('status', ['finished', 'matched'])
                .order('updated_at', { ascending: false })
                .limit(40);

            if (mgmtData) {
                const MATCH_TIMEOUT_MS = 59 * 60 * 1000; // 59 dakika
                const now = Date.now();

                // Sadece aksiyon gereken maçları göster:
                // 1. 'finished'  → skor gönderilmiş, onay bekliyor
                // 2. 'matched'   → 59 dk geçmiş (süresi dolmuş), hâlâ skor yok
                const filtered = mgmtData.filter(d => {
                    if (d.status === 'finished') return true;
                    if (d.status === 'matched' && d.matched_at) {
                        const elapsed = now - new Date(d.matched_at).getTime();
                        return elapsed >= MATCH_TIMEOUT_MS;
                    }
                    return false;
                });

                const pendingCount = filtered.filter(d => d.status === 'finished').length;
                setPendingApprovalCount(pendingCount);

                setManagementDuels(filtered.map(d => ({
                    id: d.id,
                    creator_id: d.creator_id,
                    opponent_id: d.opponent_id,
                    creator_name: d.creator?.full_name || 'İsimsiz',
                    creator_team: d.creator?.team_name || 'TAKIMSIZ',
                    creator_avatar: d.creator?.avatar_url,
                    creator_push_token: d.creator?.push_token,
                    opponent_name: d.opponent?.full_name || 'İsimsiz',
                    opponent_team: d.opponent?.team_name || 'TAKIMSIZ',
                    opponent_avatar: d.opponent?.avatar_url,
                    opponent_push_token: d.opponent?.push_token,
                    creator_score: d.creator_score,
                    opponent_score: d.opponent_score,
                    amount: d.amount,
                    status: d.status,
                    proof_url: d.proof_url,
                    matched_at: d.matched_at
                })));
            }


            // Son 20 Maç için: Sadece Onaylanmış (Bitmiş Sayılan) maçları çek
            const { data: approvedData } = await supabase
                .from('duels')
                .select(`
                    id, creator_id, opponent_id, amount, status, creator_score, opponent_score, proof_url,
                    creator:profiles!creator_id(full_name, team_name, avatar_url),
                    opponent:profiles!opponent_id(full_name, team_name, avatar_url)
                `)
                .eq('status', 'approved')
                .order('updated_at', { ascending: false })
                .limit(20);

            if (approvedData) {
                setApprovedDuels(approvedData.map(d => ({
                    id: d.id,
                    creator_name: d.creator?.full_name || 'İsimsiz',
                    creator_team: d.creator?.team_name || 'TAKIMSIZ',
                    creator_avatar: d.creator?.avatar_url,
                    opponent_name: d.opponent?.full_name || 'İsimsiz',
                    opponent_team: d.opponent?.team_name || 'TAKIMSIZ',
                    opponent_avatar: d.opponent?.avatar_url,
                    creator_score: d.creator_score,
                    opponent_score: d.opponent_score,
                    amount: d.amount,
                    status: d.status,
                    proof_url: d.proof_url
                })));
            }
        } catch (err: any) {
            console.log(err);
        } finally {
            setLoading(false);
        }
    };
    
    // YENI PREMIUM DOĞRULAMA FONKSİYONLARI
    const confirmCreateDuel = async (amt: number, userId: string) => {
        setIsProcessing(true);
        try {
            const { error } = await supabase.from('duels').insert({
                creator_id: userId,
                amount: amt,
                status: 'open'
            });

            if (error) throw error;

            // Bakiyeyi düşür
            const { error: balanceError } = await supabase
                .from('profiles')
                .update({ virtual_balance: balance - amt })
                .eq('id', userId);

            if (balanceError) throw balanceError;

            // INSERT işlemlerindeki olası veritabanı yansıma gecikmesini (Postgres delay) 
            // tamamen önlemek ve eş zamanlılığı garantilemek için doğrudan kanala sinyal yolluyoruz:
            supabase.channel('duel-system').send({
                type: 'broadcast',
                event: 'system-reset',
                payload: { action: 'new_duel_created' }
            }).catch(e => console.log("Broadcast failed but operation succeeded:", e));

            setShowCreateModal(false);
            fetchInitialData();
            
            setAlertConfig({
                visible: true,
                title: 'BAŞARILI ✅',
                message: 'Düellonuz havuzda yayınlandı! Bir rakip bekliyor...',
                type: 'success',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
        } catch (error: any) {
            setAlertConfig({
                visible: true,
                title: 'HATA ❌',
                message: 'Düello açılırken bir sorun oluştu: ' + error.message,
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleCreateDuel = async () => {
        const amt = parseInt(duelAmount);
        if (isNaN(amt) || amt < 100 || amt > 500) {
            setAlertConfig({
                visible: true,
                title: 'HATA ❌',
                message: 'Lütfen geçerli bir miktar seçin.',
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
            return;
        }
        if (amt > balance) {
            setAlertConfig({
                visible: true,
                title: 'YETERSİZ BAKİYE',
                message: 'Bu düelloyu başlatmak için yeterli COIN bulunmuyor.',
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
            return;
        }

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            setAlertConfig({
                visible: true,
                title: 'OTURUM GEREKLİ',
                message: 'Oturum açmanız gerekiyor.',
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
            return;
        }

        setAlertConfig({
            visible: true,
            title: 'DÜELLO ONAYI',
            message: `${amt} COIN miktarında bir düello başlatmak istiyor musunuz?`,
            type: 'confirm',
            buttons: [
                { text: 'VAZGEÇ', onPress: () => {}, style: 'cancel' },
                { text: 'ONAYLA', onPress: () => confirmCreateDuel(amt, user.id) }
            ]
        });
    };

    const confirmJoinDuel = async () => {
        if (!selectedDuelForJoin) return;
        setIsJoining(true);
        console.log("Attempting to join duel:", selectedDuelForJoin.id);

        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Oturum açılmadı.");
            console.log("User ID joining:", user.id);

            // Status: matched ve opponent_id güncelle
            const { data: updateData, error: matchError } = await supabase.from('duels')
                .update({
                    opponent_id: user.id,
                    status: 'matched',
                    matched_at: new Date().toISOString()
                })
                .eq('id', selectedDuelForJoin.id)
                .eq('status', 'open')
                .select();

            if (matchError) {
                console.error("Match update error:", matchError);
                throw matchError;
            }
            
            console.log("Update response data:", updateData);

            if (!updateData || updateData.length === 0) {
                throw new Error("Düello güncellenemedi. Başkası kapmış olabilir veya yetki sorunu (RLS) var.");
            }

            // 1. Güncel bakiyeyi tekrar sorgula (Senkronizasyon hatasını önlemek için)
            const { data: profileData, error: profileError } = await supabase
                .from('profiles')
                .select('virtual_balance, team_name')
                .eq('id', user.id)
                .single();

            if (profileError || !profileData) {
                throw new Error("Profil bilgileri alınamadı.");
            }

            const currentBalance = profileData.virtual_balance;
            const joiningTeamName = profileData.team_name || 'Bir rakip';

            if (currentBalance < selectedDuelForJoin.amount) {
                throw new Error("Bakiyeniz yetersiz.");
            }

            // 2. Bakiyeyi düşür
            const { error: balanceError } = await supabase
                .from('profiles')
                .update({ virtual_balance: currentBalance - selectedDuelForJoin.amount })
                .eq('id', user.id);

            if (balanceError) {
                console.error("Balance update error:", balanceError);
                throw balanceError;
            }

            // 3. Kurucuya (Creator) bildirim gönder
            try {
                await supabase.from('notifications').insert({
                    user_id: selectedDuelForJoin.creator_id,
                    title: 'Düello Eşleşti! ⚔️',
                    message: `${joiningTeamName} meydan okumanı kabul etti. Maç başladı!`,
                    type: 'duel_match'
                });
                console.log("Notification record inserted to database for creator:", selectedDuelForJoin.creator_id);

                // 4. GERÇEK PUSH BİLDİRİMİ GÖNDER
                if (selectedDuelForJoin.creator_push_token) {
                    await sendPushNotification({
                        to: selectedDuelForJoin.creator_push_token,
                        title: 'Düello Eşleşti! ⚔️',
                        body: `${joiningTeamName} meydan okumanı kabul etti. Maç başladı!`,
                        data: { duel_id: selectedDuelForJoin.id, type: 'duel_match' }
                    });
                }
            } catch (notifyErr) {
                console.error("Error sending notification:", notifyErr);
                // Bildirim hatası eşleşmeyi iptal etmesin, sessizce logla
            }

            console.log("Join successful, refreshing...");
            // Optimistik güncelleme veya fetch
            setShowJoinConfirmModal(false);
            setSelectedDuelForJoin(null);

            // TÜM KULLANICILARA ANLIK BİLDİR (Broadcast)
            supabase.channel('duel-system').send({
                type: 'broadcast',
                event: 'system-reset',
                payload: { action: 'duel_matched', id: selectedDuelForJoin.id }
            }).catch(e => console.log("Broadcast failed:", e));

            fetchInitialData(true);
            
        } catch (error: any) {
            console.error("Catch error in confirmJoinDuel:", error);
            setAlertConfig({
                visible: true,
                title: 'HATA ❌',
                message: 'Eşleşme tamamlanamadı: ' + error.message,
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
        } finally {
            setIsJoining(false);
        }
    };

    const handleJoinDuel = async (duel: any) => {
        if (duel.amount > balance) {
            setAlertConfig({
                visible: true,
                title: 'YETERSİZ BAKİYE ❌',
                message: 'Bu düelloya katılmak için bakiyeniz yetersiz.',
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
            return;
        }

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            setAlertConfig({
                visible: true,
                title: 'OTURUM GEREKLİ ❌',
                message: 'Oturum açmanız gerekiyor.',
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
            return;
        }

        if (user.id === duel.creator_id) {
            setAlertConfig({
                visible: true,
                title: 'YASAK İŞLEM ❌',
                message: 'Kendi açtığınız düelloya meydan okuyamazsınız.',
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
            return;
        }

        setSelectedDuelForJoin(duel);
        setShowJoinConfirmModal(true);
    };

    // handleJoinDuel logic remains the same (already fetches fresh balance)

    const pickImage = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: false,
            quality: 0.8,
            base64: true,
        });

        if (!result.canceled) {
            setSelectedImage(result.assets[0].uri);
        }
    };

    const handleSubmitResult = async () => {
        if (!creatorScore || !opponentScore || !selectedImage) {
            setAlertConfig({
                visible: true,
                title: 'EKSİK BİLGİ ❌',
                message: 'Lütfen skorları girin ve kanıt fotoğrafını yükleyin.',
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
            return;
        }

        setIsSubmitting(true);
        try {
            const fileName = `${selectedDuelForResult.id}_${Date.now()}.jpg`;
            const filePath = `proofs/${fileName}`;
            
            const response = await fetch(selectedImage);
            const blob = await response.blob();
            const reader = new FileReader();
            
            const base64Data = await new Promise((resolve) => {
                reader.onloadend = () => resolve(reader.result?.toString().split(',')[1]);
                reader.readAsDataURL(blob);
            });

            const { error: uploadError } = await supabase.storage
                .from('duel-proofs')
                .upload(filePath, decode(base64Data as string), {
                    contentType: 'image/jpeg'
                });

            if (uploadError) throw uploadError;

            const { data } = supabase.storage
                .from('duel-proofs')
                .getPublicUrl(filePath);

            const { error: updateError } = await supabase.from('duels')
                .update({
                    status: 'finished',
                    creator_score: parseInt(creatorScore),
                    opponent_score: parseInt(opponentScore),
                    proof_url: data.publicUrl
                })
                .eq('id', selectedDuelForResult.id);

            if (updateError) throw updateError;

            setAlertConfig({
                visible: true,
                title: 'BAŞARILI ✅',
                message: "Maç sonucu başarıyla kaydedildi. Tebrikler!",
                type: 'success',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
            setShowResultModal(false);
            setSelectedDuelForResult(null);
            setCreatorScore('');
            setOpponentScore('');
            setSelectedImage(null);
            fetchInitialData();
        } catch (error: any) {
            setAlertConfig({
                visible: true,
                title: 'HATA ❌',
                message: "Sonuç gönderilemedi: " + error.message,
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleApproveDuel = async (duel: any) => {
        if (!isAdmin) {
            setAlertConfig({
                visible: true,
                title: 'YETKİSİZ İŞLEM',
                message: 'Bu işlemi yapma yetkiniz bulunmamaktadır.',
                type: 'error',
                buttons: [{ text: 'TAMAM', onPress: () => {} }]
            });
            return;
        }

        setAlertConfig({
            visible: true,
            title: 'MAÇI ONAYLA',
            message: 'Bu maç sonucunu onaylıyor musun? Onayladığında kazanan tarafa ödülü sunucu tarafında güvenli bir şekilde yüklenecektir.',
            type: 'confirm',
            buttons: [
                { text: 'VAZGEÇ', onPress: () => {}, style: 'cancel' },
                { 
                    text: 'EVET, ONAYLA', 
                    onPress: async () => {
                        if (isProcessing) return;
                        setIsProcessing(true);
                        try {
                            const { error } = await supabase.rpc('approve_duel', { p_duel_id: duel.id });
                            if (error) throw error;

                            // Push Bildirimleri Gönder (FCM/Expo)
                            const prize = duel.amount * 2;
                            const winnerId = (duel.creator_score || 0) > (duel.opponent_score || 0) ? duel.creator_id : duel.opponent_id;
                            const loserId = (duel.creator_score || 0) > (duel.opponent_score || 0) ? duel.opponent_id : duel.creator_id;
                            
                            // Detaylı push yönetimi (Tokenlar fetchInitialData ile gelmişti)
                            if (winnerId === duel.creator_id) {
                                if (duel.creator_push_token) sendPushNotification(duel.creator_push_token, 'TEBRİKLER! 🏆', `${duel.amount} COIN'lik düelloyu kazandınız!`);
                                if (duel.opponent_push_token) sendPushNotification(duel.opponent_push_token, 'Maç Sonucu ⚽', `Düelloyu kaybettiniz. Bir sonrakine başarılar!`);
                            } else {
                                if (duel.opponent_push_token) sendPushNotification(duel.opponent_push_token, 'TEBRİKLER! 🏆', `${duel.amount} COIN'lik düelloyu kazandınız!`);
                                if (duel.creator_push_token) sendPushNotification(duel.creator_push_token, 'Maç Sonucu ⚽', `Düelloyu kaybettiniz. Bir sonrakine başarılar!`);
                            }

                            setAlertConfig({
                                visible: true,
                                title: 'BAŞARILI ✅',
                                message: `Maç güvenli bir şekilde onaylandı ve bakiye güncellendi.`,
                                type: 'success',
                                buttons: [{ text: 'TAMAM', onPress: () => {} }]
                            });
                            fetchInitialData();
                        } catch (err: any) {
                            setAlertConfig({
                                visible: true,
                                title: 'HATA ❌',
                                message: err.message,
                                type: 'error',
                                buttons: [{ text: 'TAMAM', onPress: () => {} }]
                            });
                        } finally {
                            setIsProcessing(false);
                        }
                    }
                }
            ]
        });
    };

    const handleAdminCancelDuel = async (duel: any) => {
        if (!isAdmin) return;

        setAlertConfig({
            visible: true,
            title: 'MAÇI İPTAL ET (İADESİZ)',
            message: 'Bu maçı süresi dolduğu için iptal etmek istiyor musun? DİKKAT: İki tarafa da para iadesi YAPILMAYACAKTIR.',
            type: 'confirm',
            buttons: [
                { text: 'VAZGEÇ', onPress: () => {}, style: 'cancel' },
                { 
                    text: 'EVET, İPTAL ET', 
                    style: 'destructive',
                    onPress: async () => {
                        if (isProcessing) return;
                        setIsProcessing(true);
                        try {
                            const { error } = await supabase
                                .from('duels')
                                .update({ status: 'cancelled_no_refund' })
                                .eq('id', duel.id);

                            if (error) throw error;

                            setAlertConfig({
                                visible: true,
                                title: 'BAŞARILI ✅',
                                message: 'Maç iadesiz olarak iptal edildi.',
                                type: 'success',
                                buttons: [{ text: 'TAMAM', onPress: () => {} }]
                            });
                            fetchInitialData();
                        } catch (err: any) {
                            setAlertConfig({
                                visible: true,
                                title: 'HATA ❌',
                                message: err.message,
                                type: 'error',
                                buttons: [{ text: 'TAMAM', onPress: () => {} }]
                            });
                        } finally {
                            setIsProcessing(false);
                        }
                    }
                }
            ]
        });
    };

    const handleAdminCancelAndRefund = async (duel: any) => {
        if (!isAdmin) return;

        setAlertConfig({
            visible: true,
            title: 'İADE VE İPTAL ET',
            message: 'Bu maçı iptal edip yatırılan COIN miktarını her iki oyuncuya da iade etmek istiyor musun? Bu işlem atomik olarak gerçekleşir.',
            type: 'confirm',
            buttons: [
                { text: 'VAZGEÇ', onPress: () => {}, style: 'cancel' },
                { 
                    text: 'EVET, İADE ET', 
                    style: 'destructive',
                    onPress: async () => {
                        if (isProcessing) return;
                        setIsProcessing(true);
                        try {
                            const { error } = await supabase.rpc('refund_duel', { p_duel_id: duel.id });
                            if (error) throw error;

                            // Push Bildirimleri
                            if (duel.creator_push_token) sendPushNotification(duel.creator_push_token, 'Düello İptali ↩️', `Düellonuz iptal edildi ve ${duel.amount} COIN iade edildi.`);
                            if (duel.opponent_push_token) sendPushNotification(duel.opponent_push_token, 'Düello İptali ↩️', `Düellonuz iptal edildi ve ${duel.amount} COIN iade edildi.`);

                            setAlertConfig({
                                visible: true,
                                title: 'BAŞARILI ✅',
                                message: "Düello sunucu tarafında iptal edildi ve COIN'ler iade edildi.",
                                type: 'success',
                                buttons: [{ text: 'TAMAM', onPress: () => {} }]
                            });
                            fetchInitialData();
                        } catch (err: any) {
                            setAlertConfig({
                                visible: true,
                                title: 'HATA ❌',
                                message: err.message,
                                type: 'error',
                                buttons: [{ text: 'TAMAM', onPress: () => {} }]
                            });
                        } finally {
                            setIsProcessing(false);
                        }
                    }
                }
            ]
        });
    };


    const renderDuelCard = ({ item }: { item: any }) => {
        const isMatched = item.status === 'matched';
        const isFinished = item.status === 'finished';
        const isMine = item.creator_id === currentUserId;
        const isOpponent = item.opponent_id === currentUserId;

        // Eşleşme süresini kontrol et (45 dakika)
        const isExpired = isMatched && item.matched_at ? (
            Math.floor((new Date().getTime() - new Date(item.matched_at).getTime()) / 1000) >= 45 * 60
        ) : false;
        return (
            <LinearGradient
                colors={['#1E293B', '#0F172A']}
                style={styles.duelCard}
            >
                <View style={[styles.duelCardHeader, isMatched && { justifyContent: 'center' }]}>
                    {isMatched || isFinished ? (
                        <View style={styles.vsContainer}>
                            <View style={styles.vsPlayer}>
                                <View style={styles.cardAvatar}>
                                    {item.creator_avatar ? (
                                        <Image source={{ uri: item.creator_avatar }} style={{ width: '100%', height: '100%', borderRadius: 20 }} />
                                    ) : (
                                        <Ionicons name="person" size={20} color={Colors.primary} />
                                    )}
                                </View>
                                <Text style={styles.vsTeam} numberOfLines={1}>{item.creator_team}</Text>
                            </View>
                            
                            <View style={styles.vsBadge}>
                                <Text style={styles.vsText}>VS</Text>
                                {isMatched && <CountdownTimer matchedAt={item.matched_at} />}
                                <View style={styles.vsAmountBadge}>
                                    <Text style={styles.vsAmountText}>{item.amount}</Text>
                                    <Ionicons name="diamond" size={10} color="#F59E0B" style={{ marginLeft: 2 }} />
                                </View>
                            </View>

                            <View style={styles.vsPlayer}>
                                <View style={styles.cardAvatar}>
                                    {item.opponent_avatar ? (
                                        <Image source={{ uri: item.opponent_avatar }} style={{ width: '100%', height: '100%', borderRadius: 20 }} />
                                    ) : (
                                        <Ionicons name="person" size={20} color="#34D399" />
                                    )}
                                </View>
                                <Text style={styles.vsTeam} numberOfLines={1}>{item.opponent_team}</Text>
                            </View>
                        </View>
                    ) : (
                        <>
                            <View style={styles.userInfo}>
                                <View style={styles.cardAvatar}>
                                    {item.creator_avatar ? (
                                        <Image source={{ uri: item.creator_avatar }} style={{ width: '100%', height: '100%', borderRadius: 20 }} />
                                    ) : (
                                        <Ionicons name="person" size={20} color="#475569" />
                                    )}
                                </View>
                                <View>
                                    <Text style={styles.userTeam}>{item.creator_team}</Text>
                                </View>
                            </View>
                            <View style={styles.amountBadge}>
                                <Text style={styles.amountText}>{item.amount}</Text>
                                <Ionicons name="diamond" size={14} color={Colors.success} style={{ marginLeft: 4 }} />
                            </View>
                        </>
                    )}
                </View>

                {isFinished && (
                    <View style={{ 
                        position: 'absolute', 
                        top: 4, 
                        alignSelf: 'center', 
                        backgroundColor: '#F59E0B', 
                        paddingHorizontal: 12, 
                        paddingVertical: 4, 
                        borderRadius: 20, 
                        zIndex: 20,
                        shadowColor: "#000",
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.25,
                        shadowRadius: 3.84,
                        elevation: 5
                    }}>
                        <Text style={{ color: '#000', fontSize: 10, fontWeight: '900' }}>ONAY BEKLİYOR ⏳</Text>
                    </View>
                )}

                <View style={styles.cardActionRow}>
                    {isFinished ? (
                        isAdmin ? (
                            <View style={{ width: '100%', alignItems: 'flex-end' }}>
                                <TouchableOpacity 
                                    style={[styles.actionBtn, { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderWidth: 1, borderColor: '#EF4444', height: 40, width: 40, flex: 0, justifyContent: 'center' }]}
                                    onPress={() => handleAdminCancelAndRefund(item)}
                                >
                                    <Ionicons name="refresh" size={16} color="#EF4444" />
                                </TouchableOpacity>
                            </View>
                        ) : null
                    ) : isMatched ? (
                        (isMine || isOpponent || isAdmin) ? (
                            <>
                                <TouchableOpacity 
                                    style={[
                                        styles.actionBtn, 
                                        styles.playBtn,
                                        isExpired && { opacity: 0.3, backgroundColor: '#334155' }
                                    ]}
                                    onPress={() => {
                                        if (isExpired) {
                                            Alert.alert("Süre Doldu", "Bu düellonun 45 dakikalık süresi dolduğu için skor giremezsiniz.");
                                            return;
                                        }
                                        setSelectedDuelForResult(item);
                                        setCreatorScore(item.creator_score?.toString() || '');
                                        setOpponentScore(item.opponent_score?.toString() || '');
                                        setShowResultModal(true);
                                    }}
                                    disabled={isExpired}
                                >
                                    <Ionicons name="play" size={14} color={isExpired ? "#64748B" : "#000"} style={{ marginRight: 6 }} />
                                    <Text style={[styles.playBtnText, isExpired && { color: '#64748B' }]}>OYNA</Text>
                                </TouchableOpacity>
                                <TouchableOpacity 
                                    style={[styles.actionBtn, styles.writeBtn]}
                                    onPress={async () => {
                                        const { data: { user } } = await supabase.auth.getUser();
                                        const isCreator = user?.id === item.creator_id;
                                        const targetPhone = isCreator ? item.opponent_phone : item.creator_phone;
                                        const targetName = isCreator ? item.opponent_name : item.creator_name;
                                        
                                        handleOpenWhatsApp(
                                            targetPhone,
                                            targetName,
                                            "Düello SAVAŞI",
                                            `Selam ${targetName}, düello maçımız için hazırım. Ne zaman oynuyoruz?`
                                        );
                                    }}
                                >
                                    <Ionicons name="logo-whatsapp" size={14} color="#FFF" style={{ marginRight: 6 }} />
                                    <Text style={styles.writeBtnText}>YAZ</Text>
                                </TouchableOpacity>

                                {isAdmin && (
                                    <TouchableOpacity 
                                        style={[styles.actionBtn, { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderWidth: 1, borderColor: '#EF4444', width: 45, flex: 0 }]}
                                        onPress={() => handleAdminCancelAndRefund(item)}
                                    >
                                        <Ionicons name="refresh" size={16} color="#EF4444" />
                                    </TouchableOpacity>
                                )}
                            </>
                        ) : (
                            <View style={[styles.challengeBtn, { flexDirection: 'row', justifyContent: 'center', backgroundColor: 'rgba(245, 158, 11, 0.15)', borderWidth: 1, borderColor: 'rgba(245, 158, 11, 0.5)', opacity: 1 }]}>
                                <Ionicons name="time" size={16} color="#F59E0B" style={{ marginRight: 6 }} />
                                <Text style={[styles.challengeBtnText, { color: '#F59E0B', letterSpacing: 1 }]}>MAÇ SÜRÜYOR...</Text>
                            </View>
                        )
                    ) : (

                        currentUserId === item.creator_id ? (
                            isAdmin ? (
                                <TouchableOpacity 
                                    style={[styles.challengeBtn, { backgroundColor: 'rgba(239, 68, 68, 0.1)', borderWidth: 1, borderColor: '#EF4444' }]}
                                    onPress={() => handleAdminCancelAndRefund(item)}
                                >
                                    <Text style={[styles.challengeBtnText, { color: '#EF4444' }]}>DÜELLOYU SİL (ADMIN)</Text>
                                </TouchableOpacity>
                            ) : (
                                <View style={[styles.challengeBtn, { flexDirection: 'row', justifyContent: 'center', backgroundColor: 'rgba(245, 158, 11, 0.15)', borderWidth: 1, borderColor: 'rgba(245, 158, 11, 0.5)', opacity: 1 }]}>
                                    <Ionicons name="hourglass-outline" size={16} color="#F59E0B" style={{ marginRight: 6 }} />
                                    <Text style={[styles.challengeBtnText, { color: '#F59E0B', letterSpacing: 1 }]}>RAKİP BEKLENİYOR...</Text>
                                </View>
                            )
                        ) : (
                            <TouchableOpacity 
                                style={styles.challengeBtn}
                                onPress={() => handleJoinDuel(item)}
                            >
                                <Text style={styles.challengeBtnText}>MEYDAN OKU ⚽</Text>
                            </TouchableOpacity>
                        )
                    )}
                </View>
            </LinearGradient>
        );
    };

    const renderRankingItem = ({ item, index }: { item: any, index: number }) => (
        <View style={styles.rankItem}>
            <View style={styles.rankLeft}>
                <Text style={styles.rankNumber}>{index + 1}.</Text>
                <View style={styles.rankAvatar}>
                    {item.avatar_url ? (
                        <Image source={{ uri: item.avatar_url }} style={styles.rankAvatarImg} />
                    ) : (
                        <Ionicons name="person" size={16} color="#475569" />
                    )}
                </View>
                <Text style={styles.rankName}>{item.team_name || 'TAKIMSIZ'}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={styles.rankBalance}>{item.virtual_balance || 1000}</Text>
                <Ionicons name="diamond" size={12} color="#FFF" style={{ marginLeft: 4 }} />
            </View>
        </View>
    );


    const renderHistoryCard = ({ item }: { item: any }) => {
        const isApproved = item.status === 'approved';
        
        return (
            <LinearGradient
                colors={['rgba(30, 41, 59, 0.5)', 'rgba(15, 23, 42, 0.8)']}
                style={[styles.duelCard, { borderColor: isApproved ? 'rgba(0, 242, 255, 0.2)' : 'rgba(255,255,255,0.05)', borderWidth: 1 }]}
            >
                <View style={styles.vsContainer}>
                    <View style={styles.vsPlayer}>
                        <View style={styles.cardAvatar}>
                            {item.creator_avatar ? (
                                <Image source={{ uri: item.creator_avatar }} style={{ width: '100%', height: '100%', borderRadius: 20 }} />
                            ) : (
                                <Ionicons name="person" size={20} color="#64748B" />
                            )}
                        </View>
                        <Text style={styles.vsTeam} numberOfLines={1}>{item.creator_team}</Text>
                    </View>

                    <View style={styles.vsBadge}>
                        <Text style={{ color: '#FFF', fontSize: 18, fontWeight: '900' }}>{item.creator_score ?? 0} - {item.opponent_score ?? 0}</Text>
                        <View style={styles.vsAmountBadge}>
                            <Text style={styles.vsAmountText}>{item.amount}</Text>
                            <Ionicons name="diamond" size={8} color="#F59E0B" style={{ marginLeft: 3 }} />
                        </View>
                    </View>

                    <View style={styles.vsPlayer}>
                        <View style={styles.cardAvatar}>
                            {item.opponent_avatar ? (
                                <Image source={{ uri: item.opponent_avatar }} style={{ width: '100%', height: '100%', borderRadius: 20 }} />
                            ) : (
                                <Ionicons name="person" size={20} color="#64748B" />
                            )}
                        </View>
                        <Text style={styles.vsTeam} numberOfLines={1}>{item.opponent_team}</Text>
                    </View>
                </View>

                {isApproved && (
                    <View style={{ position: 'absolute', top: -10, right: 10, backgroundColor: Colors.primary, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, zIndex: 10 }}>
                        <Text style={{ color: '#000', fontSize: 9, fontWeight: '900' }}>ONAYLANDI ✅</Text>
                    </View>
                )}

                {item.status === 'cancelled' && (
                    <View style={{ position: 'absolute', top: -10, right: 10, backgroundColor: '#64748B', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, zIndex: 10 }}>
                        <Text style={{ color: '#FFF', fontSize: 9, fontWeight: '900' }}>İPTAL EDİLDİ (İADELİ) ↩️</Text>
                    </View>
                )}

                {item.status === 'cancelled_no_refund' && (
                    <View style={{ position: 'absolute', top: -10, right: 10, backgroundColor: '#EF4444', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, zIndex: 10 }}>
                        <Text style={{ color: '#FFF', fontSize: 9, fontWeight: '900' }}>İPTAL EDİLDİ (İADESİZ) ❌</Text>
                    </View>
                )}

                {item.proof_url && (
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 15 }}>
                        <TouchableOpacity 
                            style={{ flex: 1, paddingVertical: 10, backgroundColor: 'rgba(0, 242, 255, 0.05)', borderRadius: 10, alignItems: 'center', borderStyle: 'dashed', borderWidth: 1, borderColor: 'rgba(0, 242, 255, 0.3)' }}
                            onPress={() => setViewingProofUrl(item.proof_url)}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <Ionicons name="image-outline" size={16} color={Colors.primary} />
                                <Text style={{ color: Colors.primary, fontSize: 11, fontWeight: '900' }}>KANIT GÖR</Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                )}

                {(viewMode === 'management' && (item.status === 'finished' || item.status === 'matched')) && (
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 15 }}>
                        {item.status === 'finished' ? (
                            <>
                                <TouchableOpacity 
                                    style={{ flex: 1, paddingVertical: 12, backgroundColor: Colors.primary, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
                                    onPress={() => handleApproveDuel(item)}
                                >
                                    <Text style={{ color: '#000', fontSize: 11, fontWeight: '900' }}>MAÇI ONAYLA ✅</Text>
                                </TouchableOpacity>
                                <TouchableOpacity 
                                    style={{ flex: 1, paddingVertical: 12, backgroundColor: 'rgba(239, 68, 68, 0.1)', borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EF4444' }}
                                    onPress={() => handleAdminCancelAndRefund(item)}
                                >
                                    <Text style={{ color: '#EF4444', fontSize: 11, fontWeight: '900' }}>İADE ET ↩️</Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            // Matched durumunda ama expire olmuşsa iptal butonu göster
                            (() => {
                                const isExpired = item.matched_at ? (
                                    Math.floor((new Date().getTime() - new Date(item.matched_at).getTime()) / 1000) >= 45 * 60
                                ) : false;
                                
                                return (
                                    <View style={{ flex: 1, flexDirection: 'row', gap: 10 }}>
                                        <TouchableOpacity 
                                            style={{ flex: 1, paddingVertical: 12, backgroundColor: isExpired ? '#EF4444' : 'rgba(255,255,255,0.05)', borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}
                                            onPress={() => isExpired ? handleAdminCancelDuel(item) : null}
                                            disabled={!isExpired}
                                        >
                                            <Text style={{ color: isExpired ? '#FFF' : '#94A3B8', fontSize: 11, fontWeight: '900' }}>
                                                {isExpired ? 'İPTAL ET (İADESİZ) ❌' : 'MAÇ DEVAM EDİYOR...'}
                                            </Text>
                                        </TouchableOpacity>
                                        
                                        <TouchableOpacity 
                                            style={{ width: 60, paddingVertical: 12, backgroundColor: 'rgba(239, 68, 68, 0.1)', borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#EF4444' }}
                                            onPress={() => handleAdminCancelAndRefund(item)}
                                        >
                                            <Ionicons name="refresh" size={18} color="#EF4444" />
                                        </TouchableOpacity>
                                    </View>
                                );
                            })()
                        )}
                    </View>
                )}

            </LinearGradient>
        );
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color={Colors.primary} />
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.safeArea}>
            {/* Header */}
            <LinearGradient
                colors={['#1E293B', '#0F172A']}
                style={styles.header}
            >
                <View style={[styles.headerTop, { position: 'relative', height: 60, alignItems: 'center', justifyContent: 'center' }]}>
                    {/* 1. Tam Sabit Merkez Başlık */}
                    <View style={{ position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center', zIndex: 1 }}>
                        <Text style={[styles.headerTitle, { fontSize: 16, letterSpacing: 1.5, textAlign: 'center' }]}>
                            {viewMode === 'duels' ? 'DÜELLO SAVAŞI' : 
                             viewMode === 'history' ? 'SON 20 MAÇ' : 
                             viewMode === 'management' ? 'YÖNETİM PANELİ' : 'SIRALAMA'}
                        </Text>
                    </View>

                    {/* 2. Bağımsız Sol Kupa */}
                    <TouchableOpacity 
                        style={{ position: 'absolute', left: 25, zIndex: 10, alignItems: 'center', top: 18 }}
                        onPress={() => {
                            if (viewMode === 'leaderboard') {
                                setActiveTab(1);
                                setViewMode('duels');
                            } else {
                                setActiveTab(0); 
                                setViewMode('leaderboard');
                            }
                        }}
                    >
                        <Animated.View style={{ transform: [{ scale: trophyScale }, { translateY: 3 }] }}>
                            <Ionicons name="trophy" size={36} color="#F59E0B" style={{ shadowColor: '#F59E0B', shadowOpacity: 0.6, shadowRadius: 15 }} />
                        </Animated.View>
                        <Text style={{ color: '#94A3B8', fontSize: 8.5, fontWeight: '900', marginTop: 5, letterSpacing: 0.5 }}>LİDERLİK TABLOSU</Text>
                    </TouchableOpacity>

                    {/* 3. Bağımsız Sağ Bakiye */}
                    <View style={[styles.balanceContainer, { position: 'absolute', right: 15, zIndex: 10 }]}>
                        <Text style={styles.balanceLabel}>BAKİYEM</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={styles.balanceValue}>{balance}</Text>
                            <Ionicons name="diamond" size={18} color="#F59E0B" style={{ marginLeft: 5 }} />
                        </View>
                    </View>
                </View>
                <Text style={styles.subtitle}>
                    {viewMode === 'duels' ? `${memberCount} üyeye meydan oku!` : 
                     viewMode === 'leaderboard' ? 'Ay sonu ödülünü kim alacak?' : 
                     viewMode === 'management' ? 'Maç sonuçlarını kontrol et ve onayla' : 'Efootball mobil düello dünyası'}
                </Text>
            </LinearGradient>

            {/* 3 Bitişik Buton (Tabs) */}
            <View style={styles.tabBar}>
                <TouchableOpacity 
                    style={[styles.tabButton, activeTab === 1 && styles.tabButtonActive]}
                    onPress={() => {
                        setActiveTab(1);
                        setViewMode('duels');
                    }}
                >
                    <Text style={[styles.tabText, activeTab === 1 && styles.tabTextActive]}>DEVAM EDEN</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    style={[styles.tabButton, activeTab === 2 && styles.tabButtonActive]}
                    onPress={() => {
                        setActiveTab(2);
                        setViewMode('history');
                    }}
                >
                    <Text style={[styles.tabText, activeTab === 2 && styles.tabTextActive]}>SON 20 MAÇ</Text>
                </TouchableOpacity>

                {/* Sadece Admin ve Yardımcılar Yönetim sekmesini görebilir */}
                {isAdmin && (
                    <TouchableOpacity 
                        style={[styles.tabButton, activeTab === 3 && styles.tabButtonActive]}
                        onPress={() => {
                            setActiveTab(3);
                            setViewMode('management');
                        }}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <Text style={[styles.tabText, activeTab === 3 && styles.tabTextActive]}>YÖNETİM</Text>
                            {pendingApprovalCount > 0 && (
                                <View style={{ 
                                    backgroundColor: '#EF4444', 
                                    minWidth: 16, 
                                    height: 16, 
                                    borderRadius: 8, 
                                    justifyContent: 'center', 
                                    alignItems: 'center', 
                                    marginLeft: 5,
                                    paddingHorizontal: 4
                                }}>
                                    <Text style={{ color: '#FFF', fontSize: 9, fontWeight: '900' }}>{pendingApprovalCount}</Text>
                                </View>
                            )}
                        </View>
                    </TouchableOpacity>
                )}
            </View>

            {viewMode === 'duels' && (
                <View style={{ flex: 1 }}>
                    <FlatList
                        data={duels}
                        renderItem={renderDuelCard}
                        keyExtractor={item => item.id}
                        contentContainerStyle={styles.list}
                        ListHeaderComponent={null}
                        ListEmptyComponent={
                            <View style={styles.emptyView}>
                                <Ionicons name="flash-off-outline" size={60} color="#334155" />
                                <Text style={styles.emptyText}>Aktif düello bulunmuyor.</Text>
                            </View>
                        }
                    />
                    <TouchableOpacity 
                        style={styles.fab}
                        onPress={() => setShowCreateModal(true)}
                    >
                        <LinearGradient
                            colors={[Colors.primary, '#00D1FF']}
                            style={styles.fabGradient}
                        >
                            <Ionicons name="add" size={32} color="#000" />
                        </LinearGradient>
                    </TouchableOpacity>
                </View>
            )}

            {viewMode === 'history' && (
                <FlatList
                    data={approvedDuels}
                    renderItem={renderHistoryCard}
                    keyExtractor={item => `history-${item.id}`}
                    contentContainerStyle={styles.list}
                    ListEmptyComponent={
                        <View style={styles.emptyView}>
                            <Ionicons name="time-outline" size={60} color="#334155" />
                            <Text style={styles.emptyText}>Henüz onaylanmış (bitmiş) maç yok.</Text>
                        </View>
                    }
                />
            )}

            {viewMode === 'leaderboard' && (
                <View style={{ flex: 1 }}>
                     <LinearGradient
                        colors={['#0F172A', '#000']}
                        style={{ flex: 1 }}
                    >
                        <View style={{ padding: 10, paddingBottom: 5, alignItems: 'center' }}>
                            <Text style={{ color: Colors.primary, fontSize: 16, fontWeight: '900', letterSpacing: 2 }}>GENEL SIRALAMA</Text>
                            <Text style={{ color: '#64748B', fontSize: 11, marginTop: 4 }}>En yüksek COIN miktarına sahip üyeler</Text>
                        </View>
                        <FlatList
                            data={leaderboard}
                            renderItem={renderRankingItem}
                            keyExtractor={item => `rank-${item.id}`}
                            contentContainerStyle={[styles.list, { paddingTop: 0 }]}
                        />
                    </LinearGradient>
                </View>
            )}

            {viewMode === 'management' && isAdmin && (
                <View style={{ flex: 1 }}>
                    <LinearGradient
                        colors={['#0F172A', '#000']}
                        style={{ flex: 1 }}
                    >
                        <View style={{ padding: 20, paddingBottom: 10, alignItems: 'center', justifyContent: 'center' }}>
                            <View style={{ alignItems: 'center' }}>
                                <Text style={{ color: Colors.primary, fontSize: 14, fontWeight: '900', letterSpacing: 2 }}>YÖNETİM PANELİ</Text>
                                <Text style={{ color: '#64748B', fontSize: 11, marginTop: 4 }}>Maç onaylarını ve sonuçlarını yönet</Text>
                            </View>
                        </View>
                        <FlatList
                            data={managementDuels}
                            renderItem={renderHistoryCard}
                            keyExtractor={item => `management-${item.id}`}
                            contentContainerStyle={[styles.list, { paddingTop: 0 }]}
                            ListEmptyComponent={
                                <View style={styles.emptyView}>
                                    <Ionicons name="documents-outline" size={60} color="#334155" />
                                    <Text style={styles.emptyText}>Henüz sonuçlanmış bir maç bulunmamaktadır.</Text>
                                </View>
                            }
                        />
                    </LinearGradient>
                </View>
            )}

            {/* Create Duel Modal */}
            <Modal
                visible={showCreateModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowCreateModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { paddingHorizontal: 20, paddingBottom: 25 }]}>
                        <View style={{ alignItems: 'center', marginTop: 20, marginBottom: 15 }}>
                            <View style={[styles.premiumIconCircle, { width: 55, height: 55, backgroundColor: 'rgba(0, 242, 255, 0.1)', borderColor: Colors.primary }]}>
                                <Ionicons name="flash" size={28} color={Colors.primary} />
                            </View>
                            <Text style={[styles.modalTitle, { marginTop: 10, fontSize: 17 }]}>DÜELLO BAŞLAT</Text>
                            <View style={{ height: 2, width: 30, backgroundColor: Colors.primary, marginTop: 6, borderRadius: 1 }} />
                        </View>
                        
                        <Text style={[styles.modalLabel, { fontSize: 12, marginBottom: 10 }]}>MİKTAR SEÇİMİ</Text>
                        <View style={styles.amountSelector}>
                            {[100, 200, 300, 400, 500].map((amt) => (
                                <TouchableOpacity
                                    key={amt}
                                    style={[
                                        styles.amountChip,
                                        duelAmount === amt.toString() && styles.amountChipActive,
                                        { height: 44 }
                                    ]}
                                    onPress={() => setDuelAmount(amt.toString())}
                                >
                                    <View style={{ alignItems: 'center' }}>
                                        <Text style={[
                                            styles.amountChipText,
                                            duelAmount === amt.toString() && styles.amountChipTextActive,
                                            { fontSize: 14 }
                                        ]}>{amt}</Text>
                                        <Ionicons 
                                            name="diamond" 
                                            size={8} 
                                            color={duelAmount === amt.toString() ? Colors.primary : "#64748B"} 
                                            style={{ marginTop: 1 }} 
                                        />
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <Text style={[styles.modalHint, { fontStyle: 'italic', opacity: 0.8, marginTop: 12 }]}>* Kazanılan miktar onay sonrası bakiyenize eklenir.</Text>
                        
                        <View style={[styles.modalButtons, { marginTop: 20 }]}>
                            <TouchableOpacity 
                                style={[styles.modalBtnCancel, { height: 48, justifyContent: 'center' }]}
                                onPress={() => setShowCreateModal(false)}
                            >
                                <Text style={[styles.modalBtnText, { color: '#94A3B8', fontSize: 13 }]}>VAZGEÇ</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                style={[styles.modalBtnConfirm, { height: 48, justifyContent: 'center', backgroundColor: Colors.primary, shadowColor: Colors.primary, shadowOpacity: 0.3, shadowRadius: 10, elevation: 5 }]}
                                onPress={handleCreateDuel}
                            >
                                <Text style={[styles.modalBtnText, { color: '#000', fontSize: 14, fontWeight: '900' }]}>YAYINLA 🚀</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Premium Join Confirmation Modal */}
            <Modal
                visible={showJoinConfirmModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowJoinConfirmModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { padding: 30, borderRadius: 35, width: '90%', alignSelf: 'center' }]}>
                        <View style={{ alignItems: 'center' }}>
                            <View style={[styles.premiumIconCircle, { width: 70, height: 70, backgroundColor: 'rgba(0, 242, 255, 0.1)', borderColor: Colors.primary }]}>
                                <Ionicons name="shield-checkmark" size={32} color={Colors.primary} />
                            </View>
                            
                            <Text style={[styles.modalTitle, { marginVertical: 20, fontSize: 18, lineHeight: 26 }]}>
                                BU MEYDAN OKUMAYI KABUL EDİYOR MUSUNUZ?
                            </Text>

                            <View style={styles.modalAmountBadge}>
                                <Text style={styles.modalAmountText}>
                                    {selectedDuelForJoin?.amount}
                                </Text>
                                <Ionicons name="diamond" size={24} color="#F59E0B" style={{ marginLeft: 10 }} />
                            </View>
                            
                            <Text style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center', marginTop: 15, fontStyle: 'italic' }}>
                                * Onayladığınızda bakiyenizden düşülecektir.
                            </Text>
                        </View>

                        <View style={[styles.modalButtons, { marginTop: 35 }]}>
                            <TouchableOpacity 
                                style={[styles.modalBtnCancel, { height: 55, justifyContent: 'center', backgroundColor: 'rgba(239, 68, 68, 0.1)', borderWidth: 1, borderColor: '#EF4444' }]}
                                onPress={() => setShowJoinConfirmModal(false)}
                                disabled={isJoining}
                            >
                                <Text style={[styles.modalBtnText, { color: '#EF4444', fontSize: 14, fontWeight: '900' }]}>İPTAL ET</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                style={[styles.modalBtnConfirm, { height: 55, justifyContent: 'center', backgroundColor: Colors.primary }, isJoining && { opacity: 0.7 }]}
                                onPress={confirmJoinDuel}
                                disabled={isJoining}
                            >
                                {isJoining ? (
                                    <ActivityIndicator size="small" color="#000" />
                                ) : (
                                    <Text style={[styles.modalBtnText, { color: '#000', fontSize: 15, fontWeight: '900' }]}>ONAYLA ✅</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Match Result and Proof Upload Modal */}
            <Modal
                visible={showResultModal}
                transparent
                animationType="slide"
                onRequestClose={() => setShowResultModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { width: '90%', maxHeight: '80%' }]}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>MAÇ SONUCUNU GİR</Text>
                            <TouchableOpacity onPress={() => setShowResultModal(false)}>
                                <Ionicons name="close" size={24} color="#FFF" />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.resultContainer}>
                            <View style={styles.scoreRow}>
                                <View style={styles.scoreInputGroup}>
                                    <Text style={styles.scoreTeamName} numberOfLines={1}>{selectedDuelForResult?.creator_name}</Text>
                                    <TextInput 
                                        style={styles.scoreInput}
                                        placeholder="0"
                                        placeholderTextColor="#64748B"
                                        keyboardType="numeric"
                                        value={creatorScore}
                                        onChangeText={setCreatorScore}
                                    />
                                </View>
                                <Text style={styles.scoreVsText}>-</Text>
                                <View style={styles.scoreInputGroup}>
                                    <Text style={styles.scoreTeamName} numberOfLines={1}>{selectedDuelForResult?.opponent_name}</Text>
                                    <TextInput 
                                        style={styles.scoreInput}
                                        placeholder="0"
                                        placeholderTextColor="#64748B"
                                        keyboardType="numeric"
                                        value={opponentScore}
                                        onChangeText={setOpponentScore}
                                    />
                                </View>
                            </View>

                            <TouchableOpacity 
                                style={styles.uploadBtn}
                                onPress={pickImage}
                            >
                                <Ionicons name="image-outline" size={24} color={Colors.primary} />
                                <Text style={styles.uploadBtnText}>
                                    {selectedImage ? "FOTOĞRAF DEĞİŞTİR" : "MAÇ SONU KANITI YÜKLE"}
                                </Text>
                            </TouchableOpacity>

                            {selectedImage && (
                                <View style={styles.imagePreviewContainer}>
                                    <Image source={{ uri: selectedImage }} style={styles.imagePreview} />
                                    <TouchableOpacity style={styles.imageRemoveBtn} onPress={() => setSelectedImage(null)}>
                                        <Ionicons name="trash" size={20} color="#EF4444" />
                                    </TouchableOpacity>
                                </View>
                            )}

                            <TouchableOpacity 
                                style={[styles.submitBtn, isSubmitting && { opacity: 0.7 }]}
                                onPress={handleSubmitResult}
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? (
                                    <ActivityIndicator color="#000" />
                                ) : (
                                    <Text style={styles.submitBtnText}>SONUCU GÖNDER VE TAMAMLA</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Proof Viewer Modal */}
            <Modal
                visible={!!viewingProofUrl}
                transparent
                animationType="fade"
                onRequestClose={() => setViewingProofUrl(null)}
            >
                <TouchableOpacity 
                    style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.9)' }]} 
                    activeOpacity={1} 
                    onPress={() => setViewingProofUrl(null)}
                >
                    <View style={{ width: '90%', height: '70%', backgroundColor: '#0F172A', borderRadius: 20, overflow: 'hidden' }}>
                        <View style={{ padding: 15, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' }}>
                            <Text style={{ color: '#FFF', fontWeight: '900' }}>MAÇ KANITI 🖼️</Text>
                            <TouchableOpacity onPress={() => setViewingProofUrl(null)}>
                                <Ionicons name="close" size={24} color="#FFF" />
                            </TouchableOpacity>
                        </View>
                        {viewingProofUrl && (
                            <Image 
                                source={{ uri: viewingProofUrl }} 
                                style={{ flex: 1, resizeMode: 'contain' }} 
                            />
                        )}
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Unified Premium Alert Modal */}
            <Modal
                visible={alertConfig.visible}
                transparent
                animationType="fade"
                onRequestClose={() => setAlertConfig(prev => ({ ...prev, visible: false }))}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { padding: 25, borderRadius: 25, width: '85%', alignSelf: 'center' }]}>
                        <View style={{ alignItems: 'center', marginBottom: 20 }}>
                            <View style={[
                                styles.premiumIconCircle, 
                                { 
                                    width: 60, 
                                    height: 60, 
                                    backgroundColor: 
                                        alertConfig.type === 'success' ? 'rgba(34, 197, 94, 0.1)' :
                                        alertConfig.type === 'error' ? 'rgba(239, 68, 68, 0.1)' :
                                        alertConfig.type === 'confirm' ? 'rgba(0, 194, 255, 0.1)' : 'rgba(255, 255, 255, 0.05)',
                                    borderColor:
                                        alertConfig.type === 'success' ? '#22C55E' :
                                        alertConfig.type === 'error' ? '#EF4444' :
                                        alertConfig.type === 'confirm' ? Colors.primary : 'rgba(255, 255, 255, 0.1)'
                                }
                            ]}>
                                <Ionicons 
                                    name={
                                        alertConfig.type === 'success' ? 'checkmark-circle' :
                                        alertConfig.type === 'error' ? 'alert-circle' :
                                        alertConfig.type === 'confirm' ? 'help-circle' : 'information-circle'
                                    } 
                                    size={32} 
                                    color={
                                        alertConfig.type === 'success' ? '#22C55E' :
                                        alertConfig.type === 'error' ? '#EF4444' :
                                        alertConfig.type === 'confirm' ? Colors.primary : '#FFF'
                                    } 
                                />
                            </View>
                            <Text style={[styles.modalTitle, { marginTop: 15, marginBottom: 10 }]}>
                                {alertConfig.title}
                            </Text>
                            <Text style={styles.modalMessage}>
                                {alertConfig.message}
                            </Text>
                        </View>

                        <View style={{ flexDirection: 'row', gap: 12 }}>
                            {alertConfig.buttons.map((btn, index) => (
                                <TouchableOpacity 
                                    key={index}
                                    style={[
                                        styles.actionBtn, 
                                        { 
                                            flex: 1,
                                            height: 48,
                                            backgroundColor: 
                                                btn.style === 'cancel' ? 'rgba(255,255,255,0.05)' :
                                                btn.style === 'destructive' ? 'rgba(239, 68, 68, 0.1)' :
                                                Colors.primary,
                                            borderWidth: btn.style === 'destructive' ? 1 : 0,
                                            borderColor: btn.style === 'destructive' ? '#EF4444' : 'transparent'
                                        }
                                    ]}
                                    onPress={() => {
                                        setAlertConfig(prev => ({ ...prev, visible: false }));
                                        btn.onPress();
                                    }}
                                >
                                    <Text style={{ 
                                        color: btn.style === 'cancel' ? '#64748B' : (btn.style === 'destructive' ? '#EF4444' : '#000'), 
                                        fontWeight: '900',
                                        fontSize: 13
                                    }}>
                                        {btn.text}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

