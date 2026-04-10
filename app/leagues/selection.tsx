import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    SafeAreaView,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

const UCL_BANNER = require('../../assets/images/custom_cup.png');
const MASTERCUP_BANNER = require('../../assets/images/mastercup_banner.png');

const { width } = Dimensions.get('window');

export default function SelectionScreen() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'league' | 'cup' | 'champions' | 'mastercup'>('league');
    const [viewMode, setViewMode] = useState<'list' | 'create'>('list');
    const [userId, setUserId] = useState<string | null>(null);

    // --- LEAGUE LIST STATE ---
    const [myLeagues, setMyLeagues] = useState<any[]>([]);
    const [fetchingLeagues, setFetchingLeagues] = useState(false);
    const [joinCode, setJoinCode] = useState('');
    const [showJoinModal, setShowJoinModal] = useState(false);
    const [joiningByCode, setJoiningByCode] = useState(false);

    // --- LEAGUE CREATION STATE ---
    const [name, setName] = useState('');
    const [image, setImage] = useState<string | null>(null);
    const [imageBase64, setImageBase64] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [users, setUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [participantLimit, setParticipantLimit] = useState(8);

    useEffect(() => {
        fetchUsers();
        getCurrentUser();
        // fetchMyLeagues moved to useFocusEffect
    }, []);

    const getCurrentUser = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) setUserId(user.id);
    };

    useFocusEffect(
        useCallback(() => {
            // Bu efekt SADECE sayfa ilk açıldığında veya başka tabdan dönüldüğünde çalışır
            setViewMode('list');
            setActiveTab('league');
            fetchMyLeagues();
        }, [])
    );

    useEffect(() => {
        if (viewMode === 'list') {
            fetchMyLeagues();
        }
    }, [activeTab]);

    const getLeaguesByType = (type: 'league' | 'cup' | 'champions' | 'mastercup', data: any[]) => {
        return data.filter(l => {
            const isMaster = l.type === 'mastercup' || l.name?.toLowerCase().includes('master cup');
            const isChamp = l.type === 'champions' || l.name?.toLowerCase().includes('şampiyon');
            const isCup = l.type === 'cup';

            if (type === 'mastercup') return isMaster;
            if (type === 'champions') return isChamp;
            if (type === 'cup') return isCup && !isMaster && !isChamp;

            // Default to 'league' logic: not any of the special types
            return !isMaster && !isChamp && !isCup;
        });
    };

    const handleActionPress = async (type: 'league' | 'cup' | 'champions' | 'mastercup') => {
        if (activeTab === type) {
            // Clicked same tab again -> Go to create mode
            if (type === 'champions') setParticipantLimit(32);
            else if (type === 'mastercup') setParticipantLimit(36);
            else if (type === 'cup') setParticipantLimit(8);
            else setParticipantLimit(20);
            setViewMode('create');
            return;
        }

        if (type === 'champions') setParticipantLimit(32);
        else if (type === 'mastercup') setParticipantLimit(36);
        else if (type === 'cup') setParticipantLimit(8);
        else setParticipantLimit(20);

        setFetchingLeagues(true);
        setActiveTab(type);

        // Fetch leagues for this user to decide mode
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            const { data: participationData } = await supabase
                .from('custom_league_participants')
                .select('league_id')
                .eq('profile_id', user.id);
            const participantLeagueIds = participationData?.map(p => p.league_id) || [];

            let query = supabase.from('custom_leagues').select('id, name, type, created_by, parent_league_id');
            const orConditions = [`created_by.eq.${user.id}`];
            if (participantLeagueIds.length > 0) orConditions.push(`id.in.(${participantLeagueIds.join(',')})`);
            query = query.or(orConditions.join(','));

            const { data } = await query;
            if (data) {
                const filtered = getLeaguesByType(type, data);
                if (filtered.length > 0) {
                    setViewMode('list');
                } else {
                    setViewMode('create');
                }
            } else {
                setViewMode('create');
            }
        }
        setFetchingLeagues(false);
    };

    const fetchMyLeagues = async () => {
        setFetchingLeagues(true);
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            // First, get the IDs of leagues where the user is a participant
            const { data: participationData } = await supabase
                .from('custom_league_participants')
                .select('league_id')
                .eq('profile_id', user.id);

            const participantLeagueIds = participationData?.map(p => p.league_id) || [];

            // Fetch leagues where the user is either the creator OR a participant
            let query = supabase
                .from('custom_leagues')
                .select('*, short_code, creator:profiles!created_by(team_name, full_name), custom_league_participants(role)');

            const orConditions = [`created_by.eq.${user.id}`];
            if (participantLeagueIds.length > 0) {
                orConditions.push(`id.in.(${participantLeagueIds.join(',')})`);
            }

            query = query.or(orConditions.join(','));

            const { data, error } = await query.order('created_at', { ascending: true });

            if (data) {
                // Return to showing all organizations unconditionally
                const formatted = data.map(l => {
                    const participants = (l as any).custom_league_participants || [];
                    const actualPlayerCount = participants.filter((p: any) => !p.role || p.role !== 'observer').length;
                    return {
                        ...l,
                        member_count: actualPlayerCount
                    };
                });

                setMyLeagues(formatted);
            }
        }
        setFetchingLeagues(false);
    };

    const fetchUsers = async (queryStr = '') => {
        setLoading(true);
        let query = supabase
            .from('profiles')
            .select('id, full_name, team_name, avatar_url')
            .order('team_name', { ascending: true })
            .limit(100);

        if (queryStr) {
            query = query.or(`full_name.ilike.%${queryStr}%,team_name.ilike.%${queryStr}%`);
        }

        const { data } = await query;
        if (data) setUsers(data);
        setLoading(false);
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchUsers(searchQuery);
        }, 500);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const pickImage = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.7,
            base64: true,
        });

        if (!result.canceled) {
            setImage(result.assets[0].uri);
            setImageBase64(result.assets[0].base64 || null);
        }
    };



    const handleCreateLeague = async () => {
        let finalName = name.trim();
        if (!finalName) {
            if (activeTab === 'champions') finalName = "Federation Champions Cup";
            else if (activeTab === 'mastercup') finalName = "MASTER CUP";
            else {
                Alert.alert("Hata", "Lütfen bir lig ismi girin.");
                return;
            }
        }
        setCreating(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Giriş yapılmamış.");

            // Everything starts as a pota (pool) now, since player selection is removed from creation
            const isFullCup = false;
            const isFullChampions = false;
            const isFullLeague = false;
            const isFullMasterCup = false;

            // 1. Upload Image
            let imageUrl = null;
            if (imageBase64) {
                const fileName = `league_${Date.now()}.jpg`;
                const { error: uploadError } = await supabase.storage
                    .from('avatars')
                    .upload(fileName, decode(imageBase64), { contentType: 'image/jpeg' });

                if (!uploadError) {
                    const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(fileName);
                    imageUrl = publicUrl;
                }
            }

            // 2. Create League
            let finalParticipantLimit = participantLimit;
            if (activeTab === 'champions') finalParticipantLimit = 32;
            else if (activeTab === 'mastercup') finalParticipantLimit = 36;
            else if (activeTab === 'cup') finalParticipantLimit = participantLimit; // Respect selected limit for cup

            const leagueData: any = {
                name: finalName,
                created_by: user.id,
                image_url: imageUrl,
                status: 'active',
                type: activeTab,
                participant_limit: finalParticipantLimit,
                short_code: Math.floor(1000 + Math.random() * 9000).toString(),
                observer_code: Math.floor(1000 + Math.random() * 9000).toString()
            };

            const { data: league, error: leagueError } = await supabase
                .from('custom_leagues')
                .insert([leagueData])
                .select().single();

            if (leagueError) throw leagueError;

            // 3. Add Participant (REMOVED: Creator will join with code if they want)
            console.log('League created successfully. Creator is NOT auto-joined.');



            if (!isFullCup && activeTab === 'cup') {
                Alert.alert("Bilgi", "Kupa oluşturuldu! Yetersiz oyuncu seçildiği için fikstür oluşturulmadı. Katılımcılar dolduğunda kura çekebilirsiniz. 🎉");
            } else if (!isFullChampions && activeTab === 'champions') {
                // Not full champions is handled elsewhere (preview modal doesn't show up if not 32)
                // But we'll add a catch-all success if it bypasses
                Alert.alert("Başarılı", "Champions Cup (Pota) oluşturuldu! 🎉");
            } else if (activeTab !== 'champions') {
                Alert.alert("Başarılı", "Organizasyon başarıyla oluşturuldu! 🎉");
            }
            setName(''); setImage(null); setImageBase64(null); setViewMode('list');
            fetchMyLeagues();
        } catch (error: any) {
            Alert.alert("Hata", error.message);
        } finally {
            setCreating(false);
        }
    };

    const handleBack = () => {
        if (viewMode === 'create') {
            setViewMode('list');
        } else if (activeTab === 'cup' || activeTab === 'champions') {
            setActiveTab('league');
        }
    };

    const handleShareLeague = async (leagueId: string, leagueName: string, shortCode?: string) => {
        try {
            const shareCode = shortCode || leagueId;
            const url = `https://onlinefootballfederation.com/join/${shareCode}`;
            const appLink = 'https://play.google.com/store/apps/details?id=com.efootballfederation.mobile';
            const message = `🏆 *${leagueName.toUpperCase()}* organizasyonuna davetlisin!\n\n` +
                `👉 *KODLA KATIL:* Uygulamayı aç, 'Organizasyon' kısmına gir ve bu kodu yaz:\n\n` +
                `*${shareCode}*\n\n` +
                `📲 Uygulamayı İndir:\n${appLink}`;

            await Share.share({
                message,
                title: leagueName,
            });
        } catch (error: any) {
            Alert.alert("Hata", "Paylaşım başarısız oldu: " + error.message);
        }
    };

    const handleJoinByCode = async () => {
        if (!joinCode.trim()) {
            Alert.alert("Hata", "Lütfen bir katılım kodu girin.");
            return;
        }

        setJoiningByCode(true);
        try {
            // Sadece navigasyon yapıyoruz, join/[id].tsx zaten tüm mantığı (auth, check, insert) içeriyor
            router.push(`/join/${joinCode.trim()}`);
            setShowJoinModal(false);
            setJoinCode('');
        } catch (error) {
            Alert.alert("Hata", "Kod geçersiz veya bir sorun oluştu.");
        } finally {
            setJoiningByCode(false);
        }
    };

    const renderLeagueCard = ({ item, index, total }: { item: any, index: number, total: number }) => {
        const isMasterCup = item.type === 'mastercup' || item.name === 'OFF Master Cup';

        return (
            <TouchableOpacity
                activeOpacity={0.8}
                style={styles.premiumCardContainer}
                onPress={() => router.push({
                    pathname: '/leagues/[id]',
                    params: { id: item.id, music: item.type === 'cup' ? 'cup' : undefined }
                })}
            >
                <LinearGradient
                    colors={['rgba(30, 41, 59, 0.7)', 'rgba(15, 23, 42, 0.9)']}
                    style={styles.premiumCardGradient}
                >
                    {/* Top Lighting Shine */}
                    <LinearGradient
                        colors={['rgba(255, 255, 255, 0.1)', 'transparent']}
                        style={styles.cardShine}
                    />

                    <View style={[styles.premiumCardHeader, { flexDirection: 'column', alignItems: 'flex-start' }]}>
                        {/* Icon Overlay - Resized and Moved to Card Top Right */}
                        <View style={{
                            position: 'absolute',
                            top: -6,
                            right: -6,
                            backgroundColor: 'rgba(0,0,0,0.85)',
                            borderRadius: 10,
                            paddingVertical: 6,
                            paddingHorizontal: 8,
                            borderWidth: 1.5,
                            borderColor: 'rgba(255,255,255,0.2)',
                            zIndex: 20,
                            alignItems: 'center',
                            minWidth: 55, // Ensure a consistent 'dik' (vertical/sharp) look
                            justifyContent: 'center'
                        }}>
                            <Ionicons
                                name={isMasterCup ? "planet" : item.type === 'champions' ? "star" : item.type === 'cup' ? "trophy" : "list"}
                                size={item.type === 'champions' ? 24 : 22} // Slightly bigger star for 'dik' prominence
                                color={isMasterCup ? "#FF3366" : item.type === 'champions' ? "#BF77FF" : item.type === 'cup' ? "#F59E0B" : "#00F2FF"}
                            />
                            <Text style={{
                                color: isMasterCup ? "#FF3366" : item.type === 'champions' ? "#BF77FF" : item.type === 'cup' ? "#F59E0B" : "#00F2FF",
                                fontSize: 7, // Smaller text to prevent stretching
                                fontWeight: '900',
                                marginTop: 2,
                                textAlign: 'center'
                            }}>
                                {isMasterCup ? 'MASTER' : item.type === 'champions' ? 'CHAMPIONS' : item.type === 'cup' ? 'KUPA' : 'LİG'}
                            </Text>
                            <Text style={{
                                color: '#FFF',
                                fontSize: 11,
                                fontWeight: '900',
                                marginTop: 1
                            }}>
                                {item.member_count}/{item.participant_limit || 8}
                            </Text>
                        </View>

                        <View style={[styles.premiumIconContainer, isMasterCup && { backgroundColor: '#000000', width: 90, height: 90, borderRadius: 32 }]}>
                            {/* Priority: Custom Image URL -> Local Placeholders -> Default Icons */}
                            {item.image_url && !['LOCAL_MASTERCUP_BANNER', 'LOCAL_UCL_BANNER'].includes(item.image_url) ? (
                                <Image source={{ uri: item.image_url }} style={[styles.premiumCardIcon, { resizeMode: 'cover' }]} />
                            ) : (item.image_url === 'LOCAL_MASTERCUP_BANNER' || isMasterCup || (item.name && item.name === 'OFF Master Cup')) ? (
                                <Image
                                    source={MASTERCUP_BANNER}
                                    style={[styles.premiumCardIcon, { resizeMode: 'cover', transform: [{ scale: 1.1 }, { translateY: 4 }] }]}
                                />
                            ) : (item.image_url === 'LOCAL_UCL_BANNER' || item.type === 'champions' || item.type === 'cup' || (item.name && item.name.toLowerCase().includes('şampiyon'))) ? (
                                <Image
                                    source={UCL_BANNER}
                                    style={[styles.premiumCardIcon, { resizeMode: 'cover', borderRadius: 4 }]}
                                />
                            ) : (
                                <View style={[styles.premiumIconContainer, { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 0 }]}>
                                    <Ionicons
                                        name="list"
                                        size={40}
                                        color="#00F2FF"
                                    />
                                </View>
                            )}

                            <LinearGradient
                                colors={['transparent', 'rgba(0, 0, 242, 0.1)']}
                                style={StyleSheet.absoluteFill}
                            />
                        </View>

                        <View style={{ marginTop: 8, alignItems: 'flex-start', width: '100%' }}>
                            {!(isMasterCup || item.type === 'champions' || item.name?.toLowerCase().includes('şampiyon') || ['LOCAL_UCL_BANNER', 'LOCAL_MASTERCUP_BANNER'].includes(item.image_url)) && (
                                <Text style={[styles.premiumCardTitle, { fontSize: 11, textAlign: 'left', marginLeft: 4 }]} numberOfLines={2}>
                                    {item?.name?.toUpperCase()}
                                </Text>
                            )}
                        </View>
                    </View>


                    {/* Share Button for Creator */}
                    {userId === item.created_by && (
                        <TouchableOpacity
                            style={styles.cardShareBtn}
                            onPress={(e) => {
                                e.stopPropagation();
                                handleShareLeague(item.id, item.name, item.short_code);
                            }}
                        >
                            <Ionicons name="share-social-outline" size={18} color={Colors.primary} />
                        </TouchableOpacity>
                    )}
                </LinearGradient>

                {/* Outer Glow */}
                <View style={styles.premiumCardGlow} />
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <LinearGradient
                colors={['#020617', '#0F172A', '#020617']}
                style={StyleSheet.absoluteFill}
            />

            {/* HEADER */}
            <View style={styles.header}>
                {/* Only show back button if NOT in main list view */}
                {(viewMode === 'create' || activeTab === 'cup') ? (
                    <TouchableOpacity onPress={handleBack} style={styles.backButton}>
                        <Ionicons name="arrow-back" size={24} color="#FFF" />
                    </TouchableOpacity>
                ) : (
                    <View style={{ width: 40 }} /> // Placeholder to keep title centered if needed, or remove if flex logic handles it
                )}
                <View style={{ alignItems: 'center' }}>
                    <Text style={styles.headerTitle}>ORGANİZASYON</Text>
                    <Text style={styles.headerSubtitle}>MERKEZİ</Text>
                    <LinearGradient
                        colors={['#00F2FF', '#F59E0B', '#BF77FF', '#FF3366']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.premiumUnderline}
                    />
                </View>
                <View style={{ width: 40 }} />
            </View>

            {/* ACTION GRID */}
            {viewMode === 'list' && (
                <View>
                    <View style={styles.actionGrid}>
                        <TouchableOpacity
                            style={styles.actionCard}
                            onPress={() => handleActionPress('league')}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={['rgba(0, 242, 255, 0.1)', 'rgba(0, 242, 255, 0.02)']}
                                style={[styles.actionCardGradient, activeTab === 'league' && { borderColor: '#00F2FF', borderWidth: 1 }]}
                            >
                                <View style={[styles.actionIcon, { backgroundColor: 'rgba(0, 242, 255, 0.2)' }]}>
                                    <Ionicons name="add" size={32} color="#00F2FF" />
                                </View>
                                <Text style={[styles.actionTitle, { color: '#00F2FF' }]}>LİG KUR</Text>
                                <Text style={styles.actionDesc}>Kendi ligini oluştur ve yönet.</Text>
                            </LinearGradient>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.actionCard}
                            onPress={() => handleActionPress('cup')}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={['rgba(245, 158, 11, 0.1)', 'rgba(245, 158, 11, 0.02)']}
                                style={[styles.actionCardGradient, activeTab === 'cup' && { borderColor: '#F59E0B', borderWidth: 1 }]}
                            >
                                <View style={[styles.actionIcon, { backgroundColor: 'rgba(245, 158, 11, 0.2)' }]}>
                                    <Ionicons name="trophy" size={32} color="#F59E0B" />
                                </View>
                                <Text style={[styles.actionTitle, { color: '#F59E0B' }]}>KUPA KUR</Text>
                                <Text style={styles.actionDesc}>Eleme usulü turnuva başlat.</Text>
                            </LinearGradient>
                        </TouchableOpacity>



                        <TouchableOpacity
                            style={styles.actionCard}
                            onPress={() => handleActionPress('champions')}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={['rgba(191, 119, 255, 0.1)', 'rgba(191, 119, 255, 0.02)']}
                                style={[styles.actionCardGradient, activeTab === 'champions' && { borderColor: '#BF77FF', borderWidth: 1 }]}
                            >
                                <View style={[styles.actionIcon, { backgroundColor: 'rgba(191, 119, 255, 0.2)', marginBottom: 2 }]}>
                                    <Ionicons name="star" size={26} color="#BF77FF" />
                                </View>
                                <Text style={[styles.actionTitle, { color: '#BF77FF', fontSize: 11, marginBottom: 0 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>FEDERATION</Text>
                                <Text style={[styles.actionTitle, { color: '#BF77FF', fontSize: 11, marginTop: -2 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>CHAMPIONS CUP</Text>
                                <Text style={styles.actionDesc}>Yaptığın organizasyonlar burada.</Text>
                            </LinearGradient>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.actionCard}
                            onPress={() => handleActionPress('mastercup')}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={['rgba(255, 51, 102, 0.1)', 'rgba(255, 51, 102, 0.02)']}
                                style={[styles.actionCardGradient, activeTab === 'mastercup' && { borderColor: '#FF3366', borderWidth: 1 }]}
                            >
                                <View style={[styles.actionIcon, { backgroundColor: 'rgba(255, 51, 102, 0.2)' }]}>
                                    <Ionicons name="planet" size={32} color="#FF3366" />
                                </View>
                                <Text style={[styles.actionTitle, { color: '#FF3366' }]}>MASTER CUP</Text>
                                <Text style={styles.actionDesc}>36 takımlı yeni lig sistemi.</Text>
                            </LinearGradient>
                        </TouchableOpacity>
                    </View>
                </View>
            )}

            {/* CONTENT AREA */}
            <View style={styles.contentArea}>
                {viewMode === 'list' && (
                    <>
                        {/* Join with Code Horizontal Button */}
                        <TouchableOpacity
                            style={{
                                marginHorizontal: 15,
                                marginTop: 0,
                                marginBottom: 20,
                                borderRadius: 16,
                                overflow: 'hidden'
                            }}
                            onPress={() => setShowJoinModal(true)}
                            activeOpacity={0.8}
                        >
                            <LinearGradient
                                colors={['rgba(16, 185, 129, 0.15)', 'rgba(16, 185, 129, 0.05)']}
                                style={{
                                    paddingVertical: 12,
                                    paddingHorizontal: 15,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    borderWidth: 1,
                                    borderColor: 'rgba(16, 185, 129, 0.3)',
                                    borderRadius: 16,
                                }}
                            >
                                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(16, 185, 129, 0.2)', justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                                    <Ionicons name="key" size={20} color="#10B981" />
                                </View>
                                <View>
                                    <Text style={{ color: '#10B981', fontSize: 14, fontWeight: '900', letterSpacing: 0.5, marginBottom: 2 }}>KODLA KATIL</Text>
                                    <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: '600' }}>Paylaşılan kodla hemen bir lige katıl.</Text>
                                </View>
                            </LinearGradient>
                        </TouchableOpacity>

                        <View style={[styles.sectionHeader, { justifyContent: 'center' }]}>
                            <View style={[styles.sectionIndicator, { backgroundColor: '#00F2FF' }]} />
                            <Text style={[styles.sectionTitle, { color: '#FFF' }]}>
                                LİGLERİM
                            </Text>
                            <View style={[styles.sectionIndicator, { backgroundColor: '#00F2FF' }]} />
                        </View>

                        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
                            {fetchingLeagues ? (
                                <ActivityIndicator size="large" color="#00F2FF" style={{ marginTop: 40 }} />
                            ) : myLeagues.length === 0 ? (
                                <View style={styles.emptyState}>
                                    <Ionicons name="cube-outline" size={60} color="#334155" />
                                    <Text style={styles.emptyTitle}>Henüz Organizasyon Yok</Text>
                                    <Text style={styles.emptyDesc}>
                                        Yukarıdaki butonları kullanarak hemen ilk organizasyonunu başlat!
                                    </Text>
                                </View>
                            ) : (
                                <View style={styles.premiumGridContainer}>
                                    {myLeagues.map((league, index) => (
                                        <View key={league.id} style={styles.premiumGridItem}>
                                            {renderLeagueCard({ item: league, index, total: myLeagues.length })}
                                        </View>
                                    ))}
                                </View>
                            )}
                        </ScrollView>
                    </>
                )}

                {viewMode === 'create' && (
                    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
                        <View style={{ marginBottom: 25, alignItems: 'center' }}>
                            {activeTab === 'champions' ? (
                                <>
                                    <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(191,119,255,0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: 'rgba(191,119,255,0.3)' }}>
                                        <Ionicons name="star" size={32} color="#BF77FF" />
                                    </View>
                                    <Text style={[styles.sectionTitle, { color: '#BF77FF', marginBottom: 5 }]}>FEDERATION CHAMPIONS CUP</Text>
                                    <Text style={{ color: '#94A3B8', fontSize: 12, fontWeight: 'bold' }}>32 TAKIMLI DEV ORGANİZASYON</Text>
                                </>
                            ) : activeTab === 'mastercup' ? (
                                <>
                                    <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(255,51,102,0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: 'rgba(255,51,102,0.3)' }}>
                                        <Ionicons name="planet" size={32} color="#FF3366" />
                                    </View>
                                    <Text style={[styles.sectionTitle, { color: '#FF3366', marginBottom: 5 }]}>MASTER CUP</Text>
                                    <Text style={{ color: '#94A3B8', fontSize: 12, fontWeight: 'bold' }}>36 TAKIMLI YENİ LİG SİSTEMİ</Text>
                                </>
                            ) : activeTab === 'cup' ? (
                                <>
                                    <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(245,158,11,0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: 'rgba(245,158,11,0.3)' }}>
                                        <Ionicons name="trophy" size={32} color="#F59E0B" />
                                    </View>
                                    <Text style={[styles.sectionTitle, { color: '#F59E0B', marginBottom: 5 }]}>KUPA TURNUVASI</Text>
                                    <Text style={{ color: '#94A3B8', fontSize: 12, fontWeight: 'bold' }}>ELEME USULÜ (KNOCKOUT) SİSTEMİ</Text>
                                </>
                            ) : (
                                <Text style={[styles.sectionTitle, { marginBottom: 20 }]}>YENİ LİG OLUŞTUR</Text>
                            )}
                        </View>
                        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>

                            {/* Image Picker for ALL tournament types */}
                            <TouchableOpacity style={styles.uploadBox} onPress={pickImage}>
                                {image ? (
                                    <Image source={{ uri: image }} style={styles.uploadedImage} />
                                ) : (activeTab === 'champions' || activeTab === 'mastercup') ? (
                                    <LinearGradient
                                        colors={activeTab === 'mastercup' ? ['#FF3366', '#020617'] : ['#BF77FF', '#020617']}
                                        style={[styles.uploadPlaceholder, { borderStyle: 'solid', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }]}
                                    >
                                        <Ionicons name="camera" size={40} color="#FFF" />
                                        <Text style={[styles.uploadText, { color: '#FFF' }]}>FOTOĞRAF SEÇ</Text>
                                        <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10, marginTop: 5 }}>Turnuva için özel bir görsel yükleyin</Text>
                                    </LinearGradient>
                                ) : (
                                    <LinearGradient
                                        colors={['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.01)']}
                                        style={styles.uploadPlaceholder}
                                    >
                                        <Ionicons name="camera" size={40} color="#64748B" />
                                        <Text style={styles.uploadText}>LİG LOGOSU SEÇ</Text>
                                    </LinearGradient>
                                )}
                            </TouchableOpacity>

                            {/* Name Input */}
                            {(activeTab !== 'champions' && activeTab !== 'mastercup') && (
                                <View style={styles.inputContainer}>
                                    <Text style={styles.inputLabel}>LİG İSMİ</Text>
                                    <TextInput
                                        style={styles.input}
                                        placeholder="Örn: Efsaneler Ligi 2024"
                                        placeholderTextColor="#475569"
                                        value={name}
                                        onChangeText={setName}
                                    />
                                </View>
                            )}

                            {(activeTab === 'league' || activeTab === 'mastercup' || activeTab === 'champions' || activeTab === 'cup') && (
                            <View style={styles.inputContainer}>
                                <Text style={styles.inputLabel}>KATILIMCI SAYISI</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 20 }}>
                                    {(activeTab === 'champions' ? [32] : activeTab === 'mastercup' ? [36] : activeTab === 'cup' ? [8, 16, 32, 64, 128] : [8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36]).map((num) => (
                                        <TouchableOpacity
                                            key={num}
                                            style={[styles.choiceChip, (activeTab === 'champions' ? (num === 32) : (participantLimit === num)) && styles.choiceChipSelected]}
                                            onPress={() => setParticipantLimit(num)}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[styles.choiceChipText, (activeTab === 'champions' ? (num === 32) : (participantLimit === num)) && { color: '#000' }]}>
                                                {num} KİŞİ
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                            )}
                            {/* Player Selection REMOVED per user request */}

                            <View style={{ height: 100 }} />
                        </ScrollView>

                        <View style={styles.footer}>
                            {activeTab === 'champions' ? (
                                <TouchableOpacity
                                    style={[styles.createButton, creating && { opacity: 0.7 }]}
                                    onPress={handleCreateLeague}
                                    disabled={creating}
                                >
                                    <LinearGradient colors={['#BF77FF', '#7928CA']} style={styles.createButtonGradient}>
                                        <Text style={styles.createButtonText}>
                                            CHAMPIONS CUP'I BAŞLAT (POTA)
                                        </Text>
                                    </LinearGradient>
                                </TouchableOpacity>
                            ) : activeTab === 'mastercup' ? (
                                <TouchableOpacity
                                    style={[styles.createButton, creating && { opacity: 0.7 }]}
                                    onPress={handleCreateLeague}
                                    disabled={creating}
                                >
                                    <LinearGradient colors={['#FF3366', '#D91C4A']} style={styles.createButtonGradient}>
                                        <Text style={styles.createButtonText}>
                                            MASTER CUP'I BAŞLAT (POTA)
                                        </Text>
                                    </LinearGradient>
                                </TouchableOpacity>
                            ) : (
                                <TouchableOpacity
                                    style={[styles.createButton, creating && { opacity: 0.7 }]}
                                    onPress={handleCreateLeague}
                                    disabled={creating}
                                >
                                    <LinearGradient
                                        colors={['#00F2FF', '#00457C']}
                                        style={styles.createButtonGradient}
                                    >
                                        {creating ? (
                                            <ActivityIndicator color="#000" />
                                        ) : (
                                            <Text style={styles.createButtonText}>ORGANİZASYONU BAŞLAT</Text>
                                        )}
                                    </LinearGradient>
                                </TouchableOpacity>
                            )}
                        </View>
                    </KeyboardAvoidingView>
                )}


            </View>
            {/* JOIN MODAL */}
            <Modal
                visible={showJoinModal}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setShowJoinModal(false)}
            >
                <BlurView intensity={20} style={StyleSheet.absoluteFill}>
                    <TouchableOpacity
                        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 20 }}
                        activeOpacity={1}
                        onPress={() => setShowJoinModal(false)}
                    >
                        <TouchableOpacity
                            activeOpacity={1}
                            style={{
                                width: '100%',
                                backgroundColor: '#161B22',
                                borderRadius: 24,
                                padding: 25,
                                borderWidth: 1,
                                borderColor: 'rgba(16, 185, 129, 0.3)'
                            }}
                        >
                            <View style={{ alignItems: 'center', marginBottom: 20 }}>
                                <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(16, 185, 129, 0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 15 }}>
                                    <Ionicons name="key-outline" size={30} color="#10B981" />
                                </View>
                                <Text style={{ color: '#FFF', fontSize: 20, fontWeight: '900' }}>KOD İLE KATIL</Text>
                                <Text style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center', marginTop: 8 }}>Paylaşılan organizasyon kodunu buraya yapıştırın.</Text>
                            </View>

                            <TextInput
                                style={{
                                    backgroundColor: '#0A0E14',
                                    borderRadius: 12,
                                    padding: 15,
                                    color: '#FFF',
                                    fontSize: 16,
                                    borderWidth: 1,
                                    borderColor: 'rgba(255,255,255,0.1)',
                                    marginBottom: 20,
                                    textAlign: 'center'
                                }}
                                placeholder="4 HANELİ KOD YAZ"
                                placeholderTextColor="#475569"
                                value={joinCode}
                                onChangeText={setJoinCode}
                                autoCapitalize="none"
                                autoCorrect={false}
                                maxLength={4}
                            />

                            <View style={{ flexDirection: 'row', gap: 12 }}>
                                <TouchableOpacity
                                    onPress={() => setShowJoinModal(false)}
                                    style={{ flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center' }}
                                >
                                    <Text style={{ color: '#94A3B8', fontWeight: 'bold' }}>VAZGEÇ</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    onPress={handleJoinByCode}
                                    disabled={joiningByCode}
                                    style={{ flex: 2, paddingVertical: 14, borderRadius: 12, backgroundColor: '#10B981', alignItems: 'center' }}
                                >
                                    {joiningByCode ? (
                                        <ActivityIndicator color="#FFF" size="small" />
                                    ) : (
                                        <Text style={{ color: '#FFF', fontWeight: 'bold' }}>KATIL</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </TouchableOpacity>
                    </TouchableOpacity>
                </BlurView>
            </Modal>
        </SafeAreaView >
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#020617',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 50,
        paddingBottom: 15,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        color: '#FFF',
        fontSize: 22,
        fontWeight: '900',
        letterSpacing: 2,
    },
    headerSubtitle: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: 'bold',
        letterSpacing: 4,
        marginTop: -2,
    },
    premiumUnderline: {
        width: 40,
        height: 3,
        borderRadius: 1.5,
        marginTop: 6,
    },
    actionGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        paddingHorizontal: 15,
        paddingTop: 10,
        paddingBottom: 5,
        gap: 10,
        justifyContent: 'center',
    },
    actionCard: {
        width: '48%',
        height: 90,
        borderRadius: 18,
        overflow: 'hidden',
    },
    actionCardGradient: {
        flex: 1,
        padding: 10,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.05)',
    },
    actionIcon: {
        width: 35,
        height: 35,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 6,
    },
    actionTitle: {
        fontSize: 11,
        fontWeight: '900',
        letterSpacing: 0.8,
        marginBottom: 3,
        textAlign: 'center',
    },
    actionDesc: {
        color: '#64748B',
        fontSize: 8.5,
        fontWeight: '600',
        textAlign: 'center',
        lineHeight: 11,
    },
    contentArea: {
        flex: 1,
        marginTop: 5,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        marginBottom: 15,
        marginTop: 0,
    },
    sectionIndicator: {
        width: 15,
        height: 2,
        borderRadius: 1,
        opacity: 0.5,
    },
    sectionTitle: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: '900',
        letterSpacing: 1.5,
        marginHorizontal: 12,
    },
    premiumGridContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        paddingHorizontal: 15,
        justifyContent: 'space-between',
    },
    marginTop: {
        marginTop: 10,
    },
    premiumGridItem: {
        width: '48%',
        marginBottom: 15,
    },
    premiumCardContainer: {
        width: '100%',
        height: 140,
        borderRadius: 24,
        position: 'relative',
    },
    premiumCardGradient: {
        flex: 1,
        borderRadius: 24,
        padding: 12,
        borderWidth: 1.5,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'space-between',
        overflow: 'hidden',
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
    },
    cardShine: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '50%',
        opacity: 0.5,
    },
    premiumCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    premiumIconContainer: {
        width: 95,
        height: 95,
        borderRadius: 8,
        backgroundColor: '#1E293B',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        overflow: 'hidden',
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    premiumCardIcon: {
        width: '100%',
        height: '100%',
        resizeMode: 'contain',
    },
    premiumBadge: {
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)',
    },
    premiumBadgeText: {
        color: Colors.primary,
        fontSize: 8,
        fontWeight: '900',
        letterSpacing: 0.5,
    },
    premiumCardInfo: {
        marginTop: 15,
    },
    premiumCardTitle: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 0.5,
        marginBottom: 4,
    },
    premiumTagContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    premiumTagDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    premiumTagText: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: 'bold',
    },
    cardArrow: {
        position: 'absolute',
        bottom: 20,
        right: 20,
    },
    premiumCardGlow: {
        position: 'absolute',
        bottom: -10,
        left: '10%',
        right: '10%',
        height: 20,
        backgroundColor: 'rgba(0, 242, 255, 0.15)',
        borderRadius: 20,
        zIndex: -1,
        shadowColor: Colors.primary,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.5,
        shadowRadius: 15,
    },
    cardIconContainer: {
        width: 35,
        height: 35,
        borderRadius: 17.5,
        backgroundColor: 'rgba(0,0,0,0.3)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(245, 158, 11, 0.5)',
    },
    cardIcon: {
        width: '100%',
        height: '100%',
        borderRadius: 25,
    },
    cardBadge: {
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)',
    },
    cardBadgeText: {
        color: '#00F2FF',
        fontSize: 10,
        fontWeight: 'bold',
    },
    cardContent: {
        marginLeft: 4,
    },
    cardTitle: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 2,
    },
    cardSubtitle: {
        color: '#94A3B8',
        fontSize: 10,
        fontWeight: '600',
    },
    cardFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.05)',
        paddingTop: 6,
    },
    cardFooterText: {
        color: '#4ADE80',
        fontSize: 10,
        fontWeight: 'bold',
        letterSpacing: 1,
    },
    // Empty State
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 50,
        opacity: 0.7,
    },
    emptyTitle: {
        color: '#FFF',
        fontSize: 20,
        fontWeight: 'bold',
        marginTop: 20,
        marginBottom: 10,
    },
    emptyDesc: {
        color: '#94A3B8',
        textAlign: 'center',
        maxWidth: 250,
        lineHeight: 20,
    },
    // Create Form
    uploadBox: {
        height: 180,
        borderRadius: 24,
        overflow: 'hidden',
        marginBottom: 30,
    },
    uploadPlaceholder: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.1)',
        borderStyle: 'dashed',
        borderRadius: 24,
    },
    uploadedImage: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    choiceChip: {
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        paddingHorizontal: 15,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    choiceChipSelected: {
        backgroundColor: '#00F2FF',
        borderColor: '#00F2FF',
    },
    choiceChipText: {
        color: '#94A3B8',
        fontSize: 12,
        fontWeight: 'bold',
    },
    uploadText: {
        color: '#64748B',
        marginTop: 15,
        fontWeight: 'bold',
        letterSpacing: 1,
    },
    inputContainer: {
        marginBottom: 25,
    },
    inputLabel: {
        color: '#94A3B8',
        fontSize: 11,
        fontWeight: 'bold',
        marginBottom: 10,
        letterSpacing: 1,
    },
    input: {
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        borderRadius: 16,
        padding: 18,
        color: '#FFF',
        fontSize: 16,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    searchInput: {
        backgroundColor: 'rgba(30, 41, 59, 1)',
        borderRadius: 12,
        padding: 14,
        color: '#FFF',
        fontSize: 14,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    playerList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    playerItem: {
        width: '48%',
        backgroundColor: 'rgba(30, 41, 59, 0.5)',
        padding: 10,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    playerItemSelected: {
        backgroundColor: '#00F2FF',
        borderColor: '#00F2FF',
    },
    playerAvatar: {
        width: 28,
        height: 28,
        borderRadius: 14,
        marginRight: 8,
        backgroundColor: '#1E293B',
    },
    playerName: {
        color: '#FFF',
        fontSize: 12,
        fontWeight: 'bold',
        flex: 1,
    },
    footer: {
        paddingVertical: 20,
    },
    createButton: {
        borderRadius: 16,
        overflow: 'hidden',
        height: 60,
        shadowColor: "#00F2FF",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 15,
        elevation: 10,
    },
    createButtonGradient: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    createButtonText: {
        color: '#000',
        fontSize: 16,
        fontWeight: '900',
        letterSpacing: 1,
    },
    // Champions League Preview Styles
    previewTitle: {
        color: '#BF77FF',
        fontSize: 14,
        fontWeight: '900',
        letterSpacing: 2,
        marginBottom: 15,
        textAlign: 'center',
    },
    previewGroupCard: {
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(191, 119, 255, 0.3)',
    },
    previewGroupGradient: {
        padding: 12,
    },
    previewGroupName: {
        color: '#FFF',
        fontSize: 14,
        fontWeight: 'bold',
        marginBottom: 8,
        paddingBottom: 4,
    },
    previewPlayerName: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 11,
        marginBottom: 4,
    },
    infoBox: {
        flexDirection: 'row',
        backgroundColor: 'rgba(191, 119, 255, 0.1)',
        padding: 15,
        borderRadius: 12,
        alignItems: 'center',
        gap: 10,
    },
    infoText: {
        color: '#BF77FF',
        fontSize: 12,
        flex: 1,
        lineHeight: 18,
    },
    smallActionBtn: {
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    smallActionBtnText: {
        fontSize: 12,
        fontWeight: 'bold',
        letterSpacing: 0.5,
    },
    cardShareBtn: {
        position: 'absolute',
        bottom: 12,
        right: 12,
        backgroundColor: 'rgba(0, 242, 255, 0.1)',
        padding: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(0, 242, 255, 0.2)',
    }
});
