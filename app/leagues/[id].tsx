import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    Image,
    Modal,
    RefreshControl,
    SafeAreaView,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from 'react-native';
import Animated, {
    Easing,
    interpolate,
    interpolateColor,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withSequence,
    withSpring,
    withTiming
} from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';
import { Colors } from '../../constants/theme';
import { Persistence } from '../../lib/persistence';
import { supabase } from '../../lib/supabase';
import { handleOpenWhatsApp } from '../../utils/whatsapp';
import { sendPushNotification } from '../../utils/notifications';

const UCL_BANNER = require('../../assets/images/custom_cup.png');
const MASTERCUP_BANNER = require('../../assets/images/mastercup_banner.png');
const TROPHY_IMAGE = require('../../assets/images/master_cup_trophy.png');

const { width } = Dimensions.get('window');

const CountdownTimer = ({ startTime, durationMinutes = 40, onExpire, isFinished = false, size = 'normal' }: { startTime: string | null, durationMinutes?: number, onExpire?: () => void, isFinished?: boolean, size?: 'normal' | 'small' }) => {
    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const pulse = useSharedValue(0);

    useEffect(() => {
        if (!startTime || isFinished) {
            pulse.value = 0;
            return;
        }

        pulse.value = withRepeat(
            withSequence(
                withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
                withTiming(0, { duration: 1000, easing: Easing.inOut(Easing.ease) })
            ),
            -1,
            true
        );

        const calculateTime = () => {
            const start = new Date(startTime).getTime();
            const end = start + durationMinutes * 60 * 1000;
            const now = new Date().getTime();
            const diff = end - now;

            if (diff <= 0) {
                setTimeLeft(0);
                onExpire?.();
                return false;
            } else {
                setTimeLeft(diff);
                return true;
            }
        };

        if (calculateTime()) {
            const interval = setInterval(() => {
                if (!calculateTime()) {
                    clearInterval(interval);
                }
            }, 1000);
            return () => {
                clearInterval(interval);
            };
        }
    }, [startTime, isFinished]);

    // Urgent threshold: 17 minutes (1,020,000 ms)
    const isUrgent = timeLeft !== null && timeLeft < 1020000;
    const pulseColor = isUrgent ? '#EF4444' : Colors.primary;

    const animatedStyle = useAnimatedStyle(() => {
        return {
            borderColor: interpolateColor(
                pulse.value,
                [0, 1],
                ['rgba(0, 242, 255, 0.2)', pulseColor]
            ),
            shadowOpacity: interpolate(pulse.value, [0, 1], [0.1, 0.5])
        };
    }, [pulseColor]);

    if (!startTime) return null;

    if (isFinished || (timeLeft !== null && timeLeft <= 0)) {
        return (
            <View style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, borderWidth: 1, borderColor: '#EF4444', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="time-outline" size={14} color="#EF4444" />
                <Text style={{ color: '#EF4444', fontSize: 13, fontWeight: '900' }}>
                    SÜRE BİTTİ
                </Text>
            </View>
        );
    }

    if (timeLeft === null) return null;

    const minutes = Math.floor(timeLeft / 60000);
    const seconds = Math.floor((timeLeft % 60000) / 1000);
    const isSmall = size === 'small';

    return (
        <Animated.View style={[{
            backgroundColor: isUrgent ? 'rgba(239, 68, 68, 0.1)' : 'rgba(0, 242, 255, 0.05)',
            paddingHorizontal: isSmall ? 10 : 15,
            paddingVertical: isSmall ? 5 : 8,
            borderRadius: isSmall ? 8 : 12,
            borderWidth: isSmall ? 1.5 : 2,
            flexDirection: 'row',
            alignItems: 'center',
            gap: isSmall ? 5 : 8,
            shadowColor: pulseColor,
            shadowOffset: { width: 0, height: 0 },
            shadowRadius: isSmall ? 5 : 10,
            elevation: isSmall ? 3 : 5
        }, animatedStyle]}>
            <Ionicons name="time-outline" size={isSmall ? 13 : 16} color={pulseColor} />
            <Text style={{
                color: pulseColor,
                fontSize: isSmall ? 12 : 15,
                fontWeight: '900',
                fontVariant: ['tabular-nums'],
                textShadowColor: 'rgba(0,0,0,0.5)',
                textShadowOffset: { width: 1, height: 1 },
                textShadowRadius: 2
            }}>
                {minutes}:{seconds < 10 ? `0${seconds}` : seconds}
            </Text>
        </Animated.View>
    );
};

export default function LeagueDetailScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const [league, setLeague] = useState<any>(null);
    const [participants, setParticipants] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);
    const [userRole, setUserRole] = useState<string | null>(null);
    const [fixtures, setFixtures] = useState<any[]>([]);
    const [selectedWeek, setSelectedWeek] = useState(1);
    const [totalWeeks, setTotalWeeks] = useState(0);
    const [selectedProof, setSelectedProof] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const standingsRef = useRef<View>(null);
    const standingsShareRef = useRef<View>(null);
    const fixturesRef = useRef<ScrollView>(null);
    const fixturesShareRef = useRef<View>(null);
    const cupScrollViewRef = useRef<ScrollView>(null);
    const bracketStageRefsRef = useRef<Record<number, View | null>>({});
    const hasScrolledToEndRef = useRef(false);;
    const bracketSnapshotRef = useRef<View>(null);
    const bracketShareCaptureRef = useRef<View>(null);
    const [bracketShareModalVisible, setBracketShareModalVisible] = useState(false);
    const hasSetInitialWeek = useRef(false);
    const [isPreparingShare, setIsPreparingShare] = useState(false);



    // Settings State
    const [showSettings, setShowSettings] = useState(false);
    const [promotionCount, setPromotionCount] = useState<string>('0');
    const [relegationCount, setRelegationCount] = useState<string>('0');
    const [parentLeague, setParentLeague] = useState<any>(null);
    const [childLeague, setChildLeague] = useState<any>(null);
    const [isTransferring, setIsTransferring] = useState(false);

    // Reporting State
    const [reportingMatch, setReportingMatch] = useState<any>(null);
    const [reportingHomeScore, setReportingHomeScore] = useState('');
    const [reportingAwayScore, setReportingAwayScore] = useState('');
    const [reportingProofImage, setReportingProofImage] = useState<any>(null);
    const [reportingModalVisible, setReportingModalVisible] = useState(false);
    const [isSubmittingReport, setIsSubmittingReport] = useState(false);
    const [activeTab, setActiveTab] = useState<'standings' | 'fixtures' | 'management'>('standings');
    const [selectedGroup, setSelectedGroup] = useState('GRUP A');
    const [selectedGroupWeek, setSelectedGroupWeek] = useState(1);
    const [selectedBracketWeek, setSelectedBracketWeek] = useState<number | null>(null);

    // Celebration State
    const [celebrationVisible, setCelebrationVisible] = useState(false);
    const [winnerData, setWinnerData] = useState<any>(null);

    // Timer State
    const [stageStartTimes, setStageStartTimes] = useState<any>({});
    const [timerExpired, setTimerExpired] = useState(false);
    const [bannerHeight, setBannerHeight] = useState(280);

    const [observerModalVisible, setObserverModalVisible] = useState(false);
    const [joiningAsObserver, setJoiningAsObserver] = useState(false);
    const [observerCodeInput, setObserverCodeInput] = useState('');

    const isCreator = userId && league && userId === league.created_by;
    const currentParticipant = participants.find(p => p.profile_id === userId);
    const isAssistant = currentParticipant?.role === 'assistant';
    const isObserver = currentParticipant?.role === 'observer';
    const isAdmin = userRole === 'admin' || userRole === 'assistant';
    const canDelete = isCreator || isAdmin;
    const canManage = isCreator || isAdmin || isAssistant || isObserver;

    useEffect(() => {
        getCurrentUser();
    }, []);

    useEffect(() => {
        const isCustomImage = league?.image_url && !['LOCAL_MASTERCUP_BANNER', 'LOCAL_UCL_BANNER'].includes(league.image_url);

        if (isCustomImage) {
            Image.getSize(league.image_url, (imgWidth, imgHeight) => {
                const aspectRatio = imgWidth / imgHeight;
                const calculatedHeight = width / aspectRatio;
                // Reduced height by ~55% to save space (half size request)
                setBannerHeight(Math.max(120, Math.min(180, calculatedHeight * 0.45)));
            }, (error) => {
                console.error("Banner size error:", error);
                setBannerHeight(160);
            });
        } else {
            const usesFixedBanner =
                league?.image_url === 'LOCAL_MASTERCUP_BANNER' ||
                league?.image_url === 'LOCAL_UCL_BANNER' ||
                league?.type === 'champions' ||
                league?.type === 'cup' ||
                league?.type === 'mastercup';

            if (usesFixedBanner) {
                setBannerHeight(170); // Reduced from 340
            } else {
                setBannerHeight(150); // Reduced from 300
            }
        }
    }, [league?.image_url, league?.type]);

    useFocusEffect(
        useCallback(() => {
            hasSetInitialWeek.current = false;
            if (id) fetchLeagueDetails();
        }, [id])
    );

    // --- REALTIME SUBSCRIPTION ---
    useEffect(() => {
        if (!id) return;

        console.log(`[Realtime] Subscribing to league ${id} changes...`);

        // Use a more unique channel name to prevent collision
        const channelName = `league_updates_${id}_${Date.now()}`;
        const channel = supabase
            .channel(channelName)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'custom_league_fixtures',
                    filter: `league_id=eq.${id}`
                },
                (payload) => {
                    console.log(`[Realtime] Fixture change detected for league ${id}:`, payload.eventType);
                    fetchLeagueDetails(true);
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'custom_league_participants',
                    filter: `league_id=eq.${id}`
                },
                (payload) => {
                    console.log(`[Realtime] Participant change detected for league ${id}:`, payload.eventType);
                    fetchLeagueDetails(true);
                }
            )
            .subscribe((status) => {
                if (status === 'CHANNEL_ERROR') {
                    console.error(`[Realtime] Channel error occurred for ${channelName}. Check if Realtime is enabled for custom_league_fixtures and custom_league_participants tables in Supabase.`);
                }
            });

        return () => {
            console.log(`[Realtime] Unsubscribing from league ${id}`);
            supabase.removeChannel(channel);
        };
    }, [id]);

    
    const isMasterCup = league?.type === 'mastercup' || league?.name?.toLowerCase().includes('master cup') || league?.image_url === 'LOCAL_MASTERCUP_BANNER';
    const isCupReadyToAdvance = league?.type === 'cup' && fixtures.length > 0 && fixtures.filter(f => f.status === 'pending_approval').length === 0;
const getCurrentUser = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            setUserId(user.id);
            const { data: profile } = await supabase
                .from('profiles')
                .select('role')
                .eq('id', user.id)
                .single();
            if (profile) setUserRole(profile.role);
        }
    };

    const fetchLeagueDetails = async (silent = false) => {
        if (!silent) setLoading(true);
        try {
            const leagueInfo = await fetchLeagueInfo();
            // Pass the silent flag to subordinates
            await Promise.all([
                fetchParticipants(silent),
                fetchFixtures(leagueInfo, silent)
            ]);
        } catch (error) {
            console.error("Error fetching league details:", error);
        } finally {
            if (!silent) setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchLeagueDetails();
    };

    const fetchLeagueInfo = async () => {
        // 1. Fetch Main League Info
        const { data, error } = await supabase
            .from('custom_leagues')
            .select('*, observer_code, short_code, creator:profiles!created_by(team_name, phone_number)')
            .eq('id', id)
            .single();

        if (error) {
            console.error("fetchLeagueInfo Error:", error);
            throw error;
        }

        if (data) {
            setLeague(data);
            setPromotionCount((data.promotion_count || 0).toString());
            setRelegationCount((data.relegation_count || 0).toString());
            setStageStartTimes(data.stage_start_times || {});
        }

        // 2. Fetch Parent League Info separately (to avoid self-join issues in some PostgREST versions)
        if (data.parent_league_id) {
            const { data: pData } = await supabase
                .from('custom_leagues')
                .select('id, name')
                .eq('id', data.parent_league_id)
                .maybeSingle();
            if (pData) setParentLeague(pData);
        } else {
            setParentLeague(null);
        }

        // 3. Check for child league (recursive check)
        const { data: childData } = await supabase
            .from('custom_leagues')
            .select('id, name')
            .eq('parent_league_id', id)
            .limit(1)
            .maybeSingle();
        if (childData) setChildLeague(childData);

        return data;
    };

    const fetchParticipants = async (silent = false) => {
        const { data, error } = await supabase
            .from('custom_league_participants')
            .select('*, profile:profiles(id, team_name, full_name, avatar_url, push_token)')
            .eq('league_id', id)
            .order('points', { ascending: false })
            .order('gf', { ascending: false });
        if (error) throw error;
        setParticipants(data);
    };

    const fetchFixtures = async (currentLeague?: any, silent = false) => { // 3. Fikstürleri çek (Phone number eklendi)
        const { data: fixturesData, error: fixturesError } = await supabase
            .from('custom_league_fixtures')
            .select(`
                    *,
                    home: profiles!home_profile_id(team_name, full_name, avatar_url, phone_number),
                    away: profiles!away_profile_id(team_name, full_name, avatar_url, phone_number)
                `)
            .eq('league_id', id)
            .order('week', { ascending: true })
            .order('group_name', { ascending: true })
            .order('id', { ascending: true });
        if (fixturesError) throw fixturesError;
        setFixtures(fixturesData || []);

        if (fixturesData && fixturesData.length > 0) {
            const lData = currentLeague || league;
            let maxWeek = Math.max(...fixturesData.map((f: any) => f.week));

            // CRITICAL FIX: Always cap CL to 6 weeks, and MasterCup to 8 weeks regardless of database state
            const isChampions = lData?.type === 'champions' || lData?.name?.toLowerCase().includes('şampiyon') || lData?.image_url === 'LOCAL_UCL_BANNER';

            if (isMasterCup) {
                maxWeek = Math.max(13, maxWeek); // Increased to 13 for Final
            } else if (isChampions || fixturesData.some((f: any) => f.group_name)) {
                maxWeek = 6;
            }
            setTotalWeeks(maxWeek);

            // Improved: find the first week that has unfinished matches (scheduled or pending_approval)
            const unfinishedWeeks = fixturesData
                .filter((f: any) => f.status === 'scheduled' || f.status === 'pending_approval')
                .map((f: any) => f.week);

            let initialWeek = 1;
            if (unfinishedWeeks.length > 0) {
                initialWeek = Math.min(...unfinishedWeeks);
            } else if (fixturesData.length > 0) {
                // All finished? Go to last week
                initialWeek = maxWeek;
            }

            if (!hasSetInitialWeek.current && !silent) {
                setSelectedWeek(initialWeek);
                setSelectedGroupWeek(initialWeek);
                hasSetInitialWeek.current = true;
            }
        }
    };

    // Auto-scroll fixtures to top when week changes
    useEffect(() => {
        if (activeTab === 'fixtures' && fixturesRef.current) {
            fixturesRef.current.scrollTo({ y: 0, animated: true });
        }
    }, [selectedWeek, selectedGroupWeek, activeTab]);

    // Define actual (non-observer) participants for all counts and maps
    const actualParticipants = participants.filter(p => !p.role || p.role !== 'observer');

    // Auto-create play-off when all 8 league weeks are finished
    useEffect(() => {
        if (!league || !fixtures.length || !actualParticipants.length) return;

        if (!isMasterCup) return;

        // Skip if week 9 already exists
        if (fixtures.some(f => f.week === 9)) return;

        // Only league-phase fixtures (weeks 1-8, no stage)
        const leagueFixtures = fixtures.filter(f => f.week >= 1 && f.week <= 8 && !f.stage);
        if (leagueFixtures.length === 0) return;
        if (!leagueFixtures.every(f => f.status === 'finished')) return;

        // All done — create playoffs asynchronously
        const createPlayoffs = async () => {
            try {
                // Build standings from league fixtures (weeks 1-8, no stage)
                const sorted = calculateStandings();

                // 1. Top 8 go directly to SON 16 (home side), 9-24 go to play-off
                const top8 = sorted.slice(0, 8);               // 1st-8th → SON 16 home
                const playoffTeams = sorted.slice(8, 24);      // 9th-24th → PLAY-OFF
                if (playoffTeams.length < 2) return;

                // 2. Shuffle play-off teams (Fisher-Yates)
                const shuffled = [...playoffTeams];
                for (let i = shuffled.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
                }

                // 3. Create PLAY-OFF matchups (week 9): pair[0]vs[1], [2]vs[3], ...
                const playoffMatchups = [];
                for (let i = 0; i < shuffled.length - 1; i += 2) {
                    playoffMatchups.push({
                        league_id: id,
                        home_profile_id: shuffled[i].profile_id,
                        away_profile_id: shuffled[i + 1].profile_id,
                        week: 9,
                        stage: 'PLAY-OFF',
                        status: 'scheduled'
                    });
                }

                const { error: poError } = await supabase.from('custom_league_fixtures').insert(playoffMatchups);
                if (poError) throw poError;

                // 4. Create SON 16 stubs (week 10):
                //    home = top 8 finishers, away = play-off pair's first team (placeholder)
                const son16Stubs = playoffMatchups.map((m, i) => ({
                    league_id: id,
                    home_profile_id: top8[i]?.profile_id || shuffled[i * 2].profile_id,
                    away_profile_id: m.home_profile_id, // placeholder: updated when play-off match is approved
                    week: 10,
                    stage: 'SON 16',
                    status: 'scheduled'
                }));

                const { error: s16Error } = await supabase.from('custom_league_fixtures').insert(son16Stubs);
                if (s16Error) throw s16Error;

                fetchLeagueDetails(true);
            } catch (e) {
                console.error('Auto playoff error:', e);
            }
        };

        createPlayoffs();
    }, [fixtures, league, participants]);

    // --- AUTO-START FAILSAFE ---
    // If league is full but no fixtures exist, generate them automatically when any user views the league
    useEffect(() => {
        const checkAndAutoStart = async () => {
            if (loading || !league || !participants.length || fixtures.length > 0) return;

            const limit = league.participant_limit || (league.type === 'champions' ? 32 : 8);
            if (participants.length >= limit) {
                console.log(`[Failsafe] League ${id} is full (${participants.length}/${limit}) but has no fixtures. Auto-starting...`);
                try {
                    const { autoGenerateFixtures } = require('../../lib/fixtures');
                    // Filter out observers from fixture generation
                    const profileIds = actualParticipants.map(p => p.profile_id);
                    const result = await autoGenerateFixtures(id as string, league.type || 'league', profileIds);

                    if (result.error) {
                        console.error("[Failsafe] Auto-start failed:", result.error);
                    } else {
                        console.log("[Failsafe] Auto-start successful!");
                        fetchLeagueDetails(true);
                    }
                } catch (e) {
                    console.error("[Failsafe] Unexpected error during auto-start:", e);
                }
            }
        };

        checkAndAutoStart();
    }, [loading, league, participants, fixtures]);

    const handleUpdateScore = async (matchId: string, field: 'home_score' | 'away_score', value: string) => {
        const numValue = parseInt(value);
        if (isNaN(numValue)) return;

        // Optimistic UI Update
        const updatedFixtures = fixtures.map(f => {
            if (f.id === matchId) {
                return { ...f, [field]: numValue };
            }
            return f;
        });
        setFixtures(updatedFixtures);

        // Update Database
        const match = updatedFixtures.find(f => f.id === matchId);
        if (match && match.home_score !== null && match.away_score !== null) {
            const { error } = await supabase
                .from('custom_league_fixtures')
                .update({
                    home_score: match.home_score,
                    away_score: match.away_score,
                    status: 'finished'
                })
                .eq('id', matchId);

            if (error) console.error("Score update error:", error);
        }
    }


    const handleOpenReporting = async (match: any) => {
        setReportingMatch(match);

        // Try to load draft first
        const draft = await Persistence.loadDraft<any>(`${Persistence.Keys.MATCH_REPORT}_${match.id}`);
        if (draft) {
            setReportingHomeScore(draft.home_score);
            setReportingAwayScore(draft.away_score);
        } else {
            setReportingHomeScore(match.home_score !== null ? match.home_score.toString() : '');
            setReportingAwayScore(match.away_score !== null ? match.away_score.toString() : '');
        }

        setReportingProofImage(null);
        setReportingModalVisible(true);
    };

    // Auto-save draft when scores change
    useEffect(() => {
        if (reportingMatch && (reportingHomeScore || reportingAwayScore)) {
            Persistence.saveDraft(`${Persistence.Keys.MATCH_REPORT}_${reportingMatch.id}`, {
                home_score: reportingHomeScore,
                away_score: reportingAwayScore
            });
        }
    }, [reportingHomeScore, reportingAwayScore, reportingMatch]);

    const pickReportingProof = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled) {
            setReportingProofImage(result.assets[0]);
        }
    };

    const handleSimulateLeague = async () => {
        if (!league || !isMasterCup) return;

        Alert.alert(
            "Lig Simülasyonu",
            "Tüm 8 haftanın maçlarına rastgele skorlar girilecek ve maçlar 'Tamamlandı' olarak işaretlenecek. Emin misiniz?",
            [
                { text: "Vazgeç", style: "cancel" },
                {
                    text: "Simule Et",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            // Fetch all fixtures for this league
                            const { data: allFixtures, error: fetchError } = await supabase
                                .from('custom_league_fixtures')
                                .select('id')
                                .eq('league_id', id);

                            if (fetchError) throw fetchError;
                            if (!allFixtures || allFixtures.length === 0) return;

                            // Update each match with random scores
                            const updates = allFixtures.map(f => {
                                const homeScore = Math.floor(Math.random() * 5); // 0-4
                                const awayScore = Math.floor(Math.random() * 5); // 0-4
                                return supabase
                                    .from('custom_league_fixtures')
                                    .update({
                                        home_score: homeScore,
                                        away_score: awayScore,
                                        status: 'finished'
                                    })
                                    .eq('id', f.id);
                            });

                            await Promise.all(updates);

                            Alert.alert("Başarılı", "Tüm lig simüle edildi! 🚀");
                            fetchLeagueDetails();
                        } catch (error: any) {
                            Alert.alert("Hata", "Simülasyon başarısız: " + error.message);
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const handleRecalculateStandings = async () => {
        setLoading(true);
        try {
            const { data: allFixtures } = await supabase.from('custom_league_fixtures').select('*').eq('league_id', id);
            const { data: currentParticipants } = await supabase.from('custom_league_participants').select('profile_id').eq('league_id', id);

            if (allFixtures && currentParticipants) {
                const leagueFixtures = allFixtures.filter((f: any) =>
                    !f.stage &&
                    f.status === 'finished' &&
                    (!isMasterCup || f.week <= 8)
                );

                const pointsMap: Record<string, any> = {};
                currentParticipants.forEach(p => pointsMap[p.profile_id] = { points: 0, gf: 0, ga: 0, played: 0, wins: 0, draws: 0, losses: 0 });

                leagueFixtures.forEach((f: any) => {
                    const h = pointsMap[f.home_profile_id], a = pointsMap[f.away_profile_id];
                    if (!h || !a) return;
                    h.played++; a.played++;
                    h.gf += f.home_score ?? 0; h.ga += f.away_score ?? 0;
                    a.gf += f.away_score ?? 0; a.ga += f.home_score ?? 0;
                    if ((f.home_score ?? 0) > (f.away_score ?? 0)) { h.points += 3; h.wins++; a.losses++; }
                    else if (f.home_score === f.away_score) { h.points += 1; a.points += 1; h.draws++; a.draws++; }
                    else { a.points += 3; a.wins++; h.losses++; }
                });

                await Promise.all(Object.entries(pointsMap).map(([pId, s]) =>
                    supabase.from('custom_league_participants').update({ ...s }).eq('league_id', id).eq('profile_id', pId)
                ));
            }
            Alert.alert("Başarılı", "Puan tablosu başarıyla güncellendi! ✅");
            fetchParticipants();
        } catch (error: any) {
            Alert.alert("Hata", "Güncelleme başarısız: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const calculateStandings = () => {
        // Filter out observers from standings calculation
        
        return actualParticipants.map(p => {
            const pFixtures = fixtures.filter(f =>
                (f.home_profile_id === p.profile_id || f.away_profile_id === p.profile_id) &&
                f.status === 'finished' &&
                !f.stage // League matches only
            );

            let points = 0;
            let goalsFor = 0;
            let goalsAgainst = 0;
            let played = pFixtures.length;

            pFixtures.forEach(f => {
                const isHome = f.home_profile_id === p.profile_id;
                const myScore = isHome ? f.home_score : f.away_score;
                const oppScore = isHome ? f.away_score : f.home_score;

                goalsFor += myScore;
                goalsAgainst += oppScore;

                if (myScore > oppScore) points += 3;
                else if (myScore === oppScore) points += 1;
            });

            return {
                profile_id: p.profile_id,
                profile: p.profile,
                points,
                averaj: goalsFor - goalsAgainst,
                goalsFor,
                goalsAgainst,
                played
            };
        }).sort((a, b) => b.points - a.points || b.averaj - a.averaj || b.goalsFor - a.goalsFor);
    };

    const handleTournamentDraw = async () => {
        if (!league) return;
        const count = participants.length;

        if (league.type === 'cup') {
            const allowedCounts = [2, 4, 8, 16, 32, 64];
            if (!allowedCounts.includes(count)) {
                Alert.alert("Hata", `Kura çekmek için oyuncu sayısı 2, 4, 8, 16 veya 32 olmalıdır. Mevcut: ${count}`);
                return;
            }

            Alert.alert(
                "Kura Çekimi",
                `${count} oyuncu ile kuralar çekilecek ve fikstür oluşturulacak. Emin misiniz?`,
                [
                    { text: "Vazgeç", style: "cancel" },
                    {
                        text: "Kura Çek",
                        onPress: async () => {
                            setLoading(true);
                            try {
                                const shuffled = [...participants].sort(() => Math.random() - 0.5);
                                const fixturesData = [];
                                for (let i = 0; i < shuffled.length; i += 2) {
                                    fixturesData.push({
                                        league_id: id,
                                        home_profile_id: shuffled[i].profile_id,
                                        away_profile_id: shuffled[i + 1].profile_id,
                                        week: 1,
                                        stage: shuffled.length === 2 ? 'Final' :
                                            shuffled.length === 4 ? 'Yarı Final' :
                                                shuffled.length === 8 ? 'Çeyrek Final' :
                                                    shuffled.length === 16 ? 'Son 16' :
                                                        shuffled.length === 32 ? 'Son 32' : 'Son 64'
                                    });
                                }
                                const { error } = await supabase.from('custom_league_fixtures').insert(fixturesData);
                                if (error) throw error;
                                Alert.alert("Başarılı", "Kuralar çekildi! 🏆");
                                fetchLeagueDetails();
                            } catch (e: any) {
                                Alert.alert("Hata", e.message);
                            } finally {
                                setLoading(false);
                            }
                        }
                    }
                ]
            );
        } else if (league.type === 'champions') {
            if (count !== 32) {
                Alert.alert("Hata", `Champions Cup kura çekimi için tam 32 oyuncu gereklidir. Mevcut: ${count}`);
                return;
            }

            Alert.alert(
                "Champions Cup Kura Çekimi",
                "32 oyuncu 8 gruba rastgele dağıtılacak ve 6 haftalık grup fikstürü oluşturulacak. Emin misiniz?",
                [
                    { text: "Vazgeç", style: "cancel" },
                    {
                        text: "Grupları Oluştur",
                        onPress: async () => {
                            setLoading(true);
                            try {
                                const shuffled = [...participants].sort(() => Math.random() - 0.5);
                                const groups = ['GRUP A', 'GRUP B', 'GRUP C', 'GRUP D', 'GRUP E', 'GRUP F', 'GRUP G', 'GRUP H'];

                                for (let i = 0; i < 8; i++) {
                                    const groupName = groups[i];
                                    const groupPlayers = shuffled.slice(i * 4, (i + 1) * 4);

                                    // Update group names for participants
                                    const { error: pErr } = await supabase
                                        .from('custom_league_participants')
                                        .update({ group_name: groupName })
                                        .eq('league_id', id)
                                        .in('profile_id', groupPlayers.map(p => p.profile_id));
                                    if (pErr) throw pErr;

                                    // Generate fixtures for this group
                                    const groupFixtures = [];
                                    const p = groupPlayers.map(gp => gp.profile_id);

                                    // Week 1: 0-1, 2-3
                                    groupFixtures.push({ league_id: id, home_profile_id: p[0], away_profile_id: p[1], week: 1, group_name: groupName, stage: 'Grup' });
                                    groupFixtures.push({ league_id: id, home_profile_id: p[2], away_profile_id: p[3], week: 1, group_name: groupName, stage: 'Grup' });
                                    // Week 2: 0-2, 1-3
                                    groupFixtures.push({ league_id: id, home_profile_id: p[0], away_profile_id: p[2], week: 2, group_name: groupName, stage: 'Grup' });
                                    groupFixtures.push({ league_id: id, home_profile_id: p[1], away_profile_id: p[3], week: 2, group_name: groupName, stage: 'Grup' });
                                    // Week 3: 0-3, 1-2
                                    groupFixtures.push({ league_id: id, home_profile_id: p[0], away_profile_id: p[3], week: 3, group_name: groupName, stage: 'Grup' });
                                    groupFixtures.push({ league_id: id, home_profile_id: p[1], away_profile_id: p[2], week: 3, group_name: groupName, stage: 'Grup' });
                                    // Week 4: 1-0, 3-2
                                    groupFixtures.push({ league_id: id, home_profile_id: p[1], away_profile_id: p[0], week: 4, group_name: groupName, stage: 'Grup' });
                                    groupFixtures.push({ league_id: id, home_profile_id: p[3], away_profile_id: p[2], week: 4, group_name: groupName, stage: 'Grup' });
                                    // Week 5: 2-0, 3-1
                                    groupFixtures.push({ league_id: id, home_profile_id: p[2], away_profile_id: p[0], week: 5, group_name: groupName, stage: 'Grup' });
                                    groupFixtures.push({ league_id: id, home_profile_id: p[3], away_profile_id: p[1], week: 5, group_name: groupName, stage: 'Grup' });
                                    // Week 6: 3-0, 2-1
                                    groupFixtures.push({ league_id: id, home_profile_id: p[3], away_profile_id: p[0], week: 6, group_name: groupName, stage: 'Grup' });
                                    groupFixtures.push({ league_id: id, home_profile_id: p[2], away_profile_id: p[1], week: 6, group_name: groupName, stage: 'Grup' });

                                    const { error: fErr } = await supabase.from('custom_league_fixtures').insert(groupFixtures);
                                    if (fErr) throw fErr;
                                }

                                Alert.alert("Başarılı", "Champions Cup kuraları çekildi ve gruplar oluşturuldu! 🏆⚽");
                                fetchLeagueDetails();
                            } catch (e: any) {
                                Alert.alert("Hata", e.message);
                            } finally {
                                setLoading(false);
                            }
                        }
                    }
                ]
            );
        } else if (league.type === 'league' || !league.type) {
            const actualCount = participants.filter(p => !p.role || p.role !== 'observer').length;
            Alert.alert(
                "Lig Fikstürü Oluştur",
                `${actualCount} oyuncu ile lig fikstürü oluşturulacak. Emin misiniz?`,
                [
                    { text: "Vazgeç", style: "cancel" },
                    {
                        text: "Oluştur",
                        onPress: async () => {
                            setLoading(true);
                            try {
                                const { generateRoundRobin, saveFixtures } = require('../../lib/fixtures');
                                // Filter out observers before generating fixtures
                                const fixturesData = generateRoundRobin(id as string, actualParticipants.map(p => p.profile_id));
                                const { error } = await saveFixtures(fixturesData);
                                if (error) throw error;
                                Alert.alert("Başarılı", "Lig fikstürü oluşturuldu! ⚽");
                                fetchLeagueDetails();
                            } catch (e: any) {
                                Alert.alert("Hata", e.message);
                            } finally {
                                setLoading(false);
                            }
                        }
                    }
                ]
            );
        }
    };

    const handleCreateMasterCupPlayoffs = async () => {
        if (!league) return;
        if (!isMasterCup) return;

        setLoading(true);
        try {
            // 1. Calculate the final league phase standings (weeks 1-8, no stage)
            const sortedTeams = calculateStandings();
            const top8 = sortedTeams.slice(0, 8);               // 1st-8th → SON 16 home
            const playoffTeams = sortedTeams.slice(8, 24);      // 9th-24th → PLAY-OFF
            if (playoffTeams.length < 2) {
                Alert.alert("Bilgi", "Play-off turu için yeterli takım yok (en az 2 gerekli).");
                setLoading(false);
                return;
            }

            // 2. Delete any existing week 9+ matches
            const { error: deleteError } = await supabase
                .from('custom_league_fixtures')
                .delete()
                .eq('league_id', id)
                .gte('week', 9);
            if (deleteError) throw deleteError;

            // 3. Shuffle play-off teams (Fisher-Yates)
            const shuffled = [...playoffTeams];
            for (let i = shuffled.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }

            // 4. Create PLAY-OFF matchups (week 9): pair[0]vs[1], [2]vs[3], ...
            const playoffMatchups = [];
            for (let i = 0; i < shuffled.length - 1; i += 2) {
                playoffMatchups.push({
                    league_id: id,
                    home_profile_id: shuffled[i].profile_id,
                    away_profile_id: shuffled[i + 1].profile_id,
                    week: 9,
                    stage: 'PLAY-OFF',
                    status: 'scheduled'
                });
            }

            const { error: poError } = await supabase.from('custom_league_fixtures').insert(playoffMatchups);
            if (poError) throw poError;

            // 5. Create SON 16 stubs (week 10):
            //    home = top 8 finishers, away = play-off pair's first team (placeholder)
            //    away will be updated to the winner after each play-off match is approved.
            const son16Stubs = playoffMatchups.map((m, i) => ({
                league_id: id,
                home_profile_id: top8[i]?.profile_id || shuffled[i * 2].profile_id, // fallback if < 8 in top8
                away_profile_id: m.home_profile_id, // placeholder: updated when play-off match is approved
                week: 10,
                stage: 'SON 16',
                status: 'scheduled'
            }));

            const { error: s16Error } = await supabase.from('custom_league_fixtures').insert(son16Stubs);
            if (s16Error) throw s16Error;

            // 6. Create Quarter-Final (Week 11) stubs: 4 matches
            // Using Son 16 home teams as placeholders to avoid NOT NULL constraint errors
            const quarterFinalStubs = [];
            for (let i = 0; i < 4; i++) {
                quarterFinalStubs.push({
                    league_id: id,
                    home_profile_id: son16Stubs[2 * i].home_profile_id,
                    away_profile_id: son16Stubs[2 * i + 1].home_profile_id,
                    week: 11,
                    stage: 'Çeyrek Final',
                    status: 'scheduled'
                });
            }
            const { data: createdQF, error: qfError } = await supabase.from('custom_league_fixtures').insert(quarterFinalStubs).select();
            if (qfError) throw qfError;

            // 7. Create Semi-Final (Week 12) stubs: 2 matches
            const semiFinalStubs = [];
            for (let i = 0; i < 2; i++) {
                semiFinalStubs.push({
                    league_id: id,
                    home_profile_id: createdQF[2 * i].home_profile_id,
                    away_profile_id: createdQF[2 * i + 1].home_profile_id,
                    week: 12,
                    stage: 'Yarı Final',
                    status: 'scheduled'
                });
            }
            const { data: createdSF, error: sfError } = await supabase.from('custom_league_fixtures').insert(semiFinalStubs).select();
            if (sfError) throw sfError;

            // 8. Create FINAL (Week 13) stub: 1 match
            const finalStub = {
                league_id: id,
                home_profile_id: createdSF[0].home_profile_id,
                away_profile_id: createdSF[1].home_profile_id,
                week: 13,
                stage: 'Final',
                status: 'scheduled'
            };
            const { error: fError } = await supabase.from('custom_league_fixtures').insert([finalStub]);
            if (fError) throw fError;

            // 9. Initialize stage start times
            const now = new Date().toISOString();
            const initialStartTimes = {
                'PLAY-OFF': now,
                'SON 16': now
            };
            const { error: updateStartTimesError } = await supabase
                .from('custom_leagues')
                .update({ stage_start_times: initialStartTimes })
                .eq('id', id);
            if (updateStartTimesError) console.error("Error setting initial start times:", updateStartTimesError);
            setStageStartTimes(initialStartTimes);

            Alert.alert(
                "Başarılı 🚀",
                `Play-off, Çeyrek, Yarı Final ve FİNAL eşleşmeleri oluşturuldu!\nİlk 8 takım SON 16'ya direkt geçti.\n\nPlay-off Eşleşmeleri:\n` +
                playoffMatchups.map((m, i) => {
                    const h = shuffled[i * 2];
                    const a = shuffled[i * 2 + 1];
                    return `${h.profile?.team_name || '?'} vs ${a.profile?.team_name || '?'}`;
                }).join('\n')
            );
            fetchLeagueDetails(true);
            setActiveTab('fixtures');
            setSelectedWeek(9);
        } catch (error: any) {
            Alert.alert("Hata", "Play-off oluşturulamadı: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const submitMatchResult = async () => {
        if (!reportingMatch) return;
        setIsSubmittingReport(true);

        try {
            const hScore = parseInt(reportingHomeScore);
            const aScore = parseInt(reportingAwayScore);

            if (isNaN(hScore) || isNaN(aScore)) {
                Alert.alert("Hata", "Lütfen geçerli skorlar girin.");
                return;
            }

            if (!reportingProofImage && !reportingMatch.proof_url) {
                Alert.alert("Hata", "Lütfen maç sonucu kanıtını (ekran görüntüsü) yükleyin.");
                return;
            }

            let proofUrl = reportingMatch.proof_url;

            if (reportingProofImage) {
                const fileName = `proof_cl_${reportingMatch.id}_${Date.now()}.jpg`;
                const { error: uploadError } = await supabase.storage
                    .from('avatars')
                    .upload(`proofs/${fileName}`, decode(reportingProofImage.base64!), {
                        contentType: 'image/jpeg',
                    });

                if (uploadError) {
                    console.error("Storage upload error:", uploadError);
                    throw new Error(`Fotoğraf yüklenemedi: ${uploadError.message}`);
                }

                const { data } = supabase.storage.from('avatars').getPublicUrl(`proofs/${fileName}`);
                proofUrl = data.publicUrl;
            }

            const { error: updateError } = await supabase
                .from('custom_league_fixtures')
                .update({
                    home_score: hScore,
                    away_score: aScore,
                    proof_url: proofUrl,
                    status: 'pending_approval'
                })
                .eq('id', reportingMatch.id);

            if (updateError) {
                console.error("Database update error:", updateError);
                throw new Error(`Veritabanı güncellenemedi: ${updateError.message}`);
            }

            Alert.alert("Başarılı", "Maç sonucu gönderildi! Onaylandıktan sonra puan tablosuna yansıyacaktır. ⏳");

            // Clear draft after successful submission
            if (reportingMatch) {
                await Persistence.clearDraft(`${Persistence.Keys.MATCH_REPORT}_${reportingMatch.id}`);
            }

            setReportingModalVisible(false);
            fetchFixtures(null, true); // Silent refresh to keep scroll position
            fetchParticipants(); // Also update standings silently

        } catch (error: any) {
            console.error("Submit error:", error);
            Alert.alert("Hata", "İşlem başarısız: " + error.message);
        } finally {
            setIsSubmittingReport(false);
        }
    };

    const [processingMatchId, setProcessingMatchId] = useState<string | null>(null);

    const handleApproveMatch = async (matchId: string) => {
        const matchToApprove = fixtures.find(f => f.id === matchId);
        if (!matchToApprove || processingMatchId) return;

        setProcessingMatchId(matchId);
        setLoading(true);
        try {
            const { error: rpcError } = await supabase.rpc('approve_custom_match', { p_match_id: matchId });
            if (rpcError) throw rpcError;


            if (isMasterCup) {
                const normalizedStage = matchToApprove?.stage?.replace(/İ/g, 'i').replace(/I/g, 'i').replace(/ı/g, 'i').toLowerCase().replace(/\s/g, '');

                // 1. Global Knockout Progression
                if (normalizedStage) {
                    const hS = Number(matchToApprove.home_score) || 0;
                    const aS = Number(matchToApprove.away_score) || 0;
                    const winnerId = hS >= aS ? matchToApprove.home_profile_id : matchToApprove.away_profile_id;
                    const placeholderId = matchToApprove.home_profile_id;

                    if (winnerId !== placeholderId) {
                        await supabase
                            .from('custom_league_fixtures')
                            .update({ home_profile_id: winnerId })
                            .eq('league_id', id)
                            .gt('week', matchToApprove.week)
                            .eq('home_profile_id', placeholderId);

                        await supabase
                            .from('custom_league_fixtures')
                            .update({ away_profile_id: winnerId })
                            .eq('league_id', id)
                            .gt('week', matchToApprove.week)
                            .eq('away_profile_id', placeholderId);
                    }

                    // 2. Stage-based Timer Progression
                    const stageMatches = fixtures.filter(f => f.week === matchToApprove.week);
                    const allFinished = stageMatches.every(f => f.id === matchId ? true : f.status === 'finished');

                    if (allFinished) {
                        const nextWeek = matchToApprove.week + 1;
                        const nextStageMatch = fixtures.find(f => f.week === nextWeek);
                        if (nextStageMatch && nextStageMatch.stage) {
                            const newStartTimes = {
                                ...stageStartTimes,
                                [nextStageMatch.stage]: new Date().toISOString()
                            };
                            await supabase
                                .from('custom_leagues')
                                .update({ stage_start_times: newStartTimes })
                                .eq('id', id);
                            setStageStartTimes(newStartTimes);
                        }
                    }
                }
            }

            // Championship Notifications
            if ((league?.type === 'cup' || isMasterCup) && matchToApprove && matchToApprove.stage) {
                const normalizedStage = matchToApprove.stage.replace(/İ/g, 'i').replace(/I/g, 'i').replace(/ı/g, 'i').toLowerCase().replace(/\s/g, '');
                if (normalizedStage === 'final') {
                    const hS = matchToApprove.home_score || 0, aS = matchToApprove.away_score || 0;
                    const champ = hS > aS ? matchToApprove.home : matchToApprove.away;
                    const cName = champ?.team_name || champ?.full_name || 'BİR TAKIM';
                    if (participants.length > 0) {
                        const notifs = participants.map(p => ({
                            user_id: p.profile_id, title: `🏆 ${league.name} ŞAMPİYONU BELLİ OLDU!`,
                            message: `Tebrikler! ${cName} kupayı kazandı! 🎉`, type: 'system', is_read: false, created_at: new Date().toISOString()
                        }));
                        await supabase.from('notifications').insert(notifs);

                        const tokens = participants.map(p => p.profile?.push_token).filter(Boolean) as string[];
                        if (tokens.length > 0) {
                            await sendPushNotification({
                                to: tokens,
                                title: `🏆 ${league.name} ŞAMPİYONU BELLİ OLDU!`,
                                body: `Tebrikler! ${cName} kupayı kazandı! 🎉`,
                                data: { league_id: id, type: 'championship' }
                            });
                        }
                    }

                    if (champ) {
                        setWinnerData(champ);
                        setCelebrationVisible(true);
                    }
                }
            }

            // Await the refresh so state is updated before user sees standings
            await fetchLeagueDetails(true);
        } catch (err: any) {
            Alert.alert("Hata", "Onaylama hatası: " + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleRejectMatch = async (matchId: string) => {
        Alert.alert(
            "Skoru Reddet",
            "Bu skoru reddetmek ve maçı tekrar oynanabilir hale getirmek istediğinize emin misiniz?",
            [
                { text: "Vazgeç", style: "cancel" },
                {
                    text: "Reddet",
                    style: "destructive",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            const { error } = await supabase
                                .from('custom_league_fixtures')
                                .update({
                                    status: 'scheduled',
                                    home_score: null,
                                    away_score: null,
                                    proof_url: null
                                })
                                .eq('id', matchId);

                            if (error) throw error;

                            Alert.alert("Başarılı", "Skor reddedildi ve maç sıfırlandı.");
                            fetchLeagueDetails(true);
                        } catch (error: any) {
                            Alert.alert("Hata", "Reddetme hatası: " + error.message);
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const handleUploadProof = async (matchId: string) => {
        // Keeping for backward compatibility or direct upload if needed, 
        // but transitioning to handleOpenReporting
    };

    const handleViewProof = (url: string) => {
        setSelectedProof(url);
    };

    const handleDelete = () => {
        Alert.alert(
            "Ligi Sil",
            "Bu ligi kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz.",
            [
                { text: "Vazgeç", style: "cancel" },
                {
                    text: "Sil",
                    style: "destructive",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            console.log("Deleting league:", id);

                            // 1. Safety Delete for Participants & Fixtures (Even if CASCADE is set)
                            await supabase.from('custom_league_fixtures').delete().eq('league_id', id);
                            await supabase.from('custom_league_participants').delete().eq('league_id', id);

                            // 2. Delete the League itself
                            const { error, count } = await supabase
                                .from('custom_leagues')
                                .delete({ count: 'exact' })
                                .eq('id', id);

                            if (error) throw error;

                            console.log("Delete result count:", count);

                            Alert.alert("Başarılı", "Lig ve tüm verileri kalıcı olarak silindi. ✅");

                            // Important: Use router.push then replace to ensure fresh state or just use replace to root
                            router.replace('/(tabs)/organization');
                        } catch (error: any) {
                            console.error("Deletion error details:", error);
                            Alert.alert("Hata", "Lig silinemedi: " + (error.message || "Bilinmeyen hata"));
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const handleSaveSettings = async () => {
        const pCount = parseInt(promotionCount) || 0;
        const rCount = parseInt(relegationCount) || 0;

        try {
            const { error } = await supabase
                .from('custom_leagues')
                .update({
                    promotion_count: pCount,
                    relegation_count: rCount
                })
                .eq('id', id);

            if (error) throw error;

            setLeague({ ...league, promotion_count: pCount, relegation_count: rCount });
            setShowSettings(false);
            Alert.alert("Başarılı", "Lig ayarları güncellendi.");
        } catch (error: any) {
            Alert.alert("Hata", "Ayarlar güncellenemedi: " + error.message);
        }
    };

    const handleTransferTeams = async (targetType: 'up' | 'down') => {
        const targetLeague = targetType === 'up' ? parentLeague : childLeague;
        const count = targetType === 'up' ? league.promotion_count : league.relegation_count;

        if (!targetLeague) return;
        if (count <= 0) {
            Alert.alert("Hata", `Lütfen önce ayarlardan ${targetType === 'up' ? 'çıkacak' : 'düşecek'} takım sayısını belirleyin.`);
            return;
        }

        Alert.alert(
            "Takım Aktarımı",
            `${league.name} ligindeki ${count} takımı ${targetLeague.name} ligi ile yer değiştirmek istediğinize emin misiniz? \n\n* Her iki ligin puanları ve fikstürleri sıfırlanacaktır.`,
            [
                { text: "Vazgeç", style: "cancel" },
                {
                    text: "Aktar ve Sıfırla",
                    onPress: async () => {
                        setIsTransferring(true);
                        try {
                            // 1. Get teams from this league (sorted)
                            const { data: currentTeams } = await supabase
                                .from('custom_league_participants')
                                .select('id, profile_id')
                                .eq('league_id', id)
                                .order('points', { ascending: false })
                                .order('gf', { ascending: false });

                            // 2. Get teams from target league (sorted)
                            const { data: targetTeams } = await supabase
                                .from('custom_league_participants')
                                .select('id, profile_id')
                                .eq('league_id', targetLeague.id)
                                .order('points', { ascending: false })
                                .order('gf', { ascending: false });

                            if (!currentTeams || !targetTeams) throw new Error("Takım verileri çekilemedi.");

                            // Identify teams to swap
                            let toMoveOut = [];
                            let toMoveIn = [];

                            if (targetType === 'up') {
                                toMoveOut = currentTeams.slice(0, count); // Top N to upper
                                toMoveIn = targetTeams.slice(-count); // Bottom N from upper
                            } else {
                                toMoveOut = currentTeams.slice(-count); // Bottom N to lower
                                toMoveIn = targetTeams.slice(0, count); // Top N from lower
                            }

                            // 3. Swap profile IDs between participants
                            // This is a profile swap logic to keep participant records but change the players
                            for (let i = 0; i < count; i++) {
                                if (toMoveOut[i] && toMoveIn[i]) {
                                    // Swap participant A's profile with participant B's profile
                                    const profA = toMoveOut[i].profile_id;
                                    const profB = toMoveIn[i].profile_id;

                                    await supabase.from('custom_league_participants').update({ profile_id: profB }).eq('id', toMoveOut[i].id);
                                    await supabase.from('custom_league_participants').update({ profile_id: profA }).eq('id', toMoveIn[i].id);
                                }
                            }

                            // 4. Reset fixtures and standings for BOTH leagues
                            const leagueIds = [id, targetLeague.id];

                            // Delete fixtures
                            await supabase.from('custom_league_fixtures').delete().in('league_id', leagueIds);

                            // Reset participants stats
                            await supabase.from('custom_league_participants')
                                .update({ points: 0, played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 })
                                .in('league_id', leagueIds);

                            Alert.alert("Başarılı", "Takımlar başarıyla yer değiştirdi ve ligler sıfırlandı! 🔁");
                            fetchLeagueDetails();
                        } catch (error: any) {
                            Alert.alert("Hata", "Aktarım sırasında hata oluştu: " + error.message);
                        } finally {
                            setIsTransferring(false);
                        }
                    }
                }
            ]
        );
    };


    const handleShare = async (ref: React.RefObject<View>, title: string) => {
        try {
            setIsPreparingShare(true);
            // Wait for one frame to allow the hidden view to render
            await new Promise(resolve => setTimeout(resolve, 100));

            if (ref.current) {
                const uri = await captureRef(ref, {
                    format: 'jpg',
                    quality: 0.9,
                    result: 'tmpfile',
                });

                await Sharing.shareAsync(uri, {
                    dialogTitle: `Paylaş: ${title}`,
                    mimeType: 'image/jpeg',
                    UTI: 'public.jpeg',
                });
            }
        } catch (error) {
            console.error("Share error:", error);
            Alert.alert("Hata", "Paylaşım yapılırken bir sorun oluştu.");
        } finally {
            setIsPreparingShare(false);
        }
    };

    const handleShareText = async () => {
        try {
            const shareCode = league?.short_code || id;
            const appLink = 'https://play.google.com/store/apps/details?id=com.efootballfederation.mobile';
            const message = `🏆 *${league?.name?.toUpperCase() || 'TURNUVA'}* organizasyonuna davetlisin!\n\n` +
                `👉 *KODLA KATIL:* Uygulamayı aç, 'Organizasyon' kısmına gir ve bu kodu yaz:\n\n` +
                `*${shareCode}*\n\n` +
                `📲 Uygulamayı İndir:\n${appLink}`;

            await Share.share({
                message,
                title: league?.name,
            });
        } catch (error: any) {
            Alert.alert("Hata", "Paylaşım sırasında bir hata oluştu: " + error.message);
        }
    };

    const handleJoinAsObserver = async () => {
        if (!userId) return;
        
        if (!observerCodeInput || observerCodeInput.trim().length !== 4) {
            Alert.alert("Hata", "Lütfen 4 haneli geçerli bir kod girin.");
            return;
        }

        if (observerCodeInput.trim() !== league.observer_code) {
            Alert.alert("Hata", "Gözcü kodu hatalı. Lütfen kontrol edin.");
            return;
        }

        const observerCount = participants.filter(p => p.role === 'observer').length;
        if (observerCount >= 2) {
            Alert.alert("Hata", "Bu organizasyon için gözcü kontenjanı dolu (Maksimum 2).");
            return;
        }

        setJoiningAsObserver(true);
        try {
            const { error } = await supabase
                .from('custom_league_participants')
                .insert({
                    league_id: id,
                    profile_id: userId,
                    role: 'observer'
                });

            if (error) throw error;

            Alert.alert("Başarılı", "Gözcü Hakem olarak katıldınız! 👁️✅");
            setObserverCodeInput('');
            fetchLeagueDetails(true);
        } catch (error: any) {
            Alert.alert("Hata", "Katılım sağlanamadı: " + error.message);
        } finally {
            setJoiningAsObserver(false);
        }
    };

    const handleForceAdvanceCup = async () => {
        if (!league || (league.type !== 'cup' && !isMasterCup)) return;

        const currentMaxWeek = Math.max(...fixtures.map(f => f.week));
        const currentWeekFixtures = fixtures.filter(f => f.week === currentMaxWeek);
        const allFinished = currentWeekFixtures.every(f => f.status === 'finished');

        if (!allFinished) {
            Alert.alert("Uyarı", "Sonraki tura geçmek için bu turdaki tüm maçların sonuçlanmış olması gerekmektedir.");
            return;
        }

        const nextWeekExists = fixtures.some(f => f.week === currentMaxWeek + 1);
        if (nextWeekExists) {
            Alert.alert("Uyarı", "Sonraki tur maçları zaten oluşturulmuş.");
            return;
        }

        setLoading(true);
        try {
            const sortedFixtures = [...currentWeekFixtures].sort((a, b) => a.id.localeCompare(b.id));
            const winners = [];
            for (const match of sortedFixtures) {
                if (match.home_score > match.away_score) winners.push(match.home_profile_id);
                else winners.push(match.away_profile_id); // includes away win and tie breaker fallback
            }

            let matchCount = winners.length / 2;
            let stageName = '';
            let finalContenders = winners;

            if (isMasterCup && (currentWeekFixtures[0]?.stage === 'PLAY-OFF' || currentWeekFixtures[0]?.stage === 'Play-off Turu')) {
                // Moving from Play-off to Son 16
                const leagueStandings = calculateStandings();
                const top8 = leagueStandings.slice(0, 8).map(t => t.profile_id);
                finalContenders = [...top8, ...winners];
                matchCount = finalContenders.length / 2;
                stageName = 'Son 16';
            } else if (matchCount >= 32) stageName = 'Son 64';
            else if (matchCount >= 16) stageName = 'Son 32';
            else if (matchCount >= 8) stageName = 'Son 16';
            else if (matchCount >= 4) stageName = 'Çeyrek Final';
            else if (matchCount >= 2) stageName = 'Yarı Final';
            else if (matchCount === 1) stageName = 'Final';
            else {
                Alert.alert("Bilgi", "Kupa zaten şampiyonunu buldu.");
                setLoading(false);
                return;
            }

            const newFixtures = [];
            for (let i = 0; i < matchCount; i++) {
                newFixtures.push({
                    league_id: league.id,
                    home_profile_id: finalContenders[2 * i],
                    away_profile_id: finalContenders[2 * i + 1],
                    week: currentMaxWeek + 1,
                    stage: stageName,
                    status: 'scheduled'
                });
            }

            const { error } = await supabase.from('custom_league_fixtures').insert(newFixtures);
            if (error) throw error;

            Alert.alert("Başarılı", `Bütün maçlar tamamlandığı için ${stageName} eşleşmeleri başarıyla otomatik oluşturuldu!`);
            fetchLeagueDetails();
        } catch (error: any) {
            console.error("Force advance error:", error);
            Alert.alert("Hata", "Tur atlatılırken hata oluştu: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    if (loading && !league) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <ActivityIndicator size="large" color={Colors.primary} />
                </View>
            </SafeAreaView>
        );
    }

    const renderBracketShareModal = () => {
        if (!bracketShareModalVisible) return null;

        const weeks = [...new Set(fixtures.map(f => f.week))].sort((a, b) => a - b);
        const activeWeek = selectedBracketWeek !== null ? selectedBracketWeek : (weeks.length > 0 ? weeks[0] : null);

        const stageMatches2 = activeWeek !== null ? fixtures.filter(f => f.week === activeWeek).sort((a, b) => a.id.localeCompare(b.id)) : [];
        const sName = stageMatches2.length > 0 && stageMatches2[0].stage
            ? stageMatches2[0].stage?.toUpperCase()
            : `TUR ${activeWeek}`;

        return (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.92)', zIndex: 999999, elevation: 999999, justifyContent: 'center', padding: 20 }]}>
                {/* 
                    Wrapping in an isolated ScrollView severs the layout tree completely on Android, 
                    preventing view-shot from rendering the background ScrollView content.
                */}
                <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} showsVerticalScrollIndicator={false}>
                    <View
                        ref={bracketShareCaptureRef}
                        collapsable={false}
                        style={{ backgroundColor: '#081028', borderRadius: 16, width: '100%', overflow: 'hidden' }}
                    >
                        {renderLeagueShareHeader()}
                        <View style={{ alignItems: 'center', marginBottom: 20, paddingHorizontal: 20 }}>
                            <Text style={{ color: Colors.primary, fontSize: 22, fontWeight: '900', letterSpacing: 2 }}>{sName}</Text>
                        </View>

                        {/* Match Cards */}
                        <View style={{ gap: 6 }}>
                            {stageMatches2.map((match, idx) => {
                                const homeWon = match.status === 'finished' && match.home_score > match.away_score;
                                const awayWon = match.status === 'finished' && match.away_score > match.home_score;
                                return (
                                    <View key={match.id} style={[styles.premiumMatchCard, {
                                        paddingVertical: 10, paddingHorizontal: 12, marginBottom: 0,
                                        backgroundColor: 'rgba(255,255,255,0.03)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)'
                                    }]}>
                                        {/* Home Team */}
                                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
                                            {match.home?.avatar_url ? (
                                                <Image source={{ uri: match.home.avatar_url }} style={{ width: 20, height: 20, borderRadius: 10, marginRight: 5 }} />
                                            ) : (
                                                <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center', marginRight: 5 }}>
                                                    <Ionicons name="shield-outline" size={12} color="#475569" />
                                                </View>
                                            )}
                                            <Text style={{ color: homeWon ? Colors.primary : '#F1F5F9', fontSize: 11, fontWeight: homeWon ? '900' : '700', flex: 1 }} numberOfLines={2}>
                                                {match.home?.team_name || match.home?.full_name || 'BEKLENİYOR'}
                                            </Text>
                                        </View>

                                        {/* Center: Score */}
                                        <View style={{ alignItems: 'center', paddingHorizontal: 6, minWidth: 65 }}>
                                            {match.status === 'finished' ? (
                                                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                                                    <Text style={{ color: homeWon ? Colors.primary : '#FFF', fontSize: 14, fontWeight: '900' }}>{match.home_score}</Text>
                                                    <Text style={{ color: '#475569', fontSize: 12, marginHorizontal: 4 }}>-</Text>
                                                    <Text style={{ color: awayWon ? Colors.primary : '#FFF', fontSize: 14, fontWeight: '900' }}>{match.away_score}</Text>
                                                </View>
                                            ) : (
                                                <Text style={{ color: '#334155', fontSize: 12, fontWeight: '700' }}>VS</Text>
                                            )}
                                        </View>

                                        {/* Away Team */}
                                        <View style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center' }}>
                                            {match.away?.avatar_url ? (
                                                <Image source={{ uri: match.away.avatar_url }} style={{ width: 20, height: 20, borderRadius: 10, marginLeft: 5 }} />
                                            ) : (
                                                <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center', marginLeft: 5 }}>
                                                    <Ionicons name="shield-outline" size={12} color="#475569" />
                                                </View>
                                            )}
                                            <Text style={{ color: awayWon ? Colors.primary : '#F1F5F9', fontSize: 11, fontWeight: awayWon ? '900' : '700', flex: 1, textAlign: 'right' }} numberOfLines={2}>
                                                {match.away?.team_name || match.away?.full_name || 'BEKLENİYOR'}
                                            </Text>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    </View>
                </ScrollView>
            </View>
        );
    };
    const CelebrationModal = () => {
        if (!celebrationVisible || !winnerData) return null;

        const scale = useSharedValue(0.3);
        const opacity = useSharedValue(0);
        const trophyY = useSharedValue(50);
        const glowOpacity = useSharedValue(0.3);

        useEffect(() => {
            scale.value = withSpring(1, { damping: 12 });
            opacity.value = withTiming(1, { duration: 800 });
            trophyY.value = withSpring(0, { damping: 10 });
            glowOpacity.value = withRepeat(
                withSequence(withTiming(0.8, { duration: 1500 }), withTiming(0.3, { duration: 1500 })),
                -1,
                true
            );

            // Success Haptic
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }, []);

        const animatedTrophyStyle = useAnimatedStyle(() => ({
            transform: [
                { scale: scale.value },
                { translateY: trophyY.value }
            ] as any,
            opacity: opacity.value,
        }));

        const animatedGlowStyle = useAnimatedStyle(() => ({
            opacity: glowOpacity.value,
            transform: [{ scale: interpolate(glowOpacity.value, [0.3, 0.8], [1, 1.2]) }] as any
        }));

        return (
            <Modal transparent visible={celebrationVisible} animationType="fade">
                <View style={{ flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.95)', justifyContent: 'center', alignItems: 'center' }}>
                    <TouchableOpacity
                        activeOpacity={1}
                        onPress={() => setCelebrationVisible(false)}
                        style={StyleSheet.absoluteFill}
                    />

                    <View style={{ width: '90%', alignItems: 'center' }}>
                        {/* Shimmering Background Glow */}
                        <Animated.View style={[{
                            position: 'absolute',
                            width: 300,
                            height: 300,
                            borderRadius: 150,
                            backgroundColor: 'rgba(234, 179, 8, 0.2)',
                            zIndex: -1
                        }, animatedGlowStyle]}
                        />

                        {/* TEBRİKLER Text */}
                        <Animated.Text style={{
                            color: '#EAB308',
                            fontSize: 48,
                            fontWeight: '900',
                            letterSpacing: 4,
                            marginBottom: 20,
                            textShadowColor: 'rgba(234, 179, 8, 0.5)',
                            textShadowOffset: { width: 0, height: 0 },
                            textShadowRadius: 20
                        }}>
                            TEBRİKLER!
                        </Animated.Text>

                        {/* Trophy Image */}
                        <Animated.Image
                            source={TROPHY_IMAGE}
                            style={[{ width: 280, height: 280, marginBottom: 30 }, animatedTrophyStyle]}
                            resizeMode="contain"
                        />

                        {/* Winner Info */}
                        <View style={{ alignItems: 'center' }}>
                            <Text style={{ color: '#94A3B8', fontSize: 16, letterSpacing: 2, marginBottom: 10 }}>MASTER CUP ŞAMPİYONU</Text>
                            <Text style={{ color: '#FFF', fontSize: 32, fontWeight: '900', textAlign: 'center' }}>
                                {winnerData.team_name?.toUpperCase() || winnerData.full_name?.toUpperCase() || 'ŞAMPİYON'}
                            </Text>
                        </View>

                        {/* Close Button */}
                        <TouchableOpacity
                            onPress={() => setCelebrationVisible(false)}
                            style={{
                                marginTop: 40,
                                paddingHorizontal: 30,
                                paddingVertical: 15,
                                borderRadius: 30,
                                borderWidth: 2,
                                borderColor: 'rgba(234, 179, 8, 0.5)',
                                backgroundColor: 'rgba(234, 179, 8, 0.1)'
                            }}
                        >
                            <Text style={{ color: '#EAB308', fontWeight: 'bold', fontSize: 16 }}>DEVAM ET</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        );
    };

    const ObserverCodeModal = () => (
        <Modal visible={observerModalVisible} transparent animationType="fade" onRequestClose={() => setObserverModalVisible(false)}>
            <View style={{ flex: 1, backgroundColor: "rgba(2, 6, 23, 0.9)", justifyContent: "center", alignItems: "center", padding: 20 }}>
                <View style={{ backgroundColor: "#0F172A", borderRadius: 24, padding: 30, width: "100%", borderWidth: 1, borderColor: "rgba(0, 242, 255, 0.2)", alignItems: "center" }}>
                    <Ionicons name="eye" size={40} color={Colors.primary} />
                    <Text style={{ color: "#FFF", fontSize: 22, fontWeight: "900", marginBottom: 10 }}>GÖZCÜ HAKEM KODU</Text>
                    <Text style={{ color: "#94A3B8", textAlign: "center", marginBottom: 25 }}>Bu kodu paylaştığınız kişiler organizasyona gözcü olarak katılabilir.</Text>
                    <Text style={{ color: Colors.primary, fontSize: 36, fontWeight: "900", letterSpacing: 8 }}>{league?.observer_code || "------"}</Text>
                    <TouchableOpacity onPress={() => setObserverModalVisible(false)} style={{ marginTop: 20, padding: 15, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.05)", width: "100%", alignItems: "center" }}>
                        <Text style={{ color: "#FFF" }}>KAPAT</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );

    if (loading && !league) return <ActivityIndicator size="large" style={{flex:1}} />;
        if (!league) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                    <Text style={{ color: '#FFF' }}>Lig bulunamadı.</Text>
                    <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 20 }}>
                        <Text style={{ color: Colors.primary }}>Geri Dön</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <CelebrationModal />
            <ObserverCodeModal />
            <View style={styles.header}>
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' }}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                        <Ionicons name="arrow-back" size={24} color="#FFF" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle} numberOfLines={1}>
                        {(league?.type === 'champions' || league?.image_url === 'LOCAL_UCL_BANNER')
                            ? 'FEDERATION CHAMPIONS CUP'
                            : (league?.name ? league.name.toUpperCase() : 'LİG DETAYI')}
                    </Text>
                </View>

                <View style={styles.headerActions}>
                    {canDelete && (
                        <TouchableOpacity 
                            style={styles.shareBtn} 
                            onPress={() => setObserverModalVisible(true)}
                        >
                            <Ionicons name="eye-outline" size={20} color={Colors.primary} />
                        </TouchableOpacity>
                    )}

                    {canDelete && (
                        <TouchableOpacity style={styles.shareBtn} onPress={handleDelete}>
                            <Ionicons name="trash-outline" size={20} color="#EF4444" />
                        </TouchableOpacity>
                    )}

                    <TouchableOpacity
                        style={styles.shareBtn}
                        onPress={() => {
                            if (activeTab === 'standings') {
                                handleShare(standingsShareRef, 'Puan Durumu');
                            } else if (activeTab === 'fixtures') {
                                handleShare(fixturesShareRef as any, 'Fikstür');
                            }
                        }}
                    >
                        <Ionicons name="share-social-outline" size={20} color={Colors.primary} />
                    </TouchableOpacity>

                    {canManage && (
                        <TouchableOpacity
                            style={styles.shareBtn}
                            onPress={() => setShowSettings(true)}
                        >
                            <Ionicons name="settings-outline" size={20} color={Colors.primary} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* League Banner - Premium Layered Version (Blur Background + Original Image) */}
            <View style={[
                styles.banner,
                { height: bannerHeight },
                (league?.type === 'champions' || league?.type === 'cup' || league?.image_url === 'LOCAL_MASTERCUP_BANNER' || league?.name?.toLowerCase().includes('şampiyon')) && {
                    backgroundColor: '#020617',
                    marginBottom: 0
                }
            ]}>
                <View style={StyleSheet.absoluteFill}>
                    {(() => {
                        let source: any = null;
                        if (league?.image_url && !['LOCAL_MASTERCUP_BANNER', 'LOCAL_UCL_BANNER'].includes(league.image_url)) {
                            source = { uri: league.image_url };
                        } else if (league?.image_url === 'LOCAL_MASTERCUP_BANNER' || league?.type === 'mastercup' || league?.name === 'Efootball Master Cup') {
                            source = MASTERCUP_BANNER;
                        } else if (league?.image_url === 'LOCAL_UCL_BANNER' || league?.type === 'champions' || league?.type === 'cup' || (league?.name && league.name.toLowerCase().includes('şampiyon'))) {
                            source = UCL_BANNER;
                        }

                        if (!source) {
                            return (
                                <View style={[styles.bannerImage, { backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center' }]}>
                                    <Ionicons name="trophy" size={64} color={Colors.primary} />
                                </View>
                            );
                        }

                        // Check if source is a local asset (number in React Native) or fixed URL
                        const isLocalBanner = typeof source === 'number' || (league?.image_url && ['LOCAL_MASTERCUP_BANNER', 'LOCAL_UCL_BANNER'].includes(league.image_url));

                        return (
                            <>
                                {/* Layer 1: Blurred Background - Fills the entire area including sides */}
                                <Image
                                    source={source}
                                    style={StyleSheet.absoluteFill}
                                    resizeMode="cover"
                                    blurRadius={20}
                                />
                                {/* Dark overlay for better contrast */}
                                <View style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' }} />

                                {/* Layer 2: Main Image - No cropping for custom photos, cover for local banners */}
                                <Image
                                    source={source}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                    }}
                                    resizeMode={isLocalBanner ? "cover" : "contain"}
                                />
                            </>
                        );
                    })()}
                </View>
            </View>

            {/* Champions League Group Selection - Directly Under Photo */}
            {league?.type === 'champions' && (activeTab === 'standings' || activeTab === 'fixtures') && (
                <View style={[styles.groupTabContainer, { marginTop: 0, marginBottom: 10 }]}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 15 }}>
                        {['A GRUBU', 'B GRUBU', 'C GRUBU', 'D GRUBU', 'E GRUBU', 'F GRUBU', 'G GRUBU', 'H GRUBU'].map((group_label, idx) => {
                            const group_id = ['GRUP A', 'GRUP B', 'GRUP C', 'GRUP D', 'GRUP E', 'GRUP F', 'GRUP G', 'GRUP H'][idx];
                            return (
                                <TouchableOpacity
                                    key={group_id}
                                    onPress={() => setSelectedGroup(group_id)}
                                    activeOpacity={0.7}
                                    style={[
                                        styles.premiumGroupTab,
                                        selectedGroup === group_id && styles.activePremiumGroupTab
                                    ]}
                                >
                                    <View style={StyleSheet.absoluteFill}>
                                        <LinearGradient
                                            colors={selectedGroup === group_id ? ['#00F2FF', '#00457C'] : ['transparent', 'transparent']}
                                            style={[StyleSheet.absoluteFill, { borderRadius: 12 }]}
                                        />
                                    </View>
                                    <Text style={[
                                        styles.premiumGroupTabText,
                                        selectedGroup === group_id && styles.activePremiumGroupTabText
                                    ]}>
                                        {group_label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>
            )}

            {/* Tab Navigation */}
            {league?.type !== 'champions' && (
                <View style={[styles.tabContainer, { marginBottom: 10 }]}>
                    <TouchableOpacity
                        onPress={() => setActiveTab('standings')}
                        style={[styles.tabItem, activeTab === 'standings' && styles.activeTabItem]}
                    >
                        <Ionicons name="podium-outline" size={16} color={activeTab === 'standings' ? Colors.primary : '#CBD5E1'} />
                        <Text style={[styles.tabText, activeTab === 'standings' && styles.activeTabText, { color: activeTab === 'standings' ? Colors.primary : '#CBD5E1' }]}>
                            {league?.type === 'cup' ? 'EŞLEŞMELER' : 'PUAN DURUMU'}
                        </Text>
                    </TouchableOpacity>

                    {league?.type !== 'cup' && (
                        <TouchableOpacity
                            onPress={() => setActiveTab('fixtures')}
                            style={[styles.tabItem, activeTab === 'fixtures' && styles.activeTabItem]}
                        >
                            <Ionicons name="calendar-outline" size={16} color={activeTab === 'fixtures' ? Colors.primary : '#CBD5E1'} />
                            <Text style={[styles.tabText, activeTab === 'fixtures' && styles.activeTabText, { color: activeTab === 'fixtures' ? Colors.primary : '#CBD5E1' }]}>FİKSTÜR</Text>
                        </TouchableOpacity>
                    )}

                    {canManage && (
                        <TouchableOpacity
                            onPress={() => setActiveTab('management')}
                            style={[styles.tabItem, activeTab === 'management' && styles.activeTabItem]}
                        >
                            <View style={{ position: 'relative' }}>
                                <Ionicons name="shield-checkmark-outline" size={16} color={activeTab === 'management' ? Colors.primary : '#CBD5E1'} />
                                {fixtures.filter(f => f.status === 'pending_approval').length > 0 && (
                                    <View style={styles.redDot} />
                                )}
                                {isCupReadyToAdvance && fixtures.filter(f => f.status === 'pending_approval').length === 0 && (
                                    <View style={[styles.redDot, { backgroundColor: '#10B981' }]} />
                                )}
                            </View>
                            <Text style={[styles.tabText, activeTab === 'management' && styles.activeTabText, { color: activeTab === 'management' ? Colors.primary : '#CBD5E1' }]}>YÖNETİM</Text>
                        </TouchableOpacity>
                    )}
                </View>
            )}

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ paddingBottom: 40 }}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
            >

                {/* --- HIERARCHY MANAGEMENT SECTION --- */}
                {(parentLeague || childLeague) && (
                    <View style={styles.hierarchySection}>
                        <Text style={styles.hierarchyTitle}>HİYERARŞİ YÖNETİMİ</Text>

                        {parentLeague && (
                            <View style={styles.hierarchyItem}>
                                <View style={styles.hierarchyLabelContainer}>
                                    <Ionicons name="chevron-up-circle" size={20} color={Colors.primary} />
                                    <View style={{ marginLeft: 10 }}>
                                        <Text style={styles.hierarchyLabelText}>Üst Lig</Text>
                                        <Text style={styles.hierarchyValueText}>{parentLeague.name}</Text>
                                    </View>
                                </View>
                                {isCreator && (
                                    <TouchableOpacity
                                        style={styles.transferBtn}
                                        onPress={() => handleTransferTeams('up')}
                                        disabled={isTransferring}
                                    >
                                        {isTransferring ? (
                                            <ActivityIndicator size="small" color="#000" />
                                        ) : (
                                            <>
                                                <Ionicons name="swap-vertical" size={16} color="#000" />
                                                <Text style={styles.transferBtnText}>TAKIMLARI GÖNDER</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                )}
                            </View>
                        )}

                        {childLeague && (
                            <View style={styles.hierarchyItem}>
                                <View style={styles.hierarchyLabelContainer}>
                                    <Ionicons name="chevron-down-circle" size={20} color="#EF4444" />
                                    <View style={{ marginLeft: 10 }}>
                                        <Text style={styles.hierarchyLabelText}>Alt Lig</Text>
                                        <Text style={styles.hierarchyValueText}>{childLeague.name}</Text>
                                    </View>
                                </View>
                                {isCreator && (
                                    <TouchableOpacity
                                        style={[styles.transferBtn, { backgroundColor: '#EF4444' }]}
                                        onPress={() => handleTransferTeams('down')}
                                        disabled={isTransferring}
                                    >
                                        {isTransferring ? (
                                            <ActivityIndicator size="small" color="#FFF" />
                                        ) : (
                                            <>
                                                <Ionicons name="swap-vertical" size={16} color="#FFF" />
                                                <Text style={[styles.transferBtnText, { color: '#FFF' }]}>TAKIMLARI DÜŞÜR</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                )}
                            </View>
                        )}
                    </View>
                )}



                {/* --- 0. TOURNAMENT DRAW / STATUS (For Cup/CL/League with no fixtures) --- */}
                {fixtures.length === 0 && activeTab !== 'management' && (league?.type === 'cup' || league?.type === 'champions' || league?.type === 'league' || league?.type === 'mastercup' || !league?.type) && (
                    <View style={styles.participationCard}>
                        <LinearGradient
                            colors={['rgba(0, 242, 255, 0.15)', 'rgba(0, 242, 255, 0.05)']}
                            style={styles.participationHeaderGradient}
                        >
                            <View style={styles.participationHeaderInfo}>
                                <View>
                                    <Text style={styles.participationTitle}>KATILIM DURUMU</Text>
                                    <Text style={styles.participationSubTitle}>
                                        {actualParticipants.length} / {league?.participant_limit || (league?.type === 'champions' ? '32' : (league?.type === 'mastercup' ? '36' : '8'))} OYUNCU
                                    </Text>
                                </View>
                                <View style={styles.participationIconBadge}>
                                    <Ionicons name="people" size={24} color={Colors.primary} />
                                </View>
                            </View>

                            {/* Progress Bar */}
                            <View style={styles.participationProgressContainer}>
                                <View style={styles.participationProgressBarBackground}>
                                    <LinearGradient
                                        colors={[Colors.primary, '#00C2FF']}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 0 }}
                                        style={[
                                            styles.participationProgressBarFill,
                                            { 
                                                width: `${Math.min(100, (actualParticipants.length / (league?.participant_limit || (league?.type === 'champions' ? 32 : (league?.type === 'mastercup' ? 36 : 18)))) * 100)}%` 
                                            }
                                        ]}
                                    />
                                </View>
                            </View>
                        </LinearGradient>

                        {/* Participants Scrollable List */}
                        <View style={styles.participationListContainer}>
                            <ScrollView 
                                nestedScrollEnabled 
                                showsVerticalScrollIndicator={true}
                                contentContainerStyle={{ paddingVertical: 5 }}
                            >
                                {actualParticipants.length === 0 ? (
                                    <View style={styles.participationEmptyState}>
                                        <Ionicons name="people-outline" size={40} color="rgba(255,255,255,0.05)" />
                                        <Text style={styles.participationEmptyText}>Henüz kimse katılmadı.</Text>
                                    </View>
                                ) : (
                                    <View style={{ gap: 10 }}>
                                        {participants.filter(p => !p.role || p.role !== 'observer').map((p, idx) => (
                                            <TouchableOpacity 
                                                key={p.id || idx} 
                                                activeOpacity={0.8}
                                                style={styles.participationRow}
                                            >
                                                <View style={styles.participationRankBadge}>
                                                    <Text style={styles.participationRankText}>{idx + 1}</Text>
                                                </View>
                                                
                                                <View style={styles.participationAvatarWrapper}>
                                                    {p.profile?.avatar_url ? (
                                                        <Image source={{ uri: p.profile.avatar_url }} style={styles.participationAvatar} />
                                                    ) : (
                                                        <View style={styles.participationAvatarPlaceholder}>
                                                            <Ionicons name="person" size={14} color="#475569" />
                                                        </View>
                                                    )}
                                                </View>

                                                <View style={styles.participationMainInfo}>
                                                    <Text style={styles.participationTeamName} numberOfLines={1}>
                                                        {p.profile?.team_name || 'İsimsiz Takım'}
                                                    </Text>
                                                    <Text style={styles.participationPlayerName} numberOfLines={1}>
                                                        {p.profile?.full_name || 'Gizli Profil'}
                                                    </Text>
                                                </View>

                                                <View style={styles.participationStatusBadge}>
                                                    <View style={styles.participationStatusDot} />
                                                    <Text style={styles.participationStatusText}>ONAYLI</Text>
                                                </View>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                )}
                            </ScrollView>
                        </View>

                        {/* Observers List */}
                        <View style={[styles.participationHeaderInfo, { marginTop: 20, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', paddingTop: 15 }]}>
                            <View>
                                <Text style={styles.participationTitle}>GÖZCÜ HAKEMLER</Text>
                                <Text style={styles.participationSubTitle}>
                                    {participants.filter(p => p.role === 'observer').length} / 2 POZİSYON
                                </Text>
                            </View>
                            <View style={[styles.participationIconBadge, { backgroundColor: 'rgba(234, 179, 8, 0.1)' }]}>
                                <Ionicons name="eye" size={20} color={Colors.gold} />
                            </View>
                        </View>

                        <View style={[styles.participationListContainer, { minHeight: 0 }]}>
                            {participants.filter(p => p.role === 'observer').length === 0 ? (
                                <View style={[styles.participationEmptyState, { paddingVertical: 15 }]}>
                                    <Text style={[styles.participationEmptyText, { fontSize: 12 }]}>Henüz gözcü hakem atanmadı.</Text>
                                </View>
                            ) : (
                                <View style={{ gap: 8, paddingVertical: 10 }}>
                                    {participants.filter(p => p.role === 'observer').map((p, idx) => (
                                        <View key={p.id || idx} style={[styles.participationRow, { backgroundColor: 'rgba(234, 179, 8, 0.05)', borderColor: 'rgba(234, 179, 8, 0.1)' }]}>
                                            <View style={styles.participationAvatarWrapper}>
                                                {p.profile?.avatar_url ? (
                                                    <Image source={{ uri: p.profile.avatar_url }} style={styles.participationAvatar} />
                                                ) : (
                                                    <View style={styles.participationAvatarPlaceholder}>
                                                        <Ionicons name="person" size={12} color="#475569" />
                                                    </View>
                                                )}
                                            </View>
                                            <View style={styles.participationMainInfo}>
                                                <Text style={[styles.participationTeamName, { fontSize: 13 }]} numberOfLines={1}>
                                                    {p.profile?.team_name || 'Gözcü Hakem'}
                                                </Text>
                                                <Text style={styles.participationPlayerName} numberOfLines={1}>
                                                    {p.profile?.full_name || 'Onaylı Yetkili'}
                                                </Text>
                                            </View>
                                            <View style={[styles.participationStatusBadge, { backgroundColor: 'rgba(234, 179, 8, 0.2)' }]}>
                                                <Text style={[styles.participationStatusText, { color: Colors.gold }]}>GÖZCÜ</Text>
                                            </View>
                                        </View>
                                    ))}
                                </View>
                            )}
                        </View>

                        {/* Join as Observer Action */}
                        {!currentParticipant && participants.filter(p => p.role === 'observer').length < 2 && (
                            <View style={{ marginTop: 15, padding: 15, backgroundColor: 'rgba(0, 242, 255, 0.05)', borderRadius: 15, borderWidth: 1, borderColor: 'rgba(0, 242, 255, 0.1)' }}>
                                <Text style={{ color: Colors.primary, fontSize: 14, fontWeight: 'bold', marginBottom: 10 }}>Gözcü Hakem Olarak Katıl</Text>
                                <View style={{ flexDirection: 'row', gap: 10 }}>
                                    <TextInput
                                        style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', color: '#FFF', borderRadius: 10, paddingHorizontal: 15, height: 45, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}
                                        placeholder="Gözcü Kodunu Girin..."
                                        placeholderTextColor="#64748B"
                                        value={observerCodeInput}
                                        onChangeText={setObserverCodeInput}
                                        keyboardType="numeric"
                                        maxLength={4}
                                    />
                                    <TouchableOpacity 
                                        onPress={handleJoinAsObserver}
                                        disabled={joiningAsObserver}
                                        style={{ backgroundColor: Colors.primary, paddingHorizontal: 20, borderRadius: 10, justifyContent: 'center', opacity: joiningAsObserver ? 0.6 : 1 }}
                                    >
                                        {joiningAsObserver ? (
                                            <ActivityIndicator size="small" color="#000" />
                                        ) : (
                                            <Text style={{ color: '#000', fontWeight: 'bold' }}>KATIL</Text>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {/* Professional Status Banner */}
                        <LinearGradient
                            colors={['rgba(16, 185, 129, 0.1)', 'rgba(16, 185, 129, 0.02)']}
                            style={styles.participationStatusBanner}
                        >
                            <Ionicons name="flash" size={16} color="#10B981" />
                            <Text style={styles.participationStatusBannerText}>
                                OYUNCU SAYISI TAMAMLANDIĞINDA {league?.type === 'cup' ? 'KUPA' : 'LİG'} BAŞLATILABİLİR
                            </Text>
                        </LinearGradient>
                    </View>
                )}

                {/* --- 1. PUAN DURUMU --- */}
                {activeTab === 'standings' && (
                    <View style={{ marginTop: 0 }}>
                        {league?.type === 'champions' && (
                            <View ref={standingsRef} collapsable={false} style={{ backgroundColor: '#0F172A' }}>
                                {participants.filter(p => p.group_name === selectedGroup).length > 0 ? (
                                    <View style={{ marginBottom: 25 }}>
                                        <View style={[styles.premiumGroupHeader, { justifyContent: 'space-between', alignItems: 'center' }]}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                                <Ionicons name="calendar-outline" size={14} color="#BF77FF" />
                                                <Text style={styles.premiumGroupTitle}>
                                                    {(() => {
                                                        const idx = ['GRUP A', 'GRUP B', 'GRUP C', 'GRUP D', 'GRUP E', 'GRUP F', 'GRUP G', 'GRUP H'].indexOf(selectedGroup);
                                                        return idx !== -1 ? `${idx + 1}. HAFTA` : selectedGroup;
                                                    })()}
                                                </Text>
                                            </View>

                                            {canManage && (
                                                <TouchableOpacity
                                                    onPress={() => setActiveTab('management')}
                                                    activeOpacity={0.7}
                                                    style={[
                                                        styles.premiumGroupTab,
                                                        (activeTab as any) === 'management' && styles.activePremiumGroupTab,
                                                        { height: 36, paddingHorizontal: 12, borderColor: '#FFFFFF', borderWidth: (activeTab as any) === 'management' ? 0 : 1, minWidth: 70, borderRadius: 12, justifyContent: 'center' }
                                                    ]}
                                                >
                                                    <View style={StyleSheet.absoluteFill}>
                                                        <LinearGradient
                                                            colors={(activeTab as any) === 'management' ? ['#FFFFFF', '#E2E8F0'] : ['transparent', 'transparent']}
                                                            style={[StyleSheet.absoluteFill, { borderRadius: 12 }]}
                                                        />
                                                    </View>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                                        <Ionicons name="shield-checkmark-outline" size={10} color={(activeTab as any) === 'management' ? '#0F172A' : '#FFFFFF'} />
                                                        <Text style={[
                                                            styles.premiumGroupTabText,
                                                            (activeTab as any) === 'management' && styles.activePremiumGroupTabText,
                                                            { fontSize: 10, fontWeight: '900', color: (activeTab as any) === 'management' ? '#0F172A' : '#FFFFFF', lineHeight: 14 }
                                                        ]}>
                                                            YÖNETİM
                                                        </Text>
                                                        {fixtures.some(f => f.status === 'pending_approval') && (
                                                            <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: (activeTab as any) === 'management' ? '#0F172A' : '#FFFFFF' }} />
                                                        )}
                                                    </View>
                                                </TouchableOpacity>
                                            )}
                                        </View>
                                        <View
                                            style={[styles.premiumTableContainer, { padding: 0, overflow: 'hidden', backgroundColor: '#020617', borderColor: 'rgba(0, 242, 255, 0.2)', borderWidth: 1 }]}
                                        >
                                            <LinearGradient
                                                colors={['#004E8C', '#011627']}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 0 }}
                                                style={[styles.premiumTableHeader, { borderBottomColor: 'rgba(0, 242, 255, 0.3)', marginBottom: 0 }]}
                                            >
                                                <Text style={[styles.premiumTh, { flex: 0.05 }]}>#</Text>
                                                <Text style={[styles.premiumTh, { flex: 0.40, textAlign: 'left', paddingLeft: 4 }]}>TAKIM</Text>
                                                <Text style={[styles.premiumThSmall, { flex: 0.07 }]}>O</Text>
                                                <Text style={[styles.premiumThSmall, { flex: 0.07 }]}>G</Text>
                                                <Text style={[styles.premiumThSmall, { flex: 0.07 }]}>B</Text>
                                                <Text style={[styles.premiumThSmall, { flex: 0.07 }]}>M</Text>
                                                <Text style={[styles.premiumThSmall, { flex: 0.07 }]}>A</Text>
                                                <Text style={[styles.premiumThSmall, { flex: 0.07 }]}>Y</Text>
                                                <Text style={[styles.premiumThSmall, { flex: 0.06 }]}>AV</Text>
                                                <Text style={[styles.premiumThSmall, { flex: 0.07, color: Colors.gold }]}>P</Text>
                                            </LinearGradient>
                                            {participants.filter(p => p.group_name === selectedGroup && (!p.role || p.role !== 'observer')).map((p, index) => (
                                                <View key={p.id} style={styles.premiumTableRow}>
                                                    <Text style={[styles.rank, {
                                                        flex: 0.05,
                                                        fontSize: 10,
                                                        color: '#94A3B8',
                                                        fontWeight: 'normal'
                                                    }]}>
                                                        {index + 1}
                                                    </Text>
                                                    <Text style={[styles.teamName, { flex: 0.40, fontSize: 13, paddingLeft: 4, fontWeight: 'bold' }]} numberOfLines={1}>{p.profile?.team_name || 'İsimsiz'}</Text>
                                                    <Text style={[styles.td, { flex: 0.07, fontSize: 10 }]}>{p.played}</Text>
                                                    <Text style={[styles.td, { flex: 0.07, fontSize: 10 }]}>{p.wins}</Text>
                                                    <Text style={[styles.td, { flex: 0.07, fontSize: 10 }]}>{p.draws}</Text>
                                                    <Text style={[styles.td, { flex: 0.07, fontSize: 10 }]}>{p.losses}</Text>
                                                    <Text style={[styles.td, { flex: 0.07, fontSize: 10 }]}>{p.gf || 0}</Text>
                                                    <Text style={[styles.td, { flex: 0.07, fontSize: 10 }]}>{p.ga || 0}</Text>
                                                    <Text style={[styles.td, { flex: 0.06, fontSize: 10 }]}>{(p.gf || 0) - (p.ga || 0)}</Text>
                                                    <Text style={[styles.td, { flex: 0.07, color: Colors.gold, fontWeight: 'bold', fontSize: 10 }]}>{p.points}</Text>
                                                </View>
                                            ))}
                                        </View>

                                        {/* Group Specific Fixtures */}
                                        <View style={{ marginTop: 15 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15, marginBottom: 15 }}>
                                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
                                                    {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((week) => (
                                                        <TouchableOpacity
                                                            key={week}
                                                            onPress={() => setSelectedGroupWeek(week)}
                                                            activeOpacity={0.7}
                                                            style={[
                                                                styles.premiumGroupTab,
                                                                selectedGroupWeek === week && styles.activePremiumGroupTab,
                                                                { marginRight: 8, height: 36, paddingHorizontal: 12 }
                                                            ]}
                                                        >
                                                            <View style={StyleSheet.absoluteFill}>
                                                                <LinearGradient
                                                                    colors={selectedGroupWeek === week ? ['#00F2FF', '#00457C'] : ['transparent', 'transparent']}
                                                                    style={[StyleSheet.absoluteFill, { borderRadius: 12 }]}
                                                                />
                                                            </View>
                                                            <Text style={[
                                                                styles.premiumGroupTabText,
                                                                selectedGroupWeek === week && styles.activePremiumGroupTabText,
                                                                { fontSize: 10 }
                                                            ]}>
                                                                {week}. HAFTA
                                                            </Text>
                                                        </TouchableOpacity>
                                                    ))}
                                                </ScrollView>
                                            </View>

                                            <View style={{ gap: 8, marginTop: 5 }}>
                                                {fixtures.filter(f => f.group_name === selectedGroup && f.week === selectedGroupWeek).map((match) => {
                                                    const isMyMatch = userId && (match.home_profile_id === userId || match.away_profile_id === userId);
                                                    const canReport = match.status === 'scheduled';

                                                    return (
                                                        <View key={match.id} style={[styles.premiumMatchCard, { marginHorizontal: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)' }]}>
                                                            <View style={styles.premiumTeamSide}>
                                                                <View style={styles.matchAvatarContainer}>
                                                                    {match.home?.avatar_url ? (
                                                                        <Image source={{ uri: match.home.avatar_url }} style={styles.matchAvatar} />
                                                                    ) : (
                                                                        <Ionicons name="shield-outline" size={14} color="#94A3B8" />
                                                                    )}
                                                                </View>
                                                                <Text style={[styles.premiumMatchTeamName, { fontSize: 11 }]} numberOfLines={1}>
                                                                    {match.home?.team_name || 'Bay'}
                                                                </Text>
                                                            </View>

                                                            <View style={[styles.premiumCenterColumn, { width: 80 }]}>
                                                                <View style={[styles.premiumScorePill, { paddingHorizontal: 8, paddingVertical: 4 }]}>
                                                                    <Text style={[styles.premiumScoreText, { fontSize: 12 }]}>{match.home_score ?? '-'}</Text>
                                                                    <Text style={styles.premiumScoreSeparator}>:</Text>
                                                                    <Text style={[styles.premiumScoreText, { fontSize: 12 }]}>{match.away_score ?? '-'}</Text>
                                                                </View>

                                                                {match.status === 'pending_approval' ? (
                                                                    <Text style={[styles.premiumPendingTag, { fontSize: 8, marginTop: 4 }]}>ONAY BEKLİYOR</Text>
                                                                ) : (match.status === 'scheduled' || match.status === 'pending_approval') ? (
                                                                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                                                                        {(isMyMatch || canManage) && match.status === 'scheduled' && (
                                                                            <TouchableOpacity
                                                                                style={{ backgroundColor: Colors.primary, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 2 }}
                                                                                onPress={() => handleOpenReporting(match)}
                                                                            >
                                                                                <Ionicons name="game-controller" size={10} color="#000" />
                                                                                <Text style={{ color: '#000', fontSize: 8, fontWeight: '900' }}>OYNA</Text>
                                                                            </TouchableOpacity>
                                                                        )}
                                                                        {(isMyMatch || canManage) && (
                                                                            <TouchableOpacity
                                                                                style={{ backgroundColor: '#25D366', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 2 }}
                                                                                onPress={() => {
                                                                                    const isHome = match.home_profile_id === userId;
                                                                                    const opponent = isHome ? match.away : match.home;
                                                                                    const opponentName = opponent?.team_name || opponent?.full_name || 'Rakip';
                                                                                    handleOpenWhatsApp(opponent?.phone_number, opponentName, league?.name);
                                                                                }}
                                                                            >
                                                                                <Ionicons name="logo-whatsapp" size={10} color="#FFF" />
                                                                                <Text style={{ color: '#FFF', fontSize: 8, fontWeight: '900' }}>YAZ</Text>
                                                                            </TouchableOpacity>
                                                                        )}
                                                                    </View>
                                                                ) : match.status === 'finished' ? (
                                                                    <Text style={[styles.premiumVsText, { fontSize: 8, color: Colors.gold }]}>TAMAMLANDI</Text>
                                                                ) : (
                                                                    <Text style={[styles.premiumVsText, { fontSize: 8 }]}>VS</Text>
                                                                )}
                                                            </View>

                                                            <View style={[styles.premiumTeamSide, { flexDirection: 'row-reverse' }]}>
                                                                <View style={styles.matchAvatarContainer}>
                                                                    {match.away?.avatar_url ? (
                                                                        <Image source={{ uri: match.away.avatar_url }} style={styles.matchAvatar} />
                                                                    ) : (
                                                                        <Ionicons name="shield-outline" size={14} color="#94A3B8" />
                                                                    )}
                                                                </View>
                                                                <Text style={[styles.premiumMatchTeamName, { textAlign: 'right', fontSize: 11 }]} numberOfLines={1}>
                                                                    {match.away?.team_name || 'Bay'}
                                                                </Text>
                                                            </View>
                                                        </View>
                                                    );
                                                })}
                                            </View>
                                        </View>
                                    </View>
                                ) : (
                                    <View style={{ padding: 20, alignItems: 'center' }}>
                                        <Text style={{ color: '#64748B' }}>Henüz takım bulunmuyor.</Text>
                                    </View>
                                )}
                            </View>
                        )}

                        {league?.type === 'cup' && (
                            <View ref={standingsRef} collapsable={false}>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 15, paddingVertical: 10 }}>
                                    {(() => {
                                        const weeks = [...new Set(fixtures.map(f => f.week))].sort((a, b) => a - b);

                                        return (
                                            <>
                                                {weeks.map((week) => {
                                                    const stageMatches = fixtures.filter(f => f.week === week).sort((a, b) => a.id.localeCompare(b.id));
                                                    const stageName = stageMatches.length > 0 && stageMatches[0].stage
                                                        ? stageMatches[0].stage?.toUpperCase()
                                                        : `TUR ${week}`;

                                                    return (
                                                        <View key={week} style={{ width: 270, marginRight: 20 }}>
                                                            {/* Stage Title Card */}
                                                            <LinearGradient
                                                                colors={
                                                                    stageName.toUpperCase().includes('FINAL') || stageName.toUpperCase() === 'FİNAL'
                                                                        ? ['#eab308', '#854d0e']
                                                                        : ['#1e293b', '#0f172a']
                                                                }
                                                                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                                                                style={{
                                                                    width: 250,
                                                                    flexDirection: 'row',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    marginBottom: 15,
                                                                    paddingVertical: 10,
                                                                    borderRadius: 12,
                                                                    borderWidth: 1.5,
                                                                    borderColor: stageName.toUpperCase().includes('FINAL') || stageName.toUpperCase() === 'FİNAL' ? '#fcd34d' : 'rgba(0, 242, 255, 0.3)',
                                                                    shadowColor: stageName.toUpperCase().includes('FINAL') || stageName.toUpperCase() === 'FİNAL' ? '#fcd34d' : '#00f2ff',
                                                                    shadowOffset: { width: 0, height: 4 },
                                                                    shadowOpacity: 0.3,
                                                                    shadowRadius: 5,
                                                                    elevation: 6
                                                                }}
                                                            >
                                                                <Ionicons
                                                                    name={
                                                                        stageName.toUpperCase().includes('FINAL') || stageName.toUpperCase() === 'FİNAL' ? 'trophy' :
                                                                            stageName.toUpperCase().includes('YARI') ? 'medal' :
                                                                                stageName.toUpperCase().includes('ÇEYREK') ? 'shield-half' : 'shield-checkmark'
                                                                    }
                                                                    size={14}
                                                                    color={stageName.toUpperCase().includes('FINAL') || stageName.toUpperCase() === 'FİNAL' ? '#FFF' : Colors.primary}
                                                                    style={{ marginRight: 6 }}
                                                                />
                                                                <Text style={{
                                                                    color: stageName.toUpperCase().includes('FINAL') || stageName.toUpperCase() === 'FİNAL' ? '#FFF' : '#FFF',
                                                                    fontSize: 12,
                                                                    fontWeight: '900',
                                                                    letterSpacing: 2
                                                                }}>
                                                                    {stageName}
                                                                </Text>
                                                            </LinearGradient>

                                                            {/* Matches in this stage */}
                                                            <View style={{ gap: 10 }}>
                                                                {stageMatches.map((match) => {
                                                                    const isMyMatch = userId && (match.home_profile_id === userId || match.away_profile_id === userId);
                                                                    const canReport = (match.status === 'scheduled' || !match.status) && match.home_profile_id && match.away_profile_id;
                                                                    const homeWon = match.status === 'finished' && match.home_score > match.away_score;
                                                                    const awayWon = match.status === 'finished' && match.away_score > match.home_score;

                                                                    return (
                                                                        <TouchableOpacity 
                                                                            key={match.id}
                                                                            activeOpacity={0.9}
                                                                            onPress={() => isMyMatch && canReport && handleOpenReporting(match)}
                                                                            style={[
                                                                                styles.cupMatchCardPro,
                                                                                isMyMatch && styles.cupMatchCardMyMatch,
                                                                                match.status === 'finished' && styles.cupMatchCardFinished
                                                                            ]}
                                                                        >
                                                                            <LinearGradient
                                                                                colors={isMyMatch ? ['rgba(34, 211, 238, 0.12)', 'rgba(30, 41, 59, 0.5)'] : ['rgba(30, 41, 59, 0.6)', 'rgba(15, 23, 42, 0.8)']}
                                                                                style={styles.cupMatchGradient}
                                                                            >
                                                                                {/* Teams Section */}
                                                                                <View style={styles.cupTeamsContainer}>
                                                                                    {/* Home Team */}
                                                                                    <View style={styles.cupTeamRow}>
                                                                                        <View style={styles.cupAvatarContainer}>
                                                                                            {match.home?.avatar_url ? (
                                                                                                <Image source={{ uri: match.home.avatar_url }} style={styles.cupAvatar} />
                                                                                            ) : (
                                                                                                <View style={styles.cupAvatarPlaceholder}>
                                                                                                    <Ionicons name="shield-outline" size={14} color="#475569" />
                                                                                                </View>
                                                                                            )}
                                                                                            {homeWon && <View style={styles.cupWinnerCrown}><Ionicons name="trophy" size={10} color={Colors.gold} /></View>}
                                                                                        </View>
                                                                                        <Text 
                                                                                            style={[styles.cupTeamName, homeWon && styles.cupTeamNameWinner]} 
                                                                                            numberOfLines={1}
                                                                                        >
                                                                                            {match.home?.team_name || 'BAY'}
                                                                                        </Text>
                                                                                    </View>

                                                                                    {/* Divider */}
                                                                                    <View style={styles.cupMatchDivider} />

                                                                                    {/* Away Team */}
                                                                                    <View style={styles.cupTeamRow}>
                                                                                        <View style={styles.cupAvatarContainer}>
                                                                                            {match.away?.avatar_url ? (
                                                                                                <Image source={{ uri: match.away.avatar_url }} style={styles.cupAvatar} />
                                                                                            ) : (
                                                                                                <View style={styles.cupAvatarPlaceholder}>
                                                                                                    <Ionicons name="shield-outline" size={14} color="#475569" />
                                                                                                </View>
                                                                                            )}
                                                                                            {awayWon && <View style={styles.cupWinnerCrown}><Ionicons name="trophy" size={10} color={Colors.gold} /></View>}
                                                                                        </View>
                                                                                        <Text 
                                                                                            style={[styles.cupTeamName, awayWon && styles.cupTeamNameWinner]} 
                                                                                            numberOfLines={1}
                                                                                        >
                                                                                            {match.away?.team_name || 'BAY'}
                                                                                        </Text>
                                                                                    </View>
                                                                                </View>

                                                                                {/* Side Actions Section */}
                                                                                <View style={styles.cupActionsSection}>
                                                                                    {match.status === 'finished' ? (
                                                                                        <View style={styles.cupStatusScoreVertical}>
                                                                                            <Text style={[styles.cupScoreVerticalText, homeWon && styles.cupScoreTextWinner]}>{match.home_score}</Text>
                                                                                            <View style={styles.cupStatusBadgeFinished}>
                                                                                                <Text style={styles.cupStatusTextFinished}>MS</Text>
                                                                                            </View>
                                                                                            <Text style={[styles.cupScoreVerticalText, awayWon && styles.cupScoreTextWinner]}>{match.away_score}</Text>
                                                                                        </View>
                                                                                    ) : match.status === 'pending_approval' ? (
                                                                                        <View style={styles.cupStatusBadgePending}>
                                                                                            <Ionicons name="time" size={12} color="#F59E0B" />
                                                                                        </View>
                                                                                    ) : (
                                                                                        <View style={styles.cupActionsList}>
                                                                                            {(isMyMatch || canManage) && canReport && (
                                                                                                <TouchableOpacity 
                                                                                                    style={styles.cupActionBtnReport}
                                                                                                    onPress={() => handleOpenReporting(match)}
                                                                                                >
                                                                                                    <Ionicons name="game-controller" size={14} color="#000" />
                                                                                                </TouchableOpacity>
                                                                                            )}
                                                                                            {(isMyMatch || canManage) && match.home_profile_id && match.away_profile_id && (
                                                                                                <TouchableOpacity 
                                                                                                    style={styles.cupActionBtnWhatsApp}
                                                                                                    onPress={() => {
                                                                                                        const isHome = match.home_profile_id === userId;
                                                                                                        const opponent = isHome ? match.away : match.home;
                                                                                                        handleOpenWhatsApp(opponent?.phone_number, opponent?.team_name || 'Rakip', league?.name);
                                                                                                    }}
                                                                                                >
                                                                                                    <Ionicons name="logo-whatsapp" size={14} color="#FFF" />
                                                                                                </TouchableOpacity>
                                                                                            )}
                                                                                        </View>
                                                                                    )}
                                                                                </View>

                                                                                {/* Diagonal "BİTTİ" Highlight */}
                                                                                {match.status === 'finished' && (
                                                                                    <View style={styles.cupMatchFinishedDiagonal} />
                                                                                )}
                                                                            </LinearGradient>
                                                                        </TouchableOpacity>
                                                                    );
                                                                })}

                                                                {/* Champion Card directly under the Final Match */}
                                                                {(() => {
                                                                    const isFinalWeek = stageMatches.some(f => f.stage?.toLowerCase().replace(/\s/g, '') === 'final');
                                                                    if (isFinalWeek) {
                                                                        const finalMatch = stageMatches.find(f => f.stage?.toLowerCase().replace(/\s/g, '') === 'final');
                                                                        if (finalMatch && finalMatch.status === 'finished') {
                                                                            const homeWon = finalMatch.home_score > finalMatch.away_score;
                                                                            const championProfile = homeWon ? finalMatch.home : finalMatch.away;
                                                                            const championName = championProfile?.team_name || championProfile?.full_name || 'ŞAMPİYON';
                                                                            return (
                                                                                <LinearGradient
                                                                                    colors={['#3F2B96', '#1E1B4B']}
                                                                                    style={[styles.premiumMatchCard, { width: 250, height: 250, alignItems: 'center', justifyContent: 'center', paddingVertical: 25, borderWidth: 1, borderColor: Colors.gold, flexDirection: 'column' }]}
                                                                                >
                                                                                    <Image
                                                                                        source={{ uri: 'https://cdn-icons-png.flaticon.com/512/3112/3112946.png' }}
                                                                                        style={{ width: 80, height: 80, marginBottom: 15, resizeMode: 'contain' }}
                                                                                    />
                                                                                    <Text style={{ color: Colors.gold, fontSize: 13, fontWeight: '900', textAlign: 'center', marginBottom: 8, letterSpacing: 1 }}>
                                                                                        ŞAMPİYON!
                                                                                    </Text>
                                                                                    <View style={{ backgroundColor: 'rgba(0,0,0,0.4)', paddingHorizontal: 15, paddingVertical: 10, borderRadius: 12, width: '90%', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
                                                                                        <Text style={{ color: '#FFF', fontSize: 16, fontWeight: 'bold', textAlign: 'center' }} numberOfLines={2}>
                                                                                            {championName}
                                                                                        </Text>
                                                                                    </View>
                                                                                </LinearGradient>
                                                                            );
                                                                        }
                                                                    }
                                                                    return null;
                                                                })()}
                                                            </View>
                                                        </View>
                                                    );
                                                })}


                                            </>
                                        );
                                    })()}
                                </ScrollView>
                            </View>
                        )}

                        {/* Rendering a single large standings table for both standard leagues AND mastercup */}
                        {(league?.type !== 'champions' && league?.type !== 'cup') && (
                            <View ref={standingsRef} collapsable={false} style={{ backgroundColor: '#0F172A' }}>
                                {canManage && (
                                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 5, marginBottom: 8 }}>
                                        <TouchableOpacity
                                            onPress={() => setActiveTab('management')}
                                            activeOpacity={0.7}
                                            style={[
                                                styles.premiumGroupTab,
                                                (activeTab as any) === 'management' && styles.activePremiumGroupTab,
                                                { height: 36, paddingHorizontal: 12, borderColor: '#FFFFFF', borderWidth: (activeTab as any) === 'management' ? 0 : 1, minWidth: 70, borderRadius: 12, justifyContent: 'center' }
                                            ]}
                                        >
                                            <View style={StyleSheet.absoluteFill}>
                                                <LinearGradient
                                                    colors={(activeTab as any) === 'management' ? ['#FFFFFF', '#E2E8F0'] : ['transparent', 'transparent']}
                                                    style={[StyleSheet.absoluteFill, { borderRadius: 12 }]}
                                                />
                                            </View>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                                                <Ionicons name="shield-checkmark-outline" size={10} color={(activeTab as any) === 'management' ? '#0F172A' : '#FFFFFF'} />
                                                <Text style={[
                                                    styles.premiumGroupTabText,
                                                    (activeTab as any) === 'management' && styles.activePremiumGroupTabText,
                                                    { fontSize: 10, fontWeight: '900', color: (activeTab as any) === 'management' ? '#0F172A' : '#FFFFFF', lineHeight: 14 }
                                                ]}>
                                                    YÖNETİM
                                                </Text>
                                                {fixtures.some(f => f.status === 'pending_approval') && (
                                                    <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: (activeTab as any) === 'management' ? '#0F172A' : '#FFFFFF' }} />
                                                )}
                                            </View>
                                        </TouchableOpacity>
                                    </View>
                                )}
                                <View style={styles.premiumTableContainer}>
                                    <LinearGradient
                                        colors={['rgba(30, 41, 59, 0.15)', 'rgba(15, 23, 42, 0.2)', 'rgba(2, 6, 23, 0.3)']}
                                        start={{ x: 0, y: 0 }}
                                        end={{ x: 1, y: 0 }}
                                        style={[styles.premiumTableHeader, { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)', paddingLeft: 0, paddingRight: 10 }]}
                                    >
                                        <Text style={[styles.premiumTh, { width: 24 }]}>#</Text>
                                        <Text style={[styles.premiumTh, { flex: 1, textAlign: 'left', paddingLeft: 0 }]}>TAKIM</Text>
                                        <Text style={[styles.premiumThSmall, { width: 20 }]}>O</Text>
                                        <Text style={[styles.premiumThSmall, { width: 20 }]}>G</Text>
                                        <Text style={[styles.premiumThSmall, { width: 20 }]}>B</Text>
                                        <Text style={[styles.premiumThSmall, { width: 20 }]}>M</Text>
                                        <Text style={[styles.premiumThSmall, { width: 22 }]}>A</Text>
                                        <Text style={[styles.premiumThSmall, { width: 22 }]}>Y</Text>
                                        <Text style={[styles.premiumThSmall, { width: 24 }]}>AV</Text>
                                        <Text style={[styles.premiumThSmall, { width: 28, color: Colors.gold }]}>P</Text>
                                    </LinearGradient>
                                    <ScrollView
                                        style={{ maxHeight: 440 }}
                                        nestedScrollEnabled={true}
                                        showsVerticalScrollIndicator={true}
                                    >
                                        {participants.filter(p => !p.role || p.role !== 'observer').map((item, index) => {
                                            const isTop3 = index < 3;
                                            const totalCount = participants.length;
                                            const promoCount = parseInt(league?.promotion_count || '0') || 0;
                                            const releCount = parseInt(league?.relegation_count || '0') || 0;

                                            const isPromotion = promoCount > 0 && index < promoCount;
                                            const isRelegation = releCount > 0 && index >= totalCount - releCount;

                                            // Determine row background colors based on zone (Matte Version)
                                            let rowColors = ['#1A2544', '#081028'];
                                            if (isPromotion) {
                                                rowColors = ['rgba(6, 78, 59, 0.4)', 'rgba(16, 185, 129, 0.1)'];
                                            } else if (isRelegation) {
                                                rowColors = ['rgba(127, 29, 29, 0.4)', 'rgba(239, 68, 68, 0.1)'];
                                            }

                                            return (
                                                <LinearGradient
                                                    key={item.id}
                                                    colors={rowColors as any}
                                                    start={{ x: 0, y: 0 }}
                                                    end={{ x: 1, y: 1 }}
                                                    style={[styles.premiumCardRow, { paddingLeft: 0, paddingRight: 10 }]}
                                                >
                                                    <View style={[styles.rankContainer, { width: 24 }]}>
                                                        <View style={styles.rankCircle}>
                                                            <Text style={[styles.rankNumber, {
                                                                color: '#94A3B8',
                                                                fontSize: 11,
                                                                fontWeight: '800'
                                                            }]}>
                                                                {index + 1}
                                                            </Text>
                                                        </View>
                                                    </View>

                                                    <View style={[styles.teamInfoContainer, { flex: 1, paddingLeft: 0, paddingRight: 4 }]}>
                                                        {item.profile?.avatar_url && (
                                                            <View style={[styles.standingsAvatarContainer, { width: 20, height: 20, marginRight: 6 }]}>
                                                                <Image source={{ uri: item.profile.avatar_url }} style={styles.premiumAvatar} />
                                                            </View>
                                                        )}
                                                        <Text style={[styles.standingsTeamName, { fontSize: 13, fontWeight: 'bold' }]} numberOfLines={1} ellipsizeMode="tail">{item.profile?.team_name || 'İsimsiz'}</Text>
                                                    </View>

                                                    <Text style={[styles.premiumTdSmall, { width: 20, fontSize: 11 }]}>{item.played}</Text>
                                                    <Text style={[styles.premiumTdSmall, { width: 20, fontSize: 11 }]}>{item.wins || 0}</Text>
                                                    <Text style={[styles.premiumTdSmall, { width: 20, fontSize: 11 }]}>{item.draws || 0}</Text>
                                                    <Text style={[styles.premiumTdSmall, { width: 20, fontSize: 11 }]}>{item.losses || 0}</Text>
                                                    <Text style={[styles.premiumTdSmall, { width: 22, fontSize: 11 }]}>{item.gf || 0}</Text>
                                                    <Text style={[styles.premiumTdSmall, { width: 22, fontSize: 11 }]}>{item.ga || 0}</Text>
                                                    <Text style={[styles.premiumTdSmall, { width: 24, fontSize: 11 }]}>{(item.gf || 0) - (item.ga || 0)}</Text>
                                                    <View style={[styles.pointsContainer, { width: 28 }]}>
                                                        <Text style={[styles.pointsText, { fontSize: 13 }]}>{item.points}</Text>
                                                    </View>
                                                </LinearGradient>
                                            );
                                        })}
                                    </ScrollView>
                                </View>
                            </View>
                        )}

                        {/* Legend */}
                        <View style={styles.legendContainer}>
                            {league?.type !== 'cup' ? (
                                <>
                                    {(league?.promotion_count || 0) > 0 && (
                                        <View style={styles.legendItem}>
                                            <View style={[styles.legendDot, { backgroundColor: '#10B981' }]} />
                                            <Text style={styles.legendText}>Yükselme</Text>
                                        </View>
                                    )}
                                    {(league?.relegation_count || 0) > 0 && (
                                        <View style={styles.legendItem}>
                                            <View style={[styles.legendDot, { backgroundColor: '#EF4444' }]} />
                                            <Text style={styles.legendText}>Küme Düşme</Text>
                                        </View>
                                    )}
                                </>
                            ) : (
                                <View style={styles.legendItem}>
                                    <View style={[styles.legendDot, { backgroundColor: '#FFD700' }]} />
                                    <Text style={styles.legendText}>Kazanan Üst Tura Çıkar</Text>
                                </View>
                            )}
                        </View>
                    </View>
                )}

                {/* --- 2. FİKSTÜR --- */}
                {activeTab === 'fixtures' && (
                    <View style={styles.sectionContainer}>
                        {/* Week Selector - Only hidden for Champions League (uses group selector above) */}
                        {league?.type !== 'champions' && (
                            <View style={styles.premiumWeekSelector}>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 15 }}>
                                    {isMasterCup ? (
                                        // Master Cup: fixed buttons 1-8 HAFTA + PLAY-OFF + SON 16
                                        [
                                            { week: 1, label: '1. HAFTA' },
                                            { week: 2, label: '2. HAFTA' },
                                            { week: 3, label: '3. HAFTA' },
                                            { week: 4, label: '4. HAFTA' },
                                            { week: 5, label: '5. HAFTA' },
                                            { week: 6, label: '6. HAFTA' },
                                            { week: 7, label: '7. HAFTA' },
                                            { week: 8, label: '8. HAFTA' },
                                            { week: 9, label: 'PLAY-OFF' },
                                            { week: 10, label: 'SON 16' },
                                            { week: 11, label: 'ÇEYREK FİNAL' },
                                            { week: 12, label: 'YARI FİNAL' },
                                            { week: 13, label: 'FİNAL' },
                                        ].map(({ week, label }) => {
                                            const hasMatches = fixtures.some(f => f.week === week);
                                            return (
                                                <TouchableOpacity
                                                    key={week}
                                                    onPress={() => setSelectedWeek(week)}
                                                    activeOpacity={0.7}
                                                    style={[
                                                        styles.premiumWeekTab,
                                                        selectedWeek === week && styles.premiumActiveWeekTab,
                                                        { paddingHorizontal: 10, paddingVertical: 5, height: 30, minWidth: 0 }
                                                    ]}
                                                >
                                                    {selectedWeek === week && (
                                                        <View style={StyleSheet.absoluteFill}>
                                                            <LinearGradient
                                                                colors={['#00F2FF', '#00457C']}
                                                                style={[StyleSheet.absoluteFill, { borderRadius: 8 }]}
                                                            />
                                                        </View>
                                                    )}
                                                    <Text style={[
                                                        styles.premiumWeekTabText,
                                                        selectedWeek === week && styles.premiumActiveWeekTabText,
                                                        selectedWeek === week && { color: '#000' },
                                                        { fontSize: 10, letterSpacing: 0.3 }
                                                    ]}>
                                                        {label}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })
                                    ) : (
                                        // Standard leagues: dynamic week buttons
                                        Array.from({ length: totalWeeks }, (_, i) => i + 1).map((week) => (
                                            <TouchableOpacity
                                                key={week}
                                                onPress={() => setSelectedWeek(week)}
                                                activeOpacity={0.7}
                                                style={[
                                                    styles.premiumWeekTab,
                                                    selectedWeek === week && styles.premiumActiveWeekTab
                                                ]}
                                            >
                                                {selectedWeek === week && (
                                                    <View style={StyleSheet.absoluteFill}>
                                                        <LinearGradient
                                                            colors={['#00F2FF', '#00457C']}
                                                            style={[StyleSheet.absoluteFill, { borderRadius: 12 }]}
                                                        />
                                                    </View>
                                                )}
                                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                                    <Text style={[
                                                        styles.premiumWeekTabText,
                                                        selectedWeek === week && styles.premiumActiveWeekTabText,
                                                        selectedWeek === week && { color: '#000' }
                                                    ]}>
                                                        {week}. HAFTA
                                                    </Text>
                                                </View>
                                            </TouchableOpacity>
                                        ))
                                    )}
                                </ScrollView>
                            </View>
                        )}

                        {/* Week/Stage Countdown Timer */}
                        {(() => {
                            const currentStage = fixtures.find(f => f.week === selectedWeek)?.stage;
                            const weekLabel = `${selectedWeek}. HAFTA`;
                            const startTime = (currentStage ? stageStartTimes[currentStage] : null) || stageStartTimes[weekLabel];
                            if (!startTime) return null;

                            return (
                                <View style={{ alignItems: 'center', marginBottom: 15, marginTop: -5 }}>
                                    <Text style={{ color: '#94A3B8', fontSize: 9, fontWeight: 'bold', marginBottom: 5, letterSpacing: 1 }}>SÜRE BİTİMİNE KALAN</Text>
                                    <CountdownTimer
                                        startTime={startTime}
                                        size="small"
                                        onExpire={() => setTimerExpired(true)}
                                        isFinished={(() => {
                                            const stageOrder = ['Son 32', 'Son 16', 'Çeyrek Final', 'Yarı Final', 'Final'];
                                            const currentIdx = stageOrder.indexOf(currentStage || '');
                                            if (currentIdx === -1) return false; // Default for league weeks

                                            const nextStage = stageOrder[currentIdx + 1];
                                            const hasNextStarted = nextStage ? !!stageStartTimes[nextStage] : false;
                                            const isCurrentAllFinished = fixtures.filter(f => f.stage === currentStage).length > 0 && fixtures.filter(f => f.stage === currentStage).every(f => f.status === 'finished');
                                            return hasNextStarted || isCurrentAllFinished;
                                        })()}
                                    />
                                </View>
                            );
                        })()}

                        {/* Matches List */}
                        <View style={styles.premiumMatchesList}>
                            <ScrollView
                                ref={fixturesRef}
                                style={{ maxHeight: 500 }}
                                nestedScrollEnabled={true}
                                showsVerticalScrollIndicator={true}
                            >
                                {fixtures.filter(f => {
                                    if (league?.type === 'champions') {
                                        return f.group_name === selectedGroup && f.week === selectedGroupWeek;
                                    }
                                    return f.week === selectedWeek;
                                }).length === 0 ? (
                                    <View style={{ padding: 40, alignItems: 'center' }}>
                                        <Ionicons name="calendar-outline" size={48} color="#334155" />
                                        <Text style={{ color: '#64748B', marginTop: 10 }}>Bu hafta için maç planlanmadı.</Text>
                                    </View>
                                ) : (
                                    fixtures.filter(f => {
                                        if (league?.type === 'champions') {
                                            return f.group_name === selectedGroup && f.week === selectedGroupWeek;
                                        }
                                        return f.week === selectedWeek;
                                    }).map((match) => {
                                        const isMyMatch = userId && (match.home_profile_id === userId || match.away_profile_id === userId);

                                        // Determine if home participant is pending (Son 16, Quarter and Semi-Final specific)
                                        const isHomeQFPropsPending = isMasterCup && match.week === 11 && match.status === 'scheduled' &&
                                            fixtures.some(f => f.week === 10 && f.home_profile_id === match.home_profile_id && f.status !== 'finished');
                                        const isHomeSFPropsPending = isMasterCup && match.week === 12 && match.status === 'scheduled' &&
                                            fixtures.some(f => f.week === 11 && f.home_profile_id === match.home_profile_id && f.status !== 'finished');
                                        const isHomeFPropsPending = isMasterCup && match.week === 13 && match.status === 'scheduled' &&
                                            fixtures.some(f => f.week === 12 && f.home_profile_id === match.home_profile_id && f.status !== 'finished');
                                        const isHomePending = isHomeQFPropsPending || isHomeSFPropsPending || isHomeFPropsPending;

                                        // Determine if away participant is pending
                                        const isAwaySon16Pending = isMasterCup && match.week === 10 && match.status === 'scheduled' &&
                                            fixtures.some(f => f.week === 9 && (f.home_profile_id === match.away_profile_id || f.away_profile_id === match.away_profile_id) && f.status !== 'finished');
                                        const isAwayQFPropsPending = isMasterCup && match.week === 11 && match.status === 'scheduled' &&
                                            fixtures.some(f => f.week === 10 && f.home_profile_id === match.away_profile_id && f.status !== 'finished');
                                        const isAwaySFPropsPending = isMasterCup && match.week === 12 && match.status === 'scheduled' &&
                                            fixtures.some(f => f.week === 11 && f.home_profile_id === match.away_profile_id && f.status !== 'finished');
                                        const isAwayFPropsPending = isMasterCup && match.week === 13 && match.status === 'scheduled' &&
                                            fixtures.some(f => f.week === 12 && f.home_profile_id === match.away_profile_id && f.status !== 'finished');
                                        const isAwayPending = isAwaySon16Pending || isAwayQFPropsPending || isAwaySFPropsPending || isAwayFPropsPending;

                                        const canReport = (match.status === 'scheduled' || !match.status) && !isHomePending && !isAwayPending && match.home_profile_id && match.away_profile_id;

                                        // Specific block for WhatsApp button visibility for Admins
                                        const showWhatsApp = isMyMatch || canManage;

                                        const isFinalChampRow = isMasterCup && match.week === 13 && match.status === 'finished';
                                        const champ = isFinalChampRow ? (match.home_score > match.away_score ? match.home : match.away) : null;
                                        const champName = champ?.team_name || champ?.full_name || 'ŞAMPİYON';

                                        const getTeamDisplayName = (team: any) => {
                                            if (!team) return '???';
                                            return team.team_name || team.full_name || '???';
                                        };

                                        const homeDisp = getTeamDisplayName(match.home);
                                        const awayDisp = getTeamDisplayName(match.away);

                                        const isPlayed = match.status === 'finished';
                                        const isPending = match.status === 'pending_approval';

                                        let statusColor = '#94A3B8';
                                        let statusText = 'vs';

                                        if (isPlayed) {
                                            statusText = `${match.home_score} - ${match.away_score}`;
                                            statusColor = Colors.primary;
                                        } else if (isPending) {
                                            statusText = `${match.home_score} - ${match.away_score}`;
                                            statusColor = Colors.warning;
                                        }


                                        return (
                                            <LinearGradient
                                                key={match.id}
                                                colors={['#1E1B4B', '#0F172A']}
                                                start={{ x: 0, y: 0 }}
                                                end={{ x: 1, y: 0 }}
                                                style={[
                                                    {
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        paddingVertical: 14,
                                                        paddingHorizontal: 15,
                                                        borderRadius: 16,
                                                        borderWidth: 1,
                                                        borderColor: 'rgba(255, 255, 255, 0.05)',
                                                        marginBottom: 8
                                                    },
                                                    isMyMatch && { borderColor: 'rgba(234, 179, 8, 0.3)', borderWidth: 1.5 }
                                                ]}
                                            >
                                                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                                                        {match.home?.avatar_url ? (
                                                            <Image source={{ uri: match.home.avatar_url }} style={{ width: '100%', height: '100%' }} />
                                                        ) : (
                                                            <Ionicons name="person" size={16} color="rgba(255,255,255,0.2)" />
                                                        )}
                                                    </View>
                                                    <Text style={{ color: '#F1F5F9', fontSize: 11, fontWeight: '800', flex: 1 }} numberOfLines={1}>
                                                        {homeDisp.toUpperCase()}
                                                    </Text>
                                                </View>

                                                <View style={{ width: 90, alignItems: 'center' }}>
                                                    <View style={[
                                                        {
                                                            paddingHorizontal: 14,
                                                            paddingVertical: 6,
                                                            borderRadius: 8,
                                                            backgroundColor: 'rgba(255, 255, 255, 0.03)',
                                                            borderWidth: 1,
                                                            borderColor: 'rgba(255, 255, 255, 0.08)',
                                                            minWidth: 65,
                                                            alignItems: 'center'
                                                        },
                                                        (isPlayed || isPending) && { borderColor: statusColor, backgroundColor: statusColor + '15' }
                                                    ]}>
                                                        <Text style={[{ color: '#94A3B8', fontSize: 12, fontWeight: '900', letterSpacing: 0.5 }, (isPlayed || isPending) && { color: statusColor }]}>
                                                            {statusText}
                                                        </Text>
                                                    </View>

                                                    {isPending && (
                                                        <Text style={{ color: Colors.warning, fontSize: 7, fontWeight: '900', marginTop: 4, letterSpacing: 0.5 }}>ONAY BEK.</Text>
                                                    )}

                                                    {isMyMatch && !isPlayed && !isPending && (
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                                                            <TouchableOpacity
                                                                style={{ backgroundColor: 'rgba(234, 179, 8, 0.12)', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(234, 179, 8, 0.3)' }}
                                                                onPress={() => handleOpenReporting(match)}
                                                            >
                                                                <Text style={{ color: Colors.gold, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 }}>OYNA</Text>
                                                            </TouchableOpacity>

                                                            <TouchableOpacity
                                                                style={{ backgroundColor: '#25D366', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, justifyContent: 'center', alignItems: 'center' }}
                                                                onPress={() => {
                                                                    const opponent = match.home_profile_id === userId ? match.away : match.home;
                                                                    const opponentName = opponent?.team_name || opponent?.full_name || 'Rakip';
                                                                    handleOpenWhatsApp(opponent?.phone_number, opponentName, league?.name);
                                                                }}
                                                            >
                                                                <Ionicons name="logo-whatsapp" size={12} color="#FFF" />
                                                            </TouchableOpacity>
                                                        </View>
                                                    )}
                                                </View>

                                                <View style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                                                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#0F172A', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                                                        {match.away?.avatar_url ? (
                                                            <Image source={{ uri: match.away.avatar_url }} style={{ width: '100%', height: '100%' }} />
                                                        ) : (
                                                            <Ionicons name="person" size={16} color="rgba(255,255,255,0.2)" />
                                                        )}
                                                    </View>
                                                    <Text style={{ color: '#F1F5F9', fontSize: 11, fontWeight: '800', textAlign: 'right', flex: 1 }} numberOfLines={1}>
                                                        {awayDisp.toUpperCase()}
                                                    </Text>
                                                </View>
                                            </LinearGradient>
                                        );
                                    })
                                )}
                            </ScrollView>
                        </View>

                        {/* Final Champion Display */}
                        {fixtures.filter(f => f.week === 13 && f.status === 'finished').map((match) => {
                            const champ = match.home_score > match.away_score ? match.home : match.away;
                            const champName = champ?.team_name || champ?.full_name || 'ŞAMPİYON';
                            return (
                                <View key={match.id} style={{ alignItems: 'center', paddingVertical: 20, marginBottom: 20, backgroundColor: 'rgba(234, 179, 8, 0.05)', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(234, 179, 8, 0.2)' }}>
                                    <Image source={TROPHY_IMAGE} style={{ width: 120, height: 120 }} resizeMode="contain" />
                                    <Text style={{ color: '#EAB308', fontSize: 28, fontWeight: '900', marginTop: 10, letterSpacing: 2 }}>TEBRİKLER!</Text>
                                    <Text style={{ color: '#FFF', fontSize: 20, fontWeight: 'bold', marginTop: 5 }}>{champName}</Text>
                                    <Text style={{ color: '#94A3B8', fontSize: 14, marginTop: 4 }}>MASTER CUP ŞAMPİYONU 🏆</Text>
                                </View>
                            );
                        })}
                    </View>
                )}

                {activeTab === 'management' && canManage && (
                    <View style={styles.sectionContainer}>
                        {!isObserver && (league?.type === 'mastercup' || league?.name?.toLowerCase().includes('master cup') || league?.image_url === 'LOCAL_MASTERCUP_BANNER') && (
                            <TouchableOpacity
                                style={[styles.premiumReportBtn, { backgroundColor: '#F59E0B', marginBottom: 20, paddingVertical: 12, borderRadius: 12 }]}
                                onPress={handleSimulateLeague}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                                    <Ionicons name="flash" size={20} color="#000" />
                                    <Text style={{ color: '#000', fontWeight: '900', letterSpacing: 1 }}>TÜM LİGİ SİMULE ET (ADMİN)</Text>
                                </View>
                            </TouchableOpacity>
                        )}



                        {!isObserver && (league?.type === 'mastercup' || league?.name?.toLowerCase().includes('master cup') || league?.image_url === 'LOCAL_MASTERCUP_BANNER') && !fixtures.some(f => f.week === 9) && (
                            <TouchableOpacity
                                style={[styles.premiumReportBtn, { backgroundColor: '#10B981', marginBottom: 12, paddingVertical: 12, borderRadius: 12 }]}
                                onPress={handleCreateMasterCupPlayoffs}
                            >
                                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                                    <Ionicons name="git-network" size={20} color="#000" />
                                    <Text style={{ color: '#000', fontWeight: '900', letterSpacing: 1 }}>PLAY-OFF OLUŞTUR (9-24)</Text>
                                </View>
                            </TouchableOpacity>
                        )}



                        <Text style={styles.sectionTitle}>ONAY BEKLEYEN MAÇLAR</Text>

                        {fixtures.filter(f => f.status === 'pending_approval').length === 0 ? (
                            <View style={styles.emptyManagement}>
                            </View>
                        ) : (
                            fixtures.filter(f => f.status === 'pending_approval').map((match) => (
                                <View key={match.id} style={styles.tournamentTypeCard}>
                                    <View style={styles.tournamentCardHeader}>
                                        <Text style={styles.tournamentWeekLabel}>
                                            {match.stage ? match.stage : `${match.week}. HAFTA`}
                                        </Text>
                                    </View>

                                    <View style={styles.tournamentScoreRow}>
                                        <Text style={styles.tournamentTeamNameLeft} numberOfLines={1}>
                                            {match.home?.team_name || 'BEKLENİYOR'}
                                        </Text>
                                        <View style={styles.tournamentScoreBadge}>
                                            <Text style={styles.tournamentScoreText}>
                                                {match.home_score} - {match.away_score}
                                            </Text>
                                        </View>
                                        <Text style={styles.tournamentTeamNameRight} numberOfLines={1}>
                                            {match.away?.team_name || 'BEKLENİYOR'}
                                        </Text>
                                    </View>

                                    {match.proof_url && (
                                        <TouchableOpacity 
                                            activeOpacity={0.9}
                                            onPress={() => handleViewProof(match.proof_url)}
                                            style={styles.tournamentProofImageContainer}
                                        >
                                            <Image 
                                                source={{ uri: match.proof_url }} 
                                                style={styles.tournamentProofImageLarge} 
                                                resizeMode="cover"
                                            />
                                            <View style={styles.tournamentImageZoomBadge}>
                                                <Ionicons name="expand-outline" size={14} color="#FFF" />
                                                <Text style={styles.tournamentImageZoomText}>BÜYÜT</Text>
                                            </View>
                                        </TouchableOpacity>
                                    )}

                                    <View style={styles.tournamentActionRow}>
                                        <TouchableOpacity
                                            onPress={() => handleRejectMatch(match.id)}
                                            style={[styles.tournamentBtn, { backgroundColor: '#EF4444' }]}
                                        >
                                            <Ionicons name="close-circle-outline" size={16} color="#FFF" />
                                            <Text style={styles.tournamentBtnText}>REDDET</Text>
                                        </TouchableOpacity>
                                        
                                        <TouchableOpacity
                                            onPress={() => handleApproveMatch(match.id)}
                                            style={[styles.tournamentBtn, { backgroundColor: '#10B981' }]}
                                        >
                                            <Ionicons name="checkmark-circle-outline" size={16} color="#000" />
                                            <Text style={[styles.tournamentBtnText, { color: '#000' }]}>ONAYLA</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ))
                        )}
                    </View>

                )}
            </ScrollView>

            {/* Proof Modal */}
            <Modal
                visible={!!selectedProof}
                transparent={true}
                onRequestClose={() => setSelectedProof(null)}
                animationType="fade"
            >
                <TouchableWithoutFeedback onPress={() => setSelectedProof(null)}>
                    <View style={styles.modalOverlay}>
                        <TouchableWithoutFeedback>
                            <View style={styles.modalContent}>
                                {selectedProof && (
                                    <Image source={{ uri: selectedProof }} style={styles.fullProofImage} resizeMode="contain" />
                                )}
                                <TouchableOpacity style={styles.closeModalBtn} onPress={() => setSelectedProof(null)}>
                                    <Ionicons name="close-circle" size={40} color="#FFF" />
                                </TouchableOpacity>
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

            {/* Helper Modals */}
            <CelebrationModal />
            <ObserverCodeModal />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#081028',
    },
    header: {
        marginTop: 15,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#1E293B',
        justifyContent: 'space-between',
    },
    backBtn: {
        padding: 5,
        marginRight: 4,
    },
    groupTabContainer: {
        marginTop: 5,
        marginBottom: 5,
        backgroundColor: 'rgba(255,255,255,0.02)',
        paddingVertical: 10,
    },
    groupTab: {
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 20,
        marginRight: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        backgroundColor: 'rgba(255,255,255,0.05)',
    },
    activeGroupTab: {
        backgroundColor: '#BF77FF',
        borderColor: '#BF77FF',
    },
    groupTabText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: 'bold',
    },
    premiumGroupTab: {
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 12,
        marginRight: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    activePremiumGroupTab: {
        borderColor: '#00F2FF',
        shadowColor: '#00F2FF',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
        elevation: 5,
    },
    premiumGroupTabText: {
        color: 'rgba(255,255,255,0.6)',
        fontSize: 13,
        fontWeight: '900',
        letterSpacing: 1,
    },
    activePremiumGroupTabText: {
        color: '#FFF',
        textShadowColor: 'rgba(0,0,0,0.5)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 2,
    },
    activeGroupTabText: {
        color: '#FFF',
    },
    headerTitle: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: 'bold',
        flex: 1,
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    shareBtn: {
        padding: 4,
    },
    banner: {
        height: 280,
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
        marginBottom: 20,
        overflow: 'hidden',
        backgroundColor: '#0F172A',
        marginHorizontal: 15, // Reduced from 60 to feel more like a full frame
        borderRadius: 16, // Slightly sharper corners for a premium feel
        marginTop: -10, // Adjusted per previous step
        borderWidth: 2, // Increased for a stronger frame look
        borderColor: 'rgba(255,255,255,0.15)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 15,
        elevation: 8,
    },
    bannerImage: {
        ...StyleSheet.absoluteFillObject,
        width: '100%',
        height: '100%',
        resizeMode: 'contain',
    },
    bannerContent: {
        padding: 20,
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
    },
    leagueName: {
        color: '#FFF',
        fontSize: 32,
        fontWeight: '900',
        marginBottom: 10,
        letterSpacing: 2,
        textAlign: 'center',
        textShadowColor: 'rgba(0, 0, 0, 0.9)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 15
    },
    statusBadgeContainer: {
        flexDirection: 'row',
    },
    statusBadge: {
        backgroundColor: Colors.primary,
        color: '#000',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 4,
        fontSize: 10,
        fontWeight: 'bold',
        overflow: 'hidden',
    },
    statusText: {
        color: '#000',
        fontSize: 10,
        fontWeight: 'bold',
    },
    hierarchySection: {
        marginHorizontal: 15,
        backgroundColor: '#1E293B',
        borderRadius: 12,
        padding: 15,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    hierarchyTitle: {
        color: '#64748B',
        fontSize: 10,
        fontWeight: 'bold',
        letterSpacing: 1,
        marginBottom: 15,
    },
    hierarchyItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    hierarchyLabelContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    hierarchyLabelText: {
        color: '#94A3B8',
        fontSize: 10,
    },
    hierarchyValueText: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: 'bold',
    },
    transferBtn: {
        backgroundColor: Colors.primary,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
    },
    transferBtnText: {
        color: '#000',
        fontSize: 10,
        fontWeight: 'bold',
        marginLeft: 5,
    },
    sectionContainer: {
        marginBottom: 30,
    },
    sectionTitle: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 15,
        marginBottom: 10,
        letterSpacing: 1,
    },
    sectionTitleContainer: {
        borderLeftWidth: 4,
        borderLeftColor: Colors.primary,
        paddingLeft: 10,
        marginLeft: 15,
        marginBottom: 10,
        justifyContent: 'center',
    },
    tableContainer: {
        paddingHorizontal: 10,
    },
    tableHeader: {
        flexDirection: 'row',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#334155',
        marginBottom: 5,
    },
    th: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: 'bold',
        textAlign: 'center',
        flex: 0.1,
    },
    tableRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#1E293B',
    },
    rank: {
        flex: 0.1,
        color: '#94A3B8',
        fontWeight: 'bold',
        textAlign: 'center',
    },
    avatarContainer: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#334155',
        justifyContent: 'center',
        alignItems: 'center',
        overflow: 'hidden'
    },
    avatar: {
        width: '100%',
        height: '100%'
    },
    teamName: {
        color: '#FFF',
        fontSize: 13,
        flex: 1,
        fontWeight: '600'
    },
    td: {
        color: '#CBD5E1',
        fontSize: 13,
        textAlign: 'center',
        flex: 0.1,
    },
    // Fixtures Styles
    weekSelector: {
        marginBottom: 15,
        flexDirection: 'row',
        paddingHorizontal: 15,
    },
    weekTab: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        backgroundColor: '#1E293B',
        borderRadius: 20,
        marginRight: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    activeWeekTab: {
        backgroundColor: Colors.primary,
        borderColor: Colors.primary,
    },
    weekTabText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: 'bold',
    },
    activeWeekTabText: {
        color: '#000',
    },
    matchesList: {
        paddingHorizontal: 15
    },
    matchCard: {
        backgroundColor: '#1E293B',
        padding: 15,
        borderRadius: 12,
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    teamContainer: {
        flex: 1,
    },
    matchTeamName: {
        color: '#FFF',
        fontSize: 13,
        fontWeight: 'bold',
    },
    scoreContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        width: 90,
    },
    scoreInput: {
        backgroundColor: '#0F172A',
        color: '#FFF',
        width: 36,
        height: 36,
        borderRadius: 8,
        textAlign: 'center',
        fontSize: 16,
        fontWeight: 'bold',
        borderWidth: 1,
        borderColor: '#334155',
    },
    scoreSeparator: {
        color: '#94A3B8',
        marginHorizontal: 8,
        fontWeight: 'bold',
        fontSize: 18,
    },
    proofContainer: {
        marginLeft: 10,
        justifyContent: 'center',
    },
    proofBadge: {
        paddingVertical: 5,
        paddingHorizontal: 8,
        backgroundColor: Colors.primary,
        borderRadius: 6,
        flexDirection: 'row',
        alignItems: 'center',
    },
    proofText: {
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: 10,
        marginLeft: 4,
    },
    finalScore: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: 'bold',
        letterSpacing: 2,
    },
    noMatchText: {
        color: '#64748B',
        textAlign: 'center',
        marginTop: 20,
        fontSize: 14,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.9)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        width: '100%',
        height: '80%',
        justifyContent: 'center',
        alignItems: 'center',
    },
    fullProofImage: {
        width: '100%',
        height: '100%',
    },
    closeModalBtn: {
        position: 'absolute',
        top: 20,
        right: 20,
        zIndex: 1,
    },
    modalTitle: {
        color: '#FFF',
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 20,
        textAlign: 'center'
    },
    inputGroup: {
        marginBottom: 15,
        width: '100%'
    },
    label: {
        color: '#94A3B8',
        fontSize: 14,
        marginBottom: 8,
        fontWeight: '600'
    },
    input: {
        backgroundColor: '#0F172A',
        color: '#FFF',
        padding: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#334155',
        fontSize: 16
    },
    helperText: {
        color: '#64748B',
        fontSize: 12,
        marginTop: 4
    },
    modalActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 20,
        width: '100%'
    },
    modalBtn: {
        flex: 0.48,
        padding: 12,
        borderRadius: 8,
        alignItems: 'center'
    },
    modalBtnText: {
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: 16
    },
    // Premium Redesign Styles
    premiumTableContainer: {
        backgroundColor: '#0F172A',
        borderRadius: 16,
        padding: 6,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        overflow: 'hidden',
    },
    premiumTableHeader: {
        flexDirection: 'row',
        paddingVertical: 6,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.1)',
        marginBottom: 2,
    },
    premiumTh: {
        color: '#64748B',
        fontSize: 9,
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 1,
        textTransform: 'uppercase',
    },
    premiumThSmall: {
        color: '#64748B',
        fontSize: 9,
        fontWeight: '900',
        textAlign: 'center',
        letterSpacing: 0.5,
        textTransform: 'uppercase',
    },
    premiumTableRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 4,
        borderRadius: 8,
        overflow: 'hidden',
        marginBottom: 2,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    premiumCardRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderRadius: 8,
        marginBottom: 2,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        overflow: 'hidden',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
    },
    rankCircle: {
        width: 20,
        height: 20,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    top3Row: {
        backgroundColor: 'rgba(255,255,255,0.01)',
    },
    promotionRow: {
        borderLeftWidth: 3,
        borderLeftColor: '#10B981',
    },
    relegationRow: {
        borderLeftWidth: 3,
        borderLeftColor: '#EF4444',
    },
    rankContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    medalIcon: {
        fontSize: 14,
    },
    rankNumber: {
        color: '#F8FAFC',
        fontSize: 10,
        fontWeight: '800',
    },
    teamInfoContainer: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 6,
    },
    premiumAvatarContainer: {
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 6,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        overflow: 'hidden',
    },
    premiumAvatar: {
        width: '100%',
        height: '100%',
    },
    premiumTeamName: {
        color: '#F8FAFC',
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 0.3,
    },
    standingsTeamName: {
        color: '#F8FAFC',
        fontSize: 11,
        fontWeight: '700',
    },
    zoneIndicator: {
        position: 'absolute',
        top: 0,
        left: 0,
        bottom: 0,
        width: 3,
        borderTopLeftRadius: 4,
        borderBottomLeftRadius: 4,
    },
    standingsAvatarContainer: {
        width: 18,
        height: 18,
        borderRadius: 9,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 6,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        overflow: 'hidden',
    },
    pointsContainer: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    pointsText: {
        color: Colors.gold,
        fontSize: 11,
        fontWeight: 'bold',
        textAlign: 'center',
    },
    premiumTdSmall: {
        color: '#CBD5E1',
        fontSize: 9,
        textAlign: 'center',
        fontWeight: '600',
    },
    legendContainer: {
        flexDirection: 'row',
        paddingHorizontal: 15,
        marginTop: 10,
        gap: 15,
    },
    legendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    legendDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    premiumChampionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
        backgroundColor: 'rgba(234, 179, 8, 0.08)',
        borderRadius: 16,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.3)',
        marginHorizontal: 15,
    },
    premiumChampionLabel: {
        color: Colors.gold,
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 2,
    },
    premiumChampionName: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: 'bold',
        marginTop: 2,
    },
    legendText: {
        color: '#64748B',
        fontSize: 10,
        fontWeight: 'bold',
    },
    // Fixtures Redesign
    premiumWeekSelector: {
        marginBottom: 20,
        paddingVertical: 5,
    },
    premiumWeekTab: {
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 12,
        marginRight: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    premiumActiveWeekTab: {
        borderColor: '#00F2FF',
        shadowColor: '#00F2FF',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.5,
        shadowRadius: 10,
    },
    premiumWeekTabText: {
        color: 'rgba(255,255,255,0.6)',
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 1,
    },
    premiumActiveWeekTabText: {
        color: '#FFF',
        textShadowColor: 'rgba(0,0,0,0.5)',
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 2,
    },
    premiumMatchesList: {
        paddingHorizontal: 15,
    },
    premiumMatchCard: {
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        borderRadius: 10,
        padding: 8,
        marginBottom: 6,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    premiumTeamSide: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    matchAvatarContainer: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#0F172A',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        overflow: 'hidden'
    },
    matchAvatar: {
        width: '100%',
        height: '100%',
    },
    premiumMatchTeamName: {
        color: '#F1F5F9',
        fontSize: 12,
        fontWeight: '600',
        flex: 1,
    },
    premiumCenterColumn: {
        width: 100,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
    },
    premiumScorePill: {
        backgroundColor: '#0F172A',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    premiumScoreText: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: '700',
        minWidth: 12,
        textAlign: 'center',
    },
    premiumScoreSeparator: {
        color: '#475569',
        marginHorizontal: 8,
        fontWeight: 'bold',
    },
    premiumVsPill: {
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: Colors.primary,
    },
    premiumVsText: {
        color: Colors.primary,
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 1,
    },
    premiumProofIcon: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    premiumProofText: {
        color: Colors.primary,
        fontSize: 9,
        fontWeight: '900',
    },
    premiumReportBtn: {
        backgroundColor: 'rgba(234, 179, 8, 0.15)',
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.4)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    premiumReportBtnText: {
        color: '#EAB308',
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    // Reporting & Approval
    approveBtnText: {
        color: '#000',
        fontSize: 9,
        fontWeight: '900',
    },
    // Admin Panel
    adminPanel: {
        backgroundColor: 'rgba(30, 41, 59, 0.6)',
        borderRadius: 20,
        padding: 15,
        marginHorizontal: 15,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)',
    },
    adminPanelHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
        paddingLeft: 5,
    },
    adminPanelTitle: {
        color: Colors.primary,
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 1,
    },
    adminActionBtn: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: 'rgba(255,255,255,0.05)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    reportingScoreContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        padding: 20,
        borderRadius: 16,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    reportingInputGroup: {
        flex: 1,
        alignItems: 'center',
    },
    reportingLabel: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: 'bold',
        marginBottom: 8,
        textAlign: 'center',
    },
    reportingInput: {
        backgroundColor: '#0F172A',
        color: '#FFF',
        fontSize: 24,
        fontWeight: '900',
        width: 60,
        height: 60,
        borderRadius: 12,
        textAlign: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    reportingVsText: {
        color: '#475569',
        fontSize: 20,
        fontWeight: 'bold',
        marginHorizontal: 15,
        marginTop: 20,
    },
    reportingProofBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.03)',
        padding: 15,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        marginBottom: 15,
    },
    reportingProofBtnText: {
        color: '#F1F5F9',
        fontSize: 13,
        fontWeight: '700',
    },
    reportingImagePreview: {
        width: '100%',
        height: 180,
        borderRadius: 16,
        marginBottom: 20,
        resizeMode: 'cover',
    },
    reportingSubmitBtn: {
        backgroundColor: Colors.primary,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        height: 56,
        borderRadius: 16,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
        elevation: 6,
    },
    reportingSubmitText: {
        color: '#000',
        fontSize: 14,
        fontWeight: '900',
        letterSpacing: 1,
    },
    activeWeekMatches: {
        paddingHorizontal: 15,
        gap: 8,
    },
    premiumMatchStatus: {
        width: 90,
        alignItems: 'center',
        justifyContent: 'center',
    },
    premiumScoreBadge: {
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 4,
        backgroundColor: 'rgba(255, 255, 255, 0.03)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        minWidth: 65,
        alignItems: 'center',
    },
    premiumScoreTextSmall: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    premiumPlayBtn: {
        marginTop: 6,
        backgroundColor: '#000',
        paddingVertical: 4,
        paddingHorizontal: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(234, 179, 8, 0.3)',
    },
    premiumPlayBtnText: {
        color: Colors.gold,
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 1,
    },
    premiumPendingTag: {
        color: Colors.warning,
        fontSize: 7,
        fontWeight: '900',
        marginTop: 4,
        letterSpacing: 0.5,
    },
    premiumProofContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(255,255,255,0.05)',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
    },
    // Tab Styles
    tabContainer: {
        flexDirection: 'row',
        paddingHorizontal: 10,
        marginBottom: 15,
        backgroundColor: 'rgba(255,255,255,0.02)',
        marginHorizontal: 15,
        borderRadius: 8,
        padding: 2,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    tabItem: {
        flex: 1,
        paddingVertical: 7,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 6,
        gap: 6,
    },
    activeTabItem: {
        backgroundColor: 'rgba(0, 242, 255, 0.08)',
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)',
    },
    tabText: {
        color: '#64748B',
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    activeTabText: {
        color: Colors.primary,
    },
    redDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#EF4444',
    },
    // Management Styles
    emptyManagement: {
        alignItems: 'center',
        paddingVertical: 60,
        backgroundColor: 'rgba(255,255,255,0.02)',
        borderRadius: 20,
    },
    emptyManagementText: {
        color: '#64748B',
        marginTop: 15,
        fontSize: 14,
        fontStyle: 'italic',
    },
    approvalCard: {
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        overflow: 'hidden',
    },
    approvalHeader: {
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'flex-start',
        marginRight: 10,
        width: 60,
    },
    approvalWeek: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '900',
        marginBottom: 4,
        letterSpacing: 0.5,
    },
    viewProofLink: {
        color: Colors.primary,
        fontSize: 10,
        fontWeight: '900',
        textDecorationLine: 'none',
        letterSpacing: 0.5,
        marginTop: 4,
    },
    tournamentTypeCard: {
        backgroundColor: '#1a1a1a',
        padding: 15,
        borderRadius: 16,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: '#333',
    },
    tournamentCardHeader: {
        marginBottom: 8,
    },
    tournamentWeekLabel: {
        color: '#bbb',
        fontSize: 12,
        fontWeight: '600',
    },
    tournamentScoreRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    tournamentTeamNameLeft: {
        color: '#fff',
        flex: 1,
        fontSize: 13,
        fontWeight: '700',
    },
    tournamentTeamNameRight: {
        color: '#fff',
        flex: 1,
        fontSize: 13,
        fontWeight: '700',
        textAlign: 'right',
    },
    tournamentScoreBadge: {
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 8,
        marginHorizontal: 10,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)',
    },
    tournamentScoreText: {
        color: Colors.primary,
        fontSize: 20,
        fontWeight: 'bold',
    },
    tournamentProofImageContainer: {
        marginTop: 10,
        width: '100%',
        height: 140,
        borderRadius: 12,
        overflow: 'hidden',
        backgroundColor: '#000',
        position: 'relative',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    tournamentProofImageLarge: {
        width: '100%',
        height: '100%',
    },
    tournamentImageZoomBadge: {
        position: 'absolute',
        bottom: 8,
        right: 8,
        backgroundColor: 'rgba(0,0,0,0.7)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    tournamentImageZoomText: {
        color: '#fff',
        fontSize: 10,
        fontWeight: 'bold',
    },
    tournamentActionRow: {
        flexDirection: 'row',
        marginTop: 15,
        gap: 12,
    },
    tournamentBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 12,
        borderRadius: 10,
        elevation: 2,
    },
    tournamentBtnText: {
        color: '#fff',
        fontWeight: 'bold',
        fontSize: 13,
    },
    approvalActions: {
        flexDirection: 'column',
        gap: 8,
        marginLeft: 10,
        width: 85,
    },
    approvalBtnWrapper: {
        height: 34,
        borderRadius: 10,
        overflow: 'hidden',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
    },
    approvalBtnGradient: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: 10,
    },
    approveBtnTextPro: {
        color: '#000',
        fontWeight: '900',
        fontSize: 10,
        letterSpacing: 0.5,
    },
    rejectBtnTextPro: {
        color: '#FFF',
        fontWeight: '900',
        fontSize: 10,
        letterSpacing: 0.5,
    },
    premiumGroupHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 15,
        paddingVertical: 10,
        backgroundColor: 'rgba(191, 119, 255, 0.1)',
        borderLeftWidth: 4,
        borderLeftColor: '#BF77FF',
        marginBottom: 10,
        marginTop: 0,
        borderRadius: 4,
    },
    premiumGroupTitle: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '900',
        letterSpacing: 1.5,
        textShadowColor: 'rgba(191, 119, 255, 0.4)',
        textShadowOffset: { width: 0, height: 0 },
        textShadowRadius: 8,
    },
    // Bracket Styles
    bracketStageHeader: {
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)',
        marginBottom: 15,
        alignItems: 'center',
    },
    bracketStageText: {
        color: Colors.primary,
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 2,
    },
    bracketMatchCard: {
        backgroundColor: 'rgba(30, 41, 59, 0.6)',
        borderRadius: 12,
        padding: 5,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    bracketTeamRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 8,
    },
    bracketWinnerRow: {
        backgroundColor: 'rgba(0, 242, 255, 0.05)',
    },
    bracketTeamText: {
        color: '#F1F5F9',
        fontSize: 12,
        fontWeight: '600',
        flex: 1,
    },
    bracketScoreText: {
        color: '#94A3B8',
        fontSize: 14,
        fontWeight: '900',
        width: 25,
        textAlign: 'right',
    },
    bracketSeparator: {
        height: 1,
        backgroundColor: 'rgba(255,255,255,0.03)',
        marginHorizontal: 10,
    },
    teamIndicator: {
        width: 3,
        height: 15,
        borderRadius: 2,
        backgroundColor: 'rgba(255,255,255,0.1)',
        marginRight: 10,
    },
    teamIndicatorWinner: {
        backgroundColor: Colors.primary,
    },
    // Share Header Styles
    shareHeader: {
        width: '100%',
        backgroundColor: '#0F172A',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(0, 242, 255, 0.1)',
        marginBottom: 15,
        overflow: 'hidden',
    },
    shareBannerContainer: {
        width: '100%',
        height: 120,
        position: 'relative',
    },
    shareBannerImage: {
        width: '100%',
        height: '100%',
    },
    shareHeaderTextContainer: {
        paddingHorizontal: 15,
        paddingVertical: 12,
        marginTop: -30,
    },
    shareLeagueName: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: '900',
        letterSpacing: 1,
        textShadowColor: 'rgba(0,0,0,0.8)',
        textShadowOffset: { width: 0, height: 2 },
        textShadowRadius: 4,
    },
    shareBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 4,
        gap: 4,
    },
    shareBadgeText: {
        color: '#00F2FF',
        fontSize: 9,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    // Participation Redesign Styles
    participationCard: {
        margin: 15,
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        borderRadius: 24,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.15)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 20,
        elevation: 10,
    },
    participationHeaderGradient: {
        padding: 20,
        paddingBottom: 25,
    },
    participationHeaderInfo: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    participationTitle: {
        color: '#FFF',
        fontSize: 18,
        fontWeight: '900',
        letterSpacing: 1,
    },
    participationSubTitle: {
        color: Colors.primary,
        fontSize: 12,
        fontWeight: '800',
        marginTop: 2,
        opacity: 0.8,
    },
    participationIconBadge: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)',
    },
    participationProgressContainer: {
        width: '100%',
    },
    participationProgressBarBackground: {
        height: 8,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        borderRadius: 4,
        overflow: 'hidden',
    },
    participationProgressBarFill: {
        height: '100%',
        borderRadius: 4,
    },
    participationListContainer: {
        maxHeight: 350,
        paddingHorizontal: 15,
    },
    participationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.03)',
        padding: 12,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
    },
    participationRankBadge: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    participationRankText: {
        color: Colors.primary,
        fontSize: 11,
        fontWeight: '900',
    },
    participationAvatarWrapper: {
        width: 40,
        height: 40,
        borderRadius: 20,
        marginRight: 12,
        borderWidth: 1.5,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        overflow: 'hidden',
    },
    participationAvatar: {
        width: '100%',
        height: '100%',
    },
    participationAvatarPlaceholder: {
        width: '100%',
        height: '100%',
        backgroundColor: '#1E293B',
        justifyContent: 'center',
        alignItems: 'center',
    },
    participationMainInfo: {
        flex: 1,
    },
    participationTeamName: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: 'bold',
    },
    participationPlayerName: {
        color: '#94A3B8',
        fontSize: 11,
        marginTop: 1,
    },
    participationStatusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        gap: 5,
    },
    participationStatusDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#10B981',
    },
    participationStatusText: {
        color: '#10B981',
        fontSize: 9,
        fontWeight: '900',
    },
    participationEmptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
    },
    participationEmptyText: {
        color: '#475569',
        fontSize: 13,
        marginTop: 10,
    },
    participationStatusBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 15,
        gap: 10,
        borderTopWidth: 1,
        borderTopColor: 'rgba(16, 185, 129, 0.1)',
    },
    participationStatusBannerText: {
        color: '#10B981',
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 0.5,
        textAlign: 'center',
        flexShrink: 1,
    },
    // Cup Match Redesign Styles
    cupMatchCardPro: {
        width: 250,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.08)',
        backgroundColor: 'rgba(15, 23, 42, 0.4)',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    cupMatchCardMyMatch: {
        borderColor: 'rgba(34, 211, 238, 0.4)',
        borderWidth: 1.5,
    },
    cupMatchCardFinished: {
        borderColor: 'rgba(0, 242, 255, 0.1)',
    },
    cupMatchGradient: {
        flexDirection: 'row',
        padding: 12,
        alignItems: 'center',
    },
    cupTeamsContainer: {
        flex: 1,
        gap: 2,
    },
    cupTeamRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 4,
        paddingHorizontal: 8,
        borderRadius: 10,
        gap: 10,
    },
    cupAvatarContainer: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#1E293B',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        overflow: 'hidden',
        position: 'relative',
    },
    cupAvatar: {
        width: '100%',
        height: '100%',
    },
    cupAvatarPlaceholder: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
    },
    cupWinnerCrown: {
        position: 'absolute',
        top: -4,
        right: -4,
        backgroundColor: '#0F172A',
        borderRadius: 8,
        padding: 2,
        borderWidth: 1,
        borderColor: Colors.gold,
    },
    cupTeamName: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: '600',
        flex: 1,
    },
    cupTeamNameWinner: {
        color: '#FFF',
        fontWeight: '800',
    },
    cupScoreText: {
        color: '#64748B',
        fontSize: 16,
        fontWeight: '900',
        minWidth: 20,
        textAlign: 'center',
    },
    cupScoreTextWinner: {
        color: Colors.gold,
    },
    cupMatchDivider: {
        height: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        marginHorizontal: 8,
        marginVertical: 2,
    },
    cupActionsSection: {
        width: 50,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 8,
        paddingLeft: 8,
    },
    cupStatusBadgeFinished: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        paddingHorizontal: 6,
        paddingVertical: 4,
        borderRadius: 6,
    },
    cupStatusTextFinished: {
        color: '#64748B',
        fontSize: 10,
        fontWeight: '900',
    },
    cupStatusBadgePending: {
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        width: 28,
        height: 28,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
    },
    cupActionsList: {
        gap: 8,
    },
    cupActionBtnReport: {
        width: 32,
        height: 32,
        backgroundColor: Colors.primary,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 4,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
    },
    cupActionBtnWhatsApp: {
        width: 32,
        height: 32,
        backgroundColor: '#25D366',
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 4,
        shadowColor: '#25D366',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
    },
    cupMatchFinishedDiagonal: {
        position: 'absolute',
        top: 0,
        left: 0,
        width: 4,
        height: '100%',
        backgroundColor: Colors.gold,
        opacity: 0.5,
    },
    // Vertical Score Styles
    cupStatusScoreVertical: {
        alignItems: 'center',
        gap: 4,
    },
    cupScoreVerticalText: {
        fontSize: 15,
        fontWeight: '900',
        color: '#64748B',
    },
});
