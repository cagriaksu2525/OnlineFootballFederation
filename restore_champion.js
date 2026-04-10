const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function restore() {
    console.log("Restoring champion...");

    const winnerId = "44ee5ba7-38ef-4368-88a1-7885be5b4000"; // İhtiyar Fc
    const loserId = "a5a2eed5-4d31-44d6-a711-f5bba012608f"; // Placeholder

    // 1. Create Archived Tournament
    const { data: tourney, error: tErr } = await supabase
        .from('tournaments')
        .insert([{
            name: "Sezon 1 (Geçmiş)",
            status: 'archived',
            max_participants: 16
        }])
        .select()
        .single();

    if (tErr) {
        console.error("Tournament Error:", tErr);
        return;
    }
    console.log("Created archived tournament:", tourney.id);

    // 2. Create Final Match
    const { error: fErr } = await supabase
        .from('tournament_fixtures')
        .insert([{
            tournament_id: tourney.id,
            stage: 'Final',
            status: 'finished',
            home_team_id: winnerId,
            away_team_id: loserId,
            home_score: 3,
            away_score: 0,
            week: 0
        }]);

    if (fErr) console.error("Fixture Error:", fErr);
    else console.log("Champion restored successfully! 🏆");
}

restore();
