const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const envPath = './.env';
let SUPABASE_URL = '';
let SUPABASE_ANON_KEY = '';

if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    const urlMatch = envContent.match(/EXPO_PUBLIC_SUPABASE_URL=(.*)/);
    const keyMatch = envContent.match(/EXPO_PUBLIC_SUPABASE_ANON_KEY=(.*)/);
    if (urlMatch) SUPABASE_URL = urlMatch[1].trim();
    if (keyMatch) SUPABASE_ANON_KEY = keyMatch[1].trim();
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function checkFinals() {
    const { data: leagues } = await supabase.from('custom_leagues').select('*').eq('type', 'cup');
    for (const league of leagues) {
        // get all fixtures for league
        const { data: fixtures } = await supabase.from('custom_league_fixtures').select('*').eq('league_id', league.id);
        if (fixtures && fixtures.length > 0) {
            console.log(`\nCup: ${league.name} (ID: ${league.id})`);
            const finalFixt = fixtures.filter(f => f.stage && f.stage.toLowerCase().includes('final'));
            if (finalFixt.length > 0) {
                finalFixt.forEach(f => {
                    console.log(`  [Match ID: ${f.id}] Stage: "${f.stage}" | Week: ${f.week} | Status: ${f.status} | Score: ${f.home_score}-${f.away_score}`);
                });
            } else {
                console.log(`  No finals yet. Max week is ${Math.max(...fixtures.map(f => f.week))}`);
            }
        }
    }
}
checkFinals();
