const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function findRecentFix() {
    console.log("Finding recently updated fixtures...");
    const { data, error } = await supabase
        .from('tournament_fixtures')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(10);

    if (error) {
        console.error("Error:", error);
        return;
    }

    for (const f of data) {
        console.log(`Fixture ${f.id} (${f.group_name}, W${f.week}): Score ${f.home_score}-${f.away_score}, Updated: ${f.updated_at}`);

        const { data: matchups } = await supabase
            .from('tournament_matchups')
            .select('status, home_score, away_score')
            .eq('fixture_id', f.id);

        if (matchups && matchups.length > 0) {
            console.log(`  Matchups: ${matchups.length}`);
            matchups.forEach(m => {
                if (m.status !== 'pending') console.log(`    - ${m.status}: ${m.home_score}-${m.away_score}`);
            });
        }
        console.log("---");
    }
}

findRecentFix();
