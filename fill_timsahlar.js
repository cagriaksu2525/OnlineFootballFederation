const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function fillClan() {
    console.log("Locating 'Timsahlar'...");

    // 1. Find Clan
    const { data: clans, error: clanError } = await supabase
        .from('clans')
        .select('*')
        .ilike('name', 'Timsahlar');

    if (clanError || !clans || clans.length === 0) {
        console.error("Clan 'Timsahlar' not found.");
        return;
    }

    const clan = clans[0];
    console.log(`Clan Found: ${clan.name} (${clan.id})`);

    // 2. Count Current Members
    const { count, error: countError } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('clan_id', clan.id);

    if (countError) {
        console.error("Error counting members:", countError);
        return;
    }

    console.log(`Current member count: ${count}`);
    const needed = 11 - (count || 0);

    if (needed <= 0) {
        console.log("Clan is already full (or has more than 11).");
        return;
    }

    console.log(`Need to add ${needed} more players.`);

    // 3. Find Available Players
    const { data: availablePlayers, error: playersError } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .is('clan_id', null)
        .limit(needed);

    if (playersError) {
        console.error("Error finding players:", playersError);
        return;
    }

    if (!availablePlayers || availablePlayers.length === 0) {
        console.log("No available players found to add!");
        return;
    }

    console.log(`Found ${availablePlayers.length} players. Adding them...`);

    // 4. Add them
    for (const p of availablePlayers) {
        const { error: updateError } = await supabase
            .from('profiles')
            .update({ clan_id: clan.id })
            .eq('id', p.id);

        if (updateError) {
            console.error(`Failed to add ${p.id}: ${updateError.message}`);
        } else {
            console.log(`Added user: ${p.full_name || p.email} (${p.id})`);
        }
    }

    console.log("Done.");
}

fillClan();
