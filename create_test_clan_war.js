const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function createTestWar() {
    console.log("Setting up Test Clan War...");

    // 0. Authenticate
    const { data: auth, error: authErr } = await supabase.auth.signInWithPassword({
        email: 'oyuncu1@timsah.com',
        password: '123456'
    });

    if (authErr) {
        console.log("Auth failed, trying sign up...");
        await supabase.auth.signUp({ email: 'oyuncu1@timsah.com', password: '123456' });
        await supabase.auth.signInWithPassword({ email: 'oyuncu1@timsah.com', password: '123456' });
    }

    console.log("Authenticated.");

    // 1. Get 2 Clans
    const { data: clans } = await supabase.from('clans').select('id, name');
    if (!clans || clans.length < 2) return console.error("Need at least 2 clans!");

    const home = clans[0];
    const away = clans[1];

    console.log(`Matchup: ${home.name} vs ${away.name}`);

    // 2. Create War
    const { data: war, error: warErr } = await supabase.from('clan_wars').insert({
        home_clan_id: home.id,
        away_clan_id: away.id,
        status: 'ongoing',
        home_score: 0,
        away_score: 0
    }).select().single();

    if (warErr) return console.error("War create failed:", warErr);
    console.log(`War created: ${war.id}`);

    // 3. Get Players
    // We need 11 from each. If not enough, reuse or fetch whatever.
    const { data: homePlayers } = await supabase.from('profiles').select('id').eq('clan_id', home.id).limit(11);
    const { data: awayPlayers } = await supabase.from('profiles').select('id').eq('clan_id', away.id).limit(11);

    const matchups = [];
    const count = Math.min(homePlayers?.length || 0, awayPlayers?.length || 0);

    console.log(`Creating ${count} matchups...`);

    for (let i = 0; i < count; i++) {
        matchups.push({
            clan_war_id: war.id,
            home_player_id: homePlayers[i].id,
            away_player_id: awayPlayers[i].id,
            status: 'scheduled'
        });
    }

    if (matchups.length > 0) {
        const { error: matchErr } = await supabase.from('clan_war_matchups').insert(matchups);
        if (matchErr) console.error("Matchups failed:", matchErr);
        else console.log("Matchups inserted!");
    } else {
        console.log("No players found to match up.");
    }
}

createTestWar();
