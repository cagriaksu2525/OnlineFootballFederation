
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function cleanupFixtures() {
    console.log('--- Champions League Fixture Cleanup ---');

    // 1. Get all Champions League tournaments
    const { data: leagues, error: lErr } = await supabase
        .from('custom_leagues')
        .select('id, name')
        .eq('type', 'champions');

    if (lErr) {
        console.error('Error fetching leagues:', lErr);
        return;
    }

    if (!leagues || leagues.length === 0) {
        console.log('No Champions League tournaments found.');
        return;
    }

    console.log(`Found ${leagues.length} Champions League tournaments.`);

    for (const league of leagues) {
        console.log(`Processing: ${league.name} [${league.id}]`);

        // Audit before delete
        const { data: beforeFixtures } = await supabase
            .from('custom_league_fixtures')
            .select('id, week')
            .eq('league_id', league.id)
            .gt('week', 6);

        if (beforeFixtures && beforeFixtures.length > 0) {
            console.log(`- Found ${beforeFixtures.length} fixtures with week > 6: [${beforeFixtures.map(f => f.week).join(', ')}]`);

            const { error: dErr } = await supabase
                .from('custom_league_fixtures')
                .delete()
                .in('id', beforeFixtures.map(f => f.id));

            if (dErr) {
                console.error(`- Error deleting:`, dErr);
            } else {
                console.log(`- Successfully deleted extra fixtures.`);
            }
        } else {
            console.log(`- No fixtures found with week > 6 for this league.`);
        }
    }

    console.log('\nCleanup complete! All Champions League fixtures are now limited to 6 weeks.');
}

cleanupFixtures();
