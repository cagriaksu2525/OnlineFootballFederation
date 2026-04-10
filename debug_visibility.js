const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function debugVisibility() {
    console.log("🕵️ Debugging Visibility...");

    // 1. Try Select ID only
    const { data: ids, error: err1 } = await supabase.from('tournaments').select('id').eq('status', 'archived');
    console.log(`Select 'id': ${ids ? ids.length : 0} rows. Error: ${err1 ? err1.message : 'none'}`);
    if (ids) console.log(ids);

    // 2. Try Select *
    const { data: all, error: err2 } = await supabase.from('tournaments').select('*').eq('status', 'archived');
    console.log(`Select '*': ${all ? all.length : 0} rows. Error: ${err2 ? err2.message : 'none'}`);

    // 3. Try to fetch the specific known ID from previous step
    const targetId = '5b747401-c2e8-43a4-b86e-1c06e739c967';
    const { data: specific, error: err3 } = await supabase.from('tournaments').select('*').eq('id', targetId);
    console.log(`Specific Select '${targetId}': ${specific ? specific.length : 0} rows. Error: ${err3 ? err3.message : 'none'}`);

    // 4. Check Fixtures for this tournament
    const { data: fixtures, error: err4 } = await supabase.from('tournament_fixtures').select('id').eq('tournament_id', targetId);
    console.log(`Fixtures in Archive: ${fixtures ? fixtures.length : 0} rows. Error: ${err4 ? err4.message : 'none'}`);
}

debugVisibility();
