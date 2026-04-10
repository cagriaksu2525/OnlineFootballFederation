
const { createClient } = require('@supabase/supabase-client');
require('dotenv').config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkStandings() {
    // 1. Find the tournament with "Grup H" or name like "KLAN MASTER"
    const { data: tourneys } = await supabase.from('tournaments').select('*').ilike('name', '%KLAN%');
    console.log("Tournaments found:", tourneys.map(t => ({ id: t.id, name: t.name })));

    if (!tourneys || tourneys.length === 0) return;

    const tourneyId = tourneys[0].id;

    // 2. Check fixtures in Grup H
    const { data: fixtures } = await supabase
        .from('tournament_fixtures')
        .select(`
            id, stage, group_name, home_score, away_score, status,
            home_clan:clans!home_clan_id(name),
            away_clan:clans!away_clan_id(name)
        `)
        .eq('tournament_id', tourneyId)
        .eq('group_name', 'Grup H');

    console.log("Fixtures in Grup H:");
    fixtures.forEach(f => {
        console.log(`${f.home_clan?.name} ${f.home_score} - ${f.away_score} ${f.away_clan?.name} [${f.status}]`);
    });

    // 3. Check tournament_groups for this tournament
    const { data: groups } = await supabase
        .from('tournament_groups')
        .select('*, clan:clans(name)')
        .eq('tournament_id', tourneyId)
        .eq('group_name', 'Grup H')
        .order('points', { ascending: false });

    console.log("\nStandings in Grup H:");
    groups.forEach((g, idx) => {
        console.log(`${idx + 1}. ${g.clan?.name} - P:${g.played} W:${g.won} D:${g.drawn} L:${g.lost} GF:${g.gf} GA:${g.ga} Pts:${g.points}`);
    });
}

checkStandings();
