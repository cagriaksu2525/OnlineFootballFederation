const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkHistory() {
    console.log("Checking for History Tournament...");

    // 1. Get ALL matches with that name
    const { data: histories, error: hErr } = await supabase
        .from('tournaments')
        .select('*')
        .eq('name', 'ŞAMPİYONLAR TARİHÇESİ (SİLME)');

    if (hErr) {
        console.log("Error:", hErr.message);
    } else {
        console.log(`Found ${histories.length} history tournaments.`);

        for (let h of histories) {
            console.log(`- ID: ${h.id}`);
            const { data: fixtures } = await supabase
                .from('tournament_fixtures')
                .select('id, stage, status')
                .eq('tournament_id', h.id);
            console.log(`  -> Saved Champions: ${fixtures ? fixtures.length : 0}`);
        }
    }
}

checkHistory();
