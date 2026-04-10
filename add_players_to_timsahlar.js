const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function addPlayersToClan() {
    console.log("Searching for 'Timsahlar' clan...");

    // 1. Find the Clan
    const { data: clans, error: clanError } = await supabase
        .from('clans')
        .select('*')
        .ilike('name', '%Timsahlar%');

    if (clanError || !clans || clans.length === 0) {
        console.error("Clan 'Timsahlar' not found!");
        return;
    }

    const clan = clans[0];
    console.log(`Found Clan: ${clan.name} (ID: ${clan.id})`);

    // 2. Find Available Players
    console.log("Finding available players...");
    const { data: players, error: playerError } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .is('clan_id', null)
        .limit(5); // Add up to 5 players

    if (playerError) {
        console.error("Error finding players:", playerError);
        return;
    }

    if (!players || players.length === 0) {
        console.log("No available players found to add.");
        return;
    }

    console.log(`Found ${players.length} available players. Adding them to the clan...`);

    // 3. Add Players to Clan
    for (const player of players) {
        const { error: updateError } = await supabase
            .from('profiles')
            .update({ clan_id: clan.id })
            .eq('id', player.id);

        if (updateError) {
            console.error(`Failed to add ${player.full_name || player.email}:`, updateError.message);
        } else {
            console.log(`Added: ${player.full_name || player.email}`);
        }
    }

    console.log("Done!");
}

addPlayersToClan();
