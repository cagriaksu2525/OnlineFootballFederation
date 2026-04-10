import { Ionicons } from '@expo/vector-icons';
import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Modal, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Colors } from '../../../constants/theme';
import { supabase } from '../../../lib/supabase';
import { handleOpenWhatsApp } from '../../../utils/whatsapp';

export default function FixtureMatchmakingScreen() {
    const { fixtureId } = useLocalSearchParams();
    const router = useRouter();
    const [fixture, setFixture] = useState<any>(null);
    const [matchups, setMatchups] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [userId, setUserId] = useState<string | null>(null);
    const [userRole, setUserRole] = useState<string>('user');
    const [userClanId, setUserClanId] = useState<string | null>(null);

    // Interaction State
    const [selectedMatch, setSelectedMatch] = useState<any>(null);
    const [modalVisible, setModalVisible] = useState(false);
    const [homeScoreInput, setHomeScoreInput] = useState('');
    const [awayScoreInput, setAwayScoreInput] = useState('');
    const [proofImage, setProofImage] = useState<any>(null);
    const [submitting, setSubmitting] = useState(false);
    const [isPendingExpanded, setIsPendingExpanded] = useState(false);
    const [selectedProof, setSelectedProof] = useState<string | null>(null);

    const [rosters, setRosters] = useState<{ home: any[], away: any[] }>({ home: [], away: [] });
    const [swapModalVisible, setSwapModalVisible] = useState(false);
    const [swapTarget, setSwapTarget] = useState<{ matchId: string, side: 'home' | 'away' } | null>(null);

    useEffect(() => {
        getCurrentUser();
    }, []);

    useEffect(() => {
        if (fixtureId) fetchDetails();
    }, [fixtureId]);

    useEffect(() => {
        if (fixture) fetchRosters();
    }, [fixture]);

    const getCurrentUser = async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            setUserId(user.id);
            const { data: profile } = await supabase.from('profiles').select('role, clan_id').eq('id', user.id).single();
            if (profile) {
                setUserRole(profile.role || 'user');
                setUserClanId(profile.clan_id);
            }
        }
    };

    const fetchDetails = async () => {
        setLoading(true);
        const { data: fixtureData, error: fixtureError } = await supabase
            .from('tournament_fixtures')
            .select(`
                *,
                tournaments(name),
                home_clan:clans!home_clan_id(name, logo_url, captain_id),
                away_clan:clans!away_clan_id(name, logo_url, captain_id),
                home_team:profiles!home_team_id(team_name, full_name, avatar_url, id),
                away_team:profiles!away_team_id(team_name, full_name, avatar_url, id)
            `)
            .eq('id', fixtureId)
            .single();

        if (fixtureError) {
            console.error("Fixture fetch error:", fixtureError);
        } else {
            setFixture(fixtureData);

            const { data: matchData, error: matchError } = await supabase
                .from('tournament_matchups')
                .select(`
                    *,
                    home_player:profiles!home_player_id(full_name, team_name, avatar_url, role, phone_number),
                    away_player:profiles!away_player_id(full_name, team_name, avatar_url, role, phone_number)
                `)
                .eq('fixture_id', fixtureId)
                .order('match_order', { ascending: true });

            if (matchError) console.error("Matchups error:", matchError);
            else setMatchups(matchData || []);
        }
        setLoading(false);
    };

    const fetchRosters = async () => {
        const homeClanId = fixture.home_clan_id;
        const awayClanId = fixture.away_clan_id;
        const homeTeamId = fixture.home_team_id;
        const awayTeamId = fixture.away_team_id;

        let homeRoster: any[] = [];
        let awayRoster: any[] = [];

        if (homeClanId) {
            const { data } = await supabase.from('profiles').select('id, full_name, team_name, avatar_url, role').eq('clan_id', homeClanId).order('clan_order', { ascending: true });
            homeRoster = data || [];
        } else if (homeTeamId) {
            const { data } = await supabase.from('profiles').select('id, full_name, team_name, avatar_url').eq('id', homeTeamId);
            homeRoster = data || [];
        }

        if (awayClanId) {
            const { data } = await supabase.from('profiles').select('id, full_name, team_name, avatar_url, role').eq('clan_id', awayClanId).order('clan_order', { ascending: true });
            awayRoster = data || [];
        } else if (awayTeamId) {
            const { data } = await supabase.from('profiles').select('id, full_name, team_name, avatar_url').eq('id', awayTeamId);
            awayRoster = data || [];
        }

        setRosters({ home: homeRoster, away: awayRoster });
    };

    const isAdmin = () => {
        return userRole === 'admin' || userRole === 'assistant';
    };

    const canManageMatch = () => {
        if (isAdmin()) return true;
        if (!userId || !fixture) return false;

        const homeCap = fixture.home_clan?.captain_id;
        const awayCap = fixture.away_clan?.captain_id;
        if (userId === homeCap || userId === awayCap) return true;

        if (!fixture.home_clan_id && !fixture.away_clan_id) {
            if (userId === fixture.home_team_id || userId === fixture.away_team_id) return true;
        }

        if ((userRole === 'kaptan' || userRole === 'assistant') && userClanId) {
            if (userClanId === fixture.home_clan_id || userClanId === fixture.away_clan_id) {
                return true;
            }
        }
        return false;
    };

    const openMatchModal = (match: any) => {
        setSelectedMatch(match);
        setHomeScoreInput(match.home_score?.toString() || '0');
        setAwayScoreInput(match.away_score?.toString() || '0');
        setProofImage(null);
        setModalVisible(true);
    };

    const updateFixtureScore = async () => {
        if (!fixtureId) return;

        // Fetch the latest matchup data directly from DB to avoid state lag
        const { data: latestMatchups, error: matchError } = await supabase
            .from('tournament_matchups')
            .select('status, home_score, away_score')
            .eq('fixture_id', fixtureId);

        if (matchError) {
            console.error("Error fetching latest matchups for score update:", matchError);
            return;
        }

        if (latestMatchups) {
            const homeWins = latestMatchups.filter(m => (m.status === 'played' || m.status === 'finished') && (Number(m.home_score) > Number(m.away_score))).length;
            const awayWins = latestMatchups.filter(m => (m.status === 'played' || m.status === 'finished') && (Number(m.away_score) > Number(m.home_score))).length;

            // Update local state immediately for the header
            setFixture((prev: any) => prev ? { ...prev, home_score: homeWins, away_score: awayWins } : prev);

            const { error: updateError } = await supabase
                .from('tournament_fixtures')
                .update({
                    home_score: homeWins,
                    away_score: awayWins,
                    updated_at: new Date().toISOString()
                })
                .eq('id', fixtureId);

            if (updateError) {
                console.error("Error updating tournament_fixtures score:", updateError);
            } else {
                console.log("Successfully updated fixture score:", homeWins, "-", awayWins);
            }
        }
    };

    const handleApprove = async (matchId: string) => {
        Alert.alert("Onayla", "Bu skoru onaylıyor musunuz?", [
            { text: "İptal" },
            {
                text: "Onayla", onPress: async () => {
                    setLoading(true);
                    const { error } = await supabase
                        .from('tournament_matchups')
                        .update({ status: 'played' })
                        .eq('id', matchId);

                    if (error) {
                        Alert.alert("Hata", error.message);
                        setLoading(false);
                    } else {
                        // 1. Recalculate and update the total fixture score in the DB
                        await updateFixtureScore();

                        // 2. Check if all matchups for this fixture are completed and update standings
                        const { data: allMatchups } = await supabase
                            .from('tournament_matchups')
                            .select('status, home_score, away_score')
                            .eq('fixture_id', fixtureId);

                        const allPlayed = allMatchups?.every(m => m.status === 'played' || m.status === 'finished');

                        if (allPlayed && fixture) {
                            const homeWins = allMatchups?.filter(m => (m.home_score || 0) > (m.away_score || 0)).length || 0;
                            const awayWins = allMatchups?.filter(m => (m.away_score || 0) > (m.home_score || 0)).length || 0;

                            await supabase.from('tournament_fixtures').update({ status: 'finished' }).eq('id', fixtureId);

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
                        }

                        // 3. Fetch all latest data (Fixture + Matchups) from DB
                        await fetchDetails();

                        Alert.alert("Başarılı", "Skor onaylandı ve puan durumu güncellendi! ✅");
                        setModalVisible(false);
                        setSelectedMatch(null);
                    }
                }
            }
        ]);
    };

    const handleGenerateMatchups = async (currentRosters: any, currentMatchups: any[]) => {
        if (currentMatchups.length > 0) return;

        const homeCount = currentRosters.home.length;
        const awayCount = currentRosters.away.length;

        if (homeCount === 0 || awayCount === 0) return;

        const matchCount = Math.min(homeCount, awayCount, 11);
        const newMatchups = [];
        for (let i = 0; i < matchCount; i++) {
            newMatchups.push({
                fixture_id: fixtureId,
                home_player_id: currentRosters.home[i].id,
                away_player_id: currentRosters.away[i].id,
                status: 'pending',
                match_order: i
            });
        }

        const { error } = await supabase.from('tournament_matchups').insert(newMatchups);
        if (!error) fetchDetails();
    };

    useEffect(() => {
        if (fixture && rosters.home.length > 0 && rosters.away.length > 0 && matchups.length === 0 && !loading) {
            handleGenerateMatchups(rosters, matchups);
        }
    }, [fixture, rosters, matchups, loading]);

    const handlePlayerSwap = async (playerId: string) => {
        if (!swapTarget) return;
        setSubmitting(true);
        const updateField = swapTarget.side === 'home' ? 'home_player_id' : 'away_player_id';
        const { error } = await supabase.from('tournament_matchups').update({ [updateField]: playerId }).eq('id', swapTarget.matchId);

        if (error) Alert.alert("Hata", error.message);
        else {
            setSwapModalVisible(false);
            setSwapTarget(null);
            fetchDetails();
        }
        setSubmitting(false);
    };

    const pickProof = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: false,
            quality: 0.7,
            base64: true,
        });
        if (!result.canceled) setProofImage(result.assets[0]);
    };

    const submitResult = async () => {
        if (!selectedMatch) return;
        setSubmitting(true);
        try {
            let proofUrl = selectedMatch.proof_url;
            if (proofImage) {
                const fileName = `fixture_proof_${selectedMatch.id}_${Date.now()}.jpg`;
                const { error: uploadError } = await supabase.storage
                    .from('proofs')
                    .upload(fileName, decode(proofImage.base64), { contentType: 'image/jpeg' });
                if (uploadError) throw uploadError;
                const { data } = supabase.storage.from('proofs').getPublicUrl(fileName);
                proofUrl = data.publicUrl;
            }
            const hScore = parseInt(homeScoreInput) || 0;
            const aScore = parseInt(awayScoreInput) || 0;
            let winnerId = null;
            let isDraw = false;
            if (hScore > aScore) winnerId = selectedMatch.home_player_id;
            else if (aScore > hScore) winnerId = selectedMatch.away_player_id;
            else isDraw = true;

            const { error: updateError } = await supabase
                .from('tournament_matchups')
                .update({
                    home_score: hScore,
                    away_score: aScore,
                    proof_url: proofUrl,
                    winner_id: winnerId,
                    is_draw: isDraw,
                    status: 'pending_approval',
                    updated_at: new Date().toISOString()
                })
                .eq('id', selectedMatch.id);
            if (updateError) throw updateError;
            Alert.alert("Başarılı", "Skor gönderildi! Onay bekleniyor. ⏳");
            setModalVisible(false);
            fetchDetails();
        } catch (error: any) {
            console.error("Submit error:", error);
            Alert.alert("Hata", "Kaydedilemedi: " + error.message);
        } finally {
            setSubmitting(false);
        }
    };

    const renderMatchup = ({ item }: { item: any }) => {
        const isPlayed = item.status === 'played' || item.status === 'finished';
        const isPending = item.status === 'pending_approval';
        const isMyMatch = userId && (userId === item.home_player_id || userId === item.away_player_id);
        const allowEdit = (isMyMatch && !isPlayed) || canManageMatch();
        const displayScore = isPlayed ? `${item.home_score} - ${item.away_score}` : 'VS';
        const homeName = item.home_player?.team_name || item.home_player?.full_name || '???';
        const awayName = item.away_player?.team_name || item.away_player?.full_name || '???';
        const statusColor = item.status === 'pending_approval' ? Colors.warning : (isPlayed ? Colors.primary : '#4B5563');

        return (
            <View
                style={[styles.matchRow, isMyMatch && styles.myMatchRow, isPending && styles.pendingRow]}
            >
                <View
                    style={styles.playerSide}
                >
                    <View style={{ alignItems: 'flex-end', flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            {item.home_player_id && item.home_player_id === fixture?.home_clan?.captain_id && (
                                <Ionicons name="star" size={10} color="#FFD700" />
                            )}
                            <Text style={[styles.playerName, { textAlign: 'right' }]} numberOfLines={1}>{homeName}</Text>
                        </View>
                        {allowEdit && (
                            <TouchableOpacity
                                onPress={() => {
                                    if (rosters.home.length === 0) {
                                        Alert.alert("Hata", "Kadro listesi boş.");
                                        return;
                                    }
                                    setSwapTarget({ matchId: item.id, side: 'home' });
                                    setSwapModalVisible(true);
                                }}
                                style={{ padding: 4 }}
                            >
                                <Ionicons name="swap-vertical" size={16} color={Colors.primary} style={{ marginRight: 20 }} />
                            </TouchableOpacity>
                        )}
                    </View>
                    <Image source={{ uri: item.home_player?.avatar_url || 'https://via.placeholder.com/30' }} style={styles.avatar} />
                </View>

                <View style={styles.centerBadge}>
                    {!isPlayed && (
                        <TouchableOpacity
                            onPress={() => openMatchModal(item)}
                            style={[styles.actionBadge, {
                                backgroundColor: Colors.gold + '20',
                                borderColor: Colors.gold,
                                borderWidth: 1,
                                borderBottomWidth: 0,
                                borderBottomLeftRadius: 0,
                                borderBottomRightRadius: 0,
                                marginBottom: 0
                            }]}
                        >
                            <Text style={[styles.actionText, { color: Colors.gold }]}>Skor Gir</Text>
                        </TouchableOpacity>
                    )}

                    <View style={[styles.scoreBadge, {
                        borderColor: statusColor,
                        backgroundColor: (isPlayed || isPending) ? statusColor + '20' : 'rgba(255,255,255,0.03)',
                        borderTopLeftRadius: !isPlayed ? 0 : 8,
                        borderTopRightRadius: !isPlayed ? 0 : 8,
                        borderBottomLeftRadius: (!isPlayed && !isPending) ? 0 : 8,
                        borderBottomRightRadius: (!isPlayed && !isPending) ? 0 : 8,
                        borderBottomWidth: (!isPlayed && !isPending) ? 0 : 1
                    }]}>
                        <Text style={[styles.scoreText, { color: (isPlayed || isPending) ? statusColor : '#94A3B8' }]}>{displayScore}</Text>
                    </View>

                    {!isPlayed && (
                        <TouchableOpacity
                            onPress={() => {
                                const opponent = userId === item.home_player_id ? item.away_player : item.home_player;
                                handleOpenWhatsApp(opponent?.phone_number, opponent?.full_name || 'Rakip', fixture?.tournaments?.name);
                            }}
                            style={[styles.actionBadge, {
                                backgroundColor: '#25D366',
                                borderTopLeftRadius: 0,
                                borderTopRightRadius: 0,
                                marginTop: 0
                            }]}
                        >
                            <Text style={[styles.actionText, { color: '#FFF' }]}>Yaz</Text>
                        </TouchableOpacity>
                    )}
                </View>

                <View
                    style={[styles.playerSide, { justifyContent: 'flex-start' }]}
                >
                    <Image source={{ uri: item.away_player?.avatar_url || 'https://via.placeholder.com/30' }} style={styles.avatar} />
                    <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Text style={[styles.playerName, { textAlign: 'left' }]} numberOfLines={1}>{awayName}</Text>
                            {item.away_player_id && item.away_player_id === fixture?.away_clan?.captain_id && (
                                <Ionicons name="star" size={10} color="#FFD700" />
                            )}
                        </View>
                        {allowEdit && (
                            <TouchableOpacity
                                onPress={() => {
                                    if (rosters.away.length === 0) {
                                        Alert.alert("Hata", "Kadro listesi boş.");
                                        return;
                                    }
                                    setSwapTarget({ matchId: item.id, side: 'away' });
                                    setSwapModalVisible(true);
                                }}
                                style={{ padding: 4 }}
                            >
                                <Ionicons name="swap-vertical" size={16} color={Colors.primary} style={{ marginLeft: 20 }} />
                            </TouchableOpacity>
                        )}
                    </View>
                </View>
            </View>
        );
    };

    if (loading && !fixture) return <View style={styles.loadingContainer}><ActivityIndicator size="large" color={Colors.primary} /></View>;
    if (!fixture) return <View style={styles.loadingContainer}><Text style={{ color: '#FFF' }}>Maç bulunamadı.</Text></View>;

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>MAÇ DETAYI</Text>
                <View style={{ width: 40 }} />
            </View>

            <View style={styles.scoreboard}>
                {(() => {
                    const homeWins = matchups.filter(m => (m.status === 'played' || m.status === 'finished') && (Number(m.home_score) > Number(m.away_score))).length;
                    const awayWins = matchups.filter(m => (m.status === 'played' || m.status === 'finished') && (Number(m.away_score) > Number(m.home_score))).length;

                    return (
                        <>
                            <View style={styles.clanInfoRow}>
                                <Image source={{ uri: fixture.home_clan?.logo_url || fixture.home_team?.avatar_url || 'https://via.placeholder.com/60' }} style={styles.clanLogo} />
                                <Text style={styles.clanTitleHorizontal} numberOfLines={2}>{fixture.home_clan?.name || fixture.home_team?.team_name || fixture.home_team?.full_name}</Text>
                            </View>

                            <View style={styles.scoreDisplay}>
                                <Text style={styles.bigScore}>{homeWins}</Text>
                                <Text style={styles.dash}>-</Text>
                                <Text style={styles.bigScore}>{awayWins}</Text>
                            </View>

                            <View style={[styles.clanInfoRow, { justifyContent: 'flex-end' }]}>
                                <Text style={[styles.clanTitleHorizontal, { textAlign: 'right' }]} numberOfLines={2}>{fixture.away_clan?.name || fixture.away_team?.team_name || fixture.away_team?.full_name}</Text>
                                <Image source={{ uri: fixture.away_clan?.logo_url || fixture.away_team?.avatar_url || 'https://via.placeholder.com/60' }} style={styles.clanLogo} />
                            </View>
                        </>
                    );
                })()}
            </View>

            {matchups.some(m => m.status === 'pending_approval') && (
                <View style={styles.globalPendingBadge}>
                    <Ionicons name="time-outline" size={14} color={Colors.warning} />
                    <Text style={styles.globalPendingText}>MAÇ ONAYLARI BEKLENİYOR</Text>
                </View>
            )}

            {canManageMatch() && matchups.some(m => m.status === 'pending_approval') && (
                <View style={styles.pendingSection}>
                    <TouchableOpacity style={styles.pendingHeader} onPress={() => setIsPendingExpanded(!isPendingExpanded)}>
                        <Ionicons name="notifications-circle" size={24} color="#FFD700" />
                        <Text style={styles.pendingHeaderText}>ONAY BEKLEYENLER ({matchups.filter(m => m.status === 'pending_approval').length})</Text>
                        <Ionicons name={isPendingExpanded ? "chevron-up" : "chevron-down"} size={20} color="#FFD700" />
                    </TouchableOpacity>
                    {isPendingExpanded && matchups.filter(m => m.status === 'pending_approval').map(match => (
                        <TouchableOpacity key={match.id} style={styles.pendingCard} onPress={() => openMatchModal(match)}>
                            <Text style={styles.pendingPlayerText}>{match.home_player?.full_name} vs {match.away_player?.full_name}</Text>
                            <Text style={styles.pendingScoreText}>Skor: {match.home_score} - {match.away_score}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            )}



            <FlatList
                data={matchups}
                keyExtractor={item => item.id}
                renderItem={renderMatchup}
                contentContainerStyle={styles.list}
                refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchDetails} tintColor={Colors.primary} />}
                ListFooterComponent={
                    matchups.length > 0 ? (
                        <View style={styles.footerNote}>
                            <Ionicons name="information-circle" size={16} color={Colors.primary} style={{ marginRight: 8 }} />
                            <Text style={styles.footerNoteText}>OYUNCU DEĞİŞİKLİĞİ İÇİN </Text>
                            <Ionicons name="swap-vertical" size={14} color={Colors.primary} />
                            <Text style={styles.footerNoteText}> SİMGELERİNE TIKLAYINIZ.</Text>
                        </View>
                    ) : null
                }
            />



            <Modal visible={modalVisible} transparent={true} animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>{selectedMatch?.status === 'pending_approval' ? 'Skor Onayı' : 'Skor Gir'}</Text>
                        <View style={styles.scoreInputs}>
                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel}>{selectedMatch?.home_player?.full_name}</Text>
                                <TextInput
                                    style={styles.scoreInput}
                                    keyboardType="number-pad"
                                    value={homeScoreInput}
                                    onChangeText={setHomeScoreInput}
                                    editable={!submitting && selectedMatch?.status !== 'pending_approval' && selectedMatch?.status !== 'played'}
                                />
                            </View>
                            <Text style={styles.vsText}>-</Text>
                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel}>{selectedMatch?.away_player?.full_name}</Text>
                                <TextInput
                                    style={styles.scoreInput}
                                    keyboardType="number-pad"
                                    value={awayScoreInput}
                                    onChangeText={setAwayScoreInput}
                                    editable={!submitting && selectedMatch?.status !== 'pending_approval' && selectedMatch?.status !== 'played'}
                                />
                            </View>
                        </View>

                        {/* PROOF SECTION */}
                        <View style={{ marginBottom: 20 }}>
                            {proofImage ? (
                                <View style={{ alignItems: 'center' }}>
                                    <Image source={{ uri: proofImage.uri }} style={{ width: '100%', height: 200, borderRadius: 12, marginBottom: 10 }} resizeMode="cover" />
                                    <TouchableOpacity onPress={pickProof} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                        <Ionicons name="refresh" size={16} color={Colors.primary} />
                                        <Text style={{ color: Colors.primary, fontSize: 13, fontWeight: 'bold' }}>Resmi Değiştir</Text>
                                    </TouchableOpacity>
                                </View>
                            ) : selectedMatch?.proof_url ? (
                                <View style={{ alignItems: 'center' }}>
                                    <TouchableOpacity 
                                        activeOpacity={0.9} 
                                        onPress={() => setSelectedProof(selectedMatch.proof_url)}
                                        style={{ width: '100%' }}
                                    >
                                        <Image source={{ uri: selectedMatch.proof_url }} style={{ width: '100%', height: 200, borderRadius: 12, marginBottom: 10 }} resizeMode="cover" />
                                        <View style={{ position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.6)', padding: 5, borderRadius: 8 }}>
                                            <Ionicons name="expand" size={18} color="#FFF" />
                                        </View>
                                    </TouchableOpacity>
                                    {!(selectedMatch?.status === 'played' || selectedMatch?.status === 'finished') && (
                                        <TouchableOpacity onPress={pickProof} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                            <Ionicons name="cloud-upload" size={16} color={Colors.primary} />
                                            <Text style={{ color: Colors.primary, fontSize: 13, fontWeight: 'bold' }}>Yeni Kanıt Yükle</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            ) : (
                                <TouchableOpacity
                                    onPress={pickProof}
                                    style={{
                                        backgroundColor: 'rgba(255,255,255,0.03)',
                                        borderStyle: 'dashed',
                                        borderWidth: 1.5,
                                        borderColor: 'rgba(255,255,255,0.1)',
                                        borderRadius: 15,
                                        paddingVertical: 30,
                                        alignItems: 'center',
                                    }}
                                >
                                    <View style={{ alignItems: 'center', gap: 5 }}>
                                        <Ionicons name="camera-outline" size={30} color="#64748B" />
                                        <Text style={{ color: '#64748B', fontSize: 12, fontWeight: 'bold' }}>EKRAN GÖRÜNTÜSÜ YÜKLE</Text>
                                    </View>
                                </TouchableOpacity>
                            )}
                        </View>

                        <View style={styles.modalActions}>
                            <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}><Text style={styles.cancelText}>Kapat</Text></TouchableOpacity>
                            {canManageMatch() && selectedMatch?.status === 'pending_approval' ? (
                                <TouchableOpacity style={styles.saveBtn} onPress={() => handleApprove(selectedMatch.id)} disabled={submitting}>
                                    {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveText}>ONAYLA ✅</Text>}
                                </TouchableOpacity>
                            ) : (
                                <TouchableOpacity style={styles.saveBtn} onPress={submitResult} disabled={submitting}>
                                    {submitting ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveText}>Kaydet</Text>}
                                </TouchableOpacity>
                            )}
                        </View>


                    </View>
                </View>
            </Modal>

            {/* Substitution Modal */}
            <Modal visible={swapModalVisible} transparent={true} animationType="fade">
                <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.9)' }]}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Oyuncu Değiştir</Text>
                        <Text style={{ color: '#94A3B8', fontSize: 13, textAlign: 'center', marginBottom: 20 }}>Lütfen yeni bir oyuncu seçin:</Text>

                        <ScrollView style={{ maxHeight: 400, backgroundColor: '#0F172A', borderRadius: 12, borderWidth: 1, borderColor: '#334155' }}>
                            {(swapTarget?.side === 'home' ? rosters.home : rosters.away).map(p => (
                                <TouchableOpacity
                                    key={p.id}
                                    onPress={() => handlePlayerSwap(p.id)}
                                    style={{ padding: 15, borderBottomWidth: 1, borderBottomColor: '#1E293B', flexDirection: 'row', alignItems: 'center', gap: 10 }}
                                >
                                    <Image source={{ uri: p.avatar_url || 'https://via.placeholder.com/40' }} style={{ width: 40, height: 40, borderRadius: 20 }} />
                                    <View>
                                        <Text style={{ color: '#FFF', fontWeight: 'bold', fontSize: 15 }}>{p.full_name || p.team_name}</Text>
                                        <Text style={{ color: '#64748B', fontSize: 12 }}>{p.team_name || 'EFF Oyuncusu'}</Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <TouchableOpacity style={{ backgroundColor: '#334155', padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 20 }} onPress={() => setSwapModalVisible(false)}>
                            <Text style={{ color: '#F8FAFC', fontWeight: 'bold' }}>Vazgeç</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Proof Modal */}
            <Modal visible={!!selectedProof} transparent={true} onRequestClose={() => setSelectedProof(null)}>
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={{ flex: 1, width: '100%', justifyContent: 'center', alignItems: 'center' }} onPress={() => setSelectedProof(null)}>
                        <Image source={{ uri: selectedProof || undefined }} style={{ width: '90%', height: '70%', borderRadius: 12 }} resizeMode="contain" />
                        <Text style={{ color: '#FFF', marginTop: 10 }}>Kapatmak için dokun</Text>
                    </TouchableOpacity>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#020617' },
    loadingContainer: { flex: 1, backgroundColor: '#020617', justifyContent: 'center', alignItems: 'center' },
    header: { marginTop: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15 },
    headerTitle: { color: Colors.gold, fontSize: 18, fontWeight: '900', letterSpacing: 2 },
    backBtn: { padding: 5 },
    scoreboard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#1E293B',
        margin: 15,
        padding: 12,
        borderRadius: 24,
        borderWidth: 1.5,
        borderColor: 'rgba(234, 179, 8, 0.4)',
        elevation: 10
    },
    clanInfoRow: { flex: 1.2, flexDirection: 'row', alignItems: 'center', gap: 12 },
    clanLogo: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#334155', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    clanTitleHorizontal: { color: '#F8FAFC', fontSize: 13, fontWeight: '900', flex: 1, letterSpacing: 0.5 },
    scoreDisplay: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 12, paddingVertical: 4 },
    bigScore: { color: Colors.gold, fontSize: 34, fontWeight: '900' },
    dash: { color: '#64748B', fontSize: 24, fontWeight: '300' },
    globalPendingBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(234, 179, 8, 0.08)',
        marginHorizontal: 15,
        marginBottom: 15,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Colors.warning + '40',
        gap: 8
    },
    globalPendingText: { color: Colors.warning, fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
    list: { paddingHorizontal: 15, paddingBottom: 30 },
    matchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(30, 41, 59, 0.6)',
        padding: 8,
        borderRadius: 16,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
        minHeight: 90
    },
    playerSide: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    playerName: { color: '#F8FAFC', fontSize: 11, fontWeight: '800', flex: 1, letterSpacing: 0.3 },
    avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#475569', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    centerBadge: { width: 80, alignItems: 'center', paddingHorizontal: 2 },
    scoreBadge: {
        borderWidth: 1,
        borderRadius: 8,
        paddingHorizontal: 8,
        paddingVertical: 4,
        width: '100%',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.4)'
    },
    scoreText: { fontSize: 14, fontWeight: '900', letterSpacing: 0.5 },
    vsCenterText: { color: '#64748B', fontSize: 9, fontWeight: '900', marginTop: 4, letterSpacing: 2 },
    pendingHint: { fontSize: 7, color: Colors.warning, fontWeight: 'bold', marginTop: 4, letterSpacing: 1 },
    actionBadge: { paddingHorizontal: 6, paddingVertical: 4, borderRadius: 6, alignItems: 'center', justifyContent: 'center', width: '100%' },
    actionText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.3 },
    myMatchRow: { borderColor: Colors.gold, backgroundColor: 'rgba(234, 179, 8, 0.15)' },
    pendingRow: { borderColor: Colors.warning, backgroundColor: 'rgba(234, 179, 8, 0.05)' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    modalContent: { backgroundColor: '#1E293B', borderRadius: 20, padding: 20, width: '100%', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
    modalTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
    scoreInputs: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 20, gap: 15 },
    inputGroup: { alignItems: 'center', width: 90 },
    inputLabel: { color: '#94A3B8', fontSize: 10, marginBottom: 5, textAlign: 'center' },
    scoreInput: { backgroundColor: '#334155', color: '#FFF', fontSize: 24, fontWeight: 'bold', width: 60, height: 60, borderRadius: 12, textAlign: 'center' },
    vsText: { color: '#64748B', fontSize: 24, fontWeight: 'bold' },
    proofBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary, padding: 12, borderRadius: 12, gap: 8, marginBottom: 15 },
    proofBtnText: { color: '#000', fontWeight: 'bold', fontSize: 12 },
    modalActions: { flexDirection: 'row', gap: 10 },
    cancelBtn: { flex: 1, padding: 15, backgroundColor: '#334155', borderRadius: 12, alignItems: 'center' },
    cancelText: { color: '#F8FAFC', fontWeight: 'bold' },
    saveBtn: { flex: 1, padding: 15, backgroundColor: Colors.success, borderRadius: 12, alignItems: 'center' },
    saveText: { color: '#FFF', fontWeight: 'bold' },
    pendingSection: { marginHorizontal: 15, marginBottom: 15, backgroundColor: 'rgba(234, 179, 8, 0.1)', borderRadius: 16, borderWidth: 1, borderColor: Colors.warning },
    pendingHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12 },
    pendingHeaderText: { color: '#FFD700', fontSize: 10, fontWeight: 'bold' },
    pendingCard: { backgroundColor: 'rgba(0,0,0,0.2)', margin: 8, padding: 10, borderRadius: 10 },
    pendingPlayerText: { color: '#FFF', fontSize: 11, fontWeight: 'bold' },
    pendingScoreText: { color: Colors.warning, fontSize: 10, marginTop: 2 },
    footerNote: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 20,
        paddingHorizontal: 20,
        marginTop: 10,
        marginBottom: 40
    },
    footerNoteText: {
        color: Colors.primary,
        fontSize: 12,
        fontWeight: '900',
        letterSpacing: 0.5
    },
});
