const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function testUpdate() {
    console.log("Testing update on 'tournament_fixtures'...");

    // 1. Get a fixture
    const { data: fixtures, error: fetchError } = await supabase.from('tournament_fixtures').select('id').limit(1);
    if (fetchError) {
        console.error("Fetch failed:", fetchError);
        return;
    }
    if (!fixtures || fixtures.length === 0) {
        console.log("No fixtures found to test.");
        return;
    }

    const fixtureId = fixtures[0].id;
    console.log("Found fixture ID:", fixtureId);

    // 2. Try update
    const { data, error } = await supabase
        .from('tournament_fixtures')
        .update({ proof_url: 'https://example.com/test.jpg' })
        .eq('id', fixtureId)
        .select();

    if (error) {
        console.error("UPDATE FAILED:", error);
    } else {
        console.log("UPDATE SUCCESS:", data);
    }
}

testUpdate();
