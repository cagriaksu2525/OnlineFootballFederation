const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function findActiveMatches() {
    console.log("Searching for active/approved matches...");

    // Find matchups that are not 'pending'
    const { data: matchups, error: mError } = await supabase
        .from('tournament_matchups')
        .select('id, fixture_id, status, home_score, away_score, updated_at')
        .neq('status', 'pending')
        .order('updated_at', { ascending: false })
        .limit(10);

    if (mError) {
        console.error("Matchups search error:", mError);
        return;
    }

    console.log(`Found ${matchups.length} non-pending matchups.`);

    for (const m of matchups) {
        const { data: fix } = await supabase
            .from('tournament_fixtures')
            .select('id, group_name, week, home_score, away_score, tournament_id')
            .eq('id', m.fixture_id)
            .single();

        console.log(`Matchup ID: ${m.id}`);
        console.log(`  Status: ${m.status}, Score: ${m.home_score}-${m.away_score}`);
        console.log(`  Fixture: ${fix?.group_name}, Week: ${fix?.week}, Current Fixture Score: ${fix?.home_score}-${fix?.away_score}`);
        console.log(`  Updated At: ${m.updated_at}`);
        console.log("---");
    }
}

findActiveMatches();
