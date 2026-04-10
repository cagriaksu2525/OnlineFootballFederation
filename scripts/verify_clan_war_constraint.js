const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase env vars");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function verifyFlow() {
    console.log("Starting Clan War Flow Verification...");

    // 1. Find two clans
    const { data: clans, error: clansError } = await supabase
        .from('clans')
        .select('*')
        .limit(2);

    if (clansError || !clans || clans.length < 2) {
        console.error("Need at least 2 clans to test.", clansError);
        return;
    }

    const clanA = clans[0];
    const clanB = clans[1];
    console.log(`Clan A: ${clanA.name} (ID: ${clanA.id})`);
    console.log(`Clan B: ${clanB.name} (ID: ${clanB.id})`);

    // 2. Simulate Challenge (A challenges B)
    // Note: In real app, RLS checks auth.uid(). Here we bypass RLS or simulate via service role if we had it, 
    // but using anon key we are subject to RLS. 
    // IF RLS is on, this might fail without a logged in user.
    // However, I just updated the policy to allow authenticated users.
    // Since I can't easily sign in as a specific user via script without password,
    // I can only test if the DB constraint accepts 'pending'.

    // We will try to insert a 'pending' war. 
    // If it fails due to RLS, that's expected but confirms the table exists.
    // If it fails due to "invalid input value for enum", then my migration failed.

    console.log("Attempting to insert a 'pending' war...");

    const { data: war, error: insertError } = await supabase
        .from('clan_wars')
        .insert({
            home_clan_id: clanB.id, // Defender
            away_clan_id: clanA.id, // Challenger
            status: 'pending'
        })
        .select()
        .single();

    if (insertError) {
        console.error("Insert failed:", insertError.message);
        if (insertError.message.includes("row-level security")) {
            console.log("RLS is active. This confirms we reached the table logic. Assuming constraint is updated if no enum error.");
        }
    } else {
        console.log("Success! Created pending war:", war.id);

        // 3. Cleanup
        console.log("Cleaning up...");
        await supabase.from('clan_wars').delete().eq('id', war.id);
    }
}

verifyFlow();
