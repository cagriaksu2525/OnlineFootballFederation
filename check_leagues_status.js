const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
    process.env.EXPO_PUBLIC_SUPABASE_URL,
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
);

async function checkLeagues() {
    console.log("Checking custom_leagues...");
    const { data: leagues, error: lError } = await supabase
        .from('custom_leagues')
        .select('id, name, created_by, parent_league_id');

    if (lError) {
        console.error("Error fetching leagues:", lError);
    } else {
        console.log(`Found ${leagues.length} leagues:`);
        leagues.forEach(l => {
            console.log(`- [${l.id}] ${l.name} (Creator: ${l.created_by}, Parent: ${l.parent_league_id})`);
        });
    }

    console.log("\nChecking participants...");
    const { data: participants, error: pError } = await supabase
        .from('custom_league_participants')
        .select('league_id, profile_id');

    if (pError) {
        console.error("Error fetching participants:", pError);
    } else {
        console.log(`Found ${participants.length} participant records.`);
    }
}

checkLeagues();
