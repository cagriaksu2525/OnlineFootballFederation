const fs = require('fs');
let content = fs.readFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', 'utf8');
const lines = content.split('\n');

// Find end of renderItem of public FlatList
let renderItemEnd = -1;
for(let i=3100; i<3500; i++) {
    if(lines[i] && lines[i].includes('refreshControl={')) {
        renderItemEnd = i;
        break;
    }
}

// Extract the inner TouchableOpacity of privateTournaments
// In dump_flatlist.txt it was from 167 to 230
const dumpLines = fs.readFileSync('c:/efootball-mobile/dump_flatlist.txt', 'utf8').split('\n');
const innerToucheable = dumpLines.slice(167 - 1, 230).join('\n');

const correctFooter = `                        refreshControl={
                            <RefreshControl refreshing={loading} onRefresh={handleRefresh} tintColor={Colors.primary} />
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
                                    <View style={{ marginBottom: 20 }}>
                                        <Text style={{ color: Colors.gold, fontSize: 16, fontWeight: '900', letterSpacing: 1, marginBottom: 15, paddingHorizontal: 20 }}>ÖZEL ORGANİZASYONLAR</Text>
                                        <FlatList
                                            scrollEnabled={false}
                                            showsVerticalScrollIndicator={false}
                                            data={privateTournaments}
                                            keyExtractor={t => t.id}
                                            contentContainerStyle={{ gap: 15 }}
                                            renderItem={({ item }) => (
${innerToucheable}
                                            )}
                                        />
                                    </View>
                                </View>
                             ) : null
                        }
                    />
                </View>
            )}`;

// Now replace from renderItemEnd down to before <Modal visible={leaderboardVisible}
let modalStart = -1;
for(let i=renderItemEnd; i<4000; i++) {
    if(lines[i] && lines[i].includes('<Modal visible={leaderboardVisible}')) {
        modalStart = i;
        break;
    }
}

console.log('Replacing from', renderItemEnd, 'to', modalStart);
if (renderItemEnd !== -1 && modalStart !== -1) {
    lines.splice(renderItemEnd, modalStart - renderItemEnd, correctFooter, '');
    fs.writeFileSync('c:/efootball-mobile/app/(tabs)/tournament.tsx', lines.join('\n'), 'utf8');
    console.log('Fixed FlatList cleanly from renderItemEnd to modalStart');
} else {
    console.log('Indices not found!');
}
