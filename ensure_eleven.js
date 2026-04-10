const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function ensureEleven() {
    console.log("Checking Timsahlar...");

    // 1. Get Clan
    const { data: clans } = await supabase.from('clans').select('id, name').ilike('name', 'Timsahlar');
    if (!clans || clans.length === 0) return console.error("Clan not found");
    const clan = clans[0];

    // 2. Count
    const { count } = await supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('clan_id', clan.id);
    console.log(`Current Count: ${count}`);

    if (count >= 11) {
        console.log("Already has 11 or more.");
        return;
    }

    const needed = 11 - count;
    console.log(`Need ${needed} more.`);

    // 3. Create more dummies
    for (let i = 0; i < needed; i++) {
        const rand = Math.floor(Math.random() * 10000);
        const email = `yedek_timsah_${rand}@timsah.com`;
        const name = `Yedek Timsah ${rand}`;

        const { data: auth, error: authError } = await supabase.auth.signUp({
            email: email,
            password: 'password123'
        });

        if (authError) {
            console.log("Auth Error:", authError.message);
            continue;
        }

        const userId = auth.user?.id;
        if (userId) {
            await new Promise(r => setTimeout(r, 500)); // wait for trigger

            // Try updating first (if trigger created profile)
            const { error: upError } = await supabase.from('profiles').update({ clan_id: clan.id, full_name: name }).eq('id', userId);

            if (upError) {
                // Insert manually check
                await supabase.from('profiles').insert({ id: userId, email, full_name: name, clan_id: clan.id });
            }
            console.log(`Added #${i + 1}: ${name}`);
        }
    }
    console.log("Finalized.");
}

ensureEleven();
