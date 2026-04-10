const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
dotenv.config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function checkSchema() {
    const { data: fixtures, error } = await supabase.from('tournament_fixtures').select('*').limit(1);
    if (fixtures && fixtures.length > 0) {
        const cols = Object.keys(fixtures[0]);
        const keysToCheck = ['tournament_id', 'status', 'updated_at', 'home_team_id', 'away_team_id', 'home_clan_id', 'away_clan_id', 'home_score', 'away_score', 'proof_url', 'stage', 'week', 'group_name'];
        keysToCheck.forEach(k => {
            console.log(`${k}: ${cols.includes(k) ? 'EXISTS' : 'MISSING'}`);
        });
    }
}

checkSchema();
