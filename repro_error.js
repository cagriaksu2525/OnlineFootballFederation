const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function run() {
    console.log("Searching for a scheduled match...");

    // 0. Find tournament
    let { data: t } = await supabase.from('tournaments').select('id').limit(1).single();
    if (!t) {
        console.log("No tournament found. Creating one...");
        const { data: newT } = await supabase.from('tournaments').insert([{ name: 'Test For Repro', status: 'active', max_participants: 2 }]).select().single();
        t = newT;
    }

    // 1. Create scheduled match
    console.log("Creating scheduled match...");
    const { data: match, error: createErr } = await supabase
        .from('tournament_fixtures')
        .insert([{
            tournament_id: t.id,
            status: 'scheduled',
            stage: 'Group',
            week: 1
        }])
        .select()
        .single();

    if (createErr) { console.error("Create Match Error:", createErr); return; }
    console.log("Created match:", match.id);

    // 2. Try Update
    console.log("Attempting Update proof_url...");
    const { data: updateData, error: updateErr } = await supabase
        .from('tournament_fixtures')
        .update({ proof_url: 'https://example.com/test.jpg' })
        .eq('id', match.id)
        .select();

    if (updateErr) {
        console.error("UPDATE FAILED!");
        console.error(JSON.stringify(updateErr, null, 2));
    } else {
        console.log("UPDATE SUCCESS!");
        console.log(updateData);
    }
}

run();
