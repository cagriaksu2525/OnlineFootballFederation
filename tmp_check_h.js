const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function checkFixture() {
    console.log("Checking Grup H, Week 2...");
    const { data: fixtures, error } = await supabase
        .from('tournament_fixtures')
        .select('id, tournament_id, group_name, week, home_score, away_score, status')
        .eq('group_name', 'Grup H')
        .eq('week', 2);

    if (error) {
        console.error("Error fetching fixtures:", error);
        return;
    }

    console.log("Fixtures found:", fixtures.length);
    for (const fix of fixtures) {
        console.log(`Fixture ID: ${fix.id}`);
        console.log(`Score: ${fix.home_score} - ${fix.away_score}`);
        console.log(`Status: ${fix.status}`);

        const { data: matchups, error: mError } = await supabase
            .from('tournament_matchups')
            .select('status, home_score, away_score')
            .eq('fixture_id', fix.id);

        if (mError) {
            console.error("Error fetching matchups:", mError);
        } else {
            console.log(`Matchups (${matchups.length}):`);
            matchups.forEach((m, i) => {
                console.log(`  Match ${i + 1}: ${m.status}, Score: ${m.home_score}-${m.away_score}`);
            });
        }
        console.log("---");
    }
}

checkFixture();
