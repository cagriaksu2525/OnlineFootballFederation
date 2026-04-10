const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function createDummies() {
    console.log("Creating dummy players for Timsahlar...");

    // 1. Get Clan ID
    const { data: clans } = await supabase.from('clans').select('id').ilike('name', 'Timsahlar');
    if (!clans || clans.length === 0) return console.error("Clan not found");
    const clanId = clans[0].id;

    // 2. Create 7 users (since we have 4 already)
    const newUsers = [
        { email: 'oyuncu1@timsah.com', pass: '123456', name: 'Timsah Ali', team: 'Timsah FC' },
        { email: 'oyuncu2@timsah.com', pass: '123456', name: 'Timsah Veli', team: 'Yeşil Bursa' },
        { email: 'oyuncu3@timsah.com', pass: '123456', name: 'Timsah Mehmet', team: 'Bursa SK' },
        { email: 'oyuncu4@timsah.com', pass: '123456', name: 'Timsah Ahmet', team: 'Timsah Arena' },
        { email: 'oyuncu5@timsah.com', pass: '123456', name: 'Timsah Hasan', team: 'Nilüfer FK' },
        { email: 'oyuncu6@timsah.com', pass: '123456', name: 'Timsah Hüseyin', team: 'Osmangazi' },
        { email: 'oyuncu7@timsah.com', pass: '123456', name: 'Timsah Kemal', team: 'Yıldırım Spor' },
    ];

    for (const u of newUsers) {
        // A. Sign Up
        const { data: auth, error: authError } = await supabase.auth.signUp({
            email: u.email,
            password: u.pass
        });

        if (authError) {
            console.log(`Auth Error for ${u.email}:`, authError.message);
            // If already exists, try to fetch ID? No, auth.getUser won't work without login.
            // Just skip
            continue;
        }

        const userId = auth.user?.id;
        if (!userId) continue;

        console.log(`Created Auth: ${userId}`);

        // B. Create Profile (if trigger didn't do it) and assign Clan
        // Note: Our system likely has a trigger on auth.users -> public.profiles.
        // We will just UPDATE the profile to set the clan_id.
        // Giving the trigger a moment or trying upsert.

        // Wait a bit is not reliable. Let's try update.
        await new Promise(r => setTimeout(r, 1000));

        const { error: profileError } = await supabase
            .from('profiles')
            .update({
                full_name: u.name,
                team_name: u.team,
                clan_id: clanId
            })
            .eq('id', userId);

        if (profileError) {
            // Maybe profile doesn't exist yet? Insert it.
            const { error: insertError } = await supabase
                .from('profiles')
                .insert({
                    id: userId,
                    email: u.email,
                    full_name: u.name,
                    team_name: u.team,
                    clan_id: clanId
                });
            if (insertError) console.error("Profile Insert Error:", insertError.message);
            else console.log(`Added ${u.name} to clan.`);
        } else {
            console.log(`Added ${u.name} to clan.`);
        }
    }
    console.log("Dummy creation done.");
}

createDummies();
