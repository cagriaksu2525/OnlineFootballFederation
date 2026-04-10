const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function checkScoredFixtures() {
    console.log("Checking scored fixtures...");
    const { data, error } = await supabase
        .from('tournament_fixtures')
        .select('*')
        .or('home_score.gt.0,away_score.gt.0');

    if (error) {
        console.error("Error:", error);
        return;
    }

    console.log(`Found ${data.length} fixtures with scores.`);
    for (const f of data) {
        console.log(`Fixture ${f.id} (${f.group_name}, W${f.week}): Score ${f.home_score}-${f.away_score}`);
    }
}

checkScoredFixtures();
