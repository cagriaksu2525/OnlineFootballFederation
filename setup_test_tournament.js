const { createClient } = require('@supabase/supabase-js');

// Hardcoding for the script to ensure it runs without env loader issues if .env isn't picked up automatically by node
// (In a real app we'd use dotenv, but I want this to work immediately for the user's local test)
// I will try to read from process.env first, but if not I will need the keys. 
// Since I cannot see the secrets, I will assume the user has them in their environment or I will try to read them from a previous valid script if I can find one, 
// BUT for now I will rely on the user running this with their env or I will try to use the Expo public keys if they are in the code.
// Wait, `lib/supabase.ts` uses `process.env.EXPO_PUBLIC_SUPABASE_URL`.
// I will try to use `dotenv` to load them.

require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Error: EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY is missing.");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function setupTestTournament() {
    console.log("Setting up test tournament...");

    // 1. Get 2 profiles
    const { data: profiles, error: pError } = await supabase.from('profiles').select('id, full_name, team_name').limit(2);
    if (pError) throw pError;
    if (profiles.length < 2) {
        console.log("Not enough profiles. Need at least 2.");
        return;
    }

    const p1 = profiles[0];
    const p2 = profiles[1];
    console.log(`Participants: ${p1.team_name || p1.full_name} vs ${p2.team_name || p2.full_name}`);

    // 2. Create Tournament
    const { data: tourney, error: tError } = await supabase.from('tournaments').insert([{
        name: 'Test Şampiyonluk ' + Math.floor(Math.random() * 1000),
        status: 'active', // Directly active

        max_participants: 2
    }]).select().single();

    if (tError) throw tError;
    console.log("Tournament created:", tourney.name);

    // 3. Add Participants
    const { error: partError } = await supabase.from('tournament_participants').insert([
        { tournament_id: tourney.id, profile_id: p1.id },
        { tournament_id: tourney.id, profile_id: p2.id }
    ]);
    if (partError) throw partError;

    // 4. Create Final Match (Ready to score)
    const { error: fError } = await supabase.from('tournament_fixtures').insert([{
        tournament_id: tourney.id,
        home_team_id: p1.id,
        away_team_id: p2.id,
        stage: 'Final',
        week: 0,
        status: 'scheduled'
    }]);

    if (fError) throw fError;

    console.log("\nSUCCESS! Test tournament created.");
    console.log("Go to Admin Panel -> Tournament Match Results -> Select this tournament.");
    console.log("Enter a score (e.g. 3-0) and finish it.");
    console.log("Then try to DELETE the tournament and verify the champion is saved.");
}

setupTestTournament().catch(console.error);
