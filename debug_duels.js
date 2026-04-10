const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const envFile = fs.readFileSync('.env', 'utf8');
const env = {};
envFile.split('\n').forEach(line => {
    const [key, value] = line.split('=');
    if (key && value) env[key.trim()] = value.trim();
});

const supabase = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function checkDuels() {
    console.log("Fetching all duels (that anon can see)...");
    const { data: duels, error } = await supabase.from('duels').select('*');
    if (error) {
        console.error("Error fetching duels:", error.message);
    } else {
        console.log("Duels found:", duels.length);
        duels.forEach(d => {
            console.log(`ID: ${d.id}, Status: ${d.status}, Creator: ${d.creator_id}, Opponent: ${d.opponent_id}`);
        });
    }
}

checkDuels();
