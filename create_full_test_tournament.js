const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function createFullTournament() {
    console.log("Creating Full 4-Player Test Tournament...");

    // 1. Get 4 Random Profiles
    // Note: 'random()' is not standard in Supabase select without RPC, so we fetch more and slice
    const { data: profiles, error: pError } = await supabase.from('profiles').select('id, full_name, team_name').limit(20);
    if (pError) throw pError;

    if (profiles.length < 4) {
        console.error(`Not enough profiles! Need 4, found ${profiles.length}`);
        return;
    }

    // Shuffle and pick 4
    const shuffled = profiles.sort(() => 0.5 - Math.random());
    const participants = shuffled.slice(0, 4);

    console.log("Selected Participants:");
    participants.forEach(p => console.log(`- ${p.team_name || p.full_name}`));

    // 2. Create Tournament
    const { data: tourney, error: tError } = await supabase.from('tournaments')
        .insert([{
            name: 'Canlı Turnuva Testi #' + Math.floor(Math.random() * 1000),
            status: 'entry', // We set to entry first, then we confirm participants
            max_participants: 4
        }])
        .select()
        .single();

    if (tError) throw tError;
    console.log(`Tournament Created: ${tourney.name} (ID: ${tourney.id})`);

    // 3. Add Participants
    const participantEntries = participants.map(p => ({
        tournament_id: tourney.id,
        profile_id: p.id,
        status: 'confirmed'
    }));

    const { error: partError } = await supabase.from('tournament_participants').insert(participantEntries);
    if (partError) throw partError;
    console.log("Participants added.");

    // 4. Create Fixtures (Semi-Finals)
    // P1 vs P2, P3 vs P4
    const fixtures = [
        {
            tournament_id: tourney.id,
            home_team_id: participants[0].id,
            away_team_id: participants[1].id,
            stage: 'Yarı Final',
            status: 'scheduled',
            week: 0
        },
        {
            tournament_id: tourney.id,
            home_team_id: participants[2].id,
            away_team_id: participants[3].id,
            stage: 'Yarı Final',
            status: 'scheduled',
            week: 1
        },
        {
            // Final placeholder (empty for now, waiting for winners)
            tournament_id: tourney.id,
            home_team_id: null,
            away_team_id: null,
            stage: 'Final',
            status: 'scheduled',
            week: 0
        }
    ];

    const { error: fixError } = await supabase.from('tournament_fixtures').insert(fixtures);
    if (fixError) throw fixError;
    console.log("Fixtures generated.");

    // 5. Update Status to Active
    const { error: statusError } = await supabase.from('tournaments')
        .update({ status: 'active' })
        .eq('id', tourney.id);

    if (statusError) throw statusError;

    console.log("\nSUCCESS! Tournament is LIVE. 🟢");
    console.log("You can now verify match scoring and progression.");
}

createFullTournament().catch(err => console.error("Script Error:", err));
