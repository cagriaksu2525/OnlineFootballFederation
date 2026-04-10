const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function checkAllMatchups() {
    console.log("Checking all matchups grouped by fixture...");
    const { data: matchups, error } = await supabase
        .from('tournament_matchups')
        .select('fixture_id, status')
        .order('fixture_id');

    if (error) {
        console.error("Error:", error);
        return;
    }

    const groups = {};
    matchups.forEach(m => {
        if (!groups[m.fixture_id]) groups[m.fixture_id] = { count: 0, played: 0, pending: 0 };
        groups[m.fixture_id].count++;
        if (m.status === 'played' || m.status === 'finished') groups[m.fixture_id].played++;
        if (m.status === 'pending_approval') groups[m.fixture_id].pending++;
    });

    for (const [fid, stats] of Object.entries(groups)) {
        const { data: fix } = await supabase
            .from('tournament_fixtures')
            .select('group_name, week')
            .eq('id', fid)
            .single();

        console.log(`Fixture ${fid} (${fix?.group_name || 'N/A'}, W${fix?.week || 'N/A'}): Total: ${stats.count}, Played/Approved: ${stats.played}, Pending: ${stats.pending}`);
    }
}

checkAllMatchups();
