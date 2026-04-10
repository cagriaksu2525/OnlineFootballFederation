const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://dlquyfscokvgtckbcudj.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function checkFixtures() {
    const teamId = '70328c4e-1b84-4a5b-b327-4194b1879f50';
    console.log(`Checking fixtures for Team ID: ${teamId}`);

    const { data, error } = await supabase
        .from('fixtures')
        .select('*')
        .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`);

    if (error) {
        console.error('Error fetching fixtures:', error);
    } else {
        console.log(`Found ${data.length} fixtures.`);
        data.forEach(f => {
            console.log(`- Week ${f.week}: ${f.home_team_id} vs ${f.away_team_id} | Status: ${f.status} | ID: ${f.id}`);
        });
    }
}

checkFixtures();
