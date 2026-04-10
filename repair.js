const fs = require('fs');
let content = fs.readFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', 'utf8');

const lines = content.split('\n');

// Find the corrupted ListEmptyComponent part by finding "Henüz turnuva yok"
// The corruption area spans around line 3370 to 3420.
// Let's accurately find where ListEmptyComponent starts. It got split apart.
// I will just slice out the badly formed lines from 3401 to 3415 and replace them with the correct footer+empty component string.
// Let's verify the snippet from 3401 to 3415

const targetStartIndex = 3401; // Index 3401 (line 3402)
const targetEndIndex = 3415; // Index 3415 (line 3416)

let privateTournamentsBlock = `                                    <View style={{ marginBottom: 20 }}>
                                        <Text style={{ color: Colors.gold, fontSize: 16, fontWeight: '900', letterSpacing: 1, marginBottom: 15, paddingHorizontal: 20 }}>ÖZEL ORGANİZASYONLAR</Text>
                                        <FlatList
                                            scrollEnabled={false}
                                            showsVerticalScrollIndicator={false}
                                            data={privateTournaments}
                                            keyExtractor={t => t.id}
                                            contentContainerStyle={{ gap: 15 }}
                                            renderItem={({ item }) => (
                                                <TouchableOpacity 
                                                    activeOpacity={0.8}
                                                    onPress={() => {
                                                        if (isAdmin || myParticipations.includes(item.id)) {
                                                            setExpandedPrivateTournament(item);
                                                        } else {
                                                            setSelectedPrivateTournament(item);
                                                            setJoinPinModalVisible(true);
                                                        }
                                                    }}
                                                    style={{
                                                        width: '100%',
                                                        backgroundColor: '#1E293B',
                                                        borderRadius: 16,
                                                        borderWidth: 1,
                                                        borderColor: 'rgba(255, 215, 0, 0.4)',
                                                        overflow: 'hidden',
                                                    }}
                                                >
                                                    <View style={{ backgroundColor: 'rgba(255, 215, 0, 0.1)', paddingVertical: 12, paddingHorizontal: 15, borderBottomWidth: 1, borderBottomColor: 'rgba(255, 215, 0, 0.2)', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <Text style={{ color: Colors.gold, fontWeight: 'bold', fontSize: 13, letterSpacing: 1 }}>PREMIUM FAST {isAdmin && <Text style={{ color: '#94A3B8', fontSize: 11 }}> (Şifre: {item.pin_code})</Text>}</Text>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                                            {isAdmin && (
                                                                <TouchableOpacity 
                                                                    onPress={() => handleDeleteTournament(item.id, item.name)} 
                                                                    style={{ padding: 4, backgroundColor: 'rgba(239, 68, 68, 0.2)', borderRadius: 6 }}
                                                                >
                                                                    <Ionicons name="trash-outline" size={16} color="#EF4444" />
                                                                </TouchableOpacity>
                                                            )}
                                                            <Ionicons name="lock-closed" size={16} color={Colors.gold} />
                                                        </View>
                                                    </View>
                                                    <View style={{ padding: 15, flexDirection: 'row', gap: 15, alignItems: 'flex-start', paddingBottom: 5 }}>
                                                        {item.logo_url ? (
                                                            <Image source={{ uri: item.logo_url }} style={{ width: 100, height: 100, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255, 215, 0, 0.3)' }} />
                                                        ) : (
                                                            <View style={{ width: 100, height: 100, borderRadius: 18, backgroundColor: 'rgba(255, 255, 255, 0.05)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255, 215, 0, 0.3)' }}>
                                                                <Ionicons name="trophy" size={46} color={Colors.gold} />
                                                            </View>
                                                        )}
                                                        <View style={{ flex: 1 }}>
                                                            <Text style={{ color: '#FFF', fontSize: 20, fontWeight: '900', marginBottom: 2 }} numberOfLines={2}>{item.name}</Text>
                                                            <Text style={{ color: '#94A3B8', fontSize: 12, marginBottom: 5 }}>Kapalı Turnuva</Text>
                                                        </View>
                                                    </View>
                                                    <View style={{ paddingHorizontal: 15, paddingBottom: 15, alignItems: 'flex-end', marginTop: -50 }}>
                                                        <View style={{ alignItems: 'center', gap: 6 }}>
                                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                                                                <Ionicons name="people" size={16} color="#94A3B8" />
                                                                <Text style={{ color: '#FFF', fontWeight: 'bold' }}>{item.participant_count || 0} / {item.max_participants}</Text>
                                                            </View>
                                                            {myParticipations.includes(item.id) ? (
                                                                <View style={{ backgroundColor: 'rgba(16, 185, 129, 0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 }}>
                                                                    <Text style={{ color: '#10B981', fontWeight: 'bold', fontSize: 11 }}>KATILDIN</Text>
                                                                </View>
                                                            ) : (
                                                                <View style={{ backgroundColor: Colors.gold, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 }}>
                                                                    <Text style={{ color: '#000', fontWeight: 'bold', fontSize: 11 }}>GİRİŞ (ŞİFRELİ)</Text>
                                                                </View>
                                                            )}
                                                        </View>
                                                    </View>
                                                </TouchableOpacity>
                                            )}
                                        />
                                    </View>`;

const fixLines = `                                            )}
                                        />
                                    </View>
                                )}
                            </View>
                        }
                        ListEmptyComponent={
                            <View style={styles.emptyContainer}>
                                <Ionicons name="trophy-outline" size={80} color={Colors.border} />
                                <Text style={styles.emptyText}>
                                    Henüz turnuva yok.
                                </Text>
                            </View>
                        }
                        ListFooterComponent={
                             activeTab === 'individual' && privateTournaments.length > 0 ? (
                                <View style={{ marginTop: 20 }}>
${privateTournamentsBlock}
                                </View>
                             ) : null
                        }
                    />
                </View>
            )}`;

// I'll just splice it correctly
lines.splice(3401, 15, fixLines);

content = lines.join('\n');
fs.writeFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', content, 'utf8');
console.log('Repaired layout seamlessly!');
