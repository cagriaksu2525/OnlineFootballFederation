
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');

const envFile = fs.readFileSync('.env', 'utf8');
const env = {};
envFile.split('\n').forEach(line => {
    const [key, value] = line.split('=');
    if (key && value) env[key.trim()] = value.trim();
});

const supabase = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function search() {
    const results = {};

    const { data: cl } = await supabase.from('custom_leagues').select('*').ilike('name', '%Deneme%');
    results.custom_leagues = cl || [];

    for (const item of results.custom_leagues) {
        const { count: pcount } = await supabase.from('custom_league_participants').select('*', { count: 'exact', head: true }).eq('league_id', item.id);
        const { count: fcount } = await supabase.from('custom_league_fixtures').select('*', { count: 'exact', head: true }).eq('league_id', item.id);
        item.p_count = pcount;
        item.f_count = fcount;
    }

    const { data: t } = await supabase.from('tournaments').select('*').ilike('name', '%Deneme%');
    results.tournaments = t || [];

    for (const item of results.tournaments) {
        const { count: pcount } = await supabase.from('tournament_participants').select('*', { count: 'exact', head: true }).eq('tournament_id', item.id);
        const { count: fcount } = await supabase.from('tournament_fixtures').select('*', { count: 'exact', head: true }).eq('tournament_id', item.id);
        item.p_count = pcount;
        item.f_count = fcount;
    }

    fs.writeFileSync('search_results.json', JSON.stringify(results, null, 2));
    console.log("Saved to search_results.json");
}

search();
