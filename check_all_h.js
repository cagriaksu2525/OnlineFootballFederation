const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://dlquyfscokvgtckbcudj.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68');

async function checkAllH() {
    console.log("Checking all Group H fixtures...");
    const { data: fixtures, error } = await supabase
        .from('tournament_fixtures')
        .select('*')
        .eq('group_name', 'Grup H');

    if (error) {
        console.error("Error:", error);
        return;
    }

    console.log(`Found ${fixtures.length} fixtures in Group H.`);
    fixtures.forEach(f => {
        console.log(`ID: ${f.id}, Week: ${f.week}, Score: ${f.home_score}-${f.away_score}, Status: ${f.status}`);
    });
}

checkAllH();
