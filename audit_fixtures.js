
const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function auditFixtures() {
    console.log('--- Fixture Week Audit ---');
    const { data: leagues, error: lErr } = await supabase.from('custom_leagues').select('id, name, type');
    if (lErr) return console.error(lErr);

    for (const league of leagues) {
        const { data: fixtures, error: fErr } = await supabase
            .from('custom_league_fixtures')
            .select('week')
            .eq('league_id', league.id);

        if (fErr) continue;
        const maxWeek = fixtures.length > 0 ? Math.max(...fixtures.map(f => f.week)) : 0;
        console.log(`- League: ${league.name} [Type: ${league.type || 'league'}] | Max Week: ${maxWeek}`);
    }
}
auditFixtures();
