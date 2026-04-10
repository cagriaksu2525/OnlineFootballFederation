const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function startTournament() {
    console.log("Locating 'entry' tournament...");

    // 1. Find the tournament
    const { data: tourney, error: tError } = await supabase
        .from('tournaments')
        .select('*')
        .eq('status', 'entry')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

    if (tError || !tourney) {
        console.error("No tournament found to start!");
        return;
    }
    console.log(`Starting Tournament: ${tourney.name} (ID: ${tourney.id})`);

    // 2. Get participants
    const { data: participants, error: pError } = await supabase
        .from('tournament_participants')
        .select('profile_id, profiles(team_name)')
        .eq('tournament_id', tourney.id);

    if (pError) throw pError;

    console.log(`Found ${participants.length} participants.`);
    if (participants.length < 2) {
        console.error("Not enough participants to start (Need at least 2).");
        return;
    }

    // 3. Shuffle
    const shuffled = participants.sort(() => 0.5 - Math.random());

    // 4. Create Fixture (Assuming 2 players -> Final directly)
    // If more, we'd need more logic, but user specifically asked for 2 players
    const fixtures = [];
    if (participants.length === 2) {
        fixtures.push({
            tournament_id: tourney.id,
            home_team_id: shuffled[0].profile_id,
            away_team_id: shuffled[1].profile_id,
            stage: 'Final',
            week: 0,
            status: 'scheduled'
        });
    } else {
        console.log("More than 2 players detected, creating generic first round...");
        // Fallback for n > 2 (Simple Knockout Logic)
        const matchCount = Math.floor(participants.length / 2);
        for (let i = 0; i < matchCount; i++) {
            fixtures.push({
                tournament_id: tourney.id,
                home_team_id: shuffled[i * 2].profile_id,
                away_team_id: shuffled[i * 2 + 1].profile_id,
                stage: 'Son 32', // Safe default start
                week: i,
                status: 'scheduled'
            });
        }
    }

    // 5. Insert Fixtures
    const { error: fError } = await supabase.from('tournament_fixtures').insert(fixtures);
    if (fError) throw fError;
    console.log(`Generated ${fixtures.length} matches.`);

    // 6. Set Active
    const { error: uError } = await supabase
        .from('tournaments')
        .update({ status: 'active' })
        .eq('id', tourney.id);

    if (uError) throw uError;

    console.log("SUCCESS! Tournament is now ACTIVE.");
}

startTournament().catch(console.error);
