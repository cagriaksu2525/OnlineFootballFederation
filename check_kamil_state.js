const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function checkKamil() {
    const { data: t, error } = await supabase.from('tournaments').select('*').ilike('name', 'Kamil').single();
    if (error) {
        console.error("Error fetching Kamil:", error);
        return;
    }
    console.log("KAMIL TOURNAMENT STATE:");
    console.log(JSON.stringify(t, null, 2));

    const { data: f } = await supabase.from('tournament_fixtures').select('*').eq('tournament_id', t.id);
    console.log(`Found ${f.length} fixtures.`);
}

checkKamil();
