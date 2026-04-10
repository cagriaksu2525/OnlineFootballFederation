const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function findH2() {
    console.log("Finding all fixtures for Group H, Week 2...");
    const { data: fixtures, error } = await supabase
        .from('tournament_fixtures')
        .select('*, tournaments(name)')
        .eq('group_name', 'Grup H')
        .eq('week', 2);

    if (error) {
        console.error("Error:", error);
        return;
    }

    console.log(`Found ${fixtures.length} fixtures.`);
    for (const f of fixtures) {
        console.log(`Tournament: ${f.tournaments?.name || 'N/A'}`);
        console.log(`Fixture ID: ${f.id}`);
        console.log(`Score: ${f.home_score} - ${f.away_score}`);

        const { count } = await supabase
            .from('tournament_matchups')
            .select('*', { count: 'exact', head: true })
            .eq('fixture_id', f.id);

        console.log(`Matchups count: ${count}`);
        console.log("---");
    }
}

findH2();
