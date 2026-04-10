
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();
const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function test() {
    const { data: fixtures, error: fError } = await supabase
        .from('tournament_fixtures')
        .select(`
            *,
            home:profiles!home_team_id(id, team_name, full_name, clan_id),
            away:profiles!away_team_id(id, team_name, full_name, clan_id)
        `)
        .eq('status', 'finished')
        .eq('stage', 'Final')
        .limit(3);

    if (fError) {
        console.error("Error fixtures:", fError);
    } else {
        console.log("Recent Fast Tournament Finals:");
        fixtures.forEach(f => {
            console.log(`Tournament ID: ${f.tournament_id}`);
            console.log(`Home:`, f.home);
            console.log(`Away:`, f.away);
            console.log("-------------------");
        });
    }
}
test();
