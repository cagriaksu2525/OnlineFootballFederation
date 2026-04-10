
const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = 'https://dlquyfscokvgtckbcudj.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRscXV5ZnNjb2t2Z3Rja2JjdWRqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk4Njg2MzMsImV4cCI6MjA4NTQ0NDYzM30.YCCFuoEyuOAsJnyhk7TYqRWXvr4ahqzCvjyovA84I68';
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function inspectFixtures() {
    const leagueId = '7d2d4001-2260-4d05-874f-efecd0fabcdd';
    console.log(`Inspecting League: ${leagueId}`);
    const { data, error } = await supabase
        .from('custom_league_fixtures')
        .select('id, week, group_name')
        .eq('league_id', leagueId)
        .order('week', { ascending: true });

    if (error) return console.error(error);

    const weekCounts = {};
    data.forEach(f => {
        const week = f.week;
        weekCounts[week] = (weekCounts[week] || 0) + 1;
    });

    console.log('Fixture distribution by week:');
    console.log(JSON.stringify(weekCounts, null, 2));

    const invalid = data.filter(f => f.week > 6);
    console.log(`Total fixtures with week > 6: ${invalid.length}`);
}
inspectFixtures();
