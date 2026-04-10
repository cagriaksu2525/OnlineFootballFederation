const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function createAndPopulateClan() {
    console.log("Starting...");

    // 1. Find a user to be the captain (Preferably an admin or just the first user we find)
    const { data: users, error: userError } = await supabase
        .from('profiles')
        .select('*')
        .is('clan_id', null)
        .limit(1);

    if (userError || !users || users.length === 0) {
        console.error("No available users found to be captain!");
        return;
    }

    const captain = users[0];
    console.log(`Selected Captain: ${captain.full_name} (ID: ${captain.id})`);

    // 2. Create the Clan using RPC (to bypass RLS if needed, or direct insert if admin)
    // trying direct insert first, assuming we have row level security policies that might block it only for anon.
    // Actually, let's use the create_new_clan logic but since we are backend script we can try direct insert.
    // However, our script uses anon key, but maybe RLS allows insert?
    // Let's try to simulate 'create_new_clan' RPC call context or just DIRECT INSERT if checking RLS.

    // Better: Update the 'Setup Captain Logic' to allow us to just insert if we are using service role? 
    // Wait, I only have ANON KEY. I can't bypass RLS easily unless I am logged in as that user.
    // I can't login as that user easily without password.

    // ALTERNATIVE: Use the `create_new_clan` RPC but I need to be authenticated as the user.
    // Wait, I can try to Update the user to be 'kaptan' role first via RPC.

    // Let's try to just INSERT directly. If it fails, I'll need another strategy.

    const { data: newClan, error: createError } = await supabase
        .from('clans')
        .insert({
            name: 'Timsahlar',
            total_points: 0,
            captain_id: captain.id,
            logo_url: 'https://img.freepik.com/premium-vector/crocodile-mascot-logo-design_139366-105.jpg'
        })
        .select()
        .single();

    if (createError) {
        console.error("Failed to create clan:", createError);
        // Fallback: Check if it already exists maybe? But previous script said not found.
        return;
    }

    console.log(`Created Clan 'Timsahlar' with ID: ${newClan.id}`);

    // Update Captain's clan_id
    await supabase.from('profiles').update({ clan_id: newClan.id, role: 'kaptan' }).eq('id', captain.id);
    console.log("Captain updated.");

    // 3. Add 4 more players
    const { data: players } = await supabase
        .from('profiles')
        .select('id, full_name')
        .is('clan_id', null)
        .neq('id', captain.id)
        .limit(4);

    if (players && players.length > 0) {
        for (const p of players) {
            await supabase.from('profiles').update({ clan_id: newClan.id }).eq('id', p.id);
            console.log(`Added member: ${p.full_name}`);
        }
    }

    console.log("Clan population complete.");
}

createAndPopulateClan();
