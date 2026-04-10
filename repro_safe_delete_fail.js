const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function reproFailure() {
    console.log("🐛 Testing Multiple Finals Failure...");

    // 1. Create Tournament
    const { data: t } = await supabase.from('tournaments')
        .insert([{ name: 'Bug Test Turnuvası', status: 'active', max_participants: 2 }])
        .select().single();
    console.log("Created T:", t.id);

    // 2. Insert TWO Finished Finals (Duplicate bug scenario)
    await supabase.from('tournament_fixtures').insert([
        { tournament_id: t.id, stage: 'Final', status: 'finished', home_score: 1, away_score: 0, week: 0 },
        { tournament_id: t.id, stage: 'Final', status: 'finished', home_score: 2, away_score: 0, week: 1 }
    ]);
    console.log("Created 2 Finals.");

    // 3. Run Logic (AS IMPLEMENTED IN DASHBOARD)
    console.log("Running logic...");

    // --> LOGIC START
    const { data: finalMatch, error } = await supabase
        .from('tournament_fixtures')
        .select('*')
        .eq('tournament_id', t.id)
        .eq('stage', 'Final')
        .eq('status', 'finished')
        .single();

    // <-- LOGIC END

    if (error) {
        console.log("❌ LOGIC ERROR:", error.message, error.code);
        console.log("-> Because of this error, logic sets finalMatch = null");
    }

    if (!finalMatch) {
        console.log("⚠️ finalMatch is NULL. Archiving SKIPPED.");
        console.log("💣 SIMULATING DELETE NOW...");
        await supabase.from('tournament_fixtures').delete().eq('tournament_id', t.id);
        console.log("❌ DELETED. Data lost.");
    } else {
        console.log("✅ Success? No, we shouldn't be here if single() failed.");
    }

    // Cleanup
    await supabase.from('tournaments').delete().eq('id', t.id);
}

reproFailure();
