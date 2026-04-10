const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function findRecentByTime() {
    console.log("Searching for any matchup updated in the last 24 hours...");
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { data: matchups, error } = await supabase
        .from('tournament_matchups')
        .select('id, fixture_id, status, home_score, away_score, updated_at')
        .gt('updated_at', yesterday)
        .order('updated_at', { ascending: false });

    if (error) {
        console.error("Error:", error);
        return;
    }

    console.log(`Found ${matchups.length} recently updated matchups.`);
    for (const m of matchups) {
        const { data: fix } = await supabase
            .from('tournament_fixtures')
            .select('group_name, week')
            .eq('id', m.fixture_id)
            .single();

        console.log(`Match ID: ${m.id}`);
        console.log(`  Fixture: ${fix?.group_name}, W${fix?.week}`);
        console.log(`  Status: ${m.status}, Score: ${m.home_score}-${m.away_score}`);
        console.log(`  Updated At: ${m.updated_at}`);
        console.log("---");
    }
}

findRecentByTime();
