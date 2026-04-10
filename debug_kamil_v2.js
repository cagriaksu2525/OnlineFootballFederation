const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function debugFixtures() {
    console.log("Debugging Kamil Fixtures...");
    const { data: t } = await supabase.from('tournaments').select('*').ilike('name', 'Kamil').single();
    if (!t) return console.log("Kamil not found");

    console.log(`Tournament ID: ${t.id}, Type: ${t.type}, Status: ${t.status}`);

    const { data: fixtures } = await supabase.from('tournament_fixtures').select('*').eq('tournament_id', t.id).order('stage', { ascending: false }).order('week');

    fixtures.forEach(f => {
        console.log(`- Stage: "${f.stage}", Week: ${f.week}, Home: ${f.home_team_id?.slice(0, 4)}, Away: ${f.away_team_id?.slice(0, 4)}, Status: ${f.status}, Score: ${f.home_score}-${f.away_score}`);
    });
}

debugFixtures();
