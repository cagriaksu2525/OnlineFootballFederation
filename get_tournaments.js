const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function findLatestTournament() {
    console.log("Finding latest tournaments...");
    const { data: tournaments, error } = await supabase
        .from('tournaments')
        .select('id, name, created_at, status')
        .order('created_at', { ascending: false })
        .limit(5);

    if (error) {
        console.error("Error:", error);
        return;
    }

    tournaments.forEach(t => {
        console.log(`Tournament: ${t.name} (${t.id})`);
        console.log(`  Created: ${t.created_at}, Status: ${t.status}`);
    });
}

findLatestTournament();
