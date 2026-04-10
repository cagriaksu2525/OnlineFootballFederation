const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function dumpType() {
    console.log("Dumping all tournaments...");
    const { data, error } = await supabase.from('tournaments')
        .select('id, name, status, tournament_fixtures(id, stage, status, proof_url, home_team_id, away_team_id)')
        .order('created_at', { ascending: false })
        .limit(2);

    if (error) {
        console.error("Error:", error);
    } else {
        console.log(JSON.stringify(data, null, 2));
    }
}

dumpType();
