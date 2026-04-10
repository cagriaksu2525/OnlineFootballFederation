const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function testRpc() {
    console.log("Testing Safe Delete RPC...");

    // 1. Create Dummy Tournament
    const { data: t, error: tErr } = await supabase.from('tournaments')
        .insert([{ name: 'RPC Test Turnuvası', status: 'active', max_participants: 2 }])
        .select()
        .single();

    if (tErr) { console.error("Create Tourney Error:", tErr); return; }
    console.log("Created Tournament:", t.id);

    // 2. Create Dummy Final Match
    const { data: m, error: mErr } = await supabase.from('tournament_fixtures')
        .insert([{
            tournament_id: t.id,
            status: 'finished',
            stage: 'Final',
            week: 1,
            home_score: 1, away_score: 0
        }])
        .select()
        .single();

    if (mErr) { console.error("Create Match Error:", mErr); return; }
    console.log("Created Match:", m.id);

    // 3. CALL RPC
    console.log("Calling delete_tournament_safely...");
    const { error: rpcErr } = await supabase.rpc('delete_tournament_safely', { target_tournament_id: t.id });

    if (rpcErr) {
        console.error("RPC FAILED:", rpcErr);
    } else {
        console.log("RPC Success! Verifying data...");
        // 4. Verify Match Still Exists
        const { data: check } = await supabase.from('tournament_fixtures').select('*').eq('id', m.id).single();
        if (check) {
            console.log("✅ CHAMPION SAVED! Match exists in tournament:", check.tournament_id);
            // Check if tournament is history
            const { data: h } = await supabase.from('tournaments').select('name').eq('id', check.tournament_id).single();
            console.log("   -> Moved to:", h ? h.name : 'Unknown');
        } else {
            console.error("❌ FAILURE: Match was DELETED!");
        }
    }
}

testRpc();
