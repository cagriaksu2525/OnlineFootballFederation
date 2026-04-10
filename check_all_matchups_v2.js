const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function checkAllMatchups() {
    console.log("Checking ALL matchups status counts...");
    const { data, error } = await supabase
        .from('tournament_matchups')
        .select('status');

    if (error) {
        console.error("Error:", error);
        return;
    }

    const counts = {};
    data.forEach(m => {
        counts[m.status] = (counts[m.status] || 0) + 1;
    });

    console.log("Status Counts:", JSON.stringify(counts, null, 2));

    // If there are ANY played or pending_approval, list them with their fixture info
    if (counts['played'] || counts['pending_approval'] || counts['finished']) {
        const { data: active } = await supabase
            .from('tournament_matchups')
            .select('id, fixture_id, status, home_score, away_score')
            .in('status', ['played', 'pending_approval', 'finished']);

        for (const m of active) {
            const { data: fix } = await supabase
                .from('tournament_fixtures')
                .select('group_name, week')
                .eq('id', m.fixture_id)
                .single();
            console.log(`Match ${m.id}: Status ${m.status}, Score ${m.home_score}-${m.away_score}, Fixture ${fix?.group_name} W${fix?.week}`);
        }
    }
}

checkAllMatchups();
