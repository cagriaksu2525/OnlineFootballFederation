const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function addParticipant() {
    console.log("Looking for the latest 'entry' tournament...");

    // 1. Find latest tournament in 'entry' mode
    const { data: tourney, error: tError } = await supabase
        .from('tournaments')
        .select('*')
        .eq('status', 'entry')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

    if (tError || !tourney) {
        console.error("No tournament found in 'entry' status!");
        return;
    }
    console.log(`Found Tournament: ${tourney.name} (ID: ${tourney.id})`);

    // 2. Find existing participants to avoid duplicates
    const { data: existing, error: eError } = await supabase
        .from('tournament_participants')
        .select('profile_id')
        .eq('tournament_id', tourney.id);

    const existingIds = existing ? existing.map(e => e.profile_id) : [];

    // 3. Find a random user NOT in the tournament
    const { data: potentialUsers, error: uError } = await supabase
        .from('profiles')
        .select('id, team_name, full_name')
        .limit(50);

    if (uError) throw uError;

    const candidate = potentialUsers.find(u => !existingIds.includes(u.id));

    if (!candidate) {
        console.error("Could not find any available user to add!");
        return;
    }

    console.log(`Adding User: ${candidate.team_name || candidate.full_name} (${candidate.id})`);

    // 4. Add the user
    const { error: addError } = await supabase
        .from('tournament_participants')
        .insert([{
            tournament_id: tourney.id,
            profile_id: candidate.id,
            status: 'confirmed'
        }]);

    if (addError) {
        console.error("Error adding participant:", addError);
    } else {
        console.log("SUCCESS! Participant added.");
    }
}

addParticipant().catch(console.error);
