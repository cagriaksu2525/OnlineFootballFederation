import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Colors } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
const DEFAULT_AVATAR = 'https://cdn-icons-png.flaticon.com/512/847/847969.png';
const FEDERATION_BANNER = require('../../assets/images/federation_banner.png');
import { handleOpenWhatsApp } from '../../utils/whatsapp';


const TableHeader = () => (
  <View style={styles.tableHeader}>
    <Text style={[styles.headerLabel, { width: 18, textAlign: 'center' }]}>#</Text>
    <Text style={[styles.headerLabel, { flex: 1, textAlign: 'left', marginLeft: 2 }]}>TAKIM</Text>
    <View style={styles.headerStatsGroup}>
      <Text style={styles.headerStatLabel}>O</Text>
      <Text style={styles.headerStatLabel}>G</Text>
      <Text style={styles.headerStatLabel}>B</Text>
      <Text style={styles.headerStatLabel}>M</Text>
      <Text style={styles.headerStatLabel}>A</Text>
      <Text style={styles.headerStatLabel}>Y</Text>
      <Text style={styles.headerStatLabel}>AV</Text>
      <Text style={[styles.headerStatLabel, { width: 20, color: Colors.primary, textAlign: 'center' }]}>P</Text>
    </View>
  </View>
);

const TableRow = ({ item, index, settings, isUserTeam }: any) => {
  const displayName = item.profiles?.team_name || item.profiles?.full_name || item.name || 'İSİMSİZ TAKIM';

  const pCount = settings?.promotion_count || 0;
  const isPromotion = pCount > 0 && index < pCount;
  const totalTeams = 16;
  const isRelegation = settings?.relegation_count > 0 && index >= (totalTeams - (settings?.relegation_count || 0));

  const rowColors: readonly [string, string] = isPromotion
    ? ['rgba(34, 197, 94, 0.15)', '#0F172A']
    : isRelegation
      ? ['rgba(239, 68, 68, 0.15)', '#0F172A']
      : ['#1E1B4B', '#0F172A'];

  const penalty = item.penalty_points || 0;
  const effectivePoints = (item.points || 0) - penalty;

  return (
    <LinearGradient
      colors={rowColors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={[
        styles.tableRow
      ]}
    >

      <View style={styles.rankIndicatorContainer}>
        <Text style={styles.rankText}>{index + 1}</Text>
      </View>

      {/* Team Info */}
      <View style={styles.teamContent}>
        <View style={styles.teamIdentity}>
          <View style={styles.avatarContainer}>
            {item.profiles?.avatar_url ? (
              <Image source={{ uri: item.profiles.avatar_url }} style={styles.avatarImage} />
            ) : (
              <Ionicons name="person-circle-outline" size={20} color="rgba(255,255,255,0.2)" />
            )}
          </View>
          <Text style={styles.teamNameMain} numberOfLines={1}>
            {displayName.toUpperCase()}
          </Text>
        </View>
      </View>

      {/* Stats Group */}
      <View style={styles.statsGroupRight}>
        <Text style={styles.subStatText}>{item.played || 0}</Text>
        <Text style={styles.subStatText}>{item.won || 0}</Text>
        <Text style={styles.subStatText}>{item.drawn || 0}</Text>
        <Text style={styles.subStatText}>{item.lost || 0}</Text>
        <Text style={styles.subStatText}>{item.goals_for || 0}</Text>
        <Text style={styles.subStatText}>{item.goals_against || 0}</Text>
        <Text style={[styles.subStatText, { color: isRelegation ? '#EF4444' : '#94A3B8' }]}>
          {(item.goals_for || 0) - (item.goals_against || 0)}
        </Text>
        <Text style={styles.mainPointsText}>{effectivePoints}</Text>
      </View>
    </LinearGradient>
  );
};

export default function LeagueScreen() {
  const router = useRouter();
  const [standings, setStandings] = useState<any[]>([]);
  const [fixtures, setFixtures] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'standings' | 'fixtures' | 'management'>('standings');
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedWeek, setSelectedWeek] = useState<number>(1);
  const [uploading, setUploading] = useState(false);
  const [currentUserTeamId, setCurrentUserTeamId] = useState<string | null>(null);
  const [leagueSettings, setLeagueSettings] = useState<any>({ promotion_count: 0, relegation_count: 0 });

  // Score Entry State
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<any>(null);
  const [homeScoreInput, setHomeScoreInput] = useState('');
  const [awayScoreInput, setAwayScoreInput] = useState('');
  const [proofImage, setProofImage] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [proofViewVisible, setProofViewVisible] = useState(false);
  const [selectedProofUrl, setSelectedProofUrl] = useState<string | null>(null);
  const [rulesModalVisible, setRulesModalVisible] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Global Announcement Popup State
  const [showAnnouncementPopup, setShowAnnouncementPopup] = useState(false);
  const [activeAnnouncement, setActiveAnnouncement] = useState<any>(null);

  useEffect(() => {
    fetchAllData();
    checkUserTeam();
    checkSystemAnnouncement();
    
    // Real-time listener for new announcements
    const channel = supabase
      .channel('public:system_announcements')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'system_announcements',
          filter: 'active=eq.true'
        },
        (payload) => {
          console.log('[Announcement] New real-time announcement received!', payload.new.id);
          checkSystemAnnouncement(); // Re-run check to handle pop-up and SecureStore logic
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const checkSystemAnnouncement = async () => {
    try {
      console.log('[Announcement] Checking for active global announcement...');
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // 1. Check for the LATEST GLOBAL ANNOUNCEMENT first
      const { data: globalAnnos, error: globalErr } = await supabase
        .from('system_announcements')
        .select('*')
        .eq('active', true)
        .order('created_at', { ascending: false })
        .limit(1);

      if (globalErr) {
        console.error('[Announcement] Global fetch error:', globalErr);
      }

      if (globalAnnos && globalAnnos.length > 0) {
        const announcement = globalAnnos[0];
        console.log('[Announcement] Found active announcement:', announcement.id);
        
        console.log('[Duyuru] Global duyuru gosteriliyor:', announcement.id);
        setActiveAnnouncement({
          id: announcement.id,
          title: announcement.title,
          message: announcement.message,
          image_url: announcement.image_url,
          is_global: true
        });
        setShowAnnouncementPopup(true);
        return; // Global duyuru önceliklidir
      }

      // 2. Fallback to individual notifications if no global one or already seen
      const { data: notifs, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .eq('type', 'system_announcement')
        .order('created_at', { ascending: false })
        .limit(1);

      if (!error && notifs && notifs.length > 0) {
        const latestNotif = notifs[0];
        const seenId = await SecureStore.getItemAsync(`seen_announcement_${latestNotif.id}`);
        
        if (!seenId) {
          setActiveAnnouncement({
            id: latestNotif.id,
            title: latestNotif.title,
            message: latestNotif.message,
            image_url: latestNotif.data?.image_url,
            is_global: false
          });
          setTimeout(() => setShowAnnouncementPopup(true), 1000);
        }
      }
    } catch (error) {
      console.warn('Error checking system announcement:', error);
    }
  };

  const handleDismissAnnouncement = async () => {
    if (activeAnnouncement) {
      if (!activeAnnouncement.is_global) {
        // Kişisel bildirimlerin tekrar çıkmaması için okundu işaretliyoruz ve kaydediyoruz
        await SecureStore.setItemAsync(`seen_announcement_${activeAnnouncement.id}`, 'true');
        await supabase.from('notifications').update({ is_read: true }).eq('id', activeAnnouncement.id);
      }
      
      setShowAnnouncementPopup(false);
    }
  };

  const checkUserTeam = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
      if (profile && (profile.role === 'admin' || profile.role === 'assistant')) {
        setIsAdmin(true);
      }

      const { data } = await supabase.from('federation_teams').select('id').eq('profile_id', user.id).maybeSingle();
      if (data) setCurrentUserTeamId(data.id);
    }
  };

  const fetchAllData = async () => {
    setLoading(true);
    await Promise.all([fetchStandings(), fetchFixtures()]);
    setLoading(false);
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

  const handleManagementAction = async (fixture: any, action: 'approve' | 'reject') => {
    const title = action === 'approve' ? "Onayla" : "Reddet";
    const message = action === 'approve'
      ? "Bu skoru onaylıyor musunuz? Puan durumu güncellenecektir."
      : "Bu skoru reddetmek üzeresiniz. Maç silinecek ve tekrar oynanabilir hale gelecektir.";

    Alert.alert(title, message, [
      { text: "Vazgeç" },
      {
        text: "Evet",
        style: action === 'reject' ? 'destructive' : 'default',
        onPress: async () => {
          setLoading(true);
          try {
            if (action === 'approve') {
              // Mark as finished (scores are already saved from user proof)
              const { error: fErr } = await supabase
                .from('fixtures')
                .update({ status: 'finished' })
                .eq('id', fixture.id);
              
              if (fErr) throw fErr;

              // Recalculate standings for both teams
              await recalculateTeamStats(fixture.home_team_id);
              await recalculateTeamStats(fixture.away_team_id);
              
            } else {
              const { error } = await supabase
                .from('fixtures')
                .update({
                  status: 'scheduled',
                  home_score: null,
                  away_score: null,
                  proof_url: null
                })
                .eq('id', fixture.id);
              if (error) throw error;
            }

            Alert.alert("Başarılı", `İşlem tamamlandı! (${title})`);
            fetchAllData();
          } catch (error: any) {
            Alert.alert("Hata", error.message);
          } finally {
            setLoading(false);
          }
        }
      }
    ]);
  };

  const openMatchModal = (match: any) => {
    setSelectedMatch(match);
    setHomeScoreInput(match.home_score?.toString() || '');
    setAwayScoreInput(match.away_score?.toString() || '');
    setProofImage(null);
    setModalVisible(true);
  };

  const pickProof = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled) {
      setProofImage(result.assets[0]);
    }
  };

  const submitResult = async () => {
    if (!selectedMatch) return;
    setSubmitting(true);

    try {
      const hScore = parseInt(homeScoreInput);
      const aScore = parseInt(awayScoreInput);

      if (isNaN(hScore) || isNaN(aScore)) {
        Alert.alert("Hata", "Lütfen geçerli bir skor girin.");
        setSubmitting(false);
        return;
      }

      if (!proofImage && !selectedMatch.proof_url) {
        Alert.alert("Hata", "Lütfen maç sonucu kanıtını (ekran görüntüsü) yükleyin.");
        setSubmitting(false);
        return;
      }

      let proofUrl = selectedMatch.proof_url;

      // Upload new proof if selected
      if (proofImage) {
        const fileName = `proof_sl_${selectedMatch.id}_${Date.now()}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from('proofs')
          .upload(fileName, decode(proofImage.base64!), {
            contentType: 'image/jpeg',
          });

        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from('proofs').getPublicUrl(fileName);
        proofUrl = data.publicUrl;
      }

      // Call the RPC function
      const { error: rpcError } = await supabase.rpc('submit_fixture_result', {
        p_fixture_id: selectedMatch.id,
        p_home_score: hScore,
        p_away_score: aScore,
        p_proof_url: proofUrl
      });

      if (rpcError) throw rpcError;

      Alert.alert("Başarılı", "Maç sonucu gönderildi! Onaylandıktan sonra puan tablosuna yansıyacaktır. ⏳");
      setModalVisible(false);
      fetchFixtures(); // Refresh list

    } catch (error: any) {
      console.error("Submit error:", error);
      Alert.alert("Hata", "İşlem başarısız: " + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePenalty = (teamId: string, val: string) => {
    setStandings(prev => prev.map(t => t.id === teamId ? { ...t, penalty_points: val } : t));
  };

  const handleSaveLeagueSettings = async () => {
    setSavingSettings(true);
    try {
      // 1. Update Federation Settings
      const { error: settingsError } = await supabase
        .from('federation_settings')
        .upsert({
          id: leagueSettings.id || 1,
          promotion_count: parseInt(leagueSettings.promotion_count) || 0,
          relegation_count: parseInt(leagueSettings.relegation_count) || 0
        });

      if (settingsError) throw settingsError;

      // 2. Update Penalties for all teams in the list
      for (const team of standings) {
        const { error: teamError } = await supabase
          .from('federation_teams')
          .update({ penalty_points: parseInt(team.penalty_points) || 0 })
          .eq('id', team.id);

        if (teamError) throw teamError;
      }

      Alert.alert("Başarılı", "Lig ayarları ve puan cezaları başarıyla kaydedildi! ✅");
      fetchAllData(); // Refresh everything
    } catch (error: any) {
      console.error("Save settings error:", error);
      Alert.alert("Hata", "Ayarlar kaydedilirken bir hata oluştu: " + error.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const fetchStandings = async () => {
    try {
      setErrorMsg(null);
      // Try with join first
      const { data, error } = await supabase
        .from('federation_teams')
        .select('*, profiles(team_name, full_name, avatar_url)')
        //.order('points', { ascending: false }) // Sort manually to account for penalties
        .order('goals_for', { ascending: false });

      // Fetch Settings
      const { data: settingsData } = await supabase.from('federation_settings').select('*').single();
      if (settingsData) setLeagueSettings(settingsData);

      const processData = (rawData: any[]) => {
        return rawData.map(team => ({
          ...team,
          effective_points: (team.points || 0) - (team.penalty_points || 0)
        })).sort((a, b) => {
          if (b.effective_points !== a.effective_points) return b.effective_points - a.effective_points;
          const avA = (a.goals_for || 0) - (a.goals_against || 0);
          const avB = (b.goals_for || 0) - (b.goals_against || 0);
          return avB - avA;
        });
      };

      if (error) {
        console.warn('Standings join failed, fallback to basic:', error.message);
        const { data: fbData, error: fbError } = await supabase
          .from('federation_teams')
          .select('*')
          .order('goals_for', { ascending: false });
        if (fbError) throw fbError;
        setStandings(processData(fbData || []));
      } else {
        setStandings(processData(data || []));
      }
    } catch (err: any) {
      console.error('Fetch standings error:', err);
      setErrorMsg(`HATA: ${err.message}`);
    }
  };

  const fetchFixtures = async () => {
    try {
      // Try with join first
      const { data, error } = await supabase
        .from('fixtures')
        .select(`
          *,
          home_team:federation_teams!home_team_id(id, name, profiles(team_name, full_name, avatar_url, phone_number)),
          away_team:federation_teams!away_team_id(id, name, profiles(team_name, full_name, avatar_url, phone_number))
        `)
        .order('week', { ascending: true });

      if (error) {
        console.warn('Fixtures join failed, fallback to basic:', error.message);
        const { data: fbData, error: fbError } = await supabase
          .from('fixtures')
          .select(`
            *,
            home_team:federation_teams!home_team_id(id, name),
            away_team:federation_teams!away_team_id(id, name)
          `)
          .order('week', { ascending: true });
        if (fbError) throw fbError;
        setFixtures(fbData || []);
      } else {
        setFixtures(data || []);
      }
    } catch (err: any) {
      console.error('Fetch fixtures error:', err);
    }
  };

  const groupedFixtures = fixtures.reduce((acc: any, curr: any) => {
    if (!acc[curr.week]) acc[curr.week] = [];
    acc[curr.week].push(curr);
    return acc;
  }, {});

  return (
    <View style={styles.container}>
      <ImageBackground
        source={FEDERATION_BANNER}
        style={styles.hero}
        imageStyle={{ opacity: 0.9 }}
        resizeMode="cover"
      >
        <SafeAreaView style={styles.heroOverlay}>
          <View style={styles.heroTop}>
            {/* Titles removed per previous request */}
          </View>
        </SafeAreaView>
      </ImageBackground>

      <View style={styles.content}>
        <View style={[styles.badgeRow, { marginBottom: 10, justifyContent: 'flex-end', marginTop: -10, paddingRight: 5 }]}>
          <TouchableOpacity
            style={[styles.badgeWrapper, { backgroundColor: 'rgba(234, 179, 8, 0.12)', borderColor: 'rgba(234, 179, 8, 0.4)', paddingHorizontal: 22 }]}
            onPress={() => setRulesModalVisible(true)}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="shield-checkmark" size={18} color="#EAB308" />
              <Text style={[styles.badgeText, { color: '#EAB308', fontSize: 11, fontWeight: '900', letterSpacing: 1 }]}>GENEL KURALLAR</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'standings' && styles.activeTabItem]}
            onPress={() => setActiveTab('standings')}
          >
            <Text style={[styles.tabText, activeTab === 'standings' && styles.activeTabText]}>PUAN DURUMU</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'fixtures' && styles.activeTabItem]}
            onPress={() => setActiveTab('fixtures')}
          >
            <Text style={[styles.tabText, activeTab === 'fixtures' && styles.activeTabText]}>FİKSTÜR</Text>
          </TouchableOpacity>
          {isAdmin && (
            <TouchableOpacity
              style={[styles.tabItem, activeTab === 'management' && styles.activeTabItem]}
              onPress={() => setActiveTab('management')}
            >
              <Text style={[styles.tabText, activeTab === 'management' && styles.activeTabText]}>YÖNETİM</Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchAllData} tintColor={Colors.primary} />}
        >
          {activeTab === 'standings' ? (
            <View>

              <TableHeader />
              {loading && standings.length === 0 ? (
                <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 20 }} />
              ) : standings.length === 0 ? (
                <View style={{ padding: 40, alignItems: 'center' }}>
                  <Text style={{ color: '#4B5563', textAlign: 'center' }}>Henüz kayıt bulunamadı.</Text>
                </View>
              ) : (
                standings.map((item, index) => (
                  <TableRow
                    key={item.id}
                    item={item}
                    index={index}
                    settings={leagueSettings}
                    isUserTeam={currentUserTeamId === item.id}
                  />
                ))
              )}
            </View>
          ) : activeTab === 'fixtures' ? (
            <View>
              <Text style={styles.sectionTitle}>HAFTALIK FİKSTÜR</Text>

              {Object.keys(groupedFixtures).length === 0 ? (
                <View style={{ padding: 40, alignItems: 'center' }}>
                  <Text style={{ color: '#4B5563', textAlign: 'center' }}>Henüz fikstür oluşturulmamış.</Text>
                </View>
              ) : (
                <>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.weekTabsContainer}>
                    {Object.keys(groupedFixtures).sort((a, b) => parseInt(a) - parseInt(b)).map((week) => (
                      <TouchableOpacity
                        key={week}
                        onPress={() => setSelectedWeek(parseInt(week))}
                        style={[
                          styles.weekTab,
                          selectedWeek === parseInt(week) && styles.activeWeekTab
                        ]}
                      >
                        <Text style={[
                          styles.weekTabText,
                          selectedWeek === parseInt(week) && styles.activeWeekTabText
                        ]}>
                          {week}. HAFTA
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  {groupedFixtures[selectedWeek] && (
                    <View style={styles.weekSectionMain}>
                      {groupedFixtures[selectedWeek].map((match: any) => {
                        const getTeamDisplayName = (team: any) => {
                          if (!team) return '???';
                          // profiles can sometimes be returned as an array or object depending on PostgREST version/config
                          const p = Array.isArray(team.profiles) ? team.profiles[0] : team.profiles;
                          return p?.team_name || p?.full_name || team.name || '???';
                        };

                        const homeDisp = getTeamDisplayName(match.home_team);
                        const awayDisp = getTeamDisplayName(match.away_team);

                        const isMyMatch = currentUserTeamId && (match.home_team_id === currentUserTeamId || match.away_team_id === currentUserTeamId);
                        const isPlayed = match.status === 'finished';
                        const isPending = match.status === 'pending';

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
                            style={[styles.matchCard, isMyMatch && styles.userMatchHighlight]}
                          >
                            <View style={styles.matchTeamSide}>
                              <Text style={styles.matchTeamName} numberOfLines={1}>{homeDisp.toUpperCase()}</Text>
                            </View>

                            <View style={styles.matchStatusCenter}>
                              <View style={[
                                styles.matchScoreBadge,
                                (isPlayed || isPending) && { borderColor: statusColor, backgroundColor: statusColor + '15' }
                              ]}>
                                <Text style={[styles.matchScoreText, (isPlayed || isPending) && { color: statusColor }]}>
                                  {statusText}
                                </Text>
                              </View>

                              {isPending && (
                                <Text style={styles.pendingStatusTag}>ONAY BEK.</Text>
                              )}

                              {isMyMatch && !isPlayed && !isPending && (() => {
                                const opponent = match.home_team_id === currentUserTeamId ? match.away_team : match.home_team;
                                const oppP = Array.isArray(opponent?.profiles) ? opponent.profiles[0] : opponent?.profiles;
                                const opponentPhone = oppP?.phone_number;
                                const opponentName = oppP?.team_name || oppP?.full_name || 'Rakip';

                                return (
                                  <View style={styles.matchActionsContainer}>
                                    <TouchableOpacity
                                      style={styles.playButtonPremium}
                                      onPress={() => openMatchModal(match)}
                                    >
                                      <Text style={styles.playButtonText}>OYNA</Text>
                                    </TouchableOpacity>

                                    {opponentPhone && (
                                      <TouchableOpacity
                                        style={styles.whatsappBtnFixtures}
                                        onPress={() => handleOpenWhatsApp(opponentPhone, opponentName, "FEDERASYON SÜPER LİG")}
                                      >
                                        <Ionicons name="logo-whatsapp" size={14} color="#FFF" />
                                        <Text style={styles.whatsappBtnText}>YAZ</Text>
                                      </TouchableOpacity>
                                    )}
                                  </View>
                                );
                              })()}
                            </View>

                            <View style={[styles.matchTeamSide, { alignItems: 'flex-end' }]}>
                              <Text style={[styles.matchTeamName, { textAlign: 'right' }]} numberOfLines={1}>{awayDisp.toUpperCase()}</Text>
                            </View>
                          </LinearGradient>
                        );
                      })}
                    </View>
                  )}
                </>
              )}
            </View>
          ) : (
            <View>
              <Text style={styles.sectionTitle}>SONUÇ ONAYLAMA (YÖNETİM)</Text>
              {fixtures.filter(f => f.status === 'pending').length === 0 ? (
                <View style={{ padding: 40, alignItems: 'center' }}>
                  <Ionicons name="checkmark-done-circle" size={60} color="rgba(255,255,255,0.05)" />
                  <Text style={{ color: '#4B5563', textAlign: 'center', marginTop: 10 }}>Bekleyen onay bulunmuyor. ✅</Text>
                </View>
              ) : (
                fixtures.filter(f => f.status === 'pending').map((match: any) => {
                  const getTeamDisplayName = (team: any) => {
                    if (!team) return '???';
                    const p = Array.isArray(team.profiles) ? team.profiles[0] : team.profiles;
                    return p?.team_name || p?.full_name || team.name || '???';
                  };

                  const homeDisp = getTeamDisplayName(match.home_team);
                  const awayDisp = getTeamDisplayName(match.away_team);

                  return (
                    <View key={match.id} style={styles.managementCard}>
                      <View style={styles.managementHeader}>
                        <Text style={styles.managementWeekText}>{match.week}. HAFTA</Text>
                        {match.proof_url && (
                          <TouchableOpacity
                            onPress={() => {
                              setSelectedProofUrl(match.proof_url);
                              setProofViewVisible(true);
                            }}
                            style={styles.managementProofBtn}
                          >
                            <Ionicons name="image" size={16} color={Colors.gold} />
                            <Text style={styles.managementProofText}>KANITI GÖR</Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      <View style={styles.managementMatchRow}>
                        <Text style={styles.managementTeamName}>{homeDisp.toUpperCase()}</Text>
                        <View style={styles.managementScoreBadge}>
                          <Text style={styles.managementScoreText}>{match.home_score} - {match.away_score}</Text>
                        </View>
                        <Text style={[styles.managementTeamName, { textAlign: 'right' }]}>{awayDisp.toUpperCase()}</Text>
                      </View>

                      <View style={styles.managementActions}>
                        <TouchableOpacity
                          style={styles.managementRejectBtn}
                          onPress={() => handleManagementAction(match, 'reject')}
                        >
                          <Ionicons name="close-circle" size={18} color="#FFF" />
                          <Text style={styles.managementActionText}>REDDET</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.managementApproveBtn}
                          onPress={() => handleManagementAction(match, 'approve')}
                        >
                          <Ionicons name="checkmark-circle" size={18} color="#FFF" />
                          <Text style={styles.managementActionText}>ONAYLA</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          )}

          {activeTab === 'management' && (
            <View style={styles.settingsSection}>
              <Text style={styles.sectionTitle}>LİG AYARLARI</Text>

              <View style={styles.settingsCard}>
                <View style={styles.settingsInputGroup}>
                  <Text style={styles.settingsLabel}>Üst Lige Çıkış Sayısı</Text>
                  <TextInput
                    style={styles.settingsInput}
                    value={leagueSettings.promotion_count?.toString()}
                    onChangeText={(text) => setLeagueSettings({ ...leagueSettings, promotion_count: text })}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#64748B"
                  />
                </View>

                <View style={styles.settingsInputGroup}>
                  <Text style={styles.settingsLabel}>Küme Düşme Sayısı</Text>
                  <TextInput
                    style={styles.settingsInput}
                    value={leagueSettings.relegation_count?.toString()}
                    onChangeText={(text) => setLeagueSettings({ ...leagueSettings, relegation_count: text })}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#64748B"
                  />
                </View>
              </View>

              <Text style={[styles.sectionTitle, { marginTop: 25 }]}>TAKIM CEZALARI (PUAN SİLME)</Text>
              <View style={styles.penaltyListCard}>
                {standings.map((team, index) => (
                  <View key={team.id} style={styles.penaltyRow}>
                    <View style={styles.penaltyTeamInfo}>
                      <Text style={styles.penaltyRank}>{index + 1}</Text>
                      <Text style={styles.penaltyTeamName} numberOfLines={1}>
                        {(team.profiles?.team_name || team.profiles?.full_name || team.name || 'İsimsiz').toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.penaltyInputWrap}>
                      <Text style={styles.penaltyLabelText}>CEZA:</Text>
                      <TextInput
                        style={styles.penaltyInput}
                        value={team.penalty_points?.toString()}
                        onChangeText={(text) => handleUpdatePenalty(team.id, text)}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor="#EF444450"
                      />
                    </View>
                  </View>
                ))}
              </View>

              <TouchableOpacity
                style={[styles.saveSettingsBtn, savingSettings && { opacity: 0.7 }]}
                onPress={handleSaveLeagueSettings}
                disabled={savingSettings}
              >
                {savingSettings ? (
                  <ActivityIndicator color="#020617" size="small" />
                ) : (
                  <>
                    <Ionicons name="save" size={20} color="#020617" />
                    <Text style={styles.saveSettingsText}>LİG AYARLARINI KAYDET</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          <View style={{ height: 100 }} />
        </ScrollView>
      </View>

      {/* Score Entry Modal */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ width: '100%' }}
          >
            <LinearGradient
              colors={['#1e1b4b', '#0f172a']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.modalContentPremium}
            >
              <View style={styles.modalContentFixed}>
                <View style={styles.modalHeaderCompact}>
                  <View>
                    <Text style={styles.modalTitleCompact}>SKOR GİRİŞİ</Text>
                    <Text style={styles.modalSubtitleCompact}>FEDERASYON SÜPER LİG</Text>
                  </View>
                  <TouchableOpacity onPress={() => setModalVisible(false)}>
                    <Ionicons name="close-circle" size={28} color="rgba(255,255,255,0.3)" />
                  </TouchableOpacity>
                </View>

                <View style={styles.scoreBoardCompact}>
                  <View style={styles.eliteInputGroup}>
                    <Text style={styles.eliteTeamLabelCompact} numberOfLines={1}>
                      {selectedMatch?.home_team?.profiles?.team_name?.toUpperCase() || selectedMatch?.home_team?.name?.toUpperCase() || 'EV SAHİBİ'}
                    </Text>
                    <TextInput
                      style={styles.eliteScoreInputCompact}
                      keyboardType="number-pad"
                      value={homeScoreInput}
                      onChangeText={setHomeScoreInput}
                      maxLength={2}
                      placeholder="0"
                      placeholderTextColor="rgba(234, 179, 8, 0.2)"
                    />
                  </View>

                  <Text style={styles.eliteVsTextCompact}>-</Text>

                  <View style={styles.eliteInputGroup}>
                    <Text style={[styles.eliteTeamLabelCompact, { textAlign: 'right' }]} numberOfLines={1}>
                      {selectedMatch?.away_team?.profiles?.team_name?.toUpperCase() || selectedMatch?.away_team?.name?.toUpperCase() || 'DEPLASMAN'}
                    </Text>
                    <TextInput
                      style={styles.eliteScoreInputCompact}
                      keyboardType="number-pad"
                      value={awayScoreInput}
                      onChangeText={setAwayScoreInput}
                      maxLength={2}
                      placeholder="0"
                      placeholderTextColor="rgba(234, 179, 8, 0.2)"
                    />
                  </View>
                </View>

                <TouchableOpacity style={styles.eliteProofBtnSmall} onPress={pickProof}>
                  <View style={styles.eliteProofContent}>
                    <Ionicons name={proofImage ? "checkmark-circle" : "camera"} size={20} color={proofImage ? "#EAB308" : "#94A3B8"} />
                    <Text style={[styles.eliteProofTextSmall, proofImage && { color: '#EAB308' }]}>
                      {proofImage ? "KANIT YÜKLENDİ ✓" : "MAÇ SONUCU EKRAN GÖRÜNTÜSÜ"}
                    </Text>
                  </View>
                </TouchableOpacity>

                {proofImage && (
                  <View style={styles.elitePreviewContainerSmall}>
                    <Image source={{ uri: proofImage.uri }} style={styles.elitePreviewImageSmall} />
                    <TouchableOpacity style={styles.removeProofBtnSmall} onPress={() => setProofImage(null)}>
                      <Ionicons name="trash" size={14} color="#FFF" />
                    </TouchableOpacity>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.eliteSaveBtnCompact, submitting && { opacity: 0.7 }]}
                  onPress={submitResult}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#020617" size="small" />
                  ) : (
                    <Text style={styles.eliteSaveTextCompact}>SKORU ONAYLA VE GÖNDER</Text>
                  )}
                </TouchableOpacity>
              </View>
            </LinearGradient>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Premium General Rules Modal */}
      <Modal
        visible={rulesModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setRulesModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity 
            style={StyleSheet.absoluteFill} 
            activeOpacity={1} 
            onPress={() => setRulesModalVisible(false)} 
          />
          <LinearGradient
            colors={['#1e1b4b', '#0f172a']}
            style={styles.rulesModalContent}
          >
            <View style={styles.rulesHeader}>
              <View style={styles.rulesIconCircle}>
                <Ionicons name="document-text" size={24} color={Colors.gold} />
              </View>
              <View style={{ flex: 1, marginLeft: 15 }}>
                <Text style={styles.rulesTitle}>FEDERASYON KURALLARI</Text>
                <Text style={styles.rulesSubtitle}>ONLINE FOOTBALL FEDERATION</Text>
              </View>
              <TouchableOpacity onPress={() => setRulesModalVisible(false)}>
                <Ionicons name="close-circle" size={32} color="rgba(255,255,255,0.2)" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={styles.rulesScroll}>
              {[
                { id: '1', icon: 'person', text: 'Kullanıcı adınız Online futbol oyunlarındaki isminizle aynı olmalıdır.', highlight: false },
                { id: '2', icon: 'call', text: 'Profil kısmındaki telefon numaranız eksiksiz ve doğru olmalıdır.', highlight: false },
                { id: '3', icon: 'timer', text: 'Maçlar belirtilen süre içinde tamamlanmalı ve skor girişi yapılmalıdır.', highlight: false },
                { id: '4', icon: 'megaphone', text: 'Küfür ve argo kullanımı kesinlikle yasaktır, tespiti halinde ceza uygulanır.', highlight: false },
                { id: '5', icon: 'settings', text: 'MAÇ AYARLARI:\n• Süre: 8 Dakika\n• Değişiklik: 6-6\n• Sakatlık: İsteğe Bağlı\n• Performans: Mükemmel', highlight: false },
                { id: '6', icon: 'camera', text: 'Tüm maç sonuçları WhatsApp veya skor girişinden ekran kaydı/fotoğraf ile kanıtlanmalıdır.', highlight: false },
              ].map((rule, idx) => (
                <View key={rule.id} style={[styles.ruleItem, rule.highlight && styles.ruleItemHighlight]}>
                  <View style={[styles.ruleNumberContainer, rule.highlight && { backgroundColor: Colors.gold }]}>
                    <Ionicons name={rule.icon as any} size={14} color={rule.highlight ? "#000" : Colors.gold} />
                  </View>
                  <Text style={styles.ruleText}>{rule.text}</Text>
                </View>
              ))}
              
              <View style={styles.rulesFooter}>
                <Text style={styles.rulesFooterText}>Kurallara uymayan oyuncular turnuvalardan men edilebilir. Tüm hakları saklıdır.</Text>
              </View>
            </ScrollView>

            <TouchableOpacity 
              style={styles.rulesCloseBtn}
              onPress={() => setRulesModalVisible(false)}
            >
              <Text style={styles.rulesCloseBtnText}>ANLADIM</Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      </Modal>

      {/* Proof Viewer Modal */}
      <Modal
        visible={proofViewVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setProofViewVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            onPress={() => setProofViewVisible(false)}
          />
          <View style={styles.proofViewContent}>
            <View style={styles.proofViewHeader}>
              <Text style={styles.proofViewTitle}>MAÇ KANITI</Text>
              <TouchableOpacity onPress={() => setProofViewVisible(false)}>
                <Ionicons name="close-circle" size={32} color="#FFF" />
              </TouchableOpacity>
            </View>
            {selectedProofUrl ? (
              <Image
                source={{ uri: selectedProofUrl }}
                style={styles.fullProofImage as any}
                resizeMode="contain"
              />
            ) : (
              <View style={styles.noProofContainer}>
                <Ionicons name="image-outline" size={60} color="rgba(255,255,255,0.1)" />
                <Text style={styles.noProofText}>Kanıt yüklenmemiş.</Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Global Announcement Popup! */}
      <Modal
        visible={showAnnouncementPopup}
        transparent={true}
        animationType="slide"
        onRequestClose={handleDismissAnnouncement}
      >
        <BlurView intensity={80} tint="dark" style={styles.announcementOverlay}>
          <SafeAreaView style={styles.announcementContainer}>
            <LinearGradient
              colors={['#1e1b4b', '#0f172a']}
              style={styles.announcementCard}
            >
              <View style={styles.announcementEmojiContainer}>
                <View style={styles.announcementEmojiBg}>
                  <Ionicons name="megaphone" size={32} color={Colors.primary} />
                </View>
              </View>

              <ScrollView 
                style={{ flexShrink: 1, width: '100%' }}
                showsVerticalScrollIndicator={true}
                indicatorStyle="white"
                contentContainerStyle={styles.announcementScrollContent}
              >
                <Text style={styles.announcementLabel}>RESMİ DUYURU</Text>
                <Text style={styles.announcementTitleText}>
                  {activeAnnouncement?.title?.toUpperCase()}
                </Text>
                
                <View style={styles.announcementDivider} />

                <Text style={styles.announcementBodyText}>
                  {activeAnnouncement?.message}
                </Text>

                {activeAnnouncement?.image_url ? (
                  <View style={styles.announcementImageContainer}>
                    <Image 
                      source={{ uri: activeAnnouncement.image_url }} 
                      style={styles.announcementImage}
                      resizeMode="cover"
                    />
                  </View>
                ) : null}
              </ScrollView>

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.05)', width: '100%' }}>
                <Ionicons name="arrow-down-circle-outline" size={16} color={Colors.primary} />
                <Text style={{ color: Colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 1 }}>DEVAMI İÇİN YUKARI KAYDIRIN</Text>
              </View>

              <TouchableOpacity 
                style={styles.announcementOkBtn}
                onPress={handleDismissAnnouncement}
              >
                <Text style={styles.announcementOkText}>TAMAM, ANLADIM ✅</Text>
              </TouchableOpacity>
            </LinearGradient>
          </SafeAreaView>
        </BlurView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#020617', // Midnight Blue
  },
  hero: {
    width: '100%',
    height: 320,
    backgroundColor: '#000',
  },
  heroOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.2)',
  },
  heroTop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroTitle: {
    color: '#F8FAFC',
    fontSize: 44,
    fontWeight: '900',
    letterSpacing: 4,
    fontStyle: 'italic',
    textShadowColor: 'rgba(0, 242, 255, 0.7)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 15,
    textAlign: 'center',
    includeFontPadding: false,
  },
  heroSubtitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: -5,
    gap: 10,
  },
  heroSubtitle: {
    color: Colors.gold,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 6,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(234, 179, 8, 0.4)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  heroLine: {
    height: 1,
    width: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  badgeRow: {
    flexDirection: 'row',
    marginTop: 20,
    gap: 10,
  },
  badgeWrapper: {
    marginTop: 10,
    backgroundColor: 'rgba(234, 179, 8, 0.05)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.3)',
  },
  badge: {
    alignItems: 'center',
  },
  badgeText: {
    color: '#EAB308',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  content: {
    flex: 1,
    marginTop: -40,
    backgroundColor: '#020617',
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    paddingHorizontal: 15,
    paddingTop: 5,
  },
  tableHeader: {
    flexDirection: 'row',
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  headerLabel: {
    color: '#8B949E',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  headerStatsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
  },
  headerStatLabel: {
    color: '#8B949E',
    fontSize: 10.5,
    fontWeight: '800',
    width: 20,
    textAlign: 'center',
  },
  tableRow: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    marginVertical: 3,
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 4,
    borderRadius: 12,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  rankText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '900',
    width: 14,
    textAlign: 'center',
  },
  rankIndicatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 20,
  },
  teamContent: {
    flex: 1,
  },
  teamIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  teamNameMain: {
    color: '#F1F5F9',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.1,
    flex: 1,
  },
  avatarContainer: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  competitionBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  badgeUCL: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderColor: '#22C55E',
  },
  badgeUEL: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: '#3B82F6',
  },
  badgeUECL: {
    backgroundColor: 'rgba(20, 184, 166, 0.15)',
    borderColor: '#14B8A6',
  },
  badgeTextMini: {
    color: '#FFF',
    fontSize: 7,
    fontWeight: '900',
  },
  legendaryLabel: {
    marginTop: 2,
  },
  legendaryText: {
    color: Colors.gold,
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 1,
    opacity: 0.8,
  },
  statsGroupRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
  },
  mainPointsText: {
    color: '#FFF',
    fontSize: 10.5,
    fontWeight: '800',
    width: 20,
    textAlign: 'center',
  },
  statsSubGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  subStatText: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '800',
    width: 20,
    textAlign: 'center',
  },
  // Tab Styles
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 0,
    marginBottom: 5,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 12,
    padding: 4,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTabItem: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  tabText: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  activeTabText: {
    color: Colors.primary,
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 3,
    marginTop: 5,
    marginBottom: 10,
    paddingHorizontal: 8,
    textTransform: 'uppercase',
  },
  weekTabsContainer: {
    marginBottom: 20,
    paddingHorizontal: 2,
  },
  weekTab: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginRight: 10,
    backgroundColor: 'rgba(30, 27, 75, 0.5)', // Deep Indigo
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  activeWeekTab: {
    backgroundColor: Colors.gold,
    borderColor: Colors.gold,
    shadowColor: Colors.gold,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  weekTabText: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  activeWeekTabText: {
    color: '#020617',
  },
  weekSectionMain: {
    gap: 8,
  },
  matchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  userMatchHighlight: {
    borderColor: 'rgba(234, 179, 8, 0.3)',
    borderWidth: 1.5,
  },
  matchTeamSide: {
    flex: 1,
  },
  matchTeamName: {
    color: '#F1F5F9',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  matchStatusCenter: {
    width: 90,
    alignItems: 'center',
  },
  matchScoreBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    minWidth: 65,
    alignItems: 'center',
  },
  matchScoreText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  pendingStatusTag: {
    color: Colors.warning,
    fontSize: 7,
    fontWeight: '900',
    marginTop: 4,
    letterSpacing: 0.5,
  },
  playButtonPremium: {
    marginTop: 6,
    backgroundColor: 'rgba(234, 179, 8, 0.12)',
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.3)',
  },
  matchActionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  whatsappBtnFixtures: {
    backgroundColor: '#25D366',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 4,
    shadowColor: '#25D366',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  whatsappBtnText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  playButtonText: {
    color: Colors.gold,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 10,
  },
  modalContentPremium: {
    width: '100%',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
  },
  modalContentFixed: {
    padding: 15,
  },
  modalHeaderCompact: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  modalTitleCompact: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  modalSubtitleCompact: {
    color: Colors.gold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 2,
    opacity: 0.8,
  },
  scoreBoardCompact: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 8,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    marginBottom: 8,
  },
  eliteInputGroup: {
    flex: 1,
    alignItems: 'center',
  },
  eliteTeamLabelCompact: {
    color: '#94A3B8',
    fontSize: 9,
    fontWeight: '900',
    marginBottom: 6,
    letterSpacing: 0.5,
    width: '100%',
    textAlign: 'center',
  },
  eliteScoreInputCompact: {
    color: '#EAB308',
    fontSize: 32,
    fontWeight: '900',
    textAlign: 'center',
    width: '100%',
    height: 45,
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
    textShadowColor: 'rgba(234, 179, 8, 0.3)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  eliteVsTextCompact: {
    color: 'rgba(255,255,255,0.2)',
    fontSize: 16,
    fontWeight: '900',
    marginHorizontal: 5,
    marginTop: 5,
  },
  eliteProofBtnSmall: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 10,
    marginBottom: 8,
  },
  eliteProofContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  eliteProofTextSmall: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  elitePreviewContainerSmall: {
    marginBottom: 8,
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  elitePreviewImageSmall: {
    width: '100%',
    height: 110,
    resizeMode: 'contain',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  removeProofBtnSmall: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#EF4444',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eliteSaveBtnCompact: {
    backgroundColor: Colors.gold,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    shadowColor: Colors.gold,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  eliteSaveTextCompact: {
    color: '#020617',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  // Management Styles
  managementCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  managementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    paddingBottom: 8,
  },
  managementWeekText: {
    color: Colors.primary,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  managementProofBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(234, 179, 8, 0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.2)',
    gap: 4,
  },
  managementProofText: {
    color: Colors.gold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  managementMatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  managementTeamName: {
    color: '#F1F5F9',
    fontSize: 11,
    fontWeight: '800',
    flex: 1,
  },
  managementScoreBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    marginHorizontal: 10,
  },
  managementScoreText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '900',
  },
  managementActions: {
    flexDirection: 'row',
    gap: 10,
  },
  managementApproveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#22C55E',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  managementRejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF4444',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  managementActionText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  // New Settings Styles
  settingsSection: {
    marginTop: 10,
    paddingBottom: 20,
  },
  settingsCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    flexDirection: 'row',
    gap: 10,
  },
  settingsInputGroup: {
    flex: 1,
  },
  settingsLabel: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  settingsInput: {
    backgroundColor: '#020617',
    color: Colors.primary,
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    fontWeight: 'bold',
    borderWidth: 1,
    borderColor: 'rgba(0, 242, 255, 0.2)',
    textAlign: 'center',
  },
  penaltyListCard: {
    backgroundColor: '#0F172A',
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  penaltyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.03)',
  },
  penaltyTeamInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  penaltyRank: {
    color: '#4B5563',
    fontSize: 10,
    fontWeight: '900',
    width: 25,
  },
  penaltyTeamName: {
    color: '#F1F5F9',
    fontSize: 11,
    fontWeight: '700',
  },
  penaltyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  penaltyLabelText: {
    color: '#EF4444',
    fontSize: 9,
    fontWeight: '900',
  },
  penaltyInput: {
    backgroundColor: '#020617',
    color: '#EF4444',
    width: 45,
    height: 35,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    textAlign: 'center',
    fontSize: 14,
    fontWeight: 'bold',
  },
  saveSettingsBtn: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    borderRadius: 12,
    marginTop: 20,
    gap: 10,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  saveSettingsText: {
    color: '#020617',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
  proofViewContent: {
    width: '95%',
    height: '80%',
    backgroundColor: '#0F172A',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  proofViewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  proofViewTitle: {
    color: Colors.gold,
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 2,
  },
  fullProofImage: {
    flex: 1,
    width: '100%',
    borderRadius: 12,
    backgroundColor: '#000',
  },
  noProofContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 12,
  },
  noProofText: {
    color: '#4B5563',
    marginTop: 10,
    fontSize: 14,
  },
  // Rules Modal Styles
  rulesModalContent: {
    width: '92%',
    maxHeight: '80%',
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
    padding: 25,
  },
  rulesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
    paddingBottom: 20,
  },
  rulesIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(234, 179, 8, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.2)',
  },
  rulesTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  rulesSubtitle: {
    color: Colors.gold,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    opacity: 0.7,
    marginTop: 2,
  },
  rulesScroll: {
    marginBottom: 20,
  },
  ruleItem: {
    flexDirection: 'row',
    marginBottom: 15,
    backgroundColor: 'rgba(255,255,255,0.03)',
    padding: 15,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
  },
  ruleItemHighlight: {
    borderColor: 'rgba(234, 179, 8, 0.3)',
    backgroundColor: 'rgba(234, 179, 8, 0.05)',
  },
  ruleNumberContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  ruleText: {
    color: '#CBD5E1',
    fontSize: 12,
    flex: 1,
    lineHeight: 18,
    fontWeight: '600',
  },
  rulesFooter: {
    marginTop: 10,
    padding: 10,
    alignItems: 'center',
  },
  rulesFooterText: {
    color: '#64748B',
    fontSize: 10,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  rulesCloseBtn: {
    backgroundColor: Colors.gold,
    paddingVertical: 15,
    borderRadius: 15,
    alignItems: 'center',
    shadowColor: Colors.gold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  rulesCloseBtnText: {
    color: '#020617',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 2,
  },
  announcementOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  announcementContainer: {
    width: '100%',
    alignItems: 'center',
  },
  announcementCard: {
    width: '100%',
    maxWidth: 450,
    maxHeight: '85%',
    flexShrink: 1,
    borderRadius: 35,
    padding: 30,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  announcementEmojiContainer: {
    alignItems: 'center',
    marginTop: -60,
    marginBottom: 20,
  },
  announcementEmojiBg: {
    width: 80,
    height: 80,
    borderRadius: 25,
    backgroundColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: Colors.primary,
    elevation: 5,
  },
  announcementLabel: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 4,
    textAlign: 'center',
    marginBottom: 10,
  },
  announcementTitleText: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 32,
  },
  announcementDivider: {
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.05)',
    width: 40,
    alignSelf: 'center',
    marginVertical: 20,
  },
  announcementScrollContent: {
    paddingBottom: 20,
  },
  announcementBodyText: {
    color: '#94A3B8',
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'center',
    marginBottom: 25,
  },
  announcementImageContainer: {
    width: '100%',
    height: 220,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    marginBottom: 10,
  },
  announcementImage: {
    width: '100%',
    height: '100%',
  },
  announcementOkBtn: {
    backgroundColor: Colors.primary,
    width: '100%',
    height: 65,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  announcementOkText: {
    color: '#020617',
    fontSize: 16,
    fontWeight: '900',
  },
});
