
const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function absoluteCleanup() {
    console.log('--- STARTING EXHAUSTIVE FIXTURE CLEANUP ---');

    // 1. Get ALL custom leagues to check their fixture counts/weeks
    const { data: leagues, error } = await supabase.from('custom_leagues').select('id, name, type');
    if (error) return console.error(error);

    for (const league of leagues) {
        // We only care about leagues that are Champions League or have "Şampiyonlar Ligi" in name
        const isCL = league.type === 'champions' || (league.name && league.name.includes('Şampiyonlar Ligi'));
        if (!isCL) continue;

        console.log(`Auditing: ${league.name} [ID: ${league.id}]`);

        // Find fixtures with week > 6
        const { data: fixtures, error: fErr } = await supabase
            .from('custom_league_fixtures')
            .select('id, week')
            .eq('league_id', league.id)
            .gt('week', 6);

        if (fErr) {
            console.error(`Error auditing ${league.name}:`, fErr);
            continue;
        }

        if (fixtures && fixtures.length > 0) {
            console.log(`- FOUND ${fixtures.length} INVALID FIXTURES (Weeks: ${[...new Set(fixtures.map(f => f.week))].join(', ')})`);

            const { error: dErr } = await supabase
                .from('custom_league_fixtures')
                .delete()
                .in('id', fixtures.map(f => f.id));

            if (dErr) {
                console.error(`- FAILED to delete for ${league.name}:`, dErr);
            } else {
                console.log(`- SUCCESSFULLY deleted invalid fixtures for ${league.name}.`);
            }
        } else {
            console.log(`- Data is clean (No fixtures > Week 6).`);
        }
    }
    console.log('--- CLEANUP FINISHED ---');
}
absoluteCleanup();
