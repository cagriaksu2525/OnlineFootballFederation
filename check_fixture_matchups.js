const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function checkMatchups() {
    console.log("Checking matchups for Fixture ID 05fea766-f79c-4623-a15e-63f47e66f799...");
    const { data: matchups, error } = await supabase
        .from('tournament_matchups')
        .select('*')
        .eq('fixture_id', '05fea766-f79c-4623-a15e-63f47e66f799');

    if (error) {
        console.error("Error:", error);
        return;
    }

    console.log(`Found ${matchups.length} matchups.`);
    matchups.forEach((m, i) => {
        console.log(`M${i + 1}: Status: ${m.status}, Score: ${m.home_score}-${m.away_score}, ID: ${m.id}`);
    });
}

checkMatchups();
