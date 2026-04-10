
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const envFile = fs.readFileSync('.env', 'utf8');
const env = {};
envFile.split('\n').forEach(line => {
    const [key, value] = line.split('=');
    if (key && value) env[key.trim()] = value.trim();
});

const supabase = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function checkPolicies() {
    try {
        // We can't query pg_policies with anon key usually, 
        // but we can try to insert a dummy fixture for a league we don't own to test.

        console.log("Testing fixture insert permission for a dummy league...");
        const { error } = await supabase
            .from('custom_league_fixtures')
            .insert({
                league_id: '00000000-0000-0000-0000-000000000000',
                home_profile_id: '00000000-0000-0000-0000-000000000000',
                away_profile_id: '00000000-0000-0000-0000-000000000000',
                week: 1,
                status: 'scheduled'
            });

        if (error) {
            console.log("Insert failed as expected (or due to RLS):", error.message);
            // Error Code 42501 is usually RLS
            console.log("Error details:", JSON.stringify(error, null, 2));
        } else {
            console.log("Insert SUCCEEDED! (This means RLS is very open or disabled)");
        }

        // Check if we can select
        const { data, error: selectError } = await supabase
            .from('custom_league_fixtures')
            .select('*')
            .limit(1);
        console.log("Select fixtures error:", selectError?.message || "None");

    } catch (e) {
        console.error("Error:", e);
    }
}

checkPolicies();
