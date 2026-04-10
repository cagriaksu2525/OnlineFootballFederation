const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function debugKamil() {
    console.log("Debugging Kamil Progression...");
    const { data: t } = await supabase.from('tournaments').select('*').eq('name', 'Kamil').single();
    if (!t) return console.log("Kamil not found");

    const { data: f } = await supabase.from('tournament_fixtures').select('*').eq('tournament_id', t.id).order('stage', { ascending: false }).order('week', { ascending: true });

    console.log(`Tournament: ${t.name} (Type: ${t.type})`);
    f.forEach(fix => {
        console.log(`[${fix.stage}] Week ${fix.week}: ${fix.home_score} - ${fix.away_score} (${fix.status}) | Home ID: ${fix.home_team_id} | Away ID: ${fix.away_team_id}`);
    });
}

debugKamil();
