
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const envFile = fs.readFileSync('.env', 'utf8');
const env = {};
envFile.split('\n').forEach(line => {
    const [key, value] = line.split('=');
    if (key && value) env[key.trim()] = value.trim();
});

const id = '926c56ae-0302-4a3c-9fb7-109e432c45eb'; // DENEME LİGİ
const supabase = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function runAutoFix() {
    try {
        const { data: participants } = await supabase
            .from('custom_league_participants')
            .select('profile_id')
            .eq('league_id', id);

        if (!participants || participants.length < 2) {
            console.log("Not enough participants:", participants?.length);
            return;
        }

        console.log(`Starting auto-fixtures for ${id} with ${participants.length} players...`);

        // Mocking the behavior of autoGenerateFixtures
        const playerIds = participants.map(p => p.profile_id);
        const { generateRoundRobin } = require('./lib/fixtures');
        const fixtures = generateRoundRobin(id, playerIds);

        console.log(`Generated ${fixtures.length} matches.`);

        const { error } = await supabase.from('custom_league_fixtures').insert(fixtures);
        if (error) {
            console.error("Save error:", error);
        } else {
            console.log("Fixtures saved successfully!");
        }

    } catch (e) {
        console.error("Error:", e);
    }
}

runAutoFix();
